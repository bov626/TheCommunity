/** Mock Indeed listings for the applications tour. */
export const TOUR_INDEED_JOBS = [
  {
    title: "Test",
    company: "Icle co.",
    location: "San Francisco, CA",
    salary: "$700,000 - $750,000",
    posted: "2 days ago",
    description: `Test Role - Icle co.

Icle co. is hiring a Test professional for a high-impact role.

Responsibilities:
• Run tests across our entire product surface
• Document results with extreme precision
• Partner with engineering on quality gates

Requirements:
• Experience in software quality
• Comfort with ambiguous requirements
• Strong communication skills

Salary: $700,000 - $750,000/year
Location: San Francisco, CA`,
  },
  {
    title: "Head Dreamer",
    company: "Hooli",
    location: "Palo Alto, CA",
    salary: "Competitive + equity (probably)",
    posted: "1 day ago",
    description: `Head Dreamer - Hooli

Hooli is looking for a Head Dreamer to own our company-wide vision pipeline and bring napkin sketches to life at scale.

About the Role:
You will report into the innovation org and partner with every team that has ever used the word "disrupt." This is a high-impact role for someone who thinks different(ly).

What You'll Do:
• Dream big, then dream bigger in retro
• Lead cross-functional synergy sessions before lunch
• Translate Gavin-adjacent vision into slide decks
• Maintain our enterprise-grade TPS initiative tracker
• Present bold ideas that may or may not ship

Requirements:
• Demonstrated experience dreaming in production
• Comfortable with hourly pivots and weekly all-hands
• Strong PowerShell and whiteboard skills
• Must thrive in open-floor plans with meditation pods
• No one may ask what Hooli actually builds

Benefits:
• On-site in Palo Alto (shuttle from SF optional)
• Unlimited kombucha
• Competitive compensation (terms flexible)
• Exposure to legendary Silicon Valley chaos`,
  },
  {
    title: "Test",
    company: "Osterone Inc.",
    location: "New York, NY",
    salary: "$10m - $12m",
    posted: "3 days ago",
    description: `Test Role - Osterone Inc.

Osterone Inc. seeks a Test lead for our flagship initiative.

Responsibilities:
• Own end-to-end test strategy
• Coordinate with stakeholders globally
• Ship reliable releases on aggressive timelines

Requirements:
• Senior experience in quality engineering
• Executive communication skills
• Bias for action

Salary: $10m - $12m/year
Location: New York, NY`,
  },
] as const;

/** Tour uses the Hooli Head Dreamer listing (1-based index 2 → #indeed-job-2). */
export const TOUR_INDEED_JOB_INDEX = 1;

export const TOUR_HOOLI_JOB_URL =
  "https://en.wikipedia.org/wiki/Silicon_Valley_(TV_series)";
