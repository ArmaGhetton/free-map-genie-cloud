# Free Map Genie Cloud (maintained fork)

**English** · [Русский](README.ru.md)

[![CI](https://github.com/ArmaGhetton/free-map-genie-cloud/actions/workflows/ci.yml/badge.svg)](https://github.com/ArmaGhetton/free-map-genie-cloud/actions/workflows/ci.yml)

Browser extension that unlocks MapGenie Pro features for free, with an optional
Firebase cloud backup so your marked locations survive a browser reset and
follow you across devices.

This repository is an actively maintained fork of
[Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud),
which itself is a fork of
[NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie), based on the
original [V1P3R-FMG/free-map-genie](https://github.com/V1P3R-FMG/free-map-genie)
by MrFusiion. See [Credits](#credits).

## Why this fork exists

Upstream worked, but the extension could silently stop restoring progress on a
cold or slow start. The map page asked the backend for the account profile and
your saved marks immediately, with a hard 5 second budget per call. When that
budget ran out, the client was never logged in, the request interceptor was
installed without a key, and every mark went to MapGenie's free account
instead of local storage. The visible result: the map showed `0` found
locations, your marks were missing, and the popup said "User not logged in."

This fork fixes that class of failure and keeps the checks honest:

- `3.0.25` — the fix described above (see [What 3.0.25 changes](#what-3025-changes)).
- CI no longer depends on a MapGenie test account and a password in
  repository secrets, so a green check means something again.

## What 3.0.25 changes

- **Progress is never gated on a timeout.** The client logs in synchronously
  from `window.user`, before any backend round trip. Saved marks load in
  parallel with the map; if they arrive late, they are applied when they
  arrive instead of being discarded.
- **The interceptor always has a key.** It re-logs in if needed, so marks are
  stored locally even when the backend is slow.
- **The account profile is retried per step.** One failed call can no longer
  leave the popup without a profile.
- **The backend service starts earlier.** It no longer waits for the
  `mapgenie.io` `<body>` inside the hidden provider iframe, which only appears
  after the site's CSS, ads and trackers begin loading.
- **Settings wait as long as a cold boot needs** for `mapManager`, `store`
  and `game`, instead of failing at 10 seconds.

Verified on the real site: Days Gone (Oregon, 1772 markers), Escape From
Tarkov Factory and Reserve (1337 markers via `?fmgMapId=75`), progress
surviving a reload, and the popup recognising the account.

## Install

1. Download `fmg-<version>-chrome.zip` (Chrome, Edge, Brave, Kiwi) or
   `fmg-<version>-firefox.xpi` (Firefox) from
   [Releases](../../releases). See [CHANGELOG.md](CHANGELOG.md) for what changed.
2. **Chrome/Edge/Brave:** unzip it into a permanent folder and load it as an
   unpacked extension:
   `chrome://extensions` → enable **Developer mode** → **Load unpacked**.
   Keep the folder: the browser reads the extension from it.
3. **Firefox:** open the `.xpi` and accept the install. The unsigned
   `-firefox.zip` only loads temporarily through
   `about:debugging#/runtime/this-firefox`.
4. Open any MapGenie map. The **Cloud** tab in the popup shows whether cloud
   backup is configured in your build.

Android: [Kiwi Browser](https://kiwibrowser.com) loads the Chrome zip directly.

## Language

The interface is available in **English** and **Russian**. Without a choice the
extension follows your browser language. Switch it any time with the `RU` / `EN`
button in the popup header; the choice is remembered and also applies to the
notices shown on map pages. Strings live in `src/common/i18n/index.ts`, and a
missing or renamed key is a type error.

![Russian popup](docs/screenshots/popup-ru.png)

## Local data and cloud backup

Your marks, tracked categories, notes and presets are stored locally in the
extension's IndexedDB database (`fmg:database`). That is enough for everyday
use and needs no setup.

Cloud backup is optional and **off in this fork by default**: the Firebase web
config is not committed here. To enable it, build from source with your own
Firebase project:

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com)
   (the free Spark plan is enough).
2. **Authentication → Sign-in method**: enable **Anonymous**, **Email/Password**
   and (optionally) **Google**.
3. **Firestore Database** → create a database → **Rules** → paste
   [`firestore.rules`](firestore.rules) → Publish.
4. **Project settings → General → Your apps** → add a Web app, then copy the
   config values.
5. Copy `.env.example` to `.env` and fill in the values.
6. `yarn build`.

Cloud backup is a convenience, not a backup strategy: an anonymous account is
tied to the browser storage it lives in. If you clear site data, link a real
account first, or export from the **Data** tab.

### Google sign-in

"Continue with Google" needs an OAuth client of the **Web application** type
(Firebase creates one when you enable Google sign-in) with the extension's
redirect URI registered under **Authorized redirect URIs**:

```
https://<extension-id>.chromiumapp.org/
```

The extension ID is pinned by `manifest.key` in `wxt.config.ts`, so it does not
change between builds. Put the client ID into `.env` as
`GOOGLE_OAUTH_CLIENT_ID`; without it the Cloud tab reports that Google sign-in
is not configured in this build instead of trying and failing.

On Firefox the redirect URI is
`https://<sha1 of the gecko id>.extensions.allizom.org/`; Google will not save
it with the trailing slash, and the extension sends it without one.

## Build

Node 22 is what CI uses; Node 24 works locally (`yarn install --ignore-engines`,
because `playwright-webextext` still declares Node 20).

```powershell
corepack enable
yarn install
yarn build          # Chrome, .output/chrome-mv3
yarn build:firefox  # Firefox, .output/firefox-mv3
yarn compile        # typecheck
node --test tests/*.test.mjs
```

End-to-end tests run against the real MapGenie site. The anonymous smoke suite
needs no account:

```powershell
yarn build
npx playwright test --project=chromium --headed e2e/tests/anonymous.spec.ts
```

`--headed` matters. mapgenie.io is behind a Fastly bot check that answers a
"Client Challenge" page to plain headless Chromium, so a headless run looks
like a broken extension. That is also why upstream's daily checks sat red with
"could not log in" instead of reporting the extension. In CI this runs under
`xvfb-run`.

The full suite (marks saved, import, profiles) needs a real account, so it is
opt-in through a local `.env`:

```
MG_EMAIL=you@example.com
MG_PASSWORD=...
```

then `npx playwright test --project=chromium --headed e2e/tests/features.spec.ts`.
Without those variables the sign-in suites skip themselves.

## Staying in sync with upstream

The site changes. Keep an eye on the two upstreams:

```powershell
git fetch nr2bj   # https://github.com/NR2BJ/free-map-genie
git fetch upstream # https://github.com/Vata74/free-map-genie-cloud
git log --oneline nr2bj/main -10
```

Compatibility fixes (MapGenie API changes, Pro marker recovery) usually land in
`NR2BJ/free-map-genie` first. Cherry-pick them rather than merging:

```powershell
git cherry-pick <sha>
```

When something breaks, check `e2e/tests/anonymous.spec.ts` output first: it
tells you whether the site itself changed (map boots, markers, popup) before
you look at your own data.

## How Pro maps get their markers

MapGenie strips premium-map markers from its own API for accounts without a
PRO entitlement. The same rows are still public through the IGN wikimaps
GraphQL API (`mapGenieSearch`), and a `%` search term acts as a `LIKE`
wildcard, returning the whole marker set for a map in MapGenie coordinates.
See `src/common/mapgenie/proMarkers.ts` and `tools/pro-markers.mjs`
(`node tools/pro-markers.mjs --map 75` exports and verifies a map against
MapGenie's own counters).

## CI

`.github/workflows/ci.yml` runs on every push and pull request:

- typecheck and the unit suite (`node --test tests/*.test.mjs`),
- a Chrome build,
- the anonymous end-to-end smoke suite against the real mapgenie.io
  (map boot, Pro markers, popup connection, no extension errors).

No repository secrets are required. `release.yml` builds downloadable zips
when a tag is pushed; `sign-firefox.yml` signs the Firefox package if you add
Mozilla AMO credentials.

## Credits

- Original project: [V1P3R-FMG/free-map-genie](https://github.com/V1P3R-FMG/free-map-genie),
  created by MrFusiion.
- Maintained compatibility fork: [NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie).
- Cloud backup fork this one is based on: [Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud).
- Chrome compatibility patch reference: [HicH987/free-map-genie](https://github.com/HicH987/free-map-genie).
