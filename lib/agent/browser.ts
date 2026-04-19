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

export interface BrowserFetchResult {
  html: string;
  title: string;
  renderedTextLength: number;
  hasJSContent: boolean;
  status: number;
  responseTimeMs: number;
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
    const renderedText = await page.evaluate(() => document.body?.innerText ?? "");
    const renderedTextLength = renderedText.length;

    // JS content = meaningful rendered text (not just whitespace/tags)
    const hasJSContent = renderedTextLength > 200;

    return {
      html: html.length > 80000 ? html.slice(0, 80000) + "\n<!-- [truncated] -->" : html,
      title,
      renderedTextLength,
      hasJSContent,
      status,
      responseTimeMs: Date.now() - start,
    };
  } catch (err) {
    return {
      html: "",
      title: "",
      renderedTextLength: 0,
      hasJSContent: false,
      status: 0,
      responseTimeMs: Date.now() - start,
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
