// Load ./.env when running locally (Docker passes the same values in as real env vars).
try {
  process.loadEnvFile();
} catch {
  /* no .env file: fine in Docker */
}

const num = (v: string | undefined, d: number): number => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) ? n : d;
};
const flag = (v: string | undefined): boolean => /^(1|true|yes)$/i.test(v ?? "");
const opt = (v: string | undefined): string | undefined => (v && v.trim() ? v.trim() : undefined);

export const config = {
  port: num(process.env.PORT, 8080),
  dataDir: process.env.DATA_DIR ?? "./data",
  /** minutes between scrapes (min 15 so we never hammer the provider) */
  intervalMin: Math.max(15, num(process.env.SCRAPE_INTERVAL_MIN, 45)),
  /** Public path prefix. Use something non-obvious, e.g. /d-7f3k29 */
  publicPrefix: (process.env.PUBLIC_PREFIX ?? "/d").replace(/\/+$/, ""),
  headed: flag(process.env.HEADED),
  /** Does the number on the page mean what is LEFT or what is USED when the text doesn't say? */
  amountMeans: (process.env.AMOUNT_MEANS === "used" ? "used" : "left") as "left" | "used",

  cellc: {
    user: opt(process.env.CELLC_USER),
    pass: process.env.CELLC_PASS,
    homeUrl: process.env.CELLC_HOME_URL ?? "https://www.cellc.co.za/cellc/home",
    /** Page that shows the data balance after login (set after running `npm run discover`) */
    usageUrl: opt(process.env.CELLC_USAGE_URL),
    /** CSS selector that wraps the data balance block (optional, narrows the text we parse) */
    usageSelector: opt(process.env.CELLC_USAGE_SELECTOR),
    loginOpenSelector: opt(process.env.CELLC_LOGIN_OPEN_SELECTOR),
    usernameSelector: opt(process.env.CELLC_USERNAME_SELECTOR),
    passwordSelector: opt(process.env.CELLC_PASSWORD_SELECTOR),
    submitSelector: opt(process.env.CELLC_SUBMIT_SELECTOR),
    mobileViewport: flag(process.env.CELLC_MOBILE),
  },
};
