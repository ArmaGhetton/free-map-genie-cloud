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

## Local data and backup

Your marks, tracked categories, notes and presets are stored locally in the
extension's IndexedDB database (`fmg:database`). That is enough for everyday
use and needs no setup: with no account linked, nothing leaves the browser.

There are two independent ways to keep a copy.

### Backup to a file

The **Data** tab has **Download a backup file** and **Restore from a file**,
with the date of the last backup underneath. The file is a plain JSON export of
the active profile, so it can be copied to a USB stick, a cloud folder you own,
or another computer and restored from there. Restoring replaces the current
data after a confirmation.

### Cloud copy in your own Google Drive

The **Cloud** tab stores the same JSON as `fmg-backup.json` in *your* Google
Drive. Access uses the `drive.file` scope, so the extension can only touch the
file it created itself; everything else in your Drive stays out of reach. No
Firebase, no shared project: the copy belongs to you.

Cloud backup is off until you paste the Client ID of your own Google Cloud
project on that tab. To create one, once:

1. [Google Cloud Console](https://console.cloud.google.com) → create a project.
2. **APIs & Services → Library** → enable **Google Drive API**.
3. **OAuth consent screen** → External → add yourself as a test user.
4. **Credentials → Create credentials → OAuth client ID → Web application**, and
   add this **Authorized redirect URI**:
   `https://<extension-id>.chromiumapp.org/`
   (the ID is pinned by `manifest.key` in `wxt.config.ts`; Firefox uses
   `https://<sha1 of the gecko id>.extensions.allizom.org/` without the slash).
5. Paste the Client ID into the Cloud tab and press **Save**. A Google window
   asks for the Drive permission once; after that the token is reused.

Once connected, the tab shows the account, **last saved**, **last checked** and
the **cloud copy** time, with three buttons:

- **Save now** uploads immediately (changes are also saved automatically a few
  seconds after you mark something).
- **Check cloud** only reads the cloud file's timestamp.
- **Load from cloud** replaces local data with the cloud copy, after a
  confirmation.

Access tokens last about an hour. When one expires the tab says to reconnect;
pressing **Connect Google Drive** again is enough. A cloud copy is a
convenience, not a backup strategy: the file backup on disk covers the case
where you lose access to the Google account.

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
