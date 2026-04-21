import type { Tool } from "@anthropic-ai/sdk/resources/messages";
import { browserFetch, browserScreenshot } from "./browser";

// ─── Tool Definitions (for Claude) ───────────────────────────────────────────

export const qaTools: Tool[] = [
  {
    name: "fetch_url",
    description:
      "Fetch a URL and return its HTTP status, response time, security headers, and full HTML content. Use this first to check if a page loads and to get its content.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "The full URL to fetch (include https://)" },
        timeout_ms: {
          type: "number",
          description: "Timeout in milliseconds. Default: 10000",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "check_links",
    description:
      "Check multiple URLs in parallel (HEAD requests). Returns status code and response time for each. Use to validate navigation links, CTAs, and important resources.",
    input_schema: {
      type: "object" as const,
      properties: {
        urls: {
          type: "array",
          items: { type: "string" },
          description: "List of absolute URLs to check (max 10)",
        },
      },
      required: ["urls"],
    },
  },
  {
    name: "analyze_html",
    description:
      "Analyze HTML content for QA issues: SEO tags, accessibility, mobile optimization, forms, structured data, and more. Returns categorized findings.",
    input_schema: {
      type: "object" as const,
      properties: {
        html: { type: "string", description: "HTML content to analyze" },
        url: {
          type: "string",
          description: "The source URL (used for relative link resolution)",
        },
      },
      required: ["html", "url"],
    },
  },
  {
    name: "measure_performance",
    description:
      "Measure the load performance of a URL with multiple samples. Returns average, min, max response times and a performance rating.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "URL to measure performance for" },
      },
      required: ["url"],
    },
  },
  {
    name: "browser_fetch",
    description:
      "Fetch a URL using a real Chromium browser that executes JavaScript. Use this when fetch_url returns htmlLength < 500 (SPA/React/Vue/Angular site detected). Returns the fully rendered DOM, page title, and visible text length.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "The full URL to render in the browser" },
        wait_for: {
          type: "string",
          enum: ["load", "networkidle", "domcontentloaded"],
          description: "When to consider the page loaded. Default: networkidle",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "browser_screenshot",
    description:
      "Take a screenshot of a URL using a real browser. Use in visual mode or when you need to verify layout, broken images, or rendering issues.",
    input_schema: {
      type: "object" as const,
      properties: {
        url: { type: "string", description: "The full URL to screenshot" },
        viewport: {
          type: "object",
          description: "Viewport size. Default: 1280x800",
          properties: {
            width: { type: "number" },
            height: { type: "number" },
          },
        },
      },
      required: ["url"],
    },
  },
  {
    name: "generate_report",
    description:
      "Generate the final structured QA report. Call this LAST, after all other tests are complete. This ends the analysis.",
    input_schema: {
      type: "object" as const,
      properties: {
        report: {
          type: "object",
          description: "The complete QA report object",
          properties: {
            summary: {
              type: "object",
              properties: {
                score: { type: "number", description: "Score 0-100" },
                status: {
                  type: "string",
                  enum: ["pass", "fail", "warning"],
                },
                criticalIssues: { type: "number" },
                warnings: { type: "number" },
                passedTests: { type: "number" },
                totalTests: { type: "number" },
              },
              required: ["score", "status", "criticalIssues", "warnings", "passedTests", "totalTests"],
            },
            issues: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  id: { type: "string", description: "e.g. ISS-001" },
                  title: { type: "string" },
                  severity: {
                    type: "string",
                    enum: ["critical", "high", "medium", "low"],
                  },
                  category: {
                    type: "string",
                    enum: ["functional", "performance", "visual", "technical"],
                  },
                  description: { type: "string" },
                  businessImpact: {
                    type: "string",
                    description: "Impact in business terms (conversions, revenue, users)",
                  },
                  suggestion: { type: "string" },
                  evidence: {
                    type: "object",
                    properties: {
                      url: { type: "string" },
                      metric: { type: "string" },
                      value: {},
                    },
                  },
                },
                required: ["id", "title", "severity", "category", "description", "businessImpact", "suggestion", "evidence"],
              },
            },
            performance: {
              type: "object",
              properties: {
                responseTimeMs: { type: "number" },
                rating: {
                  type: "string",
                  enum: ["good", "needs-improvement", "poor"],
                },
              },
              required: ["responseTimeMs", "rating"],
            },
            passedChecks: {
              type: "array",
              items: { type: "string" },
              description: "List of checks that passed — e.g. 'HTTPS habilitado', 'Tiempo de respuesta excelente (160ms)', 'Sin links rotos'. Be specific with values.",
            },
            recommendations: {
              type: "array",
              items: { type: "string" },
              description: "Top 3 concrete action items, most impactful first",
            },
          },
          required: ["summary", "issues", "passedChecks", "performance", "recommendations"],
        },
      },
      required: ["report"],
    },
  },
];

