import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { config } from "./config.js";
import { totals } from "./parse.js";
import type { Provider, Snapshot } from "./types.js";
import { LoginError, NoDataError } from "./types.js";

const snapshots = new Map<string, Snapshot>();
const authFailed = new Set<string>();
const failures = new Map<string, number>();

const file = (name: string) => path.join(config.dataDir, `${name}.json`);

export const getSnapshot = (name: string): Snapshot | undefined => snapshots.get(name);

export async function loadPrevious(name: string): Promise<void> {
  try {
    snapshots.set(name, JSON.parse(await readFile(file(name), "utf8")) as Snapshot);
  } catch {
    /* first run */
  }
}

async function persist(s: Snapshot): Promise<void> {
  await mkdir(config.dataDir, { recursive: true });
  const tmp = `${file(s.provider)}.tmp`;
  await writeFile(tmp, JSON.stringify(s));
  await rename(tmp, file(s.provider));
}

function empty(name: string): Snapshot {
  return {
    provider: name, ok: false, updatedAt: null, checkedAt: new Date().toISOString(),
    error: null, usedGB: null, leftGB: null, totalGB: null, buckets: [],
  };
}

export async function runProvider(p: Provider): Promise<Snapshot> {
  const prev = snapshots.get(p.name) ?? empty(p.name);
  const now = new Date().toISOString();

  if (authFailed.has(p.name)) {
    const s = { ...prev, ok: false, checkedAt: now, error: "paused" };
    snapshots.set(p.name, s);
    return s;
  }

  try {
    const { buckets } = await p.scrape();
    failures.set(p.name, 0);
    const s: Snapshot = {
      provider: p.name, ok: true, updatedAt: now, checkedAt: now, error: null,
      ...totals(buckets), buckets,
    };
    snapshots.set(p.name, s);
    await persist(s);
    return s;
  } catch (e) {
    failures.set(p.name, (failures.get(p.name) ?? 0) + 1);
    let code = "scrape-failed";
    if (e instanceof LoginError) {
      // Wrong password / changed login page: stop until restart so the account is not locked.
      authFailed.add(p.name);
      code = "login-failed";
    } else if (e instanceof NoDataError) code = "no-data";
    console.error(`[${p.name}] ${code}: ${(e as Error).message}`); // message never contains credentials
    const s = { ...prev, ok: false, checkedAt: now, error: code };
    snapshots.set(p.name, s);
    await persist(s).catch(() => {});
    return s;
  }
}
