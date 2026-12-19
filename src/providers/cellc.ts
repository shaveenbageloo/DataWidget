import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright";
import { withPage } from "../browser.js";
import { config } from "../config.js";
import { parseBuckets } from "../parse.js";
import { LoginError, NoDataError, type Provider, type ScrapeResult } from "../types.js";

const c = config.cellc;

/**
 * Log in through the header "Login" panel.
 * If Cell C changes its page, override the selectors with the CELLC_*_SELECTOR env vars
 * (see README: run `npm run discover` with HEADED=1 to see the page yourself).
 */
async function login(page: Page): Promise<void> {
  if (!c.user || !c.pass) throw new LoginError("CELLC_USER / CELLC_PASS not set");

  await page.goto(c.homeUrl, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /accept cookies/i }).click({ timeout: 5_000 }).catch(() => {});

  const open = c.loginOpenSelector
    ? page.locator(c.loginOpenSelector).first()
    : page.getByRole("button", { name: /^login$/i }).first();
  await open.click();

  const password = c.passwordSelector
    ? page.locator(c.passwordSelector).first()
    : page.locator('input[type="password"]:visible').first();
  await password.waitFor({ state: "visible" });

  const username = c.usernameSelector
    ? page.locator(c.usernameSelector).first()
    : page.getByPlaceholder(/phone number or email/i).first();
  await username.fill(c.user);
  await password.fill(c.pass);

  const submit = c.submitSelector
    ? page.locator(c.submitSelector).first()
    : page.getByRole("button", { name: /^(log ?in|sign ?in|submit)$/i }).last();
  await Promise.all([page.waitForLoadState("networkidle").catch(() => {}), submit.click()]);
  await page.waitForTimeout(3_000);

  // Still showing the password box = login did not work. Stop (never retry: avoids lockouts).
  if (await password.isVisible().catch(() => false)) throw new LoginError("login form still visible");
}

async function readUsageText(page: Page): Promise<string> {
  if (c.usageUrl) await page.goto(c.usageUrl, { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2_500);
  const target = c.usageSelector ? page.locator(c.usageSelector).first() : page.locator("body");
  return target.innerText();
}

export const cellc: Provider = {
  name: "cellc",
  enabled: Boolean(c.user && c.pass),

  async scrape(): Promise<ScrapeResult> {
    return withPage({ mobile: c.mobileViewport }, async (page) => {
      await login(page);
      const text = await readUsageText(page);
      const buckets = parseBuckets(text, config.amountMeans);
      if (!buckets.length) throw new NoDataError("no data amounts found on page");
      return { buckets };
    });
  },

  async discover(outDir: string): Promise<void> {
    await withPage({ mobile: c.mobileViewport }, async (page, captured) => {
      await login(page);
      const text = await readUsageText(page);
      await mkdir(outDir, { recursive: true });
      await writeFile(path.join(outDir, "page.txt"), text);
      await writeFile(path.join(outDir, "page.html"), await page.content());
      await page.screenshot({ path: path.join(outDir, "page.png"), fullPage: true });
      await writeFile(path.join(outDir, "page-url.txt"), page.url());
      // JSON calls the site made: a data endpoint here is even more reliable than HTML text
      await writeFile(
        path.join(outDir, "json-responses.json"),
        JSON.stringify(
          captured.map((r) => ({ url: r.url, status: r.status, body: r.body.slice(0, 4000) })),
          null,
          2,
        ),
      );
      const parsed = parseBuckets(text, config.amountMeans);
      await writeFile(path.join(outDir, "parsed.json"), JSON.stringify(parsed, null, 2));
      console.log(`Landed on: ${page.url()}`);
      console.log(`Parsed ${parsed.length} bucket(s) from the page text.`);
      console.log(`Wrote page.txt, page.html, page.png, json-responses.json, parsed.json to ${outDir}`);
    });
  },
};
