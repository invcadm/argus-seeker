# Argus — 3-minute demo script

Target: **≤ 3:00**, one take if possible, screen-recorded on a real Android device
or emulator with the Fake Wallet. Open with the problem in one sentence; end on the
push arriving. Judging maps 1:1 to the beats below.

Put this line in the description **and** say it:
> **"Nothing on Solana watches a token after you buy it. Argus does."**

---

## 0:00–0:20 — The problem (talking head or a title card over a chart)

- "74% of Solana memecoin buyers lose money. Not because the data is missing — because
  you check a token once, then the dev dumps twelve minutes later and nothing tells you."
- "Every tool scores a token *before* you buy. Nobody watches it *after*."

## 0:20–0:45 — Front door: scan / resolve (Add screen)

- Open **Watch** tab → **Add a token**.
- Tap **Scan QR code**. Point at a token QR (or paste a mint).
- Say: "Argus extracts the contract and proves which token it really is — not a lookalike."
- Resolve loads: name, symbol, GT Score, mint/freeze authority, liquidity.

## 0:45–1:15 — Honesty screen (Token detail)

- Show **What Argus verifies**: GT Score, verified, mint authority **live/revoked**,
  freeze authority, dev holding, top-10 concentration, holders, liquidity.
- Scroll to **What Argus can’t verify** and read it out loud:
  "No LP-lock field, no Solana honeypot check, no funding graph. Argus tells you what
  it knows and what it doesn’t — it never sells you a ‘safe’ badge."
- Point at the CoinGecko attribution line.

## 1:15–1:40 — Start the vigil + onchain receipt (MWA)

- Tap **Watch this token** → it appears on the Watch tab with a health dot and "checked Ns ago".
- On the token screen, tap **Sign watch intent** → wallet approval sheet → **Anchored**.
- Say: "Mobile Wallet Adapter signs a memo receipt, so starting the vigil is onchain and timestamped."

## 1:40–2:20 — The payoff: the alert fires live

- Leave the app on the Watch tab (health dot turns amber/red).
- A **push notification** arrives: e.g. *"BONK · Authority changed — mint ... · freeze ..."*.
- Tap it → **Alerts** feed → the row shows the two datapoints that fired it (`prev → current`).
- Say: "This is the part nobody else does. The snapshot changed, Argus caught it, and the phone told me before it hurt."

## 2:20–2:45 — It works off-device too

- Cut to a terminal: `railway logs` showing the interval vigil diffing snapshots and storing alerts.
- Say: "The vigil runs on a server so it keeps watching when the phone is asleep — the app never holds the CoinGecko key."

## 2:45–3:00 — Close

- Back to the Watch tab. "Argus can’t stop you from being wrong. It can stop you from being robbed. Scan, verify, watch — one mint at a time."
- End card with repo + APK link.

---

## Making the alert fire on camera (stay honest)

Pick **one**:

1. **Tight-threshold demo build.** Lower `ARGUS_THRESHOLDS` in
   `src/features/argus/data-access/alert-engine.ts` (e.g. `priceBreakPct: -6`,
   `liquidityDrainPct: -8`) so a small real move crosses a rule. Say in the video:
   "thresholds are tuned tight for this demo." The alert is still a real diff.
2. **Watch a genuinely volatile fresh pool.** Add a token from trending/new pools via
   **Add** just before recording; new pools move fast enough to cross a threshold.
3. **Show the Alerts feed from earlier cycles.** If nothing crosses live, the feed from
   a token watched for 10+ minutes already proves the loop; narrate the deltas.

Do **not** fabricate a notification or fake market data — the track disqualifies
fabricated results, and a real push is the whole point.

## Recording checklist

- [ ] Phone in **light or dark** consistently; notifications allowed; do-not-disturb off.
- [ ] `.env` points at the server (or a dev key); Watch tab non-empty before recording.
- [ ] Wallet **already connected** so the MWA sheet is the only prompt on screen.
- [ ] Trim dead air; keep it under 3:00. Upload unlisted YouTube / Loom / X, public-viewable link.
- [ ] 2–4 screenshots from the same run go in the README.
