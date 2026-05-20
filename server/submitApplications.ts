import { Request, Response } from "express";

import { storage } from "./storage";

import * as FeedAPI from './FeedAPI/pgREST'
import * as FeedModels from './FeedAPI/models'

import { annotateError } from "./utils";

import { updateLeaderboardWeek } from "./leaderboard";

export async function submitManualApplication(req: Request, res: Response){
  const fail = (error: unknown) => {
    console.error("Error creating manual LinkedIn application:", error);
    return res.status(500).json({ error: "Failed to create application" });
  }

  try {
    const {
      applier_id,
      client_id,
      job_title,
      company_name,
      job_url,
      duration_seconds,
      job_description,
      client_gpt_answers,
    } = req.body;

    if (!applier_id || !client_id || !job_url || !job_title || !company_name) {
      return res.status(400).json({
        error:
          "applier_id, client_id, job_url, job_title, and company_name are required",
      });
    }

    // Ingest manually in FeedAPI (for tracking)
    const feedIngestPromise = FeedAPI.manual_ingest({
      user_id: client_id,
      title: job_title,
      company: company_name,
      link: job_url,
      job_description: job_description || null,
    })

    // Create Hub DB application data row (holds post-application data: prep docs, clientGPT answers, etc.)
    // For QA-purposes, Hub DB also holds tracking info
    // Feed API application row references Hub data row via application_data_id
    const applicationDataPromise = storage.createApplication({
      applier_id,
      client_id,
      job_id: null,
      feed_job_id: -1, // Negative = manual LinkedIn entry
      feed_source: "manual",
      status: "applied",
      job_title,
      company_name,
      job_url,
      linkedin_url: job_url, // Same as job_url for LinkedIn entries
      source: "LinkedIn",
      optimized_resume_url: null, // No tailored resume for manual entries
      applied_date: new Date().toISOString(),
      duration_seconds: duration_seconds || 0,
      job_description: job_description || null,
      client_gpt_answers: client_gpt_answers || null,
    });

    // Create base pay earning ($0.28)
    const earningsPromise = storage.createApplierEarning({
      applier_id,
      client_id,
      earnings_type: "base_pay",
      amount: 0.28,
      earned_date: new Date().toISOString().split("T")[0],
      payment_status: "pending",
      notes: `Manual LinkedIn: ${job_title} at ${company_name} (${duration_seconds || 0}s)`,
    });

    // ----------------------------------------------------------------------
    // Collect errors while resolving promises running in parallel:
    const errors: unknown[] = []

    const [
      feedIngestSettled,      // Feed API
      applicationDataSettled, // Hub DB
    ] = await Promise.allSettled([
      feedIngestPromise,      // Feed API
      applicationDataPromise  // Hub DB
    ])

    let maybeFeedApplication: Promise<FeedModels.JobApplicationRow> | Promise<null> = Promise.resolve(null)
    try {
      const feedIngestError = (e: unknown) => annotateError("FeedAPI.manual_ingest ERROR", e)
      const applicationDataError = (e: unknown) => annotateError("Hub DB create application data ERROR", e)
      // If both failed:
      if(feedIngestSettled.status === 'rejected' && applicationDataSettled.status === 'rejected')
        throw new AggregateError([
          feedIngestError(feedIngestSettled.reason),
          applicationDataError(applicationDataSettled.reason)
        ])
      // Else, throw the one that failed:
      else if(feedIngestSettled.status === 'rejected')
        throw feedIngestError(feedIngestSettled.reason)
      else if(applicationDataSettled.status === 'rejected')
        throw applicationDataError(applicationDataSettled.reason)
      // If none failed, proceed...

      // Feed API manually ingested job entity
      const { canonical_job } = feedIngestSettled.value

      // Hub DB application data row:
      const applicationData = applicationDataSettled.value

      // Submit Feed API application referencing the Hub DB row:
      maybeFeedApplication = FeedAPI.set_application({
        applier_id: applier_id,
        user_id: client_id,
        canonical_job_id: canonical_job.id, // Feed API ingest dep
        status: FeedAPI.ApplicationStatus.applied,
        duration_seconds: duration_seconds || 0,
        application_data_id: applicationData.id // Hub DB dep
      })
    } catch (err) {
      if (err instanceof AggregateError) for (const e of err.errors) errors.push(e)
      else errors.push(err)
    }

    const [
      feedApplicationSettled,
      earningsSettled
    ] = await Promise.allSettled([
      maybeFeedApplication,
      earningsPromise
    ]);

    const feedApiError = (e: unknown) => annotateError("FeedAPI.set_application ERROR", e)
    const earningsError = (e: unknown) => annotateError("Error creating base pay for manually entered application", e)
    if(feedApplicationSettled.status === 'rejected')
      errors.push(feedApiError(feedApplicationSettled.reason))
    if(feedApplicationSettled.status === "fulfilled" && feedApplicationSettled.value == null)
      errors.push(new Error("FeedAPI.set_application was never called, most likely reason: Hub DB applicationData failed, so FeedAPI.set_application promise resolved to null by default"))
    if(earningsSettled.status === 'fulfilled')
      console.log(
        `[Earnings] Base pay $0.28 for manual LinkedIn: ${company_name}`,
      );
    else {
      // Don't push the error: request should not fail if earning fails
      // Simply log it:
      console.error(earningsError(earningsSettled.reason))
    }

    if( // no critical errors
      applicationDataSettled.status === "fulfilled"
      && feedIngestSettled.status === "fulfilled"
      && feedApplicationSettled.status === "fulfilled" && feedApplicationSettled.value != null
    ) {
      return res.json({
        success: true,
        data: {
          applicationData: applicationDataSettled.value,
          earnings: earningsSettled.status === "fulfilled" ? earningsSettled.value : null,
          feedApiIngest: feedIngestSettled.value,
          feedApplication: feedApplicationSettled.value,
        }
      });
    }
    else return fail(new AggregateError(errors))
  }
  catch (error) {
    return fail(error)
  }
}