// ─── Tool Implementations ─────────────────────────────────────────────────────

export async function executeTool(
  name: string,
  input: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case "fetch_url":
      return fetchUrl(input.url as string, (input.timeout_ms as number) ?? 10000);
    case "check_links":
      return checkLinks(input.urls as string[]);
    case "analyze_html":
      return analyzeHtml(input.html as string, input.url as string);
    case "measure_performance":
      return measurePerformance(input.url as string);
    case "browser_fetch":
      return browserFetch(
        input.url as string,
        (input.wait_for as "load" | "networkidle" | "domcontentloaded") ?? "networkidle"
      );
    case "browser_screenshot":
      return browserScreenshot(
        input.url as string,
        input.viewport as { width: number; height: number } | undefined
      );
    case "generate_report":
      return { success: true, reportGenerated: true };
    default:
      return { error: `Unknown tool: ${name}` };
  }
}

async function fetchUrl(url: string, timeoutMs = 10000) {
  const start = Date.now();
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (compatible; HunterQA/1.0; +https://hunterqa.com)",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
      },
      redirect: "follow",
    });
    const elapsed = Date.now() - start;

    const contentType = response.headers.get("content-type") ?? "";
    const isHtml = contentType.includes("text/html");

    let html = "";
    if (isHtml) {
      html = await response.text();
      if (html.length > 60000) html = html.slice(0, 60000) + "\n<!-- [truncated] -->";
    }

    return {
      status: response.status,
      statusText: response.statusText,
      ok: response.ok,
      responseTimeMs: elapsed,
      finalUrl: response.url,
      redirected: response.redirected,
      isHttps: response.url.startsWith("https://"),
      contentType,
      html: isHtml ? html : undefined,
      htmlLength: html.length,
      securityHeaders: {
        strictTransportSecurity: response.headers.get("strict-transport-security"),
        contentSecurityPolicy: response.headers.get("content-security-policy"),
        xContentTypeOptions: response.headers.get("x-content-type-options"),
        xFrameOptions: response.headers.get("x-frame-options"),
        xXssProtection: response.headers.get("x-xss-protection"),
      },
      cacheControl: response.headers.get("cache-control"),
      server: response.headers.get("server"),
    };
  } catch (err) {
    const elapsed = Date.now() - start;
    return {
      error: err instanceof Error ? err.message : "Request failed",
      responseTimeMs: elapsed,
      status: 0,
      ok: false,
    };
  }
}

