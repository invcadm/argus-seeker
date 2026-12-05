# Argus Worker

The off-device vigil. Deployed to Cloudflare Workers; it is the recommended
CoinGecko access path for the app (so no API key ships in the APK).

## What it does

- **Proxy:** any request whose path does not start with `/argus` is forwarded to
  CoinGecko with `x-cg-pro-api-key` attached. Point the app's
  `EXPO_PUBLIC_ARGUS_API_URL` at this Worker and the app talks to CoinGecko
  through it — no key on the device.
- **Watchdog:** a cron trigger (`*/5 * * * *`) polls every watched token, diffs
  the snapshot against the last one using the shared alert rules, and stores
  alerts. Optionally pushes via FCM.

## Routes

| Method | Path | Purpose |
|---|---|---|
| GET | `/argus/health` | liveness + watch count |
| GET | `/argus/watch` | list watched addresses |
| POST | `/argus/watch` | `{ address }` — start watching |
| DELETE | `/argus/watch/:address` | stop watching |
| GET | `/argus/alerts` | stored alerts (the app reads these) |
| POST | `/argus/subscribe` | `{ token }` — register a push token |
| *any* | anything else | proxied to CoinGecko |

## Setup

```bash
cd server
npm install
npx wrangler kv namespace create ARGUS_KV   # paste the id into wrangler.toml
npx wrangler secret put COINGECKO_API_KEY   # your hackathon Analyst key
npx wrangler secret put FCM_SERVER_KEY      # optional, for push
npm run deploy
```

Then set `EXPO_PUBLIC_ARGUS_API_URL=https://<your-worker>.workers.dev` in the
app's `.env` and rebuild.

## Notes / limits

- The alert thresholds in `src/alerts.ts` mirror the app's
  `src/features/argus/data-access/alert-engine.ts`. Keep the two in sync.
- Webhooks are out of scope for the hackathon, so alerts are poll-based; pick a
  cadence your CoinGecko rate limit can afford (`*/5` = 12 polls/hour/token).
- FCM delivery is best-effort. The demo-safe path is the app's own notifications
  plus the `/argus/alerts` feed.
- CoinGecko has no LP-lock or honeypot field on Solana; liquidity drain is
  approximated from top-pool reserves. Argus never claims a token is "safe".
