import assert from "node:assert/strict";
import test from "node:test";
import { extractJobMeta, extractText, extractTitle } from "./fetch-job";

const PAGE = [
  "<html><head><title>Senior Data Analyst, Growth - Acme Corp | Careers</title>",
  "<style>.banner{}</style><script>var x = 1;</script></head>",
  "<body><nav>Menu Skip</nav>",
  "<main><h1>Senior Data Analyst</h1>",
  "<p>About the role: you will analyze &amp; visualize data&#x27;s impact&#8230;</p>",
  "<ul><li>3+ years of SQL</li><li>Python for analysis</li></ul>",
  "</main>",
  "<footer>Cookies Privacy</footer></body></html>",
].join("");

test("extractTitle takes the first title segment and decodes entities", () => {
  assert.equal(extractTitle(PAGE), "Senior Data Analyst, Growth");
  assert.equal(extractTitle("<title>  Data Analyst </title>"), "Data Analyst");
  assert.equal(extractTitle("<html><body>no title</body></html>"), null);
});

test("extractText prefers the main container, drops scripts and chrome, decodes entities", () => {
  const text = extractText(PAGE);
  assert.match(text, /About the role: you will analyze & visualize data's impact…/);
  assert.match(text, /3\+ years of SQL/);
  assert.match(text, /Python for analysis/);
  assert.doesNotMatch(text, /var x = 1/);
  assert.doesNotMatch(text, /Cookies Privacy/);
  assert.doesNotMatch(text, /\.banner/);
});

test("extractText falls back to body text without main/article", () => {
  const text = extractText("<html><body><p>Plain posting with plenty of text here.</p></body></html>");
  assert.match(text, /Plain posting with plenty of text here\./);
});

test("extractText falls back to a description-marked div before the whole page", () => {
  const html = '<html><body><div class="job-description"><p>Real description lives here with enough text.</p></div><p>Other noise.</p></body></html>';
  const text = extractText(html);
  assert.match(text, /Real description lives here/);
  assert.doesNotMatch(text, /Other noise/);
});

test("extractText normalizes whitespace", () => {
  const text = extractText("<p>A</p><p>B</p>\n\n\n<p>C</p>");
  assert.equal(text, "A\nB\n\nC");
  assert.equal(extractText("<p>Single   spaces\t\tkept tidy</p>"), "Single spaces kept tidy");
});

const JSON_LD = JSON.stringify({
  "@context": "https://schema.org/",
  "@graph": [
    { "@type": "Organization", name: "Globex HR" },
    {
      "@type": "JobPosting",
      name: "PM, Growth",
      hiringOrganization: { "@type": "Organization", name: "Globex" },
      jobLocation: [{ "@type": "Place", address: { addressLocality: "Springfield", addressRegion: "OR" } }],
    },
  ],
});

const JSONLD_PAGE = [
  "<html><head><title>PM, Growth - Globex | Careers</title>",
  `<script type="application/ld+json">${JSON_LD}</script>`,
  "</head><body><main><p>Role description text with enough content for the extractor to accept it here.</p></main></body></html>",
].join("");

test("extractJobMeta pulls company, role, and location from JSON-LD JobPosting", () => {
  const meta = extractJobMeta(JSONLD_PAGE);
  assert.equal(meta.roleTitle, "PM, Growth");
  assert.equal(meta.company, "Globex");
  assert.equal(meta.location, "Springfield, OR");
});

test("extractJobMeta falls back to og:site_name for the company", () => {
  const meta = extractJobMeta(
    '<html><head><meta property="og:site_name" content="Initech Careers"/><title>Analyst</title></head><body></body></html>',
  );
  assert.equal(meta.company, "Initech Careers");
  assert.equal(meta.roleTitle, "Analyst");
  assert.equal(meta.location, null);
});

test("extractJobMeta returns nulls for pages without structured data", () => {
  const meta = extractJobMeta("<html><body><p>Just text.</p></body></html>");
  assert.equal(meta.roleTitle, null);
  assert.equal(meta.company, null);
  assert.equal(meta.location, null);
});
