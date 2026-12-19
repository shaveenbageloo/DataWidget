export interface Bucket {
  name: string;
  leftMB: number | null;
  usedMB: number | null;
  totalMB: number | null;
  expires: string | null;
}

/** What the widget reads. Deliberately contains no personal details. */
export interface Snapshot {
  provider: string;
  /** false = the latest check failed; buckets are then the last good values */
  ok: boolean;
  /** ISO time of the last SUCCESSFUL scrape (null if never) */
  updatedAt: string | null;
  /** ISO time of the last attempt */
  checkedAt: string;
  /** short code only: login-failed | scrape-failed | no-data | paused */
  error: string | null;
  usedGB: number | null;
  leftGB: number | null;
  totalGB: number | null;
  buckets: Bucket[];
}

export interface ScrapeResult {
  buckets: Bucket[];
}

export interface Provider {
  name: string;
  enabled: boolean;
  scrape(): Promise<ScrapeResult>;
  /** Dump page text, HTML, screenshot and JSON responses to help find the data. */
  discover(outDir: string): Promise<void>;
}

export class LoginError extends Error {}
export class NoDataError extends Error {}
