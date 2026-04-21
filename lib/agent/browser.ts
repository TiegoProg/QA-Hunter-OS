import { chromium } from "playwright";
import type { Browser, Page } from "playwright";

let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (!browserInstance || !browserInstance.isConnected()) {
    browserInstance = await chromium.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });
  }
  return browserInstance;
}

export async function closeBrowser(): Promise<void> {
  if (browserInstance) {
    await browserInstance.close().catch(() => {});
    browserInstance = null;
  }
}

export interface DomData {
  h1Texts: string[];
  h1Count: number;
  h2Count: number;
  metaDescription: string | null;
  hasOpenGraph: boolean;
  hasStructuredData: boolean;
  hasViewport: boolean;
  imageCount: number;
  imagesWithoutAlt: number;
  canonicalUrl: string | null;
  langAttribute: string | null;
}

export interface BrowserFetchResult {
  html: string;
  title: string;
  renderedTextLength: number;
  hasJSContent: boolean;
  status: number;
  responseTimeMs: number;
  domData: DomData;
  error?: string;
}

export async function browserFetch(
  url: string,
  waitFor: "load" | "networkidle" | "domcontentloaded" = "load"
): Promise<BrowserFetchResult> {
  const start = Date.now();
  let page: Page | null = null;

  try {
    const browser = await getBrowser();
    page = await browser.newPage();

    // Simulate a real Chrome browser
    await page.setExtraHTTPHeaders({
      "Accept-Language": "es-CL,es;q=0.9,en-US;q=0.8,en;q=0.7",
    });
    await page.setViewportSize({ width: 1280, height: 800 });

    let status = 200;
    page.on("response", (res) => {
      if (res.url() === url || res.url().startsWith(url.split("?")[0])) {
        status = res.status();
      }
    });

    await page.goto(url, { waitUntil: waitFor, timeout: 20000 });

    const html = await page.content();
    const title = await page.title();

    // Extract semantic data directly from DOM — accurate regardless of HTML truncation
    const domData = await page.evaluate<DomData>(() => {
      const h1Els = Array.from(document.querySelectorAll("h1"));
      const imgs = Array.from(document.querySelectorAll("img"));
      const metaDesc = (document.querySelector('meta[name="description"]') as HTMLMetaElement | null)?.content ?? null;
      const canonical = (document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null)?.href ?? null;

      return {
        h1Texts: h1Els.map((el) => (el as HTMLElement).innerText.trim()).filter(Boolean),
        h1Count: h1Els.length,
        h2Count: document.querySelectorAll("h2").length,
        metaDescription: metaDesc,
        hasOpenGraph: !!document.querySelector('meta[property^="og:"]'),
        hasStructuredData: !!document.querySelector('script[type="application/ld+json"]'),
        hasViewport: !!document.querySelector('meta[name="viewport"]'),
        imageCount: imgs.length,
        imagesWithoutAlt: imgs.filter((img) => !img.getAttribute("alt")).length,
        canonicalUrl: canonical,
        langAttribute: document.documentElement.getAttribute("lang"),
      };
    });

    const renderedText = await page.evaluate(() => document.body?.innerText ?? "");
    const renderedTextLength = renderedText.length;
    const hasJSContent = renderedTextLength > 200;

    return {
      html: html.length > 80000 ? html.slice(0, 80000) + "\n<!-- [truncated] -->" : html,
      title,
      renderedTextLength,
      hasJSContent,
      status,
      responseTimeMs: Date.now() - start,
      domData,
    };
  } catch (err) {
    return {
      html: "",
      title: "",
      renderedTextLength: 0,
      hasJSContent: false,
      status: 0,
      responseTimeMs: Date.now() - start,
      domData: {
        h1Texts: [], h1Count: 0, h2Count: 0, metaDescription: null,
        hasOpenGraph: false, hasStructuredData: false, hasViewport: false,
        imageCount: 0, imagesWithoutAlt: 0, canonicalUrl: null, langAttribute: null,
      },
      error: err instanceof Error ? err.message : "Browser fetch failed",
    };
  } finally {
    await page?.close().catch(() => {});
  }
}

export interface BrowserScreenshotResult {
  screenshotBase64: string;
  width: number;
  height: number;
  responseTimeMs: number;
  error?: string;
}

export async function browserScreenshot(
  url: string,
  viewport = { width: 1280, height: 800 }
): Promise<BrowserScreenshotResult> {
  const start = Date.now();
  let page: Page | null = null;

  try {
    const browser = await getBrowser();
    page = await browser.newPage();
    await page.setViewportSize(viewport);
    await page.goto(url, { waitUntil: "load", timeout: 20000 });

    const buffer = await page.screenshot({ type: "jpeg", quality: 80, fullPage: false });
    const screenshotBase64 = buffer.toString("base64");

    return {
      screenshotBase64,
      width: viewport.width,
      height: viewport.height,
      responseTimeMs: Date.now() - start,
    };
  } catch (err) {
    return {
      screenshotBase64: "",
      width: viewport.width,
      height: viewport.height,
      responseTimeMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Screenshot failed",
    };
  } finally {
    await page?.close().catch(() => {});
  }
}
