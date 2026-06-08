/**
 * ATS-aligned requirement analysis for resume tailoring.
 *
 * Real ATS systems parse structured sections, weight required vs preferred
 * qualifications, and match semantically — they do not reward stuffing every
 * dictionary keyword that appears anywhere in a JD.
 */

/** Known tools/skills — used only when they appear in requirement context. */
export const TECHNICAL_KEYWORDS = [
  "python",
  "java",
  "scala",
  "javascript",
  "typescript",
  "c#",
  "c++",
  "go",
  "rust",
  "ruby",
  "php",
  "apex",
  "sql",
  "plsql",
  "tsql",
  "spark",
  "pyspark",
  "kafka",
  "airflow",
  "dbt",
  "flink",
  "nifi",
  "hadoop",
  "hive",
  "presto",
  "trino",
  "snowflake",
  "databricks",
  "redshift",
  "bigquery",
  "synapse",
  "data lake",
  "lakehouse",
  "delta lake",
  "iceberg",
  "etl",
  "elt",
  "data pipeline",
  "data warehouse",
  "data modeling",
  "dimensional modeling",
  "star schema",
  "postgres",
  "postgresql",
  "mysql",
  "mongodb",
  "redis",
  "oracle",
  "sql server",
  "dynamodb",
  "cosmos db",
  "cassandra",
  "aws",
  "azure",
  "gcp",
  "google cloud",
  "ec2",
  "s3",
  "lambda",
  "glue",
  "athena",
  "emr",
  "kinesis",
  "azure data factory",
  "adf",
  "adls",
  "onelake",
  "purview",
  "azure devops",
  "docker",
  "kubernetes",
  "terraform",
  "ansible",
  "jenkins",
  "gitlab",
  "github actions",
  "ci/cd",
  "cicd",
  "git",
  "version control",
  "automated testing",
  "infrastructure as code",
  "salesforce",
  "lwc",
  "lightning web components",
  "visualforce",
  "soql",
  "sosl",
  "service cloud",
  "sales cloud",
  "experience cloud",
  "marketing cloud",
  "data cloud",
  "platform events",
  "flow",
  "process builder",
  "salesforce cli",
  "rest",
  "rest api",
  "soap",
  "api",
  "graphql",
  "webhook",
  "mulesoft",
  "workato",
  "boomi",
  "informatica",
  "integration",
  "middleware",
  "esb",
  "message queue",
  "rabbitmq",
  "activemq",
  "power bi",
  "tableau",
  "looker",
  "metabase",
  "qlik",
  "domo",
  "plm",
  "qms",
  "cad",
  "erp",
  "mes",
  "bom",
  "bill of materials",
  "manufacturing",
  "medical device",
  "electrical distribution",
  "commercial construction",
  "construction",
  "project management",
  "microsoft project",
  "microsoft word",
  "microsoft excel",
  "microsoft outlook",
  "microsoft powerpoint",
  "sap",
  "netsuite",
  "oracle erp",
  "workday",
  "servicenow",
  "marketo",
  "hl7",
  "fhir",
  "epic",
  "cerner",
  "ehr",
  "emr",
  "hipaa",
  "agile",
  "scrum",
  "jira",
  "confluence",
  "microservices",
  "distributed systems",
  "machine learning",
  "ml",
  "ai",
  "data governance",
  "data quality",
  "data lineage",
  "metadata",
  "pmp",
  "six sigma",
  "lean",
  "hubspot",
  "order management",
];

export type RequirementLevel = "required" | "preferred" | "contextual";

export type MatchStatus = "exact" | "adjacent" | "gap";

export type GapToConsider = {
  term: string;
  level: RequirementLevel;
  rationale: string;
};

export type TerminologySwap = {
  jd_phrase: string;
  resume_phrase: string;
  reason: string;
};

export type AtsAlignmentResult = {
  /** Weighted requirement alignment (required + preferred only). */
  alignment_score: number;
  /** Alias for API/UI backward compatibility. */
  coverage_percent: number;
  total_requirements: number;
  matched_requirements: number;
  missing_keywords: string[];
  matched: string[];
  gaps_to_consider: GapToConsider[];
  terminology_swaps: TerminologySwap[];
  already_strong: string[];
};

export type KeywordCoverageResult = {
  coverage_percent: number;
  total_jd_keywords: number;
  matched_keywords: number;
  missing_keywords: string[];
  matched: string[];
};

