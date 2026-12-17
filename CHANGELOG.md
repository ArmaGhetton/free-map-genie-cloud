# Changelog

**English** · [Русский](CHANGELOG.ru.md)

All notable changes to this fork are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

Versions before 3.0.25 were released upstream. They are summarised below so the
history stays readable here; the authoritative notes for those releases live in
[Vata74/free-map-genie-cloud releases](https://github.com/Vata74/free-map-genie-cloud/releases).

## [Unreleased]

## [4.5.1] - 2026-12-17

### Changed

- **Undo a mark without reloading the map**: History now flips the marker,
  counters and category progress live through the page script. Undoing notes
  and presets still reloads the map tab, because their markers live only in
  the page's own state.
- MapGenie now ships its own PRO **Remember categories** switch (on by default,
  saves the category filters between reloads), so our duplicate switch was
  removed. **Hide found locations** stays and now carries a note that it is
  remembered after a reload — unlike the site's Hide found, which resets.

## [4.5.0] - 2026-12-15

### Added

- **Maps tab** (formerly Bookmarks): saved maps are grouped by game in a card
  index with large previews, a delete button and one-click "Add current map".
- **History** rows now read in three lines: status, filter and marker name,
  with a larger Undo button.

### Changed

- **A new look**: a warm amber terminal theme with a dark background,
  monospaced headings and dashed dividers. Tabs are equal width, centred and
  titled in capitals.
- The popup no longer scrolls sideways, and long history entries wrap instead
  of stretching the row.

### Fixed

- False "Could not update connection status" errors no longer pop up when the
  popup is opened outside a map or before the page is ready — the footer simply
  shows "disconnected".

## [4.4.0] - 2026-12-14

### Added

- **Status tab**: walks the whole data path - extension, background process,
  page scripts, map, request interceptor, data service, local database, profile
  and cloud backup - and shows which link is broken. It can copy a report and
  open a pre-filled issue on GitHub.

## [4.3.0] - 2026-12-14

### Added

- **History tab** with a compact log of changes: marks, notes and presets,
  grouped by day and filterable by type. Any entry can be undone, there is a
  one-click **Undo last action**, and the log can be cleared.
- Clicking the icon of a mark in the history centres the map on it and briefly
  highlights the marker.

### Fixed

- Map settings no longer disappear when the page loads slowly.
- Category filters are restored after reloads and extension updates.
- If the map does not finish loading, a message with a reload button appears
  instead of a half-loaded page.
- Removed an outdated setting that no longer exists on the site.
- Translation fixes in the confirmation dialog and on the Page tab.

## [4.2.0] - 2026-12-13

### Added

- Middle click on a category in the map sidebar marks every location of that
  category as found, with a confirmation and a progress indicator. Repeatable
  resources such as herbs no longer need a thousand clicks.
- Our map settings sit under their own **Free Map Genie Cloud** heading with a
  separator, so they are not mistaken for the site's own settings.

- Mass marking can be switched off in the map settings (**Middle click marks the
  whole filter**), so nobody is forced to use it. It is on by default, and when
  it is off the browser keeps its usual middle-click behaviour.
- The action is reversible: when everything in the category is already found,
  the same click offers to remove the marks, and Shift + middle click removes
  them even when only some are found.

### Fixed

- The shared confirmation dialog said Confirm and Cancel in English, and the
  Page tab showed "running" untranslated; page type values are translated too,
  with "Map" capitalised.
- Mass-mark completion now reads "Filter «X». Marked: N." and "Filter «X».
  Unmarked: N." instead of the old wording.

- Custom map settings could be missing from the Settings panel entirely. They
  waited for map globals with a 30 second timeout, were marked broken when a
  slow boot exceeded it, and were then hidden for good. They now wait longer,
  stay visible when initialisation is late and are re-attached if the site
  rebuilds the panel.
- **Hide found locations** is a plain switch: ticked hides the marks you have
  already found and leaves only the unfound ones, unticked brings everything
  back. The choice is remembered per game, so a reload keeps the map as you left
  it, and the site's own button keeps working.

- The tick never showed in those checkboxes: the site theme overrides
  Bootstrap's `::after` rule, so the switch worked while looking off. Custom
  settings now draw their own box and tick.

## [4.1.1] - 2026-12-12

### Fixed

- The **Page** tab is hidden outside MapGenie, where there is no page script to
  ask, instead of showing a spinner that never ends.
- The endless spinner itself came from the info request: the promise was
  returned without `await`, so its rejection escaped and the loading flag was
  never cleared.

## [4.1.0] - 2026-12-12

### Added

- A **Settings** tab in the popup. It holds the language switch (moved out of
  the header) and a new **Save to the cloud automatically** option.
- Automatic cloud saving is **off by default**: the cloud copy changes only when
  Save now is pressed. The switch is available after Google Drive is connected.

### Fixed

- The **Page** tab was empty on the home page, the game page and the login page
  because those page scripts returned no info. They now report the page type and
  the account, and page type values are translated.

- "Last saved" and the cloud copy time could differ by minutes: the file lookup
  took the first match without sorting, so with a duplicate file left by a
  failed upload the app wrote to one and read the other. The newest file is
  always used now, and duplicates are removed on the next save.

- The Cloud tab no longer shows both times, since they meant the same thing.
  It shows the cloud copy time and the last check.

### Changed

- **Check cloud** is now **Check the saved copy** and reports the result: when
  the cloud copy was last saved, or that there is none yet.

- Every change still schedules a save internally, but it is skipped unless the
  option is on, so a backup can no longer be overwritten behind the user's back.

## [4.0.1] - 2026-12-12

### Fixed

- Google could hand back a token without the `drive.file` scope (incremental
  consent reused an older, narrower grant), so the first Drive call failed with
  `403 insufficient authentication scopes`. The request now asks for exactly
  this scope, and the token is verified right after sign-in with a message that
  points at the **Data Access** page instead of a raw 403.

- Loading from the cloud reported the right number of marks but restored none.
  The backup stores marks as an array of ids while storage expects an
  id-to-true object, so the array indexes (0, 1, 2...) were written as location
  ids. The cloud file is now parsed with the same reader as a file import.

- Loading from the cloud wrote the data into the profile id stored in the
  file. On a machine where a different MapGenie profile was active (for example
  a guest profile in another browser) the import "succeeded" but the map stayed
  at 0. It now restores into the profile that is active right now.

- Loading from the cloud now reloads map tabs and reports how many games and
  marks were restored, or warns that the copy has no marks.

- The READMEs explain that scope registration step.

## [4.0.0] - 2026-12-12

### Changed

- **Cloud backup moved to the user's own Google Drive.** The copy is a normal
  `fmg-backup.json` in their Drive, reached with the `drive.file` scope, so the
  extension can only touch the file it created itself. No Firebase, no shared
  storage and no third-party account is baked into the build.
- The Cloud tab asks for a Google OAuth **Client ID** instead of email/password
  sign-in. Nothing is sent anywhere until one is configured; with no account the
  extension stays purely local.

### Added

- The data manager can load the extension's own config (**Load my config**),
  so a game can be un-ticked and applied straight to the profile instead of
  exporting, editing and importing a file. It also gained **Select all / Clear
  all**, the save date, and reloads map tabs after applying.

- The Data tab is grouped into **Backup**, **From the MapGenie account**,
  **Export**, **Danger zone** and **Advanced**, so destructive actions are not
  mixed with safe ones. The duplicate "Export all games" is gone, and the
  backup button is now "Save a backup".

- **Save now**, **Check cloud** and **Load from cloud** buttons, with the last
  saved, last checked and cloud-copy timestamps shown. Saving also happens
  automatically a few seconds after a change.
- **Backup to a file**: download the active profile as JSON and restore it from
  a file later, with the date of the last backup.
- The Google session survives the backend process being recreated, so a save no
  longer fails with "Google Drive is not connected" while the popup says it is
  connected.

### Fixed

- An expired Google token is refreshed silently while the browser still has a
  Google session, so cloud backup no longer stops every hour or asks to
  reconnect by hand.

- `401` and `403` from Google are no longer treated the same. An expired token
  asks to reconnect; a permission problem keeps the token and reports what
  Google said.
- A full Google Drive is reported as "out of space" instead of "Drive API is not
  enabled".

### Removed

- Firebase (Auth and Firestore), its configuration, `firestore.rules` and the
  cloud-sync end-to-end test. The built package drops from 6.5 MB to 3.9 MB.

## [3.1.1] - 2026-12-12

### Fixed

- "Continue with Google" failed with a generic error in the published builds
  because they were compiled without `GOOGLE_OAUTH_CLIENT_ID`. The release
  build now carries the OAuth client, so the Google window opens instead of
  the button failing immediately.
- The toast now says what actually happened: Google sign-in is not configured
  in this build, or the window was cancelled, instead of one generic message
  for both.

### Added

- READMEs explain how to set up the Google OAuth client and which redirect URI
  each browser expects.

## [3.1.0] - 2026-12-12

### Added

- The interface is available in Russian and English: popup tabs, buttons and
  confirmations, the page info panel, cloud sign-in, map settings, map load
  notices, the data manager and error toasts.
- A language switcher in the popup header (`RU` / `EN`). The choice is stored
  and also applies to notices on map pages. Without a choice, the browser
  language decides.

### Changed

- Tab tooltips now come from the translation layer. The technical tab name
  stays on the element as `data-tab`, so scripts and tests do not depend on
  the wording.

## [3.0.26] - 2026-12-12

### Changed

- The extension now has a proper name, `Free Map Genie Cloud`, and a Russian
  description shown in `chrome://extensions` and on the Firefox add-on page.
  Before this it appeared as `fmg` with "Enhance mapgenie.io features."
- Release notes are published in Russian and English.
- The repository description is in Russian and links to this fork instead of
  upstream.

## [3.0.25] - 2026-12-12

### Added

- Anonymous end-to-end smoke suite (`e2e/tests/anonymous.spec.ts`) that needs no
  MapGenie account: map boot, Pro marker recovery, popup connection, and no
  extension boot errors.
- `ci.yml` (push and pull request) and `release.yml` (on a `v*` tag), neither of
  which requires repository secrets.
- Russian README and changelog.

### Changed

- End-to-end tests run headed (`xvfb-run` in CI). Headless Chromium gets a Fastly
  "Client Challenge" page instead of mapgenie.io, which made every run look like
  a broken extension.
- Removed the Playwright network cache from the e2e fixtures. Replaying
  mapgenie.io through it triggered the same challenge, or produced a document
  whose map script never booted.
- Suites that sign in (`features`, `migration`, `cloud-sync`) skip themselves
  when `MG_EMAIL` / `MG_PASSWORD` are absent instead of failing.
- Cloud backup is off by default in this fork: the Firebase web config is not
  committed, see the README for using your own project.

### Fixed

- Saved progress, marks and the request interceptor no longer depend on a hard
  5 second budget. A slow cold start (IndexedDB open, migration, backend iframe)
  used to leave the client logged out, so marks went to MapGenie's free account
  and the map showed 0 found locations.
- The client logs in synchronously from `window.user` before any service round
  trip, and logs in again before installing the interceptor if it still has no
  key.
- Progress that arrives after the map has booted is applied when it arrives
  instead of being discarded.
- The account profile is saved with per-step retries, so one failed call can no
  longer leave the popup showing "User not logged in."
- The backend service no longer waits for the mapgenie.io `<body>` inside the
  hidden provider iframe before it can answer.
- Map settings wait as long as a cold boot needs for `mapManager`, `store` and
  `game` instead of timing out at 10 seconds.

## [3.0.24] - 2026-11-29

### Fixed

- Google sign-in on Firefox now finishes after the Google window closes; the
  account appears the next time the popup is opened.

## [3.0.23] - 2026-11-06

### Fixed

- Email/password sign-in on Firefox failed with `auth/network-request-failed`
  (the SDK calls `fetch` without `window` as its receiver there).
- Google sign-in on Firefox was blocked without the `identity` permission.

## [3.0.22] - 2026-11-03

### Fixed

- Pro maps show their markers again (Reserve, Lighthouse, Streets, Ground Zero,
  Icebreaker). MapGenie strips premium markers from its own API, so the rows are
  now recovered from the public IGN wikimaps GraphQL API.
- The same recovery works on Firefox by fetching the markers from the page
  context and passing them to the map.

## [3.0.21] - 2026-11-02

### Changed

- Pro maps open normally and show a notice when MapGenie withholds their
  markers, instead of reporting a crash. Saved progress is left untouched.

## [3.0.20] - 2026-10-29

### Added

- Guide checklists track more than 100 items, and the checks survive a reload.

### Fixed

- Pro maps load all their markers again after MapGenie's own map request began
  overwriting them.
- Saved progress is restored when markers arrive late, and each map only shows
  its own marks.

## [3.0.19] - 2026-10-28

### Fixed

- Pro map links work from a map page instead of redirecting to the upgrade page.

### Noted

- MapGenie stopped sending Pro map markers to free accounts.

## [3.0.18] - 2026-10-27

### Fixed

- Pro maps load again after MapGenie changed how it serves map data.

## [3.0.17] - 2026-10-27

### Added

- Show Notes on Load option in the map settings, off by default and saved per
  game.

### Fixed

- The account profile shows up in the popup sooner after a map page opens.

## [3.0.16] - 2026-10-27

### Fixed

- Import from MapGenie account works again for marks, notes and tracked
  categories.
- The real account name is shown in the popup.

## [3.0.15] - 2026-10-27

### Fixed

- The popup recognises the signed-in account instead of showing
  "User not logged in."

[Unreleased]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.5.1...HEAD
[4.5.1]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.5.0...v4.5.1
[4.5.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.4.0...v4.5.0
[4.4.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.3.0...v4.4.0
[4.3.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.2.0...v4.3.0
[4.2.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.1.1...v4.2.0
[4.1.1]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.1.0...v4.1.1
[4.1.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.0.1...v4.1.0
[4.0.1]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v4.0.0...v4.0.1
[4.0.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v3.1.1...v4.0.0
[3.1.1]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v3.1.0...v3.1.1
[3.1.0]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v3.0.26...v3.1.0
[3.0.26]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v3.0.25...v3.0.26
[3.0.25]: https://github.com/ArmaGhetton/mapgenie-atlas/compare/v3.0.24...v3.0.25
[3.0.24]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.24-cloud
[3.0.23]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.23-cloud
[3.0.22]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.22-cloud
[3.0.21]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.21-cloud
[3.0.20]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.20-cloud
[3.0.19]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.19-cloud
[3.0.18]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.18-cloud
[3.0.17]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.17-cloud
[3.0.16]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.16-cloud
[3.0.15]: https://github.com/Vata74/free-map-genie-cloud/releases/tag/v3.0.15-cloud
