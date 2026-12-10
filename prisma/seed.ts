import "dotenv/config";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { JobStatus, PrismaClient } from "../src/generated/prisma/client";
import type { ChecklistItem } from "../src/lib/scoring";
import { computeResult } from "../src/lib/scoring";

const force = process.argv.includes("--force");

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://unset:unset@localhost:5432/unset";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.now();

function daysAgo(days: number, hour = 9): Date {
  const d = new Date(NOW - days * DAY);
  d.setHours(hour, 0, 0, 0);
  return d;
}

function min(a: Date, b: Date): Date {
  return a.getTime() < b.getTime() ? a : b;
}

const STOP = new Set([
  "the", "and", "for", "with", "you", "your", "our", "their", "have", "has",
  "are", "will", "years", "year", "experience", "strong", "plus", "role",
  "work", "working", "team", "teams", "ability", "skills", "this", "that",
  "about", "into", "from", "who", "what", "how", "new", "other", "all",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
}

type SeedResume = { trackName: string; keywords: string[]; resumeText: string };

function resumeBag(resume: SeedResume): Set<string> {
  return new Set([
    ...tokenize(resume.trackName),
    ...tokenize(resume.resumeText),
    ...resume.keywords.flatMap((k) => tokenize(k)),
  ]);
}

type Requirement = { text: string; must: boolean };

function matchRequirement(
  requirement: string,
  bag: Set<string>,
  metAt: number,
  partialAt: number,
): { status: ChecklistItem["status"]; evidence: string } {
  const tokens = tokenize(requirement);
  const hits = tokens.filter((t) => bag.has(t));
  const ratio = tokens.length === 0 ? 0 : hits.length / tokens.length;
  const status: ChecklistItem["status"] =
    ratio >= metAt ? "MET" : ratio >= partialAt ? "PARTIAL" : "MISSING";
  return { status, evidence: hits.slice(0, 4).join(", ") };
}

function buildChecklist(
  requirements: Requirement[],
  bag: Set<string>,
  metAt: number,
  partialAt: number,
): ChecklistItem[] {
  return requirements.map((r) => {
    const { status, evidence } = matchRequirement(r.text, bag, metAt, partialAt);
    return {
      requirement: r.text,
      importance: r.must ? "MUST_HAVE" : "NICE_TO_HAVE",
      status,
      evidence,
    } satisfies ChecklistItem;
  });
}

function buildNarratives(checklist: ChecklistItem[]) {
  const strengths = checklist
    .filter((i) => i.status === "MET")
    .slice(0, 4)
    .map((i) => `${i.requirement} — matched on: ${i.evidence}`);
  const gaps = checklist
    .filter((i) => i.status !== "MET")
    .slice(0, 4)
    .map((i) => `${i.status === "PARTIAL" ? "Partially shown" : "No evidence"}: ${i.requirement}`);
  const fixes = checklist
    .filter((i) => i.status !== "MET")
    .slice(0, 3)
    .map((i) =>
      i.status === "PARTIAL"
        ? `Strengthen "${i.requirement}" with a concrete example or metric.`
        : `If you have any exposure to "${i.requirement}", add it explicitly; otherwise be ready to address it head-on.`,
    );
  return { strengths, gaps, fixes };
}

type SeedJob = {
  company: string;
  industry: string;
  companyLocation: string;
  roleTitle: string;
  location: string;
  status: JobStatus;
  addedDaysAgo: number;
  summary: string;
  notes?: string;
  secondRun?: boolean;
  requirements: Requirement[];
};

const R = (text: string, must = true): Requirement => ({ text, must });

const JOBS: SeedJob[] = [
  {
    company: "Google",
    industry: "Internet & technology",
    companyLocation: "Mountain View, CA",
    roleTitle: "Data Analyst, People Analytics",
    location: "Mountain View, CA (hybrid)",
    status: JobStatus.INTERVIEW,
    addedDaysAgo: 21,
    summary: "Analyze workforce data (attrition, hiring, performance) and build dashboards for HR leadership.",
    secondRun: true,
    notes: "Recruiter call went well. Panel interview scheduled.",
    requirements: [
      R("3+ years of SQL experience with large datasets"),
      R("Advanced Python for data analysis"),
      R("Tableau or Looker dashboard development"),
      R("Statistical analysis and hypothesis testing"),
      R("A/B testing experience"),
      R("Master's degree in statistics, economics, or a related field", false),
      R("Experience with people analytics or HR data", false),
    ],
  },
  {
    company: "Salesforce",
    industry: "Cloud software",
    companyLocation: "San Francisco, CA",
    roleTitle: "Business Analyst, Revenue Cloud",
    location: "San Francisco, CA (hybrid)",
    status: JobStatus.APPLIED,
    addedDaysAgo: 18,
    summary: "Gather requirements from go-to-market teams and translate them into user stories for the Revenue Cloud product suite.",
    requirements: [
      R("5+ years as a business analyst on software delivery teams"),
      R("Writing user stories and acceptance criteria in Agile/Scrum"),
      R("Process mapping and requirements gathering workshops"),
      R("Stakeholder management across sales, product, and engineering"),
      R("SQL for reporting and validation"),
      R("Experience with Jira and Confluence"),
      R("Salesforce platform or CPQ experience", false),
    ],
  },
  {
    company: "Netflix",
    industry: "Streaming entertainment",
    companyLocation: "Los Gatos, CA",
    roleTitle: "Data Analyst, Content Insights",
    location: "Los Gatos, CA (hybrid)",
    status: JobStatus.APPLIED,
    addedDaysAgo: 16,
    summary: "Analyze viewership and engagement data to guide content acquisition and marketing decisions.",
    secondRun: true,
    requirements: [
      R("Expert SQL skills, including window functions and CTEs"),
      R("Python or R for statistical analysis"),
      R("4+ years of experience in data analytics"),
      R("Communicating insights to executive stakeholders"),
      R("Experience with experimentation and A/B testing"),
      R("BigQuery or other cloud data warehouse experience", false),
      R("Passion for film and television", false),
    ],
  },
  {
    company: "Airbnb",
    industry: "Travel & hospitality",
    companyLocation: "San Francisco, CA",
    roleTitle: "Business Analyst, Trust & Safety",
    location: "San Francisco, CA",
    status: JobStatus.READY_TO_APPLY,
    addedDaysAgo: 13,
    summary: "Analyze fraud and abuse patterns and define metrics that protect hosts and guests.",
    notes: "Tailor resume toward risk/trust work before applying.",
    requirements: [
      R("SQL proficiency for ad-hoc analysis"),
      R("3+ years in business analysis, analytics, or operations research"),
      R("Defining and tracking KPIs"),
      R("Cross-functional stakeholder management"),
      R("Experience with fraud, trust, or risk domains", false),
      R("Python or R for analysis", false),
    ],
  },
  {
    company: "Stripe",
    industry: "Financial infrastructure",
    companyLocation: "South San Francisco, CA",
    roleTitle: "Product Analyst, Billing",
    location: "South San Francisco, CA",
    status: JobStatus.SAVED,
    addedDaysAgo: 11,
    summary: "Analyze billing product usage and revenue metrics to shape pricing and packaging decisions.",
    requirements: [
      R("Expert-level SQL"),
      R("Experience designing and analyzing A/B tests"),
      R("Funnel and retention analysis"),
      R("Python for data manipulation"),
      R("3+ years in product analytics or a similar role"),
      R("Experience in payments or billing systems", false),
      R("Familiarity with Amplitude or Mixpanel", false),
    ],
  },
  {
    company: "Shopify",
    industry: "E-commerce platform",
    companyLocation: "Remote (US/Canada)",
    roleTitle: "Data Analyst, Growth",
    location: "Remote",
    status: JobStatus.READY_TO_APPLY,
    addedDaysAgo: 9,
    summary: "Analyze merchant growth funnels and run experiments across the signup and onboarding journey.",
    requirements: [
      R("Advanced SQL and spreadsheet modeling"),
      R("A/B testing and experiment analysis"),
      R("Dashboard development in Tableau, Looker, or Metabase"),
      R("Statistics: significance testing, regression"),
      R("Python for analysis and automation"),
      R("E-commerce or subscription business experience", false),
      R("dbt or modern ETL pipeline experience", false),
    ],
  },
  {
    company: "Spotify",
    industry: "Music streaming",
    companyLocation: "New York, NY",
    roleTitle: "Product Analyst, Personalization",
    location: "New York, NY (hybrid)",
    status: JobStatus.SAVED,
    addedDaysAgo: 7,
    summary: "Evaluate recommendation quality with offline metrics and online experiments across playlist surfaces.",
    requirements: [
      R("Strong SQL for large-scale event data"),
      R("Design and analysis of online experiments"),
      R("Product analytics experience on consumer products"),
      R("Retention and engagement analysis"),
      R("Python for analysis"),
      R("Machine learning literacy", false),
      R("Experience with recommendation or personalization systems", false),
    ],
  },
  {
    company: "Uber",
    industry: "Mobility & delivery",
    companyLocation: "San Francisco, CA",
    roleTitle: "Business Analyst, Marketplace Pricing",
    location: "San Francisco, CA (hybrid)",
    status: JobStatus.APPLIED,
    addedDaysAgo: 6,
    summary: "Analyze marketplace supply-demand balance and support pricing strategy with data-driven recommendations.",
    secondRun: true,
    requirements: [
      R("4+ years in business analysis or strategy analytics"),
      R("Advanced SQL"),
      R("Building executive-facing reports and KPI dashboards"),
      R("Stakeholder management with operations and product teams"),
      R("Excel modeling for scenario analysis"),
      R("Experimentation or causal inference exposure", false),
      R("Python", false),
    ],
  },
  {
    company: "LinkedIn",
    industry: "Professional network",
    companyLocation: "Sunnyvale, CA",
    roleTitle: "Data Analyst, Economic Graph",
    location: "Sunnyvale, CA (hybrid)",
    status: JobStatus.REJECTED,
    addedDaysAgo: 24,
    summary: "Produce labor-market insights from member and job data for public reporting and internal strategy.",
    notes: "Rejected after first round: they wanted stronger statistics depth. Worth retrying next cycle.",
    requirements: [
      R("3+ years SQL experience"),
      R("Statistical analysis and forecasting"),
      R("Python or R for research analysis"),
      R("Data visualization experience"),
      R("Writing analytical reports for external audiences", false),
      R("Economics or labor market research background", false),
    ],
  },
  {
    company: "Adobe",
    industry: "Creative software",
    companyLocation: "San Jose, CA",
    roleTitle: "Business Analyst, Digital Media",
    location: "San Jose, CA (hybrid)",
    status: JobStatus.OFFER,
    addedDaysAgo: 20,
    summary: "Support Creative Cloud product teams with requirements definition, KPI reporting, and process improvement.",
    secondRun: true,
    notes: "Offer received! Deadline to respond is Friday. Comparing against other pipelines.",
    requirements: [
      R("3+ years of business analysis experience"),
      R("Gathering requirements and writing user stories"),
      R("Process mapping and documentation"),
      R("SQL and Excel for reporting"),
      R("Agile/Scrum delivery experience"),
      R("Figma or other wireframing tools", false),
      R("Subscription/SaaS business experience", false),
    ],
  },
  {
    company: "Intuit",
    industry: "Financial software",
    companyLocation: "Mountain View, CA",
    roleTitle: "Product Analyst, TurboTax",
    location: "Mountain View, CA",
    status: JobStatus.APPLIED,
    addedDaysAgo: 4,
    summary: "Analyze taxpayer journeys and experiment results to improve completion rates through the tax funnel.",
    requirements: [
      R("2+ years of product analytics experience"),
      R("SQL for funnel and retention analysis"),
      R("A/B testing design and measurement"),
      R("Dashboarding for product teams"),
      R("Python or R"),
      R("Tax, fintech, or seasonal business experience", false),
      R("Amplitude or Mixpanel experience", false),
    ],
  },
  {
    company: "Zoom",
    industry: "Video communications",
    companyLocation: "San Jose, CA",
    roleTitle: "Data Analyst, Customer Success",
    location: "San Jose, CA (hybrid)",
    status: JobStatus.READY_TO_APPLY,
    addedDaysAgo: 2,
    summary: "Analyze account health, churn risk, and support trends to improve customer retention.",
    requirements: [
      R("Strong SQL skills"),
      R("Churn and retention analysis"),
      R("Excel modeling and reporting"),
      R("Tableau or similar BI tools"),
      R("Statistical analysis fundamentals"),
      R("B2B SaaS experience", false),
      R("Python for automation", false),
    ],
  },
];

type SampleFile = { resumes: SeedResume[] };

function loadResumes(): SeedResume[] {
  const privatePath = join(__dirname, "seed-data", "resumes.private.json");
  const samplePath = join(__dirname, "seed-data", "resumes.sample.json");
  const usingPrivate = existsSync(privatePath);
  const path = usingPrivate ? privatePath : samplePath;
  console.log(
    usingPrivate
      ? "Using resumes.private.json (gitignored)."
      : "Using resumes.sample.json (committed sample data).",
  );
  if (!existsSync(path)) {
    throw new Error(`Missing seed data file: ${path}`);
  }
  const parsed = JSON.parse(readFileSync(path, "utf8")) as SampleFile;
  if (!Array.isArray(parsed.resumes) || parsed.resumes.length === 0) {
    throw new Error("Resume seed file must contain a non-empty 'resumes' array");
  }
  for (const r of parsed.resumes) {
    if (!r.trackName || !r.resumeText || !Array.isArray(r.keywords)) {
      throw new Error(`Resume entry '${r.trackName ?? "?"}' is missing trackName, resumeText, or keywords`);
    }
  }
  return parsed.resumes;
}

function description(intro: string, requirements: Requirement[]): string {
  const bullets = requirements.map((r) => `- ${r.text}`).join("\n");
  return `${intro}\n\nWhat we are looking for:\n${bullets}\n\nWe are an equal opportunity employer.`;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function main() {
  const [resumeCount, companyCount, jobCount, analysisCount] = await Promise.all([
    db.resumeVersion.count(),
    db.company.count(),
    db.jobPosting.count(),
    db.matchAnalysis.count(),
  ]);
  const existing = resumeCount + companyCount + jobCount + analysisCount;
  if (existing > 0 && !force) {
    console.log(
      `Database already has data (${resumeCount} resumes, ${companyCount} companies, ` +
        `${jobCount} jobs, ${analysisCount} analyses); skipping seed (use --force to reseed).`,
    );
    await db.$disconnect();
    return;
  }
  if (force) {
    await db.matchAnalysis.deleteMany();
    await db.jobPosting.deleteMany();
    await db.company.deleteMany();
    await db.resumeVersion.deleteMany();
    console.log("Cleared existing data (--force).");
  }

  const resumes = loadResumes();
  const resumeUpdatedAt = daysAgo(2);
  const resumeRows: Record<string, { id: number; updatedAt: Date }> = {};
  for (const r of resumes) {
    const row = await db.resumeVersion.create({
      data: {
        trackName: r.trackName,
        resumeText: r.resumeText,
        keywords: r.keywords,
        updatedAt: resumeUpdatedAt,
      },
    });
    resumeRows[r.trackName] = { id: row.id, updatedAt: row.updatedAt };
  }
  console.log(`Seeded ${resumes.length} resume versions.`);

  const bags = new Map<string, Set<string>>();
  for (const r of resumes) bags.set(r.trackName, resumeBag(r));

  let runsCreated = 0;
  for (const [jobIndex, seedJob] of JOBS.entries()) {
    const companyKey = seedJob.company.toLowerCase().trim();
    const company = await db.company.upsert({
      where: { nameKey: companyKey },
      update: {},
      create: {
        name: seedJob.company,
        nameKey: companyKey,
        industry: seedJob.industry,
        location: seedJob.companyLocation,
      },
    });

    const jobCreatedAt = daysAgo(seedJob.addedDaysAgo);
    const job = await db.jobPosting.create({
      data: {
        companyId: company.id,
        roleTitle: seedJob.roleTitle,
        link: `https://careers.${slug(seedJob.company)}.com/roles/${slug(seedJob.roleTitle)}-${5000 + jobIndex}`,
        location: seedJob.location,
        description: description(seedJob.summary, seedJob.requirements),
        aiSummary: seedJob.summary,
        status: seedJob.status,
        notes: seedJob.notes,
        createdAt: jobCreatedAt,
        updatedAt: jobCreatedAt,
      },
    });

    const runs: { resumeTrack: string; score: number; createdAt: Date }[] = [];
    const runsToSimulate = seedJob.secondRun ? [1, 2] : [1];
    for (const run of runsToSimulate) {
      const runDate = min(
        new Date(jobCreatedAt.getTime() + run * DAY),
        new Date(NOW - 3 * 60 * 60 * 1000),
      );
      const thresholds = run === 1 ? { metAt: 0.55, partialAt: 0.3 } : { metAt: 0.62, partialAt: 0.38 };

      for (const resume of resumes) {
        const bag = bags.get(resume.trackName)!;
        const checklist = buildChecklist(seedJob.requirements, bag, thresholds.metAt, thresholds.partialAt);
        const { score, verdict } = computeResult(checklist);
        const { strengths, gaps, fixes } = buildNarratives(checklist);
        const snapshot = min(runDate, resumeRows[resume.trackName].updatedAt);

        await db.matchAnalysis.create({
          data: {
            jobId: job.id,
            resumeId: resumeRows[resume.trackName].id,
            checklist,
            strengths,
            gaps,
            fixes,
            score,
            verdict,
            source: "KEYWORD",
            resumeUpdatedAt: snapshot,
            createdAt: runDate,
          },
        });
        runsCreated++;
        if (run === 1) {
          runs.push({ resumeTrack: resume.trackName, score, createdAt: runDate });
        }
      }
    }

    if (["APPLIED", "INTERVIEW", "OFFER", "REJECTED"].includes(seedJob.status)) {
      const best = runs.reduce((a, b) => (b.score > a.score ? b : a));
      await db.jobPosting.update({
        where: { id: job.id },
        data: {
          appliedResumeId: resumeRows[best.resumeTrack].id,
          appliedDate: new Date(jobCreatedAt.getTime() + 2 * DAY),
        },
      });
    }

    const bestScore = Math.max(...runs.map((r) => r.score));
    console.log(
      `Seeded ${seedJob.company} — ${seedJob.roleTitle} [${seedJob.status}] best score ${bestScore}` +
        (seedJob.secondRun ? " (2 runs)" : ""),
    );
  }

  console.log(`Done: ${JOBS.length} jobs, ${runsCreated} match analyses.`);
  await db.$disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
