const FETCH_TIMEOUT_MS = 15_000;
const MAX_HTML_CHARS = 2_000_000;

const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

export type FetchedJob = {
  roleTitle: string | null;
  company: string | null;
  location: string | null;
  description: string;
};

const ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&#x27;": "'",
  "&nbsp;": " ",
  "&mdash;": "—",
  "&ndash;": "–",
  "&hellip;": "…",
  "&bull;": "•",
  "&middot;": "·",
};

function decodeEntities(text: string): string {
  return text
    .replace(/&(amp|lt|gt|quot|#39|apos|#x27|nbsp|mdash|ndash|hellip|bull|middot);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)));
}

export function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  const raw = decodeEntities(match[1]).replace(/\s+/g, " ").trim();
  const segments = raw.split(/\s*[|–—·•]\s*|\s+-\s+/);
  const candidate = segments.find((s) => s.length > 2) ?? raw;
  const title = candidate.trim().slice(0, 200);
  return title.length > 1 ? title : null;
}

function asString(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 200) : null;
}

function jsonLdJobPostings(html: string): Record<string, unknown>[] {
  const blocks = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const postings: Record<string, unknown>[] = [];
  for (const block of blocks) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(block.trim());
    } catch {
      continue;
    }
    const queue: unknown[] = [parsed];
    while (queue.length > 0) {
      const cur = queue.shift();
      if (Array.isArray(cur)) {
        queue.push(...cur);
        continue;
      }
      if (!cur || typeof cur !== "object") continue;
      const obj = cur as Record<string, unknown>;
      if (Array.isArray(obj["@graph"])) queue.push(...obj["@graph"]);
      const type = obj["@type"];
      const typeStr = Array.isArray(type) ? type.join(",") : String(type ?? "");
      if (/jobposting/i.test(typeStr)) postings.push(obj);
    }
  }
  return postings;
}

export function extractJobMeta(html: string): {
  roleTitle: string | null;
  company: string | null;
  location: string | null;
} {
  let roleTitle: string | null = null;
  let company: string | null = null;
  let location: string | null = null;
  for (const posting of jsonLdJobPostings(html)) {
    roleTitle ??= asString(posting.name);
    const org = posting.hiringOrganization;
    if (org && typeof org === "object") {
      company ??= asString((org as Record<string, unknown>).name);
    }
    const loc = posting.jobLocation;
    const locs = Array.isArray(loc) ? loc : [loc];
    for (const entry of locs) {
      if (location || !entry || typeof entry !== "object") continue;
      const address = (entry as Record<string, unknown>).address;
      if (typeof address === "string") {
        location = asString(address);
      } else if (address && typeof address === "object") {
        const a = address as Record<string, unknown>;
        const parts = [asString(a.addressLocality), asString(a.addressRegion)].filter(Boolean);
        location = parts.length > 0 ? parts.join(", ") : asString(a.addressCountry);
      }
    }
  }
  if (!company) {
    const ogSite =
      html.match(/<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i);
    company = ogSite ? decodeEntities(ogSite[1]).trim().slice(0, 200) || null : null;
  }
  roleTitle ??= extractTitle(html);
  return { roleTitle, company, location };
}

function pickMainContainer(html: string): string {
  const articles = [...html.matchAll(/<article[^>]*>([\s\S]*?)<\/article>/gi)].map((m) => m[1]);
  if (articles.length > 0) return articles.reduce((a, b) => (b.length > a.length ? b : a));
  const main = html.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (main) return main[1];
  const described = html.match(/<div[^>]*(?:id|class)="[^"]*(?:job-?description|description)[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  if (described) return described[1];
  return html;
}

export function extractText(html: string): string {
  const container = pickMainContainer(html);
  const text = container
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(svg|template|iframe|form)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<head[\s\S]*?<\/head>/gi, " ")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|article)>|<br\s*\/?>|<li[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(text)
    .replace(/[\t ]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, 50_000);
}

export async function fetchJobFromLink(link: string): Promise<FetchedJob> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(link, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
    });
  } catch (err) {
    if (controller.signal.aborted) throw new Error("The page took too long to respond.");
    throw new Error(`Couldn't reach that page: ${err instanceof Error ? err.message : "unknown error"}`);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`The site responded with HTTP ${res.status}.`);
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) throw new Error("That link isn't a regular web page.");
  const html = (await res.text()).slice(0, MAX_HTML_CHARS);
  const meta = extractJobMeta(html);
  return {
    roleTitle: meta.roleTitle ?? extractTitle(html),
    company: meta.company,
    location: meta.location,
    description: extractText(html),
  };
}
