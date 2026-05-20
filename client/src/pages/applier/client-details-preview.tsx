import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Copy, Check, ChevronDown, User } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import type { Client } from "@shared/schema";

// ========================================
// MOCK DATA
// ========================================

interface WorkExperience {
  company: string;
  title: string;
  start_month: string;
  start_year: string;
  end_month: string;
  end_year: string;
  current: boolean;
  description: string;
}

interface Education {
  school: string;
  degree: string;
  field_of_study: string;
  graduation_year: string;
}

interface ClientDetails {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  street_address: string;
  street_address_2: string;
  city: string;
  state: string;
  zip_code: string;
  country: string;
  linkedin_url: string;
  salary_min: number;
  salary_max: number;
  years_of_experience: number;
  availability: string;
  hear_about_us: string;
  work_authorization: "Yes" | "No";
  needs_sponsorship: "Yes" | "No";
  willing_to_relocate: "Yes" | "No";
  eeo_race: string;
  eeo_gender: string;
  eeo_veteran: string;
  eeo_disability: string;
  work_experience: WorkExperience[];
  education: Education[];
}

const MOCK_CLIENT: ClientDetails = {
  first_name: "Dimas",
  last_name: "Gonzales",
  email: "dimas.gonzales@gmail.com",
  phone: "(555) 123-4567",
  street_address: "1234 Elm Street",
  street_address_2: "Apt 4B",
  city: "Austin",
  state: "TX",
  zip_code: "78701",
  country: "United States",
  linkedin_url: "https://linkedin.com/in/dimasgonzales",
  salary_min: 120000,
  salary_max: 150000,
  years_of_experience: 8,
  availability: "2 weeks notice",
  hear_about_us: "LinkedIn",
  work_authorization: "Yes",
  needs_sponsorship: "No",
  willing_to_relocate: "Yes",
  eeo_race: "Hispanic or Latino",
  eeo_gender: "Male",
  eeo_veteran: "Not a Protected Veteran",
  eeo_disability: "Decline to Self-Identify",
  work_experience: [
    {
      company: "TechCorp Inc.",
      title: "Senior Data Engineer",
      start_month: "January",
      start_year: "2021",
      end_month: "",
      end_year: "",
      current: true,
      description:
        "Led data pipeline architecture for cloud migration. Managed team of 4 engineers. Built medallion architecture on Databricks processing 5TB+ daily.",
    },
    {
      company: "DataFlow Solutions",
      title: "Data Engineer",
      start_month: "March",
      start_year: "2018",
      end_month: "December",
      end_year: "2020",
      current: false,
      description:
        "Designed and maintained ETL pipelines processing 2TB daily. Implemented data quality frameworks in Python and SQL. Reduced pipeline failures by 60%.",
    },
  ],
  education: [
    {
      school: "University of Texas at Austin",
      degree: "Bachelor of Science",
      field_of_study: "Computer Science",
      graduation_year: "2017",
    },
  ],
};

const EEO_OPTIONS = {
  race: [
    "White (Not Hispanic or Latino)",
    "Black or African American (Not Hispanic or Latino)",
    "Hispanic or Latino",
    "Asian (Not Hispanic or Latino)",
    "Native Hawaiian or Other Pacific Islander (Not Hispanic or Latino)",
    "American Indian or Alaska Native (Not Hispanic or Latino)",
    "Two or More Races (Not Hispanic or Latino)",
    "Decline to Self-Identify",
  ],
  gender: ["Man", "Woman", "Non-binary", "Decline to Self-Identify"],
  veteran: [
    "I am not a protected veteran",
    "I identify as one or more of the classifications of a protected veteran",
    "Decline to Self-Identify",
  ],
  disability: [
    "Yes, I have a disability (or previously had a disability)",
    "No, I do not have a disability",
    "Decline to Self-Identify",
  ],
};

// ========================================
// COPY CELL — ultra-compact clickable cell
// ========================================

