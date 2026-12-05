# Argus

> Point Argus at a token to prove which contract it really is — then it keeps a
> server-side vigil and pushes you the moment the story changes. Because nothing
> on Solana watches a token **after** you buy it.

Built for **Long Tail — Seeker Mobile Apps with Coingecko Data** (Superteam × CoinGecko).

## The problem

- **Nothing watches a token after the buy.** Dev-opened "fake graduation" pools are
  emptied in a median of ~12 minutes; slow rugs keep every scanner green for days.
  Every tool stops at the pre-trade moment.
- **Pre-buy checks miss the moment.** "You have to remember to check before you buy…
  most rugs happen in the 2–3 minute window where you're aping in." The verification
  window is longer than the decision window.
- **Fake tokens.** People paste a contract address from a Telegram call and buy a clone.
- **"Green score, still rugged."** A score is a snapshot; liquidity moves, locks
  expire, holders reshuffle within hours.

Argus is deliberately **not** a safety score and **not** a buy button. It is a
camera that proves provenance and a watchdog that subtracts risk over time.

## What it does

1. **Scan / paste** a QR, link, Solana Pay URI or raw mint. Argus extracts the
   contract and resolves the canonical token.
2. **Verified / not / what we can't check.** One screen that shows what Argus can
   prove and — explicitly — what it can't. No bare verdicts.
3. **Start the vigil.** The server polls CoinGecko on a cadence and diffs each token
   against its last snapshot. When an authority changes, the dev sells, holders leave
   or liquidity drains, you get an alert — every alert carrying the two datapoints
   that fired it.

Supporting surfaces:

- **Discover** — fresh and trending Solana pools, right in the Add screen.
- **Vigil settings** — check cadence (1/5/15 min) and alert sensitivity
  (relaxed / normal / paranoid).
- **Home-screen widget** — watch health and the latest alert at a glance.
- **✍︎ Seeker verified** chip when the connected wallet holds a Seeker Genesis Token.

## Screens

1. **Watch** — the tokens you hold, each with a health dot and last-checked time.
2. **Add** — scan or paste, resolve, confirm.
3. **Token** — headline price/liquidity, "what Argus verifies" vs "what it can't",
   and the alert history.
4. **Alerts** — the chronological feed.
5. **Settings** (template) — cluster and theme.

## How CoinGecko API is used

Every number Argus shows comes from CoinGecko; the alert rules are computed by
Argus (not CoinGecko fields).

| Purpose | Endpoint | Plan |
|---|---|---|
| Identity, mint/freeze authority, GT Score, dev holding, holders | `/onchain/networks/solana/tokens/{address}/info` | All |
| Market data + top pools (liquidity, our LP-drain proxy) | `/onchain/networks/solana/tokens/{address}?include=top_pools` | All |
| Price / 24h change | `/onchain/simple/networks/solana/token_price/{addresses}` | All |
| Holder concentration | `/onchain/networks/solana/tokens/{address}/top_holders` | Analyst |

The Vigil re-reads these on a cadence and diffs the normalized snapshot
(`src/features/argus/data-access/token-snapshot.ts`).

**Honest gaps (shown in-app, not hidden):** CoinGecko has no LP-lock field, no
honeypot check on Solana (`is_honeypot` returns `unknown`), no funding/insider
graph and no wallet labels. Liquidity *drain* is approximated from top-pool
reserves. Argus never claims a token is safe.

Data attributed to CoinGecko wherever shown (see `docs/PLAN.md` → attribution).

## How Solana Mobile is used

- A **native Android app** scaffolded from the official Solana Mobile template
  (`solana-mobile` CLI) — Expo + React Native + `@solana/kit` + Uniwind.
- **Mobile Wallet Adapter** via `@wallet-ui/react-native-kit` (`MobileWalletProvider`)
  for the connect + sign flow.
- Planned: sign a **watch intent** memo transaction so starting the vigil leaves an
  onchain, timestamped receipt, and show a **Seeker Genesis Token** badge for verified
  Seekers.
- The product is phone-native: the camera proves provenance at the moment of the
  cue, and push + a home-screen widget are how a phone tells you *before* it hurts.

## Architecture

```
safesnap/ (Expo app)                     server/ (Vercel, Node)
  camera / paste → resolve mint            /argus/*  control + alerts
  CoinGecko client → proxy or direct        interval  poll → diff → alerts
  MMKV watchlist + snapshots                proxy *   → CoinGecko (holds the key)
  on-device vigil → local notifications     optional  FCM push
```

The app's on-device vigil proves the loop in a demo with zero cloud setup; the
server is the production path and ships in this repo.

## Setup

### App

```bash
cd safesnap
npm install
cp .env.example .env        # set EXPO_PUBLIC_ARGUS_API_URL to your server (recommended)
npm run android             # dev client (native modules → not Expo Go)
```

### Server (recommended — keeps the key off the device, deploys on Vercel)

```bash
cd server
npm install
npm run build:vercel          # bundles api/handler.js (esbuild, self-contained)
vercel deploy --prod          # first run links/creates the project
vercel env add COINGECKO_API_KEY production   # paste your Analyst key
vercel deploy --prod          # redeploy so the env var is present
```

If the deployment is protected, turn off **Vercel Authentication**
(Project → Settings → Deployment Protection) so the app can reach it. Then set
`EXPO_PUBLIC_ARGUS_API_URL=https://<your-project>.vercel.app`.

## Tests

```bash
npm test   # 14 cases: alert engine (9) + Solana address parser (5)
```

The alert engine and the address parser are pure and run under Node's native TS
execution — no test framework, no native modules.

### Build the APK in CI

`.github/workflows/android-apk.yml` builds an installable release APK on a clean
runner (prebuild + Gradle, no Expo account). Trigger it on a tag or manually:

1. Push this folder to a public GitHub repo.
2. **Settings → Secrets and variables → Actions → Variables** → add `ARGUS_API_URL`
   = your deployed server URL (baked into the JS bundle at build time).
3. Run **Actions → Build Android APK → Run workflow**, or `git tag v1.0.0 && git push --tags`.
4. Download the `argus-apk` artifact, or grab it from the auto-created Release.

## Track: Seeker Mobile Apps

- [x] Official template (`solana-mobile`), native Android, dev client
- [x] Coingecko API at the core, attributed
- [x] MWA connect/sign flow + onchain watch-intent memo
- [x] Camera QR scan + local push notifications (on-device vigil)
- [x] Vercel server: proxy + `/argus/vigil` watchdog
- [ ] Installable APK (release)
- [ ] ≤3 min demo video
- [x] Home-screen widget (`react-native-android-widget`) showing watch health

## Non-goals

No trade execution. No "safety score". No custom onchain program. No PWA or
wrapped web app.

## Tech

`@solana/kit` · `@wallet-ui/react-native-kit` · Expo · React Native · HeroUI Native ·
Uniwind (Tailwind for RN) · TanStack Query · nanostores · react-native-mmkv ·
Vercel (Node).