const REQUIREMENT_HEADERS =
  /^(qualifications|requirements|what you('ll| will) bring|what we('re| are) looking for|minimum qualifications|required qualifications|basic qualifications|must[- ]have|skills required|you have|you are|what we need|preferred qualifications|nice to have|bonus points|ideal candidate)/i;

const PREFERRED_HEADERS =
  /^(preferred|nice to have|bonus|plus if you|desired)/i;

const REQUIREMENT_SIGNALS =
  /\b(required|must have|need to have|proficiency in|experience with|strong knowledge of|familiarity with|minimum of|at least \d+ years|ability to)\b/i;

const BOILERPLATE =
  /\b(equal opportunity|affirmative action|eoe|eeo|disability|veteran|benefits package|401\(k\)|health insurance|dental|vision|paid time off|we offer|our company|about us|who we are)\b/i;

/** Same-category tools — ATS often treats these as equivalent. */
const TRANSFERABLE_GROUPS: string[][] = [
  ["aws", "azure", "gcp", "google cloud"],
  ["snowflake", "bigquery", "redshift", "databricks", "synapse"],
  ["tableau", "power bi", "looker", "qlik", "domo", "metabase"],
  ["jira", "asana", "monday", "confluence"],
  ["salesforce", "hubspot", "marketo"],
  ["agile", "scrum"],
  ["etl", "elt", "data pipeline"],
  ["postgres", "postgresql", "mysql", "sql server", "oracle"],
  ["project management", "program management", "program manager", "project manager"],
  ["stakeholder communication", "stakeholder management", "stakeholder alignment"],
  ["microsoft excel", "microsoft word", "microsoft powerpoint", "microsoft outlook"],
  ["servicenow", "workday", "sap", "netsuite", "oracle erp"],
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function termRegex(term: string): RegExp {
  return new RegExp(`\\b${escapeRegex(term)}\\b`, "i");
}

function normalizeTerm(term: string): string {
  return term.toLowerCase().trim().replace(/\s+/g, " ");
}

function containsTerm(text: string, term: string): boolean {
  return termRegex(term).test(text);
}

function findTransferableMatch(
  jdTerm: string,
  resumeText: string,
): { status: "exact" | "adjacent"; resumePhrase?: string } | null {
  const jdLower = normalizeTerm(jdTerm);
  if (containsTerm(resumeText, jdLower)) {
    return { status: "exact" };
  }

  for (const group of TRANSFERABLE_GROUPS) {
    const jdInGroup =
      group.some((g) => g === jdLower || containsTerm(jdLower, g)) ||
      group.some((g) => containsTerm(jdLower, g));
    if (!jdInGroup) continue;
    for (const sibling of group) {
      if (containsTerm(resumeText, sibling)) {
        return { status: "adjacent", resumePhrase: sibling };
      }
    }
  }

  return null;
}

function isBoilerplateLine(line: string): boolean {
  return BOILERPLATE.test(line);
}

function classifySectionHeader(line: string): RequirementLevel | null {
  const trimmed = line.trim();
  if (PREFERRED_HEADERS.test(trimmed)) return "preferred";
  if (REQUIREMENT_HEADERS.test(trimmed)) return "required";
  return null;
}

const PREFERRED_SIGNALS =
  /\b(preferred|nice to have|bonus|plus if you|desired|a plus)\b/i;

function extractSkillPhrasesFromLine(line: string): string[] {
  const phrases: string[] = [];
  const cleaned = line.replace(/^[-•*]\s+/, "").trim();

  const afterPatterns = [
    /(?:proficiency in|experience with|knowledge of|familiarity with|expertise in)\s+(.+)/i,
    /(?:strong|excellent)\s+(.+?)(?:\s+skills?)?$/i,
    /\d+\+?\s*years?\s+(?:of\s+)?(.+?)\s+experience/i,
  ];
  for (const pattern of afterPatterns) {
    const match = cleaned.match(pattern);
    if (match?.[1]) {
      for (const part of match[1].split(/[,;/]|\band\b|\//i)) {
        const p = cleanRequirementPhrase(part);
        if (p) phrases.push(p);
      }
    }
  }

  if (phrases.length === 0) {
    for (const part of cleaned.split(/[,;/]|\band\b|\//i)) {
      const p = cleanRequirementPhrase(part);
      if (p) phrases.push(p);
    }
  }

  return phrases;
}

function lineRequirementLevel(
  line: string,
  sectionLevel: RequirementLevel,
): RequirementLevel {
  if (PREFERRED_SIGNALS.test(line)) return "preferred";
  if (REQUIREMENT_SIGNALS.test(line) && !PREFERRED_SIGNALS.test(line)) {
    return sectionLevel === "preferred" ? "preferred" : "required";
  }
  return sectionLevel;
}

function cleanRequirementPhrase(raw: string): string | null {
  let phrase = raw
    .replace(/^[\d.)]+\s*/, "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\b(or|and|including|such as|e\.g\.|etc\.)\b.*$/i, "")
    .trim();

  phrase = phrase.replace(/\s+for\s+\w+(\s+\w+)?$/i, "").trim();
  if (phrase.length < 2 || phrase.length > 80) return null;
  if (BOILERPLATE.test(phrase)) return null;
  if (/^\d+\+?\s*years?/i.test(phrase)) return null;
  if (/^(bachelor|master|phd|degree|mba)/i.test(phrase)) return null;
  if (/^(strong|excellent)\s+/i.test(phrase)) return null;
  if (/certification$/i.test(phrase) && phrase.length > 25) return null;

  return phrase;
}

function extractRequirementsFromJd(
  jdText: string,
  memberSkills?: {
    required_skills?: string[] | null;
    nice_to_have_skills?: string[] | null;
  },
): Map<string, RequirementLevel> {
  const requirements = new Map<string, RequirementLevel>();
  const lines = jdText.split(/\r?\n/);
  let currentLevel: RequirementLevel = "contextual";

  const addTerm = (raw: string, level: RequirementLevel) => {
    const cleaned = cleanRequirementPhrase(raw);
    if (!cleaned) return;
    const key = normalizeTerm(cleaned);
    const existing = requirements.get(key);
    if (!existing || levelRank(level) > levelRank(existing)) {
      requirements.set(key, level);
    }
    for (const [existingKey, existingLevel] of [...requirements.entries()]) {
      if (existingKey === key) continue;
      const subsumed =
        (existingKey.includes(key) || key.includes(existingKey)) &&
        Math.abs(existingKey.length - key.length) > 3;
      if (!subsumed) continue;
      const keepKey = existingKey.length <= key.length ? existingKey : key;
      const dropKey = keepKey === existingKey ? key : existingKey;
      const keepLevel = requirements.get(keepKey) ?? level;
      const dropLevel = requirements.get(dropKey) ?? existingLevel;
      requirements.set(
        keepKey,
        levelRank(keepLevel) >= levelRank(dropLevel) ? keepLevel : dropLevel,
      );
      requirements.delete(dropKey);
    }
  };

  const addFromLine = (line: string, sectionLevel: RequirementLevel) => {
    const level = lineRequirementLevel(line, sectionLevel);
    for (const phrase of extractSkillPhrasesFromLine(line)) {
      addTerm(phrase, level);
    }
    const lineLower = line.toLowerCase();
    for (const keyword of TECHNICAL_KEYWORDS) {
      if (containsTerm(lineLower, keyword)) addTerm(keyword, level);
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || isBoilerplateLine(trimmed)) continue;

    const headerLevel = classifySectionHeader(trimmed);
    if (headerLevel) {
      currentLevel = headerLevel;
      continue;
    }

    if (/^[-•*]\s+/.test(trimmed) || REQUIREMENT_SIGNALS.test(trimmed)) {
      addFromLine(trimmed, currentLevel);
    }
  }

  const jdLower = jdText.toLowerCase();
  for (const skill of memberSkills?.required_skills ?? []) {
    const s = normalizeTerm(skill);
    if (s && containsTerm(jdLower, s)) addTerm(skill, "required");
  }
  for (const skill of memberSkills?.nice_to_have_skills ?? []) {
    const s = normalizeTerm(skill);
    if (s && containsTerm(jdLower, s)) {
      const existing = requirements.get(s);
      if (!existing) addTerm(skill, "preferred");
    }
  }

  return requirements;
}

function levelRank(level: RequirementLevel): number {
  switch (level) {
    case "required":
      return 3;
    case "preferred":
      return 2;
    case "contextual":
      return 1;
  }
}

function levelWeight(level: RequirementLevel): number {
  switch (level) {
    case "required":
      return 3;
    case "preferred":
      return 1.5;
    case "contextual":
      return 0.75;
  }
}

function findTerminologySwaps(
  requirements: Map<string, RequirementLevel>,
  resumeText: string,
): TerminologySwap[] {
  const swaps: TerminologySwap[] = [];
  const resumeLower = resumeText.toLowerCase();

  for (const [term, level] of requirements) {
    if (level === "contextual") continue;
    const match = findTransferableMatch(term, resumeLower);
    if (match?.status === "adjacent" && match.resumePhrase) {
      swaps.push({
        jd_phrase: term,
        resume_phrase: match.resumePhrase,
        reason: `JD uses "${term}"; resume already shows "${match.resumePhrase}" — mirror JD wording once if accurate.`,
      });
    }
  }

  return swaps.slice(0, 4);
}

function gapRationale(
  term: string,
  level: RequirementLevel,
  memberSkills?: {
    required_skills?: string[] | null;
    nice_to_have_skills?: string[] | null;
  },
): string | null {
  const t = normalizeTerm(term);
  const required = (memberSkills?.required_skills ?? []).map(normalizeTerm);
  const nice = (memberSkills?.nice_to_have_skills ?? []).map(normalizeTerm);

  if (required.some((s) => s === t || containsTerm(s, t) || containsTerm(t, s))) {
    return "Listed in your job criteria as a core skill.";
  }
  if (nice.some((s) => s === t || containsTerm(s, t) || containsTerm(t, s))) {
    return "In your nice-to-have skills — add only if you can defend it.";
  }
  if (level === "required") {
    return "Explicit required qualification in the JD.";
  }
  if (level === "preferred") {
    return "Preferred qualification — consider only if transferable from your experience.";
  }
  return null;
}

export function analyzeAtsAlignment(
  jdText: string,
  resumeText: string,
  memberSkills?: {
    required_skills?: string[] | null;
    nice_to_have_skills?: string[] | null;
  },
): AtsAlignmentResult {
  const requirements = extractRequirementsFromJd(jdText, memberSkills);
  const resumeLower = resumeText.toLowerCase();

  let totalWeight = 0;
  let matchedWeight = 0;
  const matched: string[] = [];
  const gaps: Array<GapToConsider & { weight: number }> = [];
  const alreadyStrong: string[] = [];

  for (const [term, level] of requirements) {
    const weight = levelWeight(level);
    if (level !== "contextual") totalWeight += weight;

    const match = findTransferableMatch(term, resumeLower);
    if (match?.status === "exact") {
      if (level !== "contextual") matchedWeight += weight;
      matched.push(term);
      if (level === "required" || level === "preferred") {
        alreadyStrong.push(term);
      }
    } else if (match?.status === "adjacent") {
      if (level !== "contextual") matchedWeight += weight * 0.85;
      matched.push(term);
      alreadyStrong.push(`${term} (via ${match.resumePhrase})`);
    } else {
      const rationale = gapRationale(term, level, memberSkills);
      if (rationale && level !== "contextual") {
        gaps.push({ term, level, rationale, weight });
      }
    }
  }

  gaps.sort((a, b) => b.weight - a.weight);
  const gapsToConsider = gaps.slice(0, 4).map(({ term, level, rationale }) => ({
    term,
    level,
    rationale,
  }));

  const terminologySwaps = findTerminologySwaps(requirements, resumeText);

  const alignmentScore =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 100;

  return {
    alignment_score: alignmentScore,
    coverage_percent: alignmentScore,
    total_requirements: [...requirements.values()].filter(
      (l) => l !== "contextual",
    ).length,
    matched_requirements: matched.length,
    missing_keywords: gapsToConsider.map((g) => g.term),
    matched,
    gaps_to_consider: gapsToConsider,
    terminology_swaps: terminologySwaps,
    already_strong: alreadyStrong.slice(0, 8),
  };
}

/** @deprecated Use analyzeAtsAlignment — kept for callers expecting the old shape. */
export function calculateKeywordCoverage(
  jdText: string,
  resumeText: string,
  memberSkills?: {
    required_skills?: string[] | null;
    nice_to_have_skills?: string[] | null;
  },
): KeywordCoverageResult {
  const analysis = analyzeAtsAlignment(jdText, resumeText, memberSkills);
  return {
    coverage_percent: analysis.coverage_percent,
    total_jd_keywords: analysis.total_requirements,
    matched_keywords: analysis.matched_requirements,
    missing_keywords: analysis.missing_keywords,
    matched: analysis.matched,
  };
}
