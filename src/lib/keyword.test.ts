import assert from "node:assert/strict";
import test from "node:test";
import {
  computePrescreenScore,
  extractRequirements,
  keywordFallback,
  matchRequirementStatus,
  resumeTokenBag,
  tokenSet,
} from "./keyword";
import { computeResult } from "./scoring";

const RESUME = {
  trackName: "Data Analyst",
  resumeText: "Built dashboards with SQL, Python and Tableau. Automated ETL pipelines. Ran statistics and A/B testing analysis.",
  keywords: ["statistics", "A/B testing"],
};

test("tokenSet matches the original app tokenizer", () => {
  assert.deepEqual([...tokenSet("SQL, Python! Tableau's #data 3+ a of")], [...new Set(["sql", "python", "tableau", "#data"])]);
});

test("computePrescreenScore matches the original formula (hand-computed)", () => {
  const resumes = [
    { trackName: "Data Analyst", resumeText: "Builds dashboards with SQL and Python", keywords: ["Tableau"] },
  ];
  assert.equal(computePrescreenScore(resumes, "Looking for SQL skills and Tableau experience"), 43);
});

test("computePrescreenScore edge cases return 0", () => {
  const resumes = [{ trackName: "X", resumeText: "content", keywords: [] }];
  assert.equal(computePrescreenScore([], "jd text here"), 0);
  assert.equal(computePrescreenScore(resumes, ""), 0);
});

test("matchRequirementStatus grades MET / PARTIAL / MISSING", () => {
  const bag = resumeTokenBag(RESUME);
  assert.equal(matchRequirementStatus("SQL and Python skills", bag).status, "MET");
  assert.equal(matchRequirementStatus("3+ years of SQL experience", bag).status, "PARTIAL");
  assert.equal(matchRequirementStatus("Rust production systems", bag).status, "MISSING");
  assert.equal(matchRequirementStatus("SQL and Python skills", bag).evidence, "sql, python");
});

test("extractRequirements splits sections into must-have and nice-to-have", () => {
  const jd = [
    "Senior Data Analyst",
    "",
    "We are looking for a data analyst to join our team.",
    "",
    "Requirements:",
    "- 3+ years of SQL experience in a production environment",
    "- Advanced Python skills for analysis",
    "- Experience building dashboards in Tableau",
    "- Strong communication with stakeholders",
    "",
    "Nice to have:",
    "- Familiarity with dbt",
    "- Experience with BigQuery",
    "",
    "We are an equal opportunity employer.",
  ].join("\n");
  const reqs = extractRequirements(jd);
  assert.equal(reqs.length, 6);
  assert.deepEqual(
    reqs.map((r) => r.importance),
    ["MUST_HAVE", "MUST_HAVE", "MUST_HAVE", "MUST_HAVE", "NICE_TO_HAVE", "NICE_TO_HAVE"],
  );
  assert.equal(extractRequirements("Requirements gathering experience with stakeholders").length, 1);
});

test("extractRequirements falls back to sentence scanning for sectionless JDs", () => {
  const reqs = extractRequirements(
    "We need someone with 5 years of experience. You will own reporting and analysis. The office has free coffee.",
  );
  assert.equal(reqs.length, 2);
  assert.ok(reqs.every((r) => r.importance === "MUST_HAVE"));
});

test("keywordFallback produces a consistent checklist and is stable across runs", () => {
  const jd = [
    "Data Analyst, Growth",
    "",
    "Requirements:",
    "- Advanced SQL and spreadsheet modeling",
    "- A/B testing and experiment analysis",
    "- Dashboard development in Tableau",
    "- Statistics knowledge",
  ].join("\n");
  const first = keywordFallback(jd, RESUME);
  const second = keywordFallback(jd, RESUME);
  assert.deepEqual(first, second);

  const { score, verdict } = computeResult(first.checklist);
  assert.equal(score, computeResult(JSON.parse(JSON.stringify(first.checklist))).score);
  assert.ok(["APPLY", "CONSIDER", "SKIP"].includes(verdict));
  assert.ok(first.strengths.length >= 1);
  assert.ok(first.gaps.length >= 1);
  assert.ok(first.fixes.length <= 3);
});

test("keywordFallback with no extractable requirements yields an empty checklist", () => {
  const out = keywordFallback("Short text", RESUME);
  assert.equal(out.checklist.length, 0);
  const { score, verdict } = computeResult(out.checklist);
  assert.equal(score, 0);
  assert.equal(verdict, "SKIP");
});
