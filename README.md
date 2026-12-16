# MapGenie Atlas

**English** · [Русский](README.ru.md)

[![CI](https://github.com/ArmaGhetton/mapgenie-atlas/actions/workflows/ci.yml/badge.svg)](https://github.com/ArmaGhetton/mapgenie-atlas/actions/workflows/ci.yml)

Browser extension that unlocks MapGenie Pro features for free: bookmarks for your
maps, mass marking, action history with undo, diagnostics, and an optional
backup to a file or your own Google Drive, so your marked locations survive a
browser reset and follow you across devices.

This repository is a fork of the original
[V1P3R-FMG/free-map-genie](https://github.com/V1P3R-FMG/free-map-genie)
by MrFusiion, with our own fixes and features on top. Thanks also to the
community forks [Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud)
and [NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie), whose work
helped this one. See [Credits](#credits).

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

## What this fork changes

- **Progress is never gated on a timeout.** The client logs in synchronously
  from `window.user`, before any backend round trip. Saved marks load in
  parallel with the map; if they arrive late, they are applied when they
  arrive instead of being discarded.
- **The interceptor always has a key**, so marks are stored locally even when
  the backend is slow.
- **Backups belong to the user**: a JSON file in their own Google Drive, plus
  file backups on disk. No Firebase, no shared storage.
- **The data manager edits the live config**: untick a game and apply, without
  exporting or importing anything.
- **The interface is bilingual**, English and Russian, with a switcher in the
  popup, and has its own look instead of copying the site's panels.
- **Mass marking**: a middle click on a category filter marks or unmarks every
  location in it at once.
- **History with undo**: every change is logged, and the last action can be
  reverted with one click.
- **CI needs no account** and runs against the real site, so a green check means
  the extension still works.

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

### Map settings

Our switches live in the map's own Settings panel, under a **Free Map Genie
Cloud** heading that separates them from the site's settings:

- **Hide found locations** — hides the marks you already found and leaves only
  the unfound ones; remembered per game.
- **Middle click marks the whole filter** — a middle click on a category filter
  marks every location in it as found. A second click (or Shift + click)
  removes the marks. Can be turned off if you do not want it.
- **Show notes on load** — opens the notes layer automatically after the map
  loads.
- **Remember category filters** — keeps the category filters between visits.

### History

The **History** tab keeps a compact log of what changed: marks, notes and
presets, grouped by day. Any entry can be undone, **Undo last action** reverts
the most recent one, and the log can be cleared. Clicking the icon of a mark
centres the map on it and highlights the marker for a moment.

### Status

The **Status** tab walks the whole data path and shows which link is broken:

1. extension and background process;
2. page scripts and the map (game, map, number of markers);
3. request interceptor (without it marks are not saved);
4. data service, local database and profile;
5. cloud backup.

When a step fails, the ones after it say "not checked", so the first broken
link is obvious. The tab can copy a report and start a pre-filled issue on
GitHub.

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

This build already ships with an OAuth client, so there is nothing to create:
press **Connect Google Drive** and sign in. The shipped client only identifies
the app; every user approves access to their own Drive, and the extension can
only see the file it created.

To run your own Google Cloud project instead, replace `BUILT_IN_CLIENT_ID` in
`src/common/google/drive.ts` with your client id, enable **Google Drive API**,
add `https://www.googleapis.com/auth/drive.file` under **Data Access** (Google
Auth Platform → Data Access → Add or remove scopes), and add this **Authorized
redirect URI** to a *Web application* client:

```
https://<extension-id>.chromiumapp.org/
```

(the ID is pinned by `manifest.key` in `wxt.config.ts`; Firefox uses
`https://<sha1 of the gecko id>.extensions.allizom.org/` without the slash).

The Data Access step matters: without that scope listed, Google happily returns
a token that does not include it, and the first Drive call fails with
`403 insufficient authentication scopes`.

Once connected, the tab shows the account, **last saved**, **last checked** and
the **cloud copy** time, with three buttons:

- **Save now** uploads immediately. Automatic saving is off by default and can be
  turned on in the **Settings** tab once Drive is connected.
- **Check the saved copy** reads the file's timestamp without touching your data
  and reports when the cloud copy was last saved.
- **Load from cloud** replaces local data with the cloud copy, after a
  confirmation.

Access tokens last about an hour, but the extension refreshes them silently as
long as the browser still has a Google session, so you do not reconnect every
hour. Reconnecting by hand is only needed when Google itself asks for it (for
example after signing out of Google or changing the browser profile). A cloud
copy is a convenience, not a backup strategy: the file backup on disk covers the
case where you lose access to the Google account.

### The Data tab

Everything that touches your saves is grouped here:

| Group | What it does |
| --- | --- |
| **Backup** | Save a backup file, restore from one, and the date of the last one |
| **From the MapGenie account** | Import your marks straight from the site you are signed in to |
| **Export** | Export only the current game |
| **Danger zone** | Clear the current map, clear the whole game |
| **Advanced** | Open the data manager |

Changes are written locally first and pushed to Drive a few seconds later, if a
Drive account is connected.

### Data manager

A separate window for inspecting and editing saves without files.

- **Load my config** shows what the extension currently stores, without any
  export. Untick a game and press **Apply** to remove it from your profile, then
  the map tabs reload and the cloud copy is updated.
- Dropping a backup file shows its contents: games, with how many locations,
  categories, presets and notes each one has. Tick the games you want and press
  **Import**; the ones you leave unticked are not touched.
- **Select all / Clear all** and the save date are there to make both modes
  quick.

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

The site changes. Keep an eye on the original project and the community forks:

```powershell
git fetch root     # https://github.com/V1P3R-FMG/free-map-genie (original, branch v3)
git fetch nr2bj    # https://github.com/NR2BJ/free-map-genie
git fetch upstream # https://github.com/Vata74/free-map-genie-cloud
git log --oneline root/v3 -10
```

Compatibility fixes (MapGenie API changes, Pro marker recovery) may land in
one of these forks first. Cherry-pick them rather than merging:

```powershell
git cherry-pick <sha>
```

When something breaks, check `e2e/tests/anonymous.spec.ts` output first: it
tells you whether the site itself changed (map boots, markers, popup) before
you look at your own data.

### Site monitor

`.github/workflows/site-monitor.yml` checks mapgenie.io every day at 06:17 UTC
(and on demand): `sitemap.xml` for new games, maps and changed pages, and the
site's own JS bundles (map, maplibre, vendor — ads and analytics are ignored)
loaded by the home, game, map, FAQ and membership pages. A new bundle hash means
the site deployed new code; the bundle text is scanned for new `onChange*`
handlers, settings switches and `mg:...` storage keys. The state lives in
`tools/site-monitor-state.json`; on changes the workflow commits the new state,
posts a report into the `site-monitor` issue (or opens one) and adds it to the
run summary. Run `node tools/site-monitor.mjs` locally to check right away.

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
- Community forks: [NR2BJ/free-map-genie](https://github.com/NR2BJ/free-map-genie) and
  [Vata74/free-map-genie-cloud](https://github.com/Vata74/free-map-genie-cloud).
- Chrome compatibility patch reference: [HicH987/free-map-genie](https://github.com/HicH987/free-map-genie).