export function C({
  l,
  v,
  className,
}: {
  l: string;
  v: string;
  className?: string;
}) {
  const [ok, setOk] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(v);
    toast.success(`Copied ${l}`);
    setOk(true);
    setTimeout(() => setOk(false), 1500);
  };
  return (
    <button
      onClick={copy}
      className={cn(
        "flex items-center justify-between px-2 py-1 rounded text-left",
        "hover:bg-white/10 group transition-colors",
        ok && "bg-green-500/10",
        className,
      )}
    >
      <div className="min-w-0 flex items-baseline gap-1.5">
        <span className="text-[10px] text-muted-foreground uppercase tracking-wide shrink-0">
          {l}
        </span>
        <span className="text-xs text-white truncate">{v}</span>
      </div>
      {ok ? (
        <Check className="w-3 h-3 text-green-500 shrink-0 ml-1" />
      ) : (
        <Copy className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 shrink-0 ml-1" />
      )}
    </button>
  );
}

// ========================================
// SECTION DIVIDER
// ========================================

export function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
        {label}
      </span>
      <div className="flex-1 h-px bg-white/10" />
    </div>
  );
}

// ========================================
// COLLAPSIBLE TOGGLE
// ========================================

export function Toggle({
  label,
  children,
  defaultOpen = false,
}: {
  label: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger className="flex items-center gap-2 w-full pt-1 group">
        <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-white transition-colors">
          {label}
        </span>
        <div className="flex-1 h-px bg-white/10" />
        <ChevronDown
          className={cn(
            "w-3 h-3 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

// ========================================
// EEO ROW — compact inline radio
// ========================================

export function EEORow({
  label,
  options,
  selected,
}: {
  label: string;
  options: string[];
  selected: string;
}) {
  return (
    <div className="py-1">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1">
        {label}
      </p>
      <RadioGroup value={selected} className="flex flex-wrap gap-x-3 gap-y-0.5">
        {options.map((opt) => (
          <div key={opt} className="flex items-center gap-1">
            <RadioGroupItem
              value={opt}
              id={`${label}-${opt}`}
              disabled
              className={cn(
                "h-3 w-3",
                opt === selected && "border-primary text-primary opacity-100",
              )}
            />
            <Label
              htmlFor={`${label}-${opt}`}
              className={cn(
                "text-[11px]",
                opt === selected
                  ? "text-white font-medium"
                  : "text-muted-foreground/60",
              )}
            >
              {opt}
            </Label>
          </div>
        ))}
      </RadioGroup>
    </div>
  );
}

// ========================================
// CLIENT DETAILS PANEL (real Client data)
// ========================================

const WORK_AUTH_OPTIONS = {
  authorized: ["Yes", "No"],
  sponsorship: ["Yes", "No"],
  relocate: ["Yes", "No"],
};

export function ClientDetailsPanel({ client }: { client: Client }) {
  return (
    <div className="space-y-1">
      {/* Job Criteria — target titles, remote, seniority, salary */}
      {(!!client.target_job_titles?.length ||
        !!client.seniority_levels?.length ||
        !!client.min_salary) && (
        <>
          <Divider label="Job Criteria" />
          {/* Target Job Titles */}
          {client.target_job_titles && client.target_job_titles.length > 0 && (
            <div className="py-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">
                Target Titles
              </p>
              <div className="flex flex-wrap gap-1.5">
                {client.target_job_titles.map((title, idx) => (
                  <Badge
                    key={idx}
                    variant="secondary"
                    className="bg-primary/20 text-primary border-primary/30 px-2 py-0.5 text-xs"
                  >
                    {title}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {/* Remote Only */}
          <div className="flex flex-wrap items-center gap-1.5 py-1">
            <Badge className="bg-red-500/20 text-red-400 border border-red-500/30 text-[10px] px-1.5 py-0.5">
              Remote Only
            </Badge>
          </div>
          {/* Target Level */}
          {client.seniority_levels && client.seniority_levels.length > 0 && (
            <div className="py-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">
                Target Level
              </p>
              <div className="flex flex-wrap gap-1.5">
                {client.seniority_levels.map((level, idx) => (
                  <Badge
                    key={idx}
                    variant="outline"
                    className="bg-white/5 text-white border-white/20 text-[10px] px-1.5 py-0.5"
                  >
                    {level}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {/* Target Salary */}
          {client.min_salary && (
            <div className="py-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-wide mb-1.5">
                Target Salary
              </p>
              <Badge
                variant="outline"
                className="bg-white/5 text-white border-white/20 text-[10px] px-1.5 py-0.5"
              >
                ${client.min_salary.toLocaleString()}+ min
              </Badge>
            </div>
          )}
        </>
      )}

      {/* Name + contact fields */}
      <div className="grid grid-cols-2 gap-x-1">
        <C l="First" v={client.first_name} />
        <C l="Last" v={client.last_name} />
        {client.middle_name && <C l="Middle" v={client.middle_name} />}
        <C l="Email" v={client.email} />
        <C
          l="Phone"
          v={client.phone?.trim() || "—"}
        />
        {client.pronouns && <C l="Pronouns" v={client.pronouns} />}
        {client.date_of_birth && <C l="DOB" v={client.date_of_birth} />}
        {client.linkedin_url && (
          <C l="LinkedIn" v={client.linkedin_url} className="col-span-2" />
        )}
      </div>

      {/* Address + Phone */}
      <Divider label="Address" />
      <div className="grid grid-cols-4 gap-x-1">
        {client.street_address && (
          <C l="Street" v={client.street_address} className="col-span-2" />
        )}
        {client.street_address_2 && (
          <C l="Line 2" v={client.street_address_2} className="col-span-2" />
        )}
        {client.city && <C l="City" v={client.city} />}
        {client.state && <C l="State" v={client.state} />}
        {client.zip_code && <C l="Zip" v={client.zip_code} />}
        {client.country && <C l="Country" v={client.country} />}
      </div>

      {/* Gmail credentials */}
      {(client.client_gmail || client.client_gmail_password) && (
        <>
          <Divider label="Gmail" />
          <div className="grid grid-cols-2 gap-x-1">
            {client.client_gmail && <C l="Gmail" v={client.client_gmail} />}
            {client.client_gmail_password && (
              <C l="Password" v={client.client_gmail_password} />
            )}
          </div>
        </>
      )}

      {/* Work Authorization — always open, radio buttons */}
      <Divider label="Work Authorization" />
      <div className="space-y-0.5">
        {client.work_authorization && (
          <EEORow
            label="Authorized to Work"
            options={WORK_AUTH_OPTIONS.authorized}
            selected={client.work_authorization}
          />
        )}
        {client.needs_sponsorship && (
          <EEORow
            label="Needs Sponsorship"
            options={WORK_AUTH_OPTIONS.sponsorship}
            selected={client.needs_sponsorship}
          />
        )}
        {client.willing_to_relocate && (
          <EEORow
            label="Willing to Relocate"
            options={WORK_AUTH_OPTIONS.relocate}
            selected={client.willing_to_relocate}
          />
        )}
      </div>

      {/* EEO — always open */}
      <Divider label="EEO" />
      <div className="space-y-0.5">
        {client.race_ethnicity && (
          <EEORow
            label="Race / Ethnicity"
            options={EEO_OPTIONS.race}
            selected={client.race_ethnicity}
          />
        )}
        {client.gender_identity && (
          <EEORow
            label="Gender"
            options={EEO_OPTIONS.gender}
            selected={client.gender_identity}
          />
        )}
        {client.sexual_orientation && (
          <C l="Sexual Orientation" v={client.sexual_orientation} />
        )}
        {client.transgender && <C l="Transgender" v={client.transgender} />}
        {client.veteran_status && (
          <EEORow
            label="Veteran"
            options={EEO_OPTIONS.veteran}
            selected={client.veteran_status}
          />
        )}
        {client.disability_status && (
          <EEORow
            label="Disability"
            options={EEO_OPTIONS.disability}
            selected={client.disability_status}
          />
        )}
      </div>
    </div>
  );
}

// ========================================
// MOCK CLIENT DETAILS PANEL (for preview page)
// ========================================

function MockClientDetailsPanel({ client }: { client: ClientDetails }) {
  return (
    <div className="space-y-1">
      {/* Name + Contact */}
      <div className="grid grid-cols-2 gap-x-1">
        <C l="First" v={client.first_name} />
        <C l="Last" v={client.last_name} />
        <C l="Email" v={client.email} />
        <C l="Phone" v={client.phone} />
      </div>

      <Divider label="Address" />
      <div className="grid grid-cols-4 gap-x-1">
        <C l="Street" v={client.street_address} className="col-span-2" />
        {client.street_address_2 ? (
          <C l="Line 2" v={client.street_address_2} className="col-span-2" />
        ) : (
          <div className="col-span-2" />
        )}
        <C l="City" v={client.city} />
        <C l="State" v={client.state} />
        <C l="Zip" v={client.zip_code} />
        <C l="Country" v={client.country} />
      </div>

      <Divider label="Professional" />
      <div className="grid grid-cols-3 gap-x-1">
        <C l="LinkedIn" v={client.linkedin_url} className="col-span-3" />
        <C
          l="Salary"
          v={`$${client.salary_min.toLocaleString()}-$${client.salary_max.toLocaleString()}`}
        />
        <C l="Exp" v={`${client.years_of_experience} yrs`} />
        <C l="Available" v={client.availability} />
        <C l="Source" v={client.hear_about_us} />
        <C l="Auth" v={client.work_authorization} />
        <C l="Sponsor" v={client.needs_sponsorship} />
      </div>

      {/* EEO — collapsible */}
      <Toggle label="EEO">
        <div className="space-y-0.5 pt-1">
          <EEORow
            label="Race / Ethnicity"
            options={EEO_OPTIONS.race}
            selected={client.eeo_race}
          />
          <EEORow
            label="Gender"
            options={EEO_OPTIONS.gender}
            selected={client.eeo_gender}
          />
          <EEORow
            label="Veteran"
            options={EEO_OPTIONS.veteran}
            selected={client.eeo_veteran}
          />
          <EEORow
            label="Disability"
            options={EEO_OPTIONS.disability}
            selected={client.eeo_disability}
          />
        </div>
      </Toggle>

      {/* Workday — collapsible */}
      <Toggle label="Workday">
        <div className="space-y-2 pt-1">
          {client.work_experience.map((exp, i) => (
            <div key={i}>
              {client.work_experience.length > 1 && (
                <p className="text-[10px] text-muted-foreground mb-0.5">
                  Position {i + 1}
                </p>
              )}
              <div className="rounded bg-white/[0.03] border border-white/5 p-1">
                <div className="grid grid-cols-3 gap-x-1">
                  <C l="Company" v={exp.company} />
                  <C l="Title" v={exp.title} />
                  <C l="Start" v={`${exp.start_month} ${exp.start_year}`} />
                  {exp.current ? (
                    <div className="px-2 py-1 text-[10px] text-muted-foreground">
                      End: <span className="text-white text-xs">Current</span>
                    </div>
                  ) : (
                    <C l="End" v={`${exp.end_month} ${exp.end_year}`} />
                  )}
                  <C l="Desc" v={exp.description} className="col-span-3" />
                </div>
              </div>
            </div>
          ))}

          <p className="text-[10px] text-muted-foreground uppercase tracking-wide pt-1">
            Education
          </p>
          {client.education.map((edu, i) => (
            <div
              key={i}
              className="rounded bg-white/[0.03] border border-white/5 p-1"
            >
              <div className="grid grid-cols-2 gap-x-1">
                <C l="School" v={edu.school} className="col-span-2" />
                <C l="Degree" v={edu.degree} />
                <C l="Field" v={edu.field_of_study} />
                <C l="Year" v={edu.graduation_year} />
              </div>
            </div>
          ))}
        </div>
      </Toggle>
    </div>
  );
}

// ========================================
// PAGE — simulates the filter dialog
// ========================================

export default function ClientDetailsPreviewPage() {
  const [open, setOpen] = useState(true);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Client Details Preview
        </h1>
        <p className="text-muted-foreground text-sm">
          Simulating how this looks inside the filter popup
        </p>
        <button
          onClick={() => setOpen(true)}
          className="mt-4 px-4 py-2 bg-primary text-white rounded-md text-sm"
        >
          Open Dialog
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <User className="w-5 h-5 text-[#0077B5]" />
              Client Details
            </DialogTitle>
          </DialogHeader>

          <div className="flex items-center gap-2 px-2 py-1.5 rounded bg-white/5 border border-white/10 w-fit text-sm">
            <span className="text-muted-foreground">Client:</span>
            <span className="text-white font-medium">
              {MOCK_CLIENT.first_name} {MOCK_CLIENT.last_name}
            </span>
          </div>

          <MockClientDetailsPanel client={MOCK_CLIENT} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
