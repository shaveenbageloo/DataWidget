import http from "node:http";
import { config } from "./config.js";
import { getSnapshot } from "./store.js";

/**
 * GET {PUBLIC_PREFIX}/<provider>.json  -> latest snapshot (usage numbers only)
 * GET /healthz                         -> "ok"
 * Everything else is 404. Read-only, no query handling, no user input reaches the scrapers.
 */
export function startServer(providers: string[]): http.Server {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://x");
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405).end();
      return;
    }
    if (url.pathname === "/healthz") {
      res.writeHead(200, { "content-type": "text/plain" }).end("ok");
      return;
    }
    const prefix = `${config.publicPrefix}/`;
    if (url.pathname.startsWith(prefix) && url.pathname.endsWith(".json")) {
      const name = url.pathname.slice(prefix.length, -".json".length);
      const snap = providers.includes(name) ? getSnapshot(name) : undefined;
      if (snap) {
        res.writeHead(200, {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "public, max-age=60",
          "x-content-type-options": "nosniff",
        });
        res.end(req.method === "HEAD" ? undefined : JSON.stringify(snap));
        return;
      }
    }
    res.writeHead(404, { "content-type": "text/plain" }).end("not found");
  });
  server.listen(config.port, "0.0.0.0", () =>
    console.log(`API listening on :${config.port}  ->  ${config.publicPrefix}/<provider>.json`),
  );
  return server;
}
