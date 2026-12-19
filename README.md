# nas-data-api

Logs in to your mobile provider's website from your NAS, reads your data balance, and serves
just the numbers as JSON for a Home Screen widget. Node 20+ / TypeScript / Playwright.
Cell C is implemented; MTN is added the same way (`src/providers/`).

```
Cell C website  <--(Playwright, every ~45 min)--  nas-data-api  --(Cloudflare Tunnel)-->  widget
                                                 GET /d-xxxx/cellc.json
```

The JSON contains only GB numbers, bucket names, expiry text and timestamps. No phone number, name or password.

## 1. Run on your Mac (VS Code)

```bash
npm install
npx playwright install chromium
cp .env.example .env      # fill CELLC_USER and CELLC_PASS yourself
npm run test:parse        # parser self-test, no network
```

## 2. First run: find the data on the page ("discover")

I could not log in to Cell C myself, so the first run is for finding where the balance lives.
Watch it happen with a visible browser:

```bash
HEADED=1 npm run discover
```

It logs in and writes to `data/discover/cellc-<time>/`:

| file | use |
|---|---|
| `page.png` / `page.txt` | what the page shows after login |
| `page-url.txt` | where it landed |
| `parsed.json` | what the parser found |
| `json-responses.json` | JSON calls the site made. A data-balance call here is the most reliable source |

Then tune `.env`:

- Balance is on a different page: set `CELLC_USAGE_URL` to that page (open it in the headed browser, copy the URL).
- Parser found nothing, or picked up junk: right-click the balance block in Chrome DevTools -> copy a CSS selector -> `CELLC_USAGE_SELECTOR`.
- Numbers are swapped (used vs left): set `AMOUNT_MEANS=used` or `left`.
- Login step fails: set `CELLC_LOGIN_OPEN_SELECTOR`, `CELLC_USERNAME_SELECTOR`, `CELLC_PASSWORD_SELECTOR`, `CELLC_SUBMIT_SELECTOR`.
- Site says "check the mobile version": set `CELLC_MOBILE=1`.

Check the result with `npm run once`. Don't share the `data/discover` folder: it contains your account page.

If `json-responses.json` shows a clean balance endpoint, send me that file's relevant entry (redact personal numbers) and I'll switch the scraper to call it directly. That is faster and more robust than reading text.

## 3. Deploy on the UGREEN NAS

Copy the folder (without `node_modules`) to the NAS, then:

```bash
cp .env.example .env      # fill in credentials + a random PUBLIC_PREFIX, e.g. /d-k4x92m
mkdir -p data && chown 1000:1000 data
docker compose up -d --build
docker compose logs -f
curl http://127.0.0.1:8080/d-k4x92m/cellc.json
```

## 4. Cloudflare

Zero Trust -> Networks -> Tunnels -> your tunnel -> Public Hostname: `data.savr.world` -> `http://localhost:8080`
(or `http://nas-data-api:8080` if cloudflared is in the same compose network).
Add a WAF rate-limiting rule on `data.savr.world` (e.g. 30 requests/min per IP).

Widget URL: `https://data.savr.world/d-k4x92m/cellc.json`

## Response

```json
{
  "provider": "cellc", "ok": true,
  "updatedAt": "2026-12-19T07:12:00.000Z", "checkedAt": "2026-12-19T07:12:00.000Z", "error": null,
  "usedGB": 6.8, "leftGB": 3.2, "totalGB": 10,
  "buckets": [{ "name": "Anytime data", "leftMB": 3277, "usedMB": 6963, "totalMB": 10240, "expires": "15 Jan 2027" }]
}
```

`ok:false` means the last check failed and the numbers are the last good ones. `error` is `login-failed`, `no-data`, `scrape-failed` or `paused`.

## Safety behaviour

- After one failed login the scraper stops for that provider until you restart it, so a wrong password can't lock your account.
- Scrapes are at most every 15 min (default 45) with random jitter.
- The server is read-only and takes no input that reaches the scraper.
- Credentials live only in `.env` on your machines, never in the JSON, logs or the widget.
- Rotate your Cell C password: it was pasted into a chat earlier.
