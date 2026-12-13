import assert from "node:assert/strict";
import test from "node:test";
import { extractText, extractTitle } from "./fetch-job";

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
