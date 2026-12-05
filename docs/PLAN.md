# Argus — build plan

> Repo folder stays `safesnap`; product is rebranded **Argus** (the hundred-eyed watchman).
> Track: Long Tail — Seeker Mobile Apps with CoinGecko Data. Deadline **15 Dec 2026, 23:59 UTC**. Results 22 Dec.

## One-liner

> **Argus points its camera at a token to prove which contract it really is, then keeps a server-side vigil and pushes you the moment the story changes — because nothing on Solana watches a token *after* you buy it.**

## The problem (evidence)

From `../reports/Solana mobile token app problems.md` and `../research_notes/...`:

- **Nothing watches a token after the buy.** 451,402 dev-opened "fake graduation" pools, **99% emptied, median 12 minutes**. Slow rugs keep every scanner green for ~2 weeks. No consumer tool re-checks continuously. → *uncontested surface.*
- **Pre-buy checks miss the moment.** "You have to remember to check before you buy… most rugs happen in the 2–3 min window where you're aping in fast." Verification window > decision window. → phone reaches the moment-of-cue.
- **Fake/clone tokens.** "I bought a fake WIF because I copied a contract address from Telegram." A provenance problem, not a scoring problem. → camera-native.
- **"Green score, still rugged."** Score-first tools output verdicts without falsifiers. A new score brand starts discounted.

**Anti-patterns the evidence kills:**
- Not a "safety score" (CoinGecko has no LP-lock, no Solana honeypot, no insider graph, no wallet tags → a "safe" claim would overclaim).
- Not "make buying easier" (the FOMO app: **90% of 829,539 wallets lost *despite* a clean one-tap flow**). We **subtract and watch**, we don't add buy surface.
- No buy button. No verdict brand.

## What Argus is

Two halves, one loop:

1. **Front door — camera resolve (MintProof).** Scan a QR / paste an address → resolve the **canonical mint** via CoinGecko identity (`/coins/{id}/contract/{address}`, `coingecko_coin_id`, `gt_verified`) → one screen that says **verified / unverified / what we couldn't check / what would change our mind**. It claims *provenance*, never *safety*.
2. **The vigil — Sentinel.** Adding a token starts a **server-side watch**. A worker polls CoinGecko on a cadence, diffs against the last snapshot, and pushes when a signal flips: mint/freeze authority change, dev holding change, top-holder concentration jump, holder-count collapse, liquidity drain, price break. Home-screen widget shows watch health at a glance.

## Screens (5)

1. **Watch** (tab, home) — list of watched tokens with live price + a health dot + "last checked". Empty state drives to camera.
2. **Scan / Add** — camera (QR) or paste; resolve → confirm card → "Watch this token".
3. **Token detail** — price/liquidity/holders headline, **"what Argus verifies" vs "what it can't"**, the exact signal values with a source link, and the alert history.
4. **Alerts** (tab) — chronological alert feed, each with the delta that fired it and a deep link to the token.
5. **Settings** — cluster, notification permission, watch cadence, attribution/about.

## Architecture

```
safesnap/ (Expo app)                 server/ (Railway Node + interval)
  camera → parse address               cron every N min:
  CoinGecko identity resolve             load watchlist (KV)
  MMKV watchlist + snapshots             GET CoinGecko per token
  Alerts feed                            diff vs last snapshot
  expo-notifications (local, demo)  ◄──  POST alerts → FCM (prod)
  FCM token register (prod)     ──►      KV snapshots + alerts
```

- **Why server-side:** Android cannot hold an always-on connection or sign in the background. Polling the chain on-device is unreliable — the vigil must run off-device and wake the phone with a push.
- **Demo path:** in-app watcher (`refetchInterval`) fires **local notifications**, so a judge sees a live alert without any cloud setup. The server is the production path and ships in-repo.
- **Env:** `COINGECKO_API_KEY` never in the APK. App calls a **proxy** (`EXPO_PUBLIC_ARGUS_API_URL`); the server holds the key. `.env.example` committed, real keys never.