async function checkLinks(urls: string[]) {
  const limited = urls.slice(0, 10);
  const results = await Promise.all(
    limited.map(async (url) => {
      const start = Date.now();
      try {
        // Try HEAD first, fallback to GET
        let response = await fetch(url, {
          method: "HEAD",
          signal: AbortSignal.timeout(6000),
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; HunterQA/1.0)",
          },
          redirect: "follow",
        });
        // Some servers don't support HEAD
        if (response.status === 405) {
          response = await fetch(url, {
            method: "GET",
            signal: AbortSignal.timeout(6000),
            headers: { "User-Agent": "Mozilla/5.0 (compatible; HunterQA/1.0)" },
            redirect: "follow",
          });
        }

        // For 404s, verify with a real browser — SPA routes served via client-side
        // routing return 404 to plain HTTP requests but render correctly in a browser.
        if (response.status === 404) {
          const browserResult = await browserFetch(url, "load");
          if (browserResult.hasJSContent) {
            return {
              url,
              status: 200,
              ok: true,
              responseTimeMs: Date.now() - start,
              finalUrl: url,
              note: "SPA route — renders correctly in browser",
            };
          }
        }

        return {
          url,
          status: response.status,
          ok: response.ok,
          responseTimeMs: Date.now() - start,
          finalUrl: response.url,
        };
      } catch (err) {
        return {
          url,
          status: 0,
          ok: false,
          error: err instanceof Error ? err.message : "Failed",
          responseTimeMs: Date.now() - start,
        };
      }
    })
  );
  return results;
}

