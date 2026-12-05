# Argus server (Railway)

The off-device vigil, deployed as a long-lived Node service on Railway. It is the
recommended CoinGecko access path for the app, so no API key ships in the APK.

## What it does

- **Proxy:** any request whose path does not start with `/argus` is forwarded to
  CoinGecko with `x-cg-pro-api-key` attached. Point the app's
  `EXPO_PUBLIC_ARGUS_API_URL` at this service and the app talks to CoinGecko
  through it — no key on the device.
- **Watchdog:** an interval (`POLL_INTERVAL_MS`, default 5 min) polls every
  watched token, diffs the snapshot against the last one using the shared alert
  rules, and stores alerts. Optionally pushes via FCM.

State persists to `DATA_DIR/state.json` (default `./data`). On Railway the
filesystem is ephemeral, so mount a volume and set `DATA_DIR=/data` if you want
state to survive redeploys.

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

## Deploy on Railway

```bash
cd server
npm install
railway up            # signs in if needed, creates the project/service, deploys
```

Then set variables (Railway → service → Variables, or CLI):

```bash
railway variables --set COINGECKO_API_KEY=<your Analyst key>
# optional:
railway variables --set POLL_INTERVAL_MS=300000
railway variables --set DATA_DIR=/data          # with a mounted volume
railway variables --set FCM_SERVER_KEY=<...>    # push
```

Railway injects `PORT`; the server listens on `0.0.0.0:$PORT`. Generate a public
domain (Railway → Settings → Networking) and use it as the app's
`EXPO_PUBLIC_ARGUS_API_URL`.

Health check: `GET /argus/health`.

## Local run

```bash
cd server
npm install
COINGECKO_API_KEY=<key> npm start
```

## Notes / limits

- Alert thresholds in `src/alerts.ts` mirror the app's
  `src/features/argus/data-access/alert-engine.ts`. Keep the two in sync.
- Webhooks are out of scope for the hackathon, so alerts are poll-based.
- FCM delivery is best-effort. The demo-safe path is the app's own notifications
  plus the `/argus/alerts` feed.
- CoinGecko has no LP-lock or honeypot field on Solana; liquidity drain is
  approximated from top-pool reserves. Argus never claims a token is "safe".
