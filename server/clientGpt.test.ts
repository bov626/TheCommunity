import { describe, expect, it } from "vitest";
import {
  answersLookTooSimilar,
  sanitizeClientGptAnswer,
  stripClientGptMeta,
} from "./clientGpt";
import { formatOnboardingForClientGpt } from "@shared/onboardingForm";

describe("stripClientGptMeta", () => {
  it("removes common assistant preambles", () => {
    expect(
      stripClientGptMeta(
        "Here's my answer: I led product at Acme for three years.",
      ),
    ).toBe("I led product at Acme for three years.");
  });

  it("removes answer label prefix", () => {
    expect(
      stripClientGptMeta("Answer: I spent five years in product at Acme."),
    ).toBe("I spent five years in product at Acme.");
  });
});

describe("sanitizeClientGptAnswer", () => {
  it("replaces em dashes with periods", () => {
    expect(sanitizeClientGptAnswer("I led the team — we shipped on time.")).toBe(
      "I led the team. we shipped on time.",
    );
  });

  it("replaces spaced hyphens used as clause joiners", () => {
    expect(
      sanitizeClientGptAnswer("Built the pipeline - it saved hours every week."),
    ).toBe("Built the pipeline. it saved hours every week.");
  });
});

describe("answersLookTooSimilar", () => {
  it("flags repeated story keywords across answers", () => {
    expect(
      answersLookTooSimilar([
        "The Iceberg migration at Geico cut processing time in half.",
        "At Geico I led the Iceberg migration and reduced processing time.",
      ]),
    ).toBe(true);
  });

  it("allows clearly different answers", () => {
    expect(
      answersLookTooSimilar([
        "I built dashboards for finance teams at Acme.",
        "My side project taught me how to ship fast with a tiny team.",
      ]),
    ).toBe(false);
  });
});

describe("formatOnboardingForClientGpt", () => {
  it("formats questionnaire answers as labeled plain text", () => {
    const raw = JSON.stringify({
      answers: {
        bestJob: "PM at Acme",
        resumeFileName: "resume.pdf",
      },
      totalPoints: 1200,
      tier: "Operator Status",
    });

    expect(formatOnboardingForClientGpt(raw)).toContain(
      "Best job ever: PM at Acme",
    );
    expect(formatOnboardingForClientGpt(raw)).not.toContain("resumeFileName");
  });
});
