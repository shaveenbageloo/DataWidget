# nas-data-api

Node 20+ / TypeScript (ESM, NodeNext) / Playwright 1.49.1.
Scrapes mobile data balances from provider websites and serves only the numbers as JSON.

## Goal
- Runs in Docker on a UGREEN NAS, exposed through a Cloudflare Tunnel at `data.savr.world`.
- An iPhone Home Screen widget (built separately in the Claude mobile app) fetches
  `https://data.savr.world/<PUBLIC_PREFIX>/cellc.json`.
- Providers: Cell C (implemented, untested against the live site), MTN (to do).

## Current status / next steps
1. Cell C: run `HEADED=1 npm run discover`, check `data/discover/cellc-*/page.png`, `page.txt`,
   `parsed.json`, `json-responses.json`. Cell C needs only username + password (no OTP).
2. Tune `.env` (`CELLC_USAGE_URL`, `CELLC_USAGE_SELECTOR`, `AMOUNT_MEANS`, `CELLC_*_SELECTOR`)
   until `parsed.json` lists the real data buckets. If `json-responses.json` shows a clean balance
   endpoint, switch the scraper to call it directly (more robust than parsing text).
3. `npm run once`, then `npm run dev` and `curl localhost:8080/<PUBLIC_PREFIX>/cellc.json`.
4. Deploy with `docker compose up -d --build` on the NAS; add the tunnel hostname + a WAF rate limit.
5. Add MTN as `src/providers/mtn.ts` (same `Provider` interface) and register it in `src/index.ts`.

## Layout
- `src/providers/*.ts`: one file per provider (`scrape()` and `discover()`).
- `src/parse.ts`: turns page text into buckets (GB/MB, used/left/total). Tests: `npm run test:parse`.
- `src/store.ts`: runs a provider, keeps last good snapshot, writes `data/<provider>.json`.
- `src/server.ts`: read-only HTTP API. `src/config.ts`: env vars (loads `.env` locally).

## Commands
`npm run typecheck` | `npm run test:parse` | `npm run discover` | `npm run once` | `npm run dev` | `npm run build`

## Rules (do not break)
- NEVER read, print, log, commit or echo `.env`, credentials, or anything in `data/discover/`
  (it contains the user's logged-in account page). Work from `parsed.json` summaries with personal
  numbers redacted, or ask the user to paste a redacted excerpt.
- Credentials only come from env vars. Never hard-code them, never put them in the JSON output,
  error messages, logs or Docker image.
- The public JSON must stay free of phone number, name, account or any personal detail:
  only GB numbers, bucket names, expiry text and timestamps.
- A failed login must stop that provider until restart (account lockout risk). Don't add retry loops
  around login. Keep scrape interval >= 15 min with jitter.
- The widget cannot send keys or tokens, so the endpoint is public-by-URL: keep the
  `PUBLIC_PREFIX` non-obvious and rely on Cloudflare rate limiting.
- Keep the Dockerfile base image tag in step with the pinned `playwright` version.
- Keep the API response shape stable (the widget depends on it): see README "Response".
