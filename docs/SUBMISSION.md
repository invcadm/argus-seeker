# Long Tail submission checklist — Seeker Mobile Apps track

Deadline **15 Dec 2026, 23:59 UTC**. Results **22 Dec**. Guaranteed free Analyst key
form closes **12 Dec 23:59 UTC** (`https://tally.so/r/4arjxO`).

## Hard gates

- [ ] **Native Android app** from the official `solana-mobile` template (yes — Expo dev client).
- [ ] **Working wallet flow** via MWA / Seeker Connect (connect + sign memo).
- [ ] **CoinGecko API at the core**, attributed wherever shown.
- [ ] **No API key in the APK or repo** — server proxy or dev env only. `.env` git-ignored.
- [ ] **Installable APK** linked from the README (GitHub release).
- [ ] **≤ 3 min demo video**, public-viewable link.
- [ ] **Public GitHub repo**.
- [ ] README with: setup steps, `.env.example`, **"How CoinGecko API is used"**,
      **"How Solana Mobile is used"**, 2–4 screenshots/GIFs.

## Build the APK

**Option A — GitHub Actions (no local SDK):** push the repo, set the Actions
variable `ARGUS_API_URL`, then run the `Build Android APK` workflow (or push a
`v*` tag). The installable `app-release.apk` is uploaded as an artifact and
attached to the release. See `.github/workflows/android-apk.yml`.

**Option B — EAS:**

```bash
cd safesnap
npm install -g eas-cli
eas login
eas init                       # writes extra.eas.projectId into app.json
eas build -p android --profile preview   # produces a downloadable .apk
```

**Option C — local (Java 17 + Android SDK):**

```bash
cd safesnap
npx expo prebuild -p android
cd android && ./gradlew assembleRelease   # app/build/outputs/apk/release/
```

Attach the resulting APK to a GitHub release and link it in the README.

## Before you record the demo

- [ ] Claim the Analyst key → set `COINGECKO_API_KEY` as a Railway variable.
- [ ] Deploy the server (Railway) → set `EXPO_PUBLIC_ARGUS_API_URL` → rebuild.
- [ ] Watch a couple of tokens so the Watch tab and Alerts feed aren’t empty.
- [ ] Rehearse with `docs/DEMO-SCRIPT.md`.

## Not considered for prizes (avoid)

- Wrapped web app / PWA. This is a real native app.
- A template with a new skin and little else. Argus adds a whole vigil loop.
- Claimed integrations that aren’t in the code. Every claimed flow is implemented.
- Leaked keys, fabricated results, or one project in several tracks.

## Nice-to-haves if time allows

- [ ] Home-screen Android widget showing watch health (stretch).
- [ ] Seeker Genesis Token badge on the Watch header.
- [ ] Second-vigil cadence setting in Settings.