## CoinGecko endpoints (Analyst tier, from research)

| Purpose | Endpoint | Gating |
|---|---|---|
| Identity + security + dev | `/onchain/networks/solana/tokens/{address}/info` | All |
| Market + top pools (liquidity) | `/onchain/networks/solana/tokens/{address}?include=top_pools` | All |
| Price / 24h | `/onchain/simple/networks/solana/token_price/{addresses}` | All |
| Holder concentration | `/onchain/networks/solana/tokens/{address}/top_holders` | Analyst |
| Holder trend | `/onchain/networks/solana/tokens/{address}/holders_chart` | Analyst |
| Who is winning | `/onchain/networks/solana/tokens/{address}/top_traders` | Analyst |
| Recent trades / sell pressure | `/onchain/networks/solana/tokens/{address}/trades` | Paid |
| Canonical identity bridge | `/coins/{id}/contract/{address}`, `/coins/{id}` | All |
| Discovery (stretch) | `/onchain/pools/megafilter`, `/onchain/networks/solana/new_pools` | Analyst |

**Known gaps (do not overclaim):** no LP-lock %, no Solana honeypot (`is_honeypot: unknown`), no insider/funding graph, no wallet tags. Liquidity *drain* is approximated from top-pool reserves. Attribution required wherever data shows.

## Solana usage (meaningful bar)

- **MWA connect** via the template's `MobileWalletProvider`.
- **Sign a watch intent**: on adding a token, sign+send a Memo tx — an onchain, timestamped receipt that "this wallet started watching this mint". Real signature, real transaction, judge-visible.
- Optional: **Seeker Genesis Token** badge (template already has `use-has-seeker-genesis-token`).

## Alert rules (v1)

| Signal | Trigger |
|---|---|
| Authority change | mint/freeze authority != previous |
| Dev exit | `developer_holding_percentage` drops > X% |
| Concentration | top-10 holder % +X points |
| Holder collapse | holder count −X% over window |
| Liquidity drain | top-pool reserves −X% in window |
| Price break | 24h change < −X% |
| Death | pool no longer in top pools / 0 liquidity |

Every alert carries the **delta**, the **two datapoints**, and a **source link** — no bare verdict.

## 10-day schedule (5–15 Dec)

- **D1–2 (5–6):** scaffold, rebrand, CoinGecko proxy/client, identity resolve, Watch + detail screens (paste first).
- **D3–4 (7–8):** camera QR resolve; watchlist persistence + snapshots; in-app watcher + local notifications.
- **D5–6 (9–10):** Railway server + persistence + FCM; MWA watch-intent memo; Alerts feed.
- **D7 (11):** home-screen widget (stretch) / Signal polish; alert-rule tuning.
- **D8 (12):** claim Analyst key form (**hard deadline 12 Dec 23:59 UTC**), README, `.env.example`, attribution.
- **D9 (13):** 3-min demo video, screenshots.
- **D10 (14–15):** device testing on Fake Wallet/emulator, submit.

## Non-goals

- No trade execution / no buy button. No custom onchain program. No mainnet funds. No "safety score". No PWA / wrapped web.

## Submission checklist

- [ ] Public GitHub repo
- [ ] Installable APK (GitHub release)
- [ ] ≤3 min demo video showing the wallet flow + a live alert
- [ ] README: setup, `.env.example`, "How CoinGecko API is used", "How Solana Mobile is used", 2–4 screenshots
- [ ] CoinGecko attribution wherever data shows
- [ ] No keys in repo/APK

## Open risks

- Webhooks excluded from hackathon access → alerts are poll-based (pick a sane cadence).
- FCM delivery on Seeker unproven → local-notification demo path is the safety net.
- `is_honeypot` never `true` on Solana → never claim honeypot coverage.
- No Android SDK/Java locally → build via EAS cloud or team machine.