export async function submitFeedApplication(req: Request, res: Response){
  const fail = (error: unknown) => {
    console.error("Error applying to job:", error);
    console.error(
      "Error details:",
      JSON.stringify(error, Object.getOwnPropertyNames(error)),
    );
    return res.status(500).json({ error: "Failed to apply to job", details: String(error) });
  }

  try {
    const {
      applier_id,
      job_id,
      duration_seconds,
      job_title,
      company_name,
      job_url,
      client_id,
      linkedin_url,
      source,
      optimized_resume_url,
      match_strength,
    } = req.body;

    // Debug logging
    console.log("[Apply] Received:", {
      applier_id,
      job_id,
      client_id,
      job_title,
    });

    if (!applier_id || !client_id || !job_id) {
      return res
        .status(400)
        .json({ error: "applier_id, client_id and job_id are required" });
    }

    // ---------------------------------------------------------------------
    // START PROMISES
    // ---------------------------------------------------------------------

    const errors: unknown[] = []

    // 1. Hub DB: Create application data and earnings
    const applicationDataPromise = storage.createApplication({
      applier_id,
      client_id,
      job_id: null, // No local job anymore
      feed_job_id: job_id,
      feed_source: "feed",
      status: "applied",
      job_title: job_title || "Unknown Position",
      company_name: company_name || "Unknown Company",
      job_url: job_url || "",
      linkedin_url: linkedin_url || null,
      source: source || null,
      optimized_resume_url: optimized_resume_url || null,
      match_strength: match_strength || null,
      applied_date: new Date().toISOString(),
      duration_seconds: duration_seconds || 0,
    });

    const earningsPromise = storage.createApplierEarning({
      applier_id,
      client_id: client_id || undefined,
      earnings_type: "base_pay",
      amount: 0.28,
      earned_date: new Date().toISOString().split("T")[0],
      payment_status: "pending",
      notes: `Base pay for ${job_title} at ${company_name}`,
    });

    const [
      applicationDataSettled,
      earningsSettled
    ] = await Promise.allSettled([
      applicationDataPromise,
      earningsPromise
    ]);

    const earningsError = (e: unknown) => annotateError("Error creating base pay for queued application", e)
    const applicationDataError = (e: unknown) => annotateError("Hub DB create application data ERROR", e)

    if(applicationDataSettled.status === 'rejected')
      errors.push(applicationDataError(applicationDataSettled.reason))

    if(earningsSettled.status === 'fulfilled')
      console.log(`[Earnings] Base pay $0.28 for applying at ${company_name}`);
    else {
      // Don't push the error: request should not fail if earning fails
      // Simply log it:
      console.error(earningsError(earningsSettled.reason))
    }


    // -----------------------
    // -----------------------
    // -----------------------
    


    // 2. Track in FeedAPI and update leaderboard (week update)
    const feedApiError = (e: unknown) => annotateError("FeedAPI.set_application ERROR", e)
    const leaderboardError = (e: unknown) => annotateError("Leaderboard: Failed to check dethroning & notify close contenders:", e)
    let maybeFeedApplication: Promise<FeedModels.JobApplicationRow> | Promise<null> = Promise.resolve(null)

    if(applicationDataSettled.status === 'fulfilled') {
      const applicationData = applicationDataSettled.value      

      maybeFeedApplication = FeedAPI.set_application({
        applier_id: applier_id,
        user_id: client_id,
        canonical_job_id: job_id,
        status: FeedAPI.ApplicationStatus.applied,
        duration_seconds: duration_seconds || 0,
        application_data_id: applicationData.id
      })
    }

    const [
      feedApplicationSettled,
      leaderboardSettled,
    ] = await Promise.allSettled([
      maybeFeedApplication,
      updateLeaderboardWeek({ applier_id: applier_id })
    ])

    if(feedApplicationSettled.status === "rejected")
      errors.push(feedApiError(feedApplicationSettled.reason))
    if(feedApplicationSettled.status === "fulfilled" && feedApplicationSettled.value == null)
      errors.push(new Error("FeedAPI.set_application was never called, most likely reason: Hub DB applicationData failed, so FeedAPI.set_application promise resolved to null by default"))

    if(leaderboardSettled.status === "rejected") // Don't push to errors: non-critical
      console.error(leaderboardError(leaderboardSettled.reason))

    // Return if no critical errors ----------------------------------------------------
    if(
      applicationDataSettled.status === "fulfilled"
      && feedApplicationSettled.status === "fulfilled" && feedApplicationSettled.value != null
    ) {
      return res.json({
        success: true,
        data: {
          applicationData: applicationDataSettled.value,
          feedApplication: feedApplicationSettled.value,
          earnings: earningsSettled.status === "fulfilled" ? earningsSettled.value : null,
          leaderboardWeekUpdate: leaderboardSettled.status === "fulfilled" ? leaderboardSettled.value : null,
        }
      });
    }
    else return fail(new AggregateError(errors))
  }
  catch (error) {
    return fail(error)
  }
}
