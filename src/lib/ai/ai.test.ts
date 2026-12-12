import assert from "node:assert/strict";
import test from "node:test";
import { analyzeJobPosting } from "./index";
import { aiAnalysisSchema } from "./schema";

const JD = "Requirements:\n- 3+ years of SQL experience\n- Python for analysis\n\nNice to have:\n- dbt familiarity\n";
const RESUME = {
  trackName: "Data Analyst",
  resumeText: "Built dashboards with SQL and Python.",
  keywords: ["statistics"],
};

const GOOD_AI = {
  aiSummary: "Analytics role focused on SQL pipelines.",
  checklist: [
    { requirement: "3+ years of SQL experience", importance: "MUST_HAVE", status: "MET", evidence: "SQL dashboards" },
    { requirement: "Python for analysis", importance: "MUST_HAVE", status: "MET", evidence: "Python" },
    { requirement: "dbt familiarity", importance: "NICE_TO_HAVE", status: "MISSING", evidence: "" },
  ],
  strengths: ["Strong SQL and Python."],
  gaps: ["No dbt exposure."],
  fixes: ["Add a dbt example if any."],
};

test("analyzeJobPosting falls back to keywords when GEMINI_API_KEY is unset", async () => {
  const saved = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const out = await analyzeJobPosting(JD, RESUME);
    assert.equal(out.source, "KEYWORD");
    assert.equal(out.model, "keyword");
    assert.match(out.note ?? "", /GEMINI_API_KEY is not set/);
    assert.ok(out.checklist.length >= 1);
  } finally {
    if (saved !== undefined) process.env.GEMINI_API_KEY = saved;
  }
});

test("aiAnalysisSchema accepts well-formed AI output and rejects bad status", () => {
  assert.doesNotThrow(() => aiAnalysisSchema.parse(GOOD_AI));
  const bad = {
    ...GOOD_AI,
    checklist: [{ ...GOOD_AI.checklist[0], status: "GREAT" }],
  };
  assert.throws(() => aiAnalysisSchema.parse(bad));
});
