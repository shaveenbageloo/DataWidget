import type { Bucket } from "./types.js";

const UNIT = "(TB|GB|MB|KB)";
const AMOUNT = `(\\d+(?:[.,]\\d+)?)\\s*${UNIT}`;
const QUAL = "(used|remaining|left|available)";

// "3.2 GB remaining of 10 GB", "1.2GB of 10GB", "3.2 GB / 10 GB"
const reOf = new RegExp(`${AMOUNT}\\s*${QUAL}?\\s*(?:of|out of|/)\\s*${AMOUNT}`, "i");
// "3.2 GB remaining" (qualifier REQUIRED so promo text like "10GB Anytime" is ignored)
const reSingle = new RegExp(`${AMOUNT}\\s*${QUAL}`, "i");
// "remaining: 3.2 GB"
const reLead = new RegExp(`${QUAL}\\s*:?\\s*${AMOUNT}`, "i");
const reExpiry = /(?:expires?(?:\s+on)?|valid\s+(?:until|till|to)|renews?(?:\s+on)?)\s*:?\s*([^\n|]{3,40})/i;
// Card layout: the amount alone on its line, label on the next line ("169.29 GB" / "Data").
// Only accepted when the next line starts with "Data", so stray amounts are ignored.
const reBare = new RegExp(`^${AMOUNT}$`, "i");
const reDataLabel = /^data\b/i;

const MB: Record<string, number> = { KB: 1 / 1024, MB: 1, GB: 1024, TB: 1024 * 1024 };

export function toMB(value: string, unit: string): number {
  return parseFloat(value.replace(",", ".")) * (MB[unit.toUpperCase()] ?? 1);
}

const clean = (s: string) => s.replace(/[:\-–|•]+\s*$/, "").replace(/^\s*[:\-–|•]+/, "").trim();
const round = (n: number) => Math.round(n * 10) / 10;

export function parseBuckets(text: string, amountMeans: "left" | "used" = "left"): Bucket[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const out: Bucket[] = [];
  const seen = new Set<string>();

  const nameFor = (i: number, prefix: string): string => {
    const p = clean(prefix);
    if (p && !/^\d/.test(p)) return p.slice(0, 40);
    for (let k = i - 1; k >= Math.max(0, i - 2); k--) {
      const l = lines[k]!;
      if (l.length <= 50 && !new RegExp(AMOUNT, "i").test(l)) return clean(l);
    }
    return "Data";
  };

  const expiryFor = (i: number): string | null => {
    for (let k = i; k <= Math.min(lines.length - 1, i + 2); k++) {
      const m = reExpiry.exec(lines[k]!);
      if (m) return clean(m[1]!);
    }
    return null;
  };

  lines.forEach((line, i) => {
    let left: number | null = null;
    let used: number | null = null;
    let total: number | null = null;
    let prefix = "";
    let nameOverride: string | null = null;

    const of = reOf.exec(line);
    if (of) {
      const a = toMB(of[1]!, of[2]!);
      total = toMB(of[4]!, of[5]!);
      const q = (of[3] ?? "").toLowerCase();
      const meansUsed = q ? q === "used" : amountMeans === "used";
      if (meansUsed) { used = a; left = Math.max(0, total - a); }
      else { left = a; used = Math.max(0, total - a); }
      prefix = line.slice(0, of.index);
    } else {
      const single = reSingle.exec(line);
      const lead = single ? null : reLead.exec(line);
      if (single) {
        const a = toMB(single[1]!, single[2]!);
        if (single[3]!.toLowerCase() === "used") used = a; else left = a;
        prefix = line.slice(0, single.index);
      } else if (lead) {
        const a = toMB(lead[2]!, lead[3]!);
        if (lead[1]!.toLowerCase() === "used") used = a; else left = a;
        prefix = line.slice(0, lead.index);
      } else {
        const bare = reBare.exec(line);
        const nextLine = lines[i + 1] ?? "";
        if (!bare || !reDataLabel.test(nextLine)) return;
        const a = toMB(bare[1]!, bare[2]!);
        if (amountMeans === "used") used = a; else left = a;
        nameOverride = clean(nextLine);
      }
    }

    const name = nameOverride ?? nameFor(i, prefix);
    const key = `${name}|${left}|${used}|${total}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      name,
      leftMB: left === null ? null : round(left),
      usedMB: used === null ? null : round(used),
      totalMB: total === null ? null : round(total),
      expires: expiryFor(i),
    });
  });

  return out;
}

export function totals(buckets: Bucket[]) {
  const sum = (f: (b: Bucket) => number | null) => {
    const v = buckets.map(f).filter((x): x is number => x !== null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / 1024) * 100) / 100 : null;
  };
  return {
    usedGB: sum((b) => b.usedMB),
    leftGB: sum((b) => b.leftMB),
    totalGB: sum((b) => b.totalMB),
  };
}
