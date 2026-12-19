import path from "node:path";
import { config } from "./config.js";
import { cellc } from "./providers/cellc.js";
import { startServer } from "./server.js";
import { loadPrevious, runProvider } from "./store.js";
import type { Provider } from "./types.js";

// Add MTN later: create src/providers/mtn.ts exporting a Provider and list it here.
const providers: Provider[] = [cellc];
const active = providers.filter((p) => p.enabled);

const [cmd] = process.argv.slice(2);

async function main() {
  if (!active.length) {
    console.error(
      "No provider enabled. Create a .env file in this folder (copy .env.example)\n" +
        "and set CELLC_USER and CELLC_PASS.",
    );
    process.exit(1);
  }
  console.log(`Providers: ${active.map((p) => p.name).join(", ")}   data folder: ${path.resolve(config.dataDir)}`);

  if (cmd === "discover") {
    for (const p of active) {
      const dir = path.join(config.dataDir, "discover", `${p.name}-${Date.now()}`);
      await p.discover(dir);
    }
    return;
  }

  if (cmd === "once") {
    for (const p of active) console.log(JSON.stringify(await runProvider(p), null, 2));
    return;
  }

  for (const p of active) await loadPrevious(p.name);
  startServer(active.map((p) => p.name));

  const loop = async (p: Provider) => {
    const snap = await runProvider(p);
    console.log(`[${p.name}] ${snap.ok ? "ok" : snap.error} left=${snap.leftGB}GB used=${snap.usedGB}GB`);
    const jitter = 1 + (Math.random() - 0.5) * 0.2; // ±10%
    setTimeout(() => void loop(p), config.intervalMin * 60_000 * jitter);
  };
  // stagger providers so two headless browsers never run at once
  active.forEach((p, i) => setTimeout(() => void loop(p), i * 90_000));
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
