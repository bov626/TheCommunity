import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Target,
  Loader2,
  CheckCircle2,
  Plus,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchClient, updateClient } from "@/lib/api";
import { useUser } from "@/lib/userContext";
import { useOnboarding } from "@/lib/onboardingContext";
import { Redirect } from "wouter";
import { toast } from "sonner";
import type { Client } from "@shared/schema";

type TagField =
  | "targetJobTitles"
  | "requiredSkills"
  | "niceToHaveSkills"
  | "excludeKeywords";

export default function MemberJobCriteriaPage() {
  const { currentUser } = useUser();
  const { hubUnlocked } = useOnboarding();
  const queryClient = useQueryClient();

  const [targetJobTitles, setTargetJobTitles] = useState<string[]>([]);
  const [requiredSkills, setRequiredSkills] = useState<string[]>([]);
  const [niceToHaveSkills, setNiceToHaveSkills] = useState<string[]>([]);
  const [excludeKeywords, setExcludeKeywords] = useState<string[]>([]);
  const [yearsOfExperience, setYearsOfExperience] = useState(0);
  const [minSalary, setMinSalary] = useState(0);
  const [seniorityLevels, setSeniorityLevels] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState("");
  const [activeTagField, setActiveTagField] = useState<TagField | null>(null);

  const { data: client, isLoading } = useQuery({
    queryKey: ["client", currentUser?.id],
    queryFn: () => fetchClient(currentUser!.id),
    enabled: !!currentUser?.id && hubUnlocked,
  });

  useEffect(() => {
    if (!client) return;
    setTargetJobTitles(client.target_job_titles || []);
    setRequiredSkills(client.required_skills || []);
    setNiceToHaveSkills(client.nice_to_have_skills || []);
    setExcludeKeywords(client.exclude_keywords || []);
    setYearsOfExperience(client.years_of_experience || 0);
    setMinSalary(client.min_salary || 0);
    setSeniorityLevels(client.seniority_levels || []);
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

  if (!hubUnlocked) {
    return <Redirect to="/" />;
  }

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

  const handleSave = () => {
    saveMutation.mutate({
      target_job_titles: targetJobTitles,
      required_skills: requiredSkills,
      nice_to_have_skills: niceToHaveSkills,
      exclude_keywords: excludeKeywords,
      years_of_experience: yearsOfExperience,
      min_salary: minSalary || undefined,
      seniority_levels: seniorityLevels,
      job_criteria_signoff: true,
    });
  };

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

  if (isLoading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Job Criteria</h1>
        <p className="text-muted-foreground mt-1">
          Define what roles you want so applications stay focused on the right
          opportunities.
        </p>
      </div>

      <Card className="bg-[#111] border-white/10">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg text-white">
            <Target className="w-5 h-5 text-primary" />
            Your search preferences
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {renderTagField(
            "Target job titles",
            "targetJobTitles",
            targetJobTitles,
            "e.g. Senior Product Manager",
            "bg-primary/20 text-primary border-primary/30",
          )}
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
              <Input
                type="number"
                min={0}
                step={5000}
                value={minSalary || ""}
                onChange={(e) =>
                  setMinSalary(parseInt(e.target.value, 10) || 0)
                }
                className="bg-white/5 border-white/10"
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-white">Seniority levels</Label>
              <div className="flex flex-wrap gap-2">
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
                      "cursor-pointer",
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
  );
}
