import { useState, useEffect, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import {
  Target,
  Loader2,
  CheckCircle2,
  Plus,
  X,
  ChevronDown,
  TriangleAlert,
  Sparkles,
  Linkedin,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  WORK_ARRANGEMENT_OPTIONS,
  JOB_WORK_AUTHORIZATION_OPTIONS,
  EMPLOYMENT_TYPE_OPTIONS,
  MAX_TRAVEL_OPTIONS,
  COMPANY_SIZE_OPTIONS,
  VALID_COMPANY_SIZES,
  MAX_TARGET_JOB_TITLES,
} from "@/lib/job-criteria-fields";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchClient, updateClient, fetchSynonymousJobTitles } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { OnboardingLockOverlay } from "@/components/onboarding-lock-overlay";
import { toast } from "sonner";
import type { Client } from "@shared/schema";
import { PageLoader } from "@/components/page-loader";
import { buildLinkedInJobSearch } from "@/lib/linkedin-job-search";

type TagField =
  | "targetJobTitles"
  | "requiredSkills"
  | "niceToHaveSkills"
  | "excludeKeywords";

export default function MemberJobCriteriaPage() {
  const { currentUser } = useUser();
  const queryClient = useQueryClient();

  const [targetJobTitles, setTargetJobTitles] = useState<string[]>([]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [niceToHaveSkills, setNiceToHaveSkills] = useState<string[]>([]);
  const [excludeKeywords, setExcludeKeywords] = useState<string[]>([]);
  const [yearsOfExperience, setYearsOfExperience] = useState(0);
  const [minSalary, setMinSalary] = useState(0);
  const [seniorityLevels, setSeniorityLevels] = useState<string[]>([]);
  const [workArrangements, setWorkArrangements] = useState<string[]>([]);
  const [jobWorkAuthorization, setJobWorkAuthorization] = useState("");
  const [employmentTypes, setEmploymentTypes] = useState<string[]>([]);
  const [maxTravelPercent, setMaxTravelPercent] = useState("");
  const [excludeClearanceJobs, setExcludeClearanceJobs] = useState(true);
  const [holdsActiveClearance, setHoldsActiveClearance] = useState(false);
  const [companySizes, setCompanySizes] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [activeTagField, setActiveTagField] = useState<TagField | null>(null);
  const [advancedTargetingOpen, setAdvancedTargetingOpen] = useState(false);
  const [synonymsLoading, setSynonymsLoading] = useState(false);
  const [linkedInCopying, setLinkedInCopying] = useState(false);

  const handleOpenLinkedInSearch = () => {
    if (targetJobTitles.length === 0) return;
    setLinkedInCopying(true);
    try {
      const result = buildLinkedInJobSearch({
        targetJobTitles,
        workArrangements,
        employmentTypes,
        seniorityLevels,
        excludeKeywords,
        excludeClearanceJobs,
      });
      // Must run synchronously on click so pop-ups aren't blocked.
      // noopener always returns null — do not treat that as a failed open.
      window.open(result.url, "_blank", "noopener,noreferrer");

      window.setTimeout(() => {
        toast.success("Opened LinkedIn with your job criteria.");
        setLinkedInCopying(false);
      }, 400);
    } catch {
      toast.error("Could not open LinkedIn search");
      setLinkedInCopying(false);
    }
  };

  const { data: client, isLoading } = useQuery({
    queryKey: ["client", currentUser?.id],
    queryFn: () => fetchClient(currentUser!.id),
    enabled: !!currentUser?.id,
  });

  useEffect(() => {
    if (!client) return;
    setTargetJobTitles((client.target_job_titles || []).slice(0, MAX_TARGET_JOB_TITLES));
    setRequiredSkills(client.required_skills || []);
    setNiceToHaveSkills(client.nice_to_have_skills || []);
    setExcludeKeywords(client.exclude_keywords || []);
    setYearsOfExperience(client.years_of_experience || 0);
    setMinSalary(client.min_salary || 0);
    setSeniorityLevels(client.seniority_levels || []);
    setWorkArrangements(client.work_arrangements || []);
    setJobWorkAuthorization(client.job_work_authorization || "");
    setEmploymentTypes(client.employment_types || []);
    setMaxTravelPercent(client.max_travel_percent || "");
    const holds = client.holds_active_clearance ?? false;
    setHoldsActiveClearance(holds);
    setExcludeClearanceJobs(
      holds ? false : (client.exclude_clearance_jobs ?? true),
    );
    setCompanySizes(
      (client.company_sizes || []).filter((s) =>
        VALID_COMPANY_SIZES.includes(s),
      ),
    );
  }, [client]);

  const saveMutation = useMutation({
    mutationFn: (updates: Partial<Client>) =>
      updateClient(currentUser!.id, updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["client", currentUser?.id] });
      toast.success("Job criteria saved");
    },
    onError: () => toast.error("Failed to save"),
  });

  const addTag = (field: TagField, value: string) => {
    const v = value.trim();
    if (!v) return;
    const setters = {
      targetJobTitles: setTargetJobTitles,
      requiredSkills: setRequiredSkills,
      niceToHaveSkills: setNiceToHaveSkills,
      excludeKeywords: setExcludeKeywords,
    };
    const getters = {
      targetJobTitles,
      requiredSkills,
      niceToHaveSkills,
      excludeKeywords,
    };
    if (field === "targetJobTitles" && getters[field].length >= MAX_TARGET_JOB_TITLES) {
      toast.message(`Maximum ${MAX_TARGET_JOB_TITLES} job titles`);
      return;
    }
    if (!getters[field].includes(v)) {
      setters[field]([...getters[field], v]);
    }
    setNewTagInput("");
    setActiveTagField(null);
  };

  const removeTag = (field: TagField, value: string) => {
    const setters = {
      targetJobTitles: setTargetJobTitles,
      requiredSkills: setRequiredSkills,
      niceToHaveSkills: setNiceToHaveSkills,
      excludeKeywords: setExcludeKeywords,
    };
    const getters = {
      targetJobTitles,
      requiredSkills,
      niceToHaveSkills,
      excludeKeywords,
    };
    setters[field](getters[field].filter((x) => x !== value));
  };

  const handleAddSynonymousTitles = async () => {
    if (targetJobTitles.length === 0) return;
    if (targetJobTitles.length >= MAX_TARGET_JOB_TITLES) {
      toast.message(`Maximum ${MAX_TARGET_JOB_TITLES} job titles`);
      return;
    }
    const remaining = MAX_TARGET_JOB_TITLES - targetJobTitles.length;
    setSynonymsLoading(true);
    try {
      const { titles } = await fetchSynonymousJobTitles(targetJobTitles, remaining);
      const existing = new Set(targetJobTitles.map((t) => t.toLowerCase()));
      const toAdd = titles
        .filter((t) => !existing.has(t.toLowerCase()))
        .slice(0, remaining);
      if (toAdd.length === 0) {
        toast.message("No new synonymous titles to add");
        return;
      }
      setTargetJobTitles((prev) => [...prev, ...toAdd]);
      toast.success(`Added ${toAdd.length} synonymous title${toAdd.length === 1 ? "" : "s"}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to add synonymous titles");
    } finally {
      setSynonymsLoading(false);
    }
  };

  const handleSave = () => {
    saveMutation.mutate({
      target_job_titles: targetJobTitles.slice(0, MAX_TARGET_JOB_TITLES),
      required_skills: requiredSkills,
      nice_to_have_skills: niceToHaveSkills,
      exclude_keywords: excludeKeywords,
      years_of_experience: yearsOfExperience,
      min_salary: minSalary || undefined,
      seniority_levels: seniorityLevels,
      work_arrangements: workArrangements,
      job_work_authorization: jobWorkAuthorization || undefined,
      employment_types: employmentTypes,
      max_travel_percent: maxTravelPercent || undefined,
      exclude_clearance_jobs: excludeClearanceJobs,
      holds_active_clearance: holdsActiveClearance,
      company_sizes: companySizes,
      job_criteria_signoff: true,
    });
  };

  const toggleMulti = (
    value: string,
    selected: string[],
    setter: (next: string[]) => void,
  ) => {
    setter(
      selected.includes(value)
        ? selected.filter((v) => v !== value)
        : [...selected, value],
    );
  };

  const renderOptionBadges = (
    label: ReactNode,
    options: readonly { value: string; label: string }[],
    selected: string[],
    onToggle: (value: string) => void,
    multi = true,
  ) => (
    <div className="space-y-2">
      <Label className="text-white">{label}</Label>
      <div className="flex flex-wrap gap-2">
        {options.map((opt) => {
          const isOn = selected.includes(opt.value);
          return (
            <Badge
              key={opt.value}
              className={cn(
                "cursor-pointer",
                isOn
                  ? "bg-primary text-primary-foreground"
                  : "bg-white/5 border-white/20 text-muted-foreground",
              )}
              onClick={() => {
                if (multi) {
                  onToggle(opt.value);
                } else {
                  onToggle(isOn ? "" : opt.value);
                }
              }}
            >
              {isOn && <CheckCircle2 className="w-3 h-3 mr-1" />}
              {opt.label}
            </Badge>
          );
        })}
      </div>
    </div>
  );

  const renderTagField = (
    label: string,
    field: TagField,
    tags: string[],
    placeholder: string,
    badgeClass: string,
  ) => (
    <div className="space-y-2">
      <Label className="text-white">{label}</Label>
      <div className="flex flex-wrap gap-2 mb-2">
        {tags.map((t) => (
          <Badge key={t} className={cn("pl-2 pr-1 py-1", badgeClass)}>
            {t}
            <button
              type="button"
              onClick={() => removeTag(field, t)}
              className="ml-1 hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
      </div>
      <div className="flex gap-2">
        <Input
          placeholder={placeholder}
          className="bg-white/5 border-white/10"
          value={activeTagField === field ? newTagInput : ""}
          onFocus={() => setActiveTagField(field)}
          onChange={(e) => {
            setActiveTagField(field);
            setNewTagInput(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addTag(field, newTagInput);
            }
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => addTag(field, newTagInput)}
        >
          <Plus className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );

  const renderTargetJobTitlesField = () => {
    const atMax = targetJobTitles.length >= MAX_TARGET_JOB_TITLES;

    return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 min-w-0">
          <Label className="text-white">Target job titles</Label>
          <span className="text-xs text-muted-foreground">
            3–5 titles usually works best.
          </span>
        </div>
        <span className="text-xs text-muted-foreground tabular-nums shrink-0">
          {targetJobTitles.length}/{MAX_TARGET_JOB_TITLES}
        </span>
      </div>
      <div className="flex flex-wrap gap-2 mb-2">
        {targetJobTitles.map((t) => (
          <Badge
            key={t}
            className="pl-2 pr-1 py-1 bg-primary/20 text-primary border-primary/30"
          >
            {t}
            <button
              type="button"
              onClick={() => removeTag("targetJobTitles", t)}
              className="ml-1 hover:text-white"
            >
              <X className="w-3 h-3" />
            </button>
          </Badge>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex gap-2 w-full md:w-1/2">
          <Input
            placeholder="e.g. Senior Product Manager"
            className="bg-white/5 border-white/10"
            disabled={atMax}
            value={activeTagField === "targetJobTitles" ? newTagInput : ""}
            onFocus={() => setActiveTagField("targetJobTitles")}
            onChange={(e) => {
              setActiveTagField("targetJobTitles");
              setNewTagInput(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTag("targetJobTitles", newTagInput);
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={atMax}
            onClick={() => addTag("targetJobTitles", newTagInput)}
          >
            <Plus className="w-4 h-4" />
          </Button>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-2 border-white/10"
          disabled={targetJobTitles.length === 0 || synonymsLoading || atMax}
          onClick={() => void handleAddSynonymousTitles()}
        >
          {synonymsLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Sparkles className="w-4 h-4" />
          )}
          Add synonymous titles
        </Button>
      </div>
    </div>
    );
  };

  return (
    <OnboardingLockOverlay>
    {isLoading ? (
      <PageLoader variant="criteria" />
    ) : (
    <div id="tour-criteria-page" className="space-y-6">
      <div id="tour-criteria-header">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          Job Criteria
        </h1>
        <p className="text-muted-foreground mt-1 whitespace-nowrap">
          All filtering in Applications tab is based on this. Fill out with care.
        </p>
      </div>

      <Card id="tour-criteria-preferences" className="bg-[#111] border-white/10">
        <CardHeader className="flex flex-row items-start justify-between gap-4 space-y-0">
          <CardTitle className="flex items-center gap-2 text-lg text-white">
            <Target className="w-5 h-5 text-primary" />
            Your search preferences
          </CardTitle>
          <Button
            id="tour-criteria-linkedin-search"
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 gap-2 border-[#0077B5]/40 text-[#0077B5] hover:bg-[#0077B5]/10"
            disabled={targetJobTitles.length === 0 || linkedInCopying}
            onClick={handleOpenLinkedInSearch}
          >
            {linkedInCopying ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Linkedin className="w-4 h-4" />
            )}
            Generate LinkedIn search
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          {renderTargetJobTitlesField()}

          <div className="grid md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label className="text-white">Years of experience</Label>
              <Input
                type="number"
                min={0}
                value={yearsOfExperience}
                onChange={(e) =>
                  setYearsOfExperience(parseInt(e.target.value, 10) || 0)
                }
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-white">Minimum salary</Label>
              <InputGroup className="bg-white/5 border-white/10">
                <InputGroupAddon>
                  <InputGroupText className="text-muted-foreground">
                    $
                  </InputGroupText>
                </InputGroupAddon>
                <InputGroupInput
                  type="number"
                  min={0}
                  step={5000}
                  value={minSalary || ""}
                  onChange={(e) =>
                    setMinSalary(parseInt(e.target.value, 10) || 0)
                  }
                />
              </InputGroup>
            </div>
            <div className="space-y-2 md:col-span-2 min-w-0">
              <Label className="text-white">Experience level</Label>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 w-full">
                {[
                  { value: "entry", label: "Entry" },
                  { value: "mid", label: "Mid" },
                  { value: "senior", label: "Senior" },
                  { value: "lead", label: "Lead" },
                  { value: "director", label: "Director" },
                  { value: "executive", label: "Executive" },
                ].map((level) => (
                  <Badge
                    key={level.value}
                    className={cn(
                      "cursor-pointer w-full h-9 justify-center py-0",
                      seniorityLevels.includes(level.value)
                        ? "bg-primary text-primary-foreground"
                        : "bg-white/5 border-white/20 text-muted-foreground",
                    )}
                    onClick={() => {
                      setSeniorityLevels((prev) =>
                        prev.includes(level.value)
                          ? prev.filter((l) => l !== level.value)
                          : [...prev, level.value],
                      );
                    }}
                  >
                    {seniorityLevels.includes(level.value) && (
                      <CheckCircle2 className="w-3 h-3 mr-1" />
                    )}
                    {level.label}
                  </Badge>
                ))}
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {renderOptionBadges(
              <>
                Company size{" "}
                <span className="italic font-normal text-muted-foreground">
                  (not always listed)
                </span>
              </>,
              COMPANY_SIZE_OPTIONS,
              companySizes,
              (v) => toggleMulti(v, companySizes, setCompanySizes),
            )}
            {renderOptionBadges(
              "Work arrangement",
              WORK_ARRANGEMENT_OPTIONS,
              workArrangements,
              (v) => toggleMulti(v, workArrangements, setWorkArrangements),
            )}
          </div>

          <div className="border-t border-white/10 pt-6 space-y-6">
            {renderOptionBadges(
              "Work authorization",
              JOB_WORK_AUTHORIZATION_OPTIONS,
              jobWorkAuthorization ? [jobWorkAuthorization] : [],
              (v) => setJobWorkAuthorization(v),
              false,
            )}
            {renderOptionBadges(
              "Employment type",
              EMPLOYMENT_TYPE_OPTIONS,
              employmentTypes,
              (v) => toggleMulti(v, employmentTypes, setEmploymentTypes),
            )}
            {renderOptionBadges(
              "Travel % (max acceptable)",
              MAX_TRAVEL_OPTIONS,
              maxTravelPercent ? [maxTravelPercent] : [],
              (v) => setMaxTravelPercent(v),
              false,
            )}

            <div className="rounded-lg border border-white/10 bg-white/[0.02] p-4 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <Label className="text-white">
                    Exclude jobs requiring security clearance
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    On by default. Turn off only if you are open to clearance
                    roles.
                  </p>
                </div>
                <Switch
                  checked={excludeClearanceJobs}
                  disabled={holdsActiveClearance}
                  onCheckedChange={(checked) => {
                    setExcludeClearanceJobs(checked);
                    if (checked) setHoldsActiveClearance(false);
                  }}
                />
              </div>
              <div className="flex items-start gap-3">
                <Checkbox
                  id="holds-active-clearance"
                  checked={holdsActiveClearance}
                  onCheckedChange={(checked) => {
                    setHoldsActiveClearance(checked);
                    if (checked) {
                      setExcludeClearanceJobs(false);
                    } else {
                      setExcludeClearanceJobs(true);
                    }
                  }}
                />
                <label
                  htmlFor="holds-active-clearance"
                  className="text-sm text-muted-foreground leading-snug cursor-pointer"
                >
                  I hold an active clearance
                  <span className="block text-xs text-muted-foreground/80 mt-0.5">
                    Includes clearance roles in your search (turns off exclude
                    above).
                  </span>
                </label>
              </div>
            </div>
          </div>

          <Collapsible
            open={advancedTargetingOpen}
            onOpenChange={setAdvancedTargetingOpen}
          >
            <div className="border-t border-white/10 pt-6">
              <CollapsibleTrigger className="flex w-full items-center justify-between gap-2 text-left group">
                <span className="text-white font-medium">Advanced targeting</span>
                <ChevronDown
                  className={cn(
                    "w-4 h-4 text-muted-foreground shrink-0 transition-transform group-hover:text-white",
                    advancedTargetingOpen && "rotate-180",
                  )}
                />
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-6 pt-4">
                <div className="flex gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 text-sm text-muted-foreground">
                  <TriangleAlert
                    className="w-4 h-4 text-yellow-500 shrink-0 mt-0.5"
                    aria-hidden
                  />
                  <p>
                    Be careful, these will affect the filter a lot. Only add if
                    you feel strongly about certain keywords. If the filter
                    starts denying all jobs, try removing these first.
                  </p>
                </div>
                {renderTagField(
                  "Required skills",
                  "requiredSkills",
                  requiredSkills,
                  "e.g. SQL, Roadmapping",
                  "bg-green-500/20 text-green-400 border-green-500/30",
                )}
                {renderTagField(
                  "Nice-to-have skills",
                  "niceToHaveSkills",
                  niceToHaveSkills,
                  "e.g. Python",
                  "bg-blue-500/20 text-blue-400 border-blue-500/30",
                )}
                {renderTagField(
                  "Exclude keywords",
                  "excludeKeywords",
                  excludeKeywords,
                  "e.g. unpaid, intern",
                  "bg-red-500/20 text-red-400 border-red-500/30",
                )}
              </CollapsibleContent>
            </div>
          </Collapsible>

          <div className="flex justify-end pt-4 border-t border-white/10">
            <Button
              onClick={handleSave}
              disabled={saveMutation.isPending}
              className="bg-red-600 hover:bg-red-700"
            >
              {saveMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                "Save job criteria"
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
    )}
    </OnboardingLockOverlay>
  );
}
