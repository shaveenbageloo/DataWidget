import { chromium, devices, type Page } from "playwright";
import { config } from "./config.js";

export interface CapturedResponse {
  url: string;
  status: number;
  body: string;
}

export async function withPage<T>(
  opts: { mobile?: boolean },
  fn: (page: Page, captured: CapturedResponse[]) => Promise<T>,
): Promise<T> {
  const browser = await chromium.launch({ headless: !config.headed });
  try {
    const context = await browser.newContext({
      ...(opts.mobile ? devices["iPhone 14"] : { viewport: { width: 1440, height: 900 } }),
      locale: "en-ZA",
      timezoneId: "Africa/Johannesburg",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(30_000);

    const captured: CapturedResponse[] = [];
    page.on("response", async (r) => {
      try {
        if (!(r.headers()["content-type"] ?? "").includes("json")) return;
        const body = await r.text();
        if (body.length < 300_000) captured.push({ url: r.url(), status: r.status(), body });
      } catch {
        /* response body no longer available */
      }
    });

    return await fn(page, captured);
  } finally {
    await browser.close();
  }
}