function analyzeHtml(html: string, url: string) {
  const findings: { type: "issue" | "pass"; message: string }[] = [];

  // Title
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!titleMatch) {
    findings.push({ type: "issue", message: "Missing <title> tag" });
  } else {
    const t = titleMatch[1].replace(/<[^>]+>/g, "").trim();
    if (t.length < 10) findings.push({ type: "issue", message: `Title too short (${t.length} chars): "${t}"` });
    else if (t.length > 70) findings.push({ type: "issue", message: `Title too long (${t.length} chars, max 70): "${t}"` });
    else findings.push({ type: "pass", message: `Title OK (${t.length} chars): "${t}"` });
  }

  // Meta description
  const metaDesc =
    html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']{1,500})["']/i)?.[1] ??
    html.match(/<meta[^>]+content=["']([^"']{1,500})["'][^>]+name=["']description["']/i)?.[1];
  if (!metaDesc) {
    findings.push({ type: "issue", message: "Missing meta description tag" });
  } else {
    findings.push({ type: "pass", message: `Meta description (${metaDesc.length} chars): "${metaDesc.slice(0, 100)}"` });
  }

  // Viewport
  if (!html.match(/<meta[^>]+name=["']viewport["']/i)) {
    findings.push({ type: "issue", message: "Missing viewport meta tag — mobile layout will break" });
  } else {
    findings.push({ type: "pass", message: "Viewport meta tag present (mobile-friendly)" });
  }

  // H1
  const h1s = html.match(/<h1[^>]*>/gi) ?? [];
  if (h1s.length === 0) findings.push({ type: "issue", message: "No <h1> tag found (bad for SEO)" });
  else if (h1s.length > 1) findings.push({ type: "issue", message: `Multiple <h1> tags (${h1s.length}) — use exactly one` });
  else findings.push({ type: "pass", message: "Single <h1> tag present" });

  // Images without alt
  const imgs = html.match(/<img[^>]+>/gi) ?? [];
  const noAlt = imgs.filter((img) => !/alt=/i.test(img));
  if (noAlt.length > 0) {
    findings.push({ type: "issue", message: `${noAlt.length}/${imgs.length} images missing alt attribute (accessibility)` });
  } else if (imgs.length > 0) {
    findings.push({ type: "pass", message: `All ${imgs.length} images have alt attributes` });
  }

  // HTTPS
  try {
    const isHttps = new URL(url).protocol === "https:";
    if (!isHttps) findings.push({ type: "issue", message: "Site not using HTTPS — browser shows security warning" });
    else findings.push({ type: "pass", message: "HTTPS enabled (secure connection)" });
  } catch { /* ignore */ }

  // Open Graph
  const hasOG = /<meta[^>]+property=["']og:/i.test(html);
  if (!hasOG) findings.push({ type: "issue", message: "No Open Graph meta tags (poor social media previews)" });
  else findings.push({ type: "pass", message: "Open Graph meta tags present" });

  // Structured data
  const hasLD = html.includes("application/ld+json");
  if (hasLD) findings.push({ type: "pass", message: "Structured data (JSON-LD) found" });

  // Forms
  const forms = html.match(/<form[^>]*>/gi) ?? [];
  if (forms.length > 0) findings.push({ type: "pass", message: `${forms.length} form(s) detected` });

  // Extract links for link checking
  const linkMatches = Array.from(html.matchAll(/href=["']([^"'#?\s]{5,200})["']/gi));
  const links: string[] = [];
  const base = (() => { try { return new URL(url).origin; } catch { return ""; } })();

  for (const m of linkMatches) {
    const href = m[1];
    if (href.startsWith("http://") || href.startsWith("https://")) {
      links.push(href);
    } else if (href.startsWith("/") && base) {
      links.push(base + href);
    }
    if (links.length >= 20) break;
  }

  // Extract JS files count (rough)
  const jsCount = (html.match(/<script[^>]+src=/gi) ?? []).length;
  const cssCount = (html.match(/<link[^>]+stylesheet/gi) ?? []).length;

  return {
    findings,
    links: Array.from(new Set(links)),
    stats: {
      imageCount: imgs.length,
      formCount: forms.length,
      jsFiles: jsCount,
      cssFiles: cssCount,
      hasStructuredData: hasLD,
      hasOpenGraph: hasOG,
    },
  };
}

async function measurePerformance(url: string) {
  const samples: number[] = [];
  for (let i = 0; i < 2; i++) {
    const start = Date.now();
    try {
      await fetch(url, {
        method: "HEAD",
        signal: AbortSignal.timeout(5000),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; HunterQA/1.0)" },
        redirect: "follow",
        cache: "no-store",
      });
      samples.push(Date.now() - start);
    } catch {
      // skip failed sample
    }
    await new Promise((r) => setTimeout(r, 100));
  }

  if (samples.length === 0) return { error: "All performance measurements failed" };

  const avg = Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
  const min = Math.min(...samples);
  const max = Math.max(...samples);

  return {
    averageMs: avg,
    minMs: min,
    maxMs: max,
    samples,
    rating: avg < 1000 ? "good" : avg < 3000 ? "needs-improvement" : "poor",
    interpretation:
      avg < 1000
        ? "Excellent response time (< 1s)"
        : avg < 2000
        ? "Good response time (< 2s)"
        : avg < 3000
        ? "Acceptable but could be faster"
        : avg < 5000
        ? "Slow — users will notice and abandon"
        : "Very slow — major conversion impact",
  };
}

// Helper: human-readable tool description for the UI
export function getToolDescription(
  name: string,
  input: Record<string, unknown>
): string {
  switch (name) {
    case "fetch_url":
      return `Fetching ${input.url}`;
    case "check_links":
      return `Checking ${(input.urls as string[])?.length ?? 0} links`;
    case "analyze_html":
      return `Analyzing HTML structure`;
    case "measure_performance":
      return `Measuring performance of ${input.url}`;
    case "browser_fetch":
      return `Browser rendering ${input.url}`;
    case "browser_screenshot":
      return `Screenshot of ${input.url}`;
    case "generate_report":
      return `Generating final QA report`;
    default:
      return name;
  }
}

// Helper: short preview of tool input for the UI
export function getInputPreview(
  name: string,
  input: Record<string, unknown>
): string {
  switch (name) {
    case "fetch_url":
      return `url: ${input.url}${input.timeout_ms ? `, timeout: ${input.timeout_ms}ms` : ""}`;
    case "check_links":
      return (input.urls as string[])?.slice(0, 3).join(", ") ?? "";
    case "analyze_html":
      return `${input.url} — ${String(input.html ?? "").length} chars HTML`;
    case "measure_performance":
      return `url: ${input.url}`;
    case "browser_fetch":
      return `url: ${input.url}, wait_for: ${input.wait_for ?? "networkidle"}`;
    case "browser_screenshot":
      return `url: ${input.url}`;
    default:
      return "";
  }
}
