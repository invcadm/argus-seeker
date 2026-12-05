# Argus server (Vercel)

The off-device vigil, deployed as a Vercel Function. It is the recommended
CoinGecko access path for the app, so no API key ships in the APK.

## What it does

- **Proxy:** any path is rewritten to the function and forwarded to CoinGecko
  with `x-cg-pro-api-key` attached. Point the app's
  `EXPO_PUBLIC_ARGUS_API_URL` at this deployment and the app talks to CoinGecko
  through it — no key on the device.
- **Control + watchdog:** `/argus/watch`, `/argus/alerts`, `/argus/subscribe`,
  and a one-shot `/argus/vigil` that polls watched tokens once, diffs against the
  last snapshot and stores alerts. Trigger `/argus/vigil` from any cron.

Vercel is serverless, so there is no always-on interval. The app's on-device
vigil is the primary loop; `/argus/vigil` is for an external scheduler.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/argus/health` | liveness + watch count |
| GET | `/argus/watch` | list watched addresses |
| POST | `/argus/watch` | `{ address }` — start watching |
| DELETE | `/argus/watch/:address` | stop watching |
| GET | `/argus/alerts` | stored alerts |
| POST | `/argus/subscribe` | `{ token }` — register a push token |
| GET/POST | `/argus/vigil` | run one vigil cycle |
| *any* | anything else | proxied to CoinGecko |

## Deploy

```bash
cd server
npm install
npm run build:vercel                 # esbuild -> self-contained api/handler.js
vercel deploy --prod                 # first run links/creates the project
vercel env add COINGECKO_API_KEY production   # paste the Analyst key, redeploy after
vercel deploy --prod
```

- `api/handler.js` is a build artifact: run `npm run build:vercel` after changing
  anything in `src/` before deploying.
- Turn off **Vercel Authentication** (Project → Settings → Deployment Protection)
  or external requests hit the login page.
- `vercel.json` rewrites every path to `/api/handler` with the original path in
  `__p`; the function restores it and routes.

## Serverless caveats

- State persists to `DATA_DIR` (default `/tmp/argus` on Vercel) — **ephemeral and
  per-instance**. The proxy is stateless and always correct; watchlist/alert state
  may reset on cold starts or differ across instances. For durable state, point
  `DATA_DIR` at a mounted volume or swap in a KV store.
- One function handles everything; heavy `/argus/vigil` runs are bounded by the
  function timeout, so watch only a handful of tokens per invocation.

## Local run (long-lived)

```bash
cd server
npm install
COINGECKO_API_KEY=<key> npm start    # tsx, interval vigil every POLL_INTERVAL_MS
```

## Notes / limits

- Alert thresholds in `src/alerts.ts` mirror the app's
  `src/features/argus/data-access/alert-engine.ts`. Keep the two in sync.
- No LP-lock or honeypot field on Solana in CoinGecko; liquidity drain is
  approximated from top-pool reserves. Argus never claims a token is "safe".
