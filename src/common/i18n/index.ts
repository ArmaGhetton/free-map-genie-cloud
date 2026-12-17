/**
 * Tiny translation layer shared by every context (popup, map page, offscreen).
 *
 * There is no build-time i18n plugin here on purpose: the extension loads the
 * same code into an extension page, an isolated content script and the page's
 * main world, and only a plain module works in all three. The locale is picked
 * in this order:
 *
 *   1. an explicit choice stored in `browser.storage.local` (popup switcher),
 *      handed to the page as `documentElement.dataset.fmgLocale` because the
 *      main world cannot read extension storage,
 *   2. the browser language,
 *   3. English.
 *
 * Keys are typed, so a missing or renamed string is a compile error.
 */

export type Locale = "en" | "ru";

export const LOCALES: Locale[] = ["en", "ru"];

/** Storage key for the explicit language choice. */
export const LOCALE_STORAGE_KEY = "fmg:locale";

/** DOM attribute the content script sets so the main world sees the choice. */
export const LOCALE_DATASET_KEY = "fmgLocale";

const en = {
  "tabs.bookmarks": "Maps",
  "maps.title": "Maps",
  "maps.count": "Saved: {count}",
  "maps.mapsCount": "Maps: {count}",
  "maps.add": "+ Add current map",
  "maps.empty": "No maps yet. Open a map and press Add current map.",
  "maps.delete": "Remove",
  "maps.open": "Open",
  "maps.other": "Other",
  "tabs.page": "Page",
  "tabs.profiles": "Profiles",
  "tabs.data": "Data",
  "tabs.cloud": "Cloud",
  "tabs.settings": "Settings",
  "tabs.status": "Status",
  "tabs.history": "History",
  "history.empty": "No actions yet.",
  "history.statusMarked": "Marked",
  "history.statusUnmarked": "Unmarked",
  "history.statusNoteAdded": "Note added",
  "history.statusNoteUpdated": "Note changed",
  "history.statusNoteDeleted": "Note deleted",
  "history.statusPresetAdded": "Preset created",
  "history.statusPresetDeleted": "Preset deleted",
  "history.filterLine": "Filter «{category}»",
  "history.markerName": "Marker name «{name}»",
  "history.noteName": "Note «{name}»",
  "history.presetName": "Preset «{name}»",
  "history.marked": "Marked \"{category}\" - \"{name}\"",
  "history.unmarked": "Unmarked \"{category}\" - \"{name}\"",
  "history.undo": "Undo",
  "history.undone": "undone",
  "history.undoLast": "Undo last action",
  "history.undoFailed": "Could not undo the action",
  "history.clear": "Clear history",
  "history.title": "Action history",
  "history.count": "{count} actions",
  "history.today": "Today",
  "history.yesterday": "Yesterday",
  "history.filters.all": "All",
  "history.filters.locations": "Marks",
  "history.filters.notes": "Notes",
  "history.filters.presets": "Presets",
  "history.emptyFiltered": "Nothing in this section yet.",
  "history.showOnMap": "Show on the map",
  "history.noteAdded": "Added note «{name}»",
  "history.noteUpdated": "Changed a note",
  "history.noteDeleted": "Deleted note «{name}»",
  "history.presetAdded": "Created preset «{name}»",
  "history.presetDeleted": "Deleted preset «{name}»",

  "header.toggle": "Turn the extension on/off",
  "header.reload": "Reload the extension",
  "header.openSite": "Open mapgenie.io",
  "header.close": "Close popup",

  "footer.connected": "connected",
  "footer.disconnected": "disconnected",
  "footer.reload": "Reload the page",

  "info.pageType": "Page type",
  "info.state": "State",
  "info.userId": "User ID",
  "info.game": "Game",
  "info.gameId": "Game ID",
  "info.map": "Map",
  "info.mapId": "Map ID",
  "info.notLoggedIn": "Not logged in",
  "info.pageType.map": "map",
  "info.pageType.home": "home",
  "info.pageType.gameHome": "game page",
  "info.pageType.guide": "guide",
  "info.pageType.login": "login",
  "info.pageType.unknown": "unknown",
  "info.state.running": "running",
  "confirm.message": "Are you sure?",
  "confirm.accept": "Confirm",
  "confirm.cancel": "Cancel",

  "profiles.notLoggedIn": "User not logged in.",
  "profiles.add": "Add a local profile",
  "profiles.remove": "Remove the last local profile",
  "profiles.active": "Active",

  "data.openManager": "Open data manager",
  "data.importFromAccount": "Import from Mapgenie account",
  "data.importConfirm":
    "Import data from your Mapgenie account? This will overwrite your current game data.",
  "data.exportAll": "Export all games",
  "data.exportAllConfirm": "Export all games for the current user?",
  "data.exportGame": "Export current game",
  "data.exportGameConfirm": "Export data for the current game?",
  "data.clearMap": "Clear current map",
  "data.clearMapConfirm":
    "Clear all locations for the current map? This action cannot be undone.",
  "data.clearGame": "Clear current game",
  "data.clearGameConfirm":
    "Clear all data for the current game? This action cannot be undone.",
  "data.backupSection": "Backup",
  "data.fromAccountSection": "From the MapGenie account",
  "data.exportSection": "Export",
  "data.dangerSection": "Danger zone",
  "data.advancedSection": "Advanced",
  "data.saveBackup": "Save a backup",
  "data.backupSaved": "Backup saved to a file",
  "data.saveBackupConfirm":
    "Save a copy of all your data to a file on this computer?",
  "data.restoreBackup": "Restore from a file",
  "data.restoreConfirm":
    "Replace your current data with the contents of the file?",
  "data.restoreOk": "Data restored from the file",
  "data.restoreFail": "Failed to restore data from the file",
  "data.lastBackup": "Last backup",
  "fileInput.dragDrop": "Drag and drop a file here",
  "fileInput.or": "OR",
  "fileInput.browse": "Choose a file",

  "cloud.notConfigured": "Cloud sync is not configured in this build.",
  "cloud.activeNotLinked": "Cloud backup active (not linked)",
  "cloud.email": "Email",
  "cloud.password": "Password",
  "cloud.signIn": "Sign in",
  "cloud.signUp": "Create account",
  "cloud.continueGoogle": "Continue with Google",
  "cloud.signOut": "Sign out",
  "cloud.googleNotConfigured": "Google sign-in is not configured in this build.",
  "cloud.googleCancelled": "Google sign-in was cancelled.",
  "cloud.googleFailed": "Failed to sign in with Google.",
  "cloud.connectDrive": "Connect Google Drive",
  "cloud.disconnect": "Disconnect",
  "cloud.saveNow": "Save now",
  "cloud.savedNow": "Saved to Google Drive",
  "cloud.check": "Check the saved copy",
  "cloud.loadNow": "Load from cloud",
  "cloud.loadedNowDetails":
    "Loaded from the cloud: {games} game(s), {locations} location(s)",
  "cloud.loadedNoLocations":
    "Loaded {games} game(s), but the cloud copy has no marks in it.",
  "cloud.cloudEmpty":
    "There is nothing to load yet: the cloud copy is empty.",
  "cloud.manualHint":
    "Automatic saving is off: the cloud copy changes only when you press Save now.",
  "cloud.oneCopyHint":
    "There is one cloud copy and it updates automatically a few seconds after a change, so loading it brings back the latest state, not an older one. Use a backup file to keep older copies.",
  "cloud.loadedNow": "Loaded from the cloud",
  "cloud.loadConfirm": "Replace local data with the cloud copy?",
  "cloud.clientId": "Google OAuth Client ID",
  "cloud.saveClientId": "Save",
  "cloud.connectedAs": "Connected: {email}",
  "cloud.notConnected": "Google Drive is not connected",
  "cloud.lastSaved": "Last saved",
  "cloud.lastChecked": "Last checked",
  "cloud.cloudTime": "Cloud copy",
  "cloud.never": "never",
  "cloud.configureHint": "Paste the Client ID of your own Google Cloud project. The backup is saved as fmg-backup.json in your Google Drive, and only this extension can access what it creates.",
  "cloud.clientIdRequired": "Enter a Client ID first.",
  "cloud.saveFailed": "Failed to save to the cloud",
  "cloud.loadFailed": "Failed to load from the cloud",
  "cloud.checkFound": "Saved copy found: {time}",
  "cloud.checkEmpty":
    "There is no saved copy in the cloud yet.",
  "cloud.checkFailed": "Failed to check the cloud",
  "cloud.driveScopeMissing":
    "Google did not grant Drive access. Add https://www.googleapis.com/auth/drive.file under Data Access in your Google Cloud project, then press Connect Google Drive again.",
  "cloud.driveAccessDenied": "Google denied Drive access. Make sure Google Drive API is enabled in your project and that you allowed the access.",
  "cloud.details": "Details: {detail}",
  "cloud.sessionExpired": "Drive access expired. Connect Google Drive again.",
  "cloud.quotaExceeded":
    "Your Google Drive is out of space. Free some space (and empty the Drive bin) or use another account.",
  "cloud.hint":
    "Your data is already backed up to the cloud automatically on this device. Link a Google or email account only if you want to access it from another device too.",

  "massMark.confirm":
    "Mark every location in the \"{category}\" filter as found? Total: {count}.",
  "massMark.unmarkAccept": "Remove marks",
  "massMark.confirmUnmark":
    "Remove the found marks from every location in the \"{category}\" filter? Total: {count}.",
  "massMark.nothingUnmark": "Nothing is marked as found in the \"{category}\" filter.",
  "massMark.progressUnmark": "Unmarking {done} of {total} — \"{category}\" filter…",
  "massMark.doneUnmark": "Filter \"{category}\". Unmarked: {count}.",
  "massMark.accept": "Mark as found",
  "massMark.cancel": "Cancel",
  "massMark.noLocations": "This filter has no markers on the current map.",
  "massMark.noApi": "MapGenie API is not ready yet, try again in a moment.",
  "massMark.error": "Mass marking failed",
  "massMark.nothing": "Everything in the \"{category}\" filter is already found.",
  "massMark.progress": "Marking {done} of {total} — \"{category}\" filter…",
  "massMark.done": "Filter \"{category}\". Marked: {count}.",
  "massMark.failed": "Stopped at {done} of {total} — \"{category}\" filter.",
  "settings.hideFoundLocations": "Hide found locations",
  "settings.hideFoundLocationsNote":
    "Remembered after reloading the map — unlike the site's own Hide found switch.",
  "settings.groupTitle": "Free Map Genie Cloud",
  "status.title": "Status and diagnostics",
  "status.subtitle":
    "Checks the whole chain: extension, background process, page scripts, map, interceptor, data service, database, profile and cloud. Nothing is sent until you press Report.",
  "status.checkAgain": "Check again",
  "status.checking": "Checking…",
  "status.copy": "Copy report",
  "status.copied": "Copied",
  "status.report": "Report a problem",
  "status.describeProblem": "What went wrong:",
  "status.extension": "Extension",
  "status.browser": "Browser",
  "status.page": "Active tab",
  "status.pageHint": "Open a MapGenie map to check the page connection",
  "status.pageOtherTab":
    "The map is open in another tab ({url}). Switch to it and press Check again.",
  "status.connectionSkipped":
    "Not checked: the status page is the active tab. Open a map tab and check again.",
  "status.profile": "Profile",
  "status.profileMissing": "No active profile found",
  "status.background": "Background process",
  "status.pageScript": "Page script",
  "status.map": "Map scripts",
  "status.mapDetails": "Game {game}, map {map}, {count} markers",
  "status.mapLoading": "The map is still loading or did not start",
  "status.interceptor": "Request interceptor",
  "status.interceptorOn": "Installed: marks are saved",
  "status.interceptorOff": "Not installed: marks will not be saved",
  "status.backend": "Data service",
  "status.database": "Local database",
  "status.databaseStats": "Locations {locations}, notes {notes}, presets {presets}",
  "status.notChecked": "Not checked: an earlier step failed",
  "status.connection": "Page connection",
  "status.connectionOk": "The page responds",
  "status.connectionHint": "The page script is not responding on this tab",
  "status.drive": "Google Drive",
  "status.driveConnected": "Connected",
  "status.driveNotConnected": "Not connected",
  "status.driveNotConfigured": "No OAuth client configured",
  "status.history": "History",
  "status.historyCount": "{count} recent entries",
  "status.timeout": "Timed out",
  "status.okCount": "OK: {count}",
  "status.warnCount": "Warnings: {count}",
  "status.failCount": "Errors: {count}",
  "status.section": "Diagnostics",
  "status.open": "Open status page",
  "settings.massMark": "Middle click marks the whole filter",
  "settings.showNotesOnLoad": "Show Notes on Load",
  "settings.rememberMapType": "Remember Map Type",
  "settings.rememberInteriorsOverlay": "Remember Interiors Overlay",
  "settings.rememberTagFilters": "Remember Tag Filters",
  "settings.swapTileCoordinates": "Swap Map Tile X/Y",

  "notice.mapStuck":
    "The map did not finish loading. Reload the page to try again. Saved progress is not affected.",
  "notice.mapLoadError":
    "FMG could not load the requested map data. Your saved progress has not been changed.",
  "notice.retry": "Retry",
  "notice.openOriginal": "Open original map",
  "notice.proMarkers":
    "MapGenie no longer sends the markers of Pro maps to free accounts, so this map opens without them. Your saved progress has not been changed.",
  "notice.close": "Close",

  "loading.initializing": "FMG Initializing...",

  "language.label": "Language",
  "settings.language": "Language",
  "settings.cloud": "Cloud backup",
  "settings.autoCloudSave": "Save to the cloud automatically",
  "settings.autoCloudSaveHint":
    "Changes go to the cloud a few seconds after you make them. Save now always works.",
  "settings.autoCloudSaveLocked":
    "Connect Google Drive on the Cloud tab to turn this on.",
  "language.en": "English",
  "language.ru": "Русский",

  "manager.saves": "Saves",
  "manager.currentConfig": "Current config",
  "manager.live": "live",
  "manager.loadCurrent": "Load my config",
  "manager.currentHint":
    "Untick a game to remove it from your config, then press Apply.",
  "manager.apply": "Apply",
  "manager.applyConfirm":
    "Apply these changes? Games without a tick will be removed from your config.",
  "manager.applied": "Config updated",
  "manager.appliedRemoved": "Config updated, {count} game(s) removed",
  "manager.applyFailed": "Failed to apply the changes",
  "manager.selectAll": "Select all",
  "manager.clearAll": "Clear all",
  "manager.import": "Import",
  "manager.unknownGame": "Unknown game",
  "manager.locations": "Locations",
  "manager.categories": "Categories",
  "manager.presets": "Presets",
  "manager.notes": "Notes",
  "manager.importConfirm":
    "Import selected games? This will overwrite all data for all selected games.",

  "toast.error": "Error",
  "toast.success": "Success",
  "toast.profilesGet": "Failed to get profiles",
  "toast.profileAdd": "Failed to add guest profile",
  "toast.profileDelete": "Failed to delete guest profile",
  "toast.profileActivate": "Failed to activate profile",
  "toast.infoGet": "Failed to get info",
  "toast.statusFetch": "Failed to fetch FMG profile status",
  "toast.pageTypeFetch": "Failed to fetch page type",
  "toast.managerOpen": "Failed to open data manager",
  "toast.importOk": "Imported data from Mapgenie account",
  "toast.importFail": "Failed to import from Mapgenie account",
  "toast.mapCleared": "Map data cleared",
  "toast.mapClearFail": "Failed to clear map data",
  "toast.gameCleared": "Game data cleared",
  "toast.gameClearFail": "Failed to clear game data",
  "toast.userExported": "User data exported",
  "toast.userExportFail": "Failed to export user data",
  "toast.gameExported": "Game data exported",
  "toast.gameExportFail": "Failed to export game data",
  "toast.googleSignIn": "Failed to sign in with Google",
  "toast.signUp": "Failed to create account",
  "toast.signIn": "Failed to sign in",
  "toast.signOut": "Failed to sign out",
  "toast.bookmarkAdd": "Failed to add bookmark",
  "toast.bookmarkRemove": "Failed to remove bookmark",
  "toast.bookmarkLoad": "Failed to load bookmarks",
  "toast.enabledGet": "Failed to get extension enabled status",
  "toast.enabledSet": "Failed to set extension enabled status",
  "toast.versionFetch": "Failed to fetch latest version",
  "toast.tabReload": "Failed to reload active tab",
  "toast.connectedUpdate": "Failed to update connected status",
  "toast.iconFont": "Failed to inject icon font",
  "toast.gamesFetch": "Failed to fetch games from MapGenie",
  "toast.savesRead": "Failed to read saves",
  "toast.savesImportOk": "Selected games imported successfully",
  "toast.savesImportFail": "Failed to import selected save",
} as const;

export type MessageKey = keyof typeof en;

const ru: Record<MessageKey, string> = {
  "tabs.bookmarks": "Карты",
  "maps.title": "Карты",
  "maps.count": "Сохранено: {count}",
  "maps.mapsCount": "Карт: {count}",
  "maps.add": "+ Добавить текущую карту",
  "maps.empty": "Карт пока нет. Откройте карту и нажмите «Добавить текущую карту».",
  "maps.delete": "Убрать",
  "maps.open": "Открыть",
  "maps.other": "Другое",
  "tabs.page": "Страница",
  "tabs.profiles": "Профили",
  "tabs.data": "Данные",
  "tabs.cloud": "Облако",
  "tabs.settings": "Настройки",
  "tabs.status": "Статус",
  "tabs.history": "История",
  "history.empty": "Пока нет действий.",
  "history.statusMarked": "Отмечено",
  "history.statusUnmarked": "Снято",
  "history.statusNoteAdded": "Добавлена заметка",
  "history.statusNoteUpdated": "Изменена заметка",
  "history.statusNoteDeleted": "Удалена заметка",
  "history.statusPresetAdded": "Создан пресет",
  "history.statusPresetDeleted": "Удалён пресет",
  "history.filterLine": "Фильтр «{category}»",
  "history.markerName": "Название метки «{name}»",
  "history.noteName": "Заметка «{name}»",
  "history.presetName": "Пресет «{name}»",
  "history.marked": "Отмечено \"{category}\" - \"{name}\"",
  "history.unmarked": "Снято \"{category}\" - \"{name}\"",
  "history.undo": "Отменить",
  "history.undone": "отменено",
  "history.undoLast": "Отменить последнее",
  "history.undoFailed": "Не удалось отменить действие",
  "history.clear": "Очистить историю",
  "history.title": "История действий",
  "history.count": "Действий: {count}",
  "history.today": "Сегодня",
  "history.yesterday": "Вчера",
  "history.filters.all": "Все",
  "history.filters.locations": "Отметки",
  "history.filters.notes": "Заметки",
  "history.filters.presets": "Пресеты",
  "history.emptyFiltered": "В этом разделе пока пусто.",
  "history.showOnMap": "Показать на карте",
  "history.noteAdded": "Добавил заметку «{name}»",
  "history.noteUpdated": "Изменил заметку",
  "history.noteDeleted": "Удалил заметку «{name}»",
  "history.presetAdded": "Создал пресет «{name}»",
  "history.presetDeleted": "Удалил пресет «{name}»",

  "header.toggle": "Включить или выключить расширение",
  "header.reload": "Перезагрузить расширение",
  "header.openSite": "Открыть mapgenie.io",
  "header.close": "Закрыть попап",

  "footer.connected": "подключено",
  "footer.disconnected": "нет связи",
  "footer.reload": "Перезагрузить страницу",

  "info.pageType": "Тип страницы",
  "info.state": "Состояние",
  "info.userId": "ID пользователя",
  "info.game": "Игра",
  "info.gameId": "ID игры",
  "info.map": "Карта",
  "info.mapId": "ID карты",
  "info.notLoggedIn": "Не выполнен вход",
  "info.pageType.map": "Карта",
  "info.pageType.home": "главная",
  "info.pageType.gameHome": "страница игры",
  "info.pageType.guide": "гайд",
  "info.pageType.login": "вход",
  "info.pageType.unknown": "неизвестно",
  "info.state.running": "Работает",
  "confirm.message": "Вы уверены?",
  "confirm.accept": "Подтвердить",
  "confirm.cancel": "Отмена",

  "profiles.notLoggedIn": "Аккаунт не определён.",
  "profiles.add": "Добавить локальный профиль",
  "profiles.remove": "Удалить последний локальный профиль",
  "profiles.active": "Активный",

  "data.openManager": "Открыть менеджер данных",
  "data.importFromAccount": "Импорт из аккаунта Mapgenie",
  "data.importConfirm":
    "Импортировать данные из аккаунта Mapgenie? Текущие данные игры будут перезаписаны.",
  "data.exportAll": "Экспорт всех игр",
  "data.exportAllConfirm": "Экспортировать все игры текущего пользователя?",
  "data.exportGame": "Экспорт текущей игры",
  "data.exportGameConfirm": "Экспортировать данные текущей игры?",
  "data.clearMap": "Очистить текущую карту",
  "data.clearMapConfirm":
    "Удалить все отметки на текущей карте? Действие необратимо.",
  "data.clearGame": "Очистить текущую игру",
  "data.clearGameConfirm":
    "Удалить все данные текущей игры? Действие необратимо.",
  "data.backupSection": "Бэкап",
  "data.fromAccountSection": "Из аккаунта MapGenie",
  "data.exportSection": "Экспорт",
  "data.dangerSection": "Опасные действия",
  "data.advancedSection": "Для опытных",
  "data.saveBackup": "Сохранить бэкап",
  "data.backupSaved": "Бэкап сохранён в файл",
  "data.saveBackupConfirm":
    "Сохранить копию всех данных в файл на этом компьютере?",
  "data.restoreBackup": "Восстановить из файла",
  "data.restoreConfirm": "Заменить текущие данные содержимым файла?",
  "data.restoreOk": "Данные восстановлены из файла",
  "data.restoreFail": "Не удалось восстановить данные из файла",
  "data.lastBackup": "Последний бэкап",
  "fileInput.dragDrop": "Перетащите файл сюда",
  "fileInput.or": "ИЛИ",
  "fileInput.browse": "Выбрать файл",

  "cloud.notConfigured": "Облачная синхронизация не настроена в этой сборке.",
  "cloud.activeNotLinked": "Облачный бэкап включён (аккаунт не привязан)",
  "cloud.email": "Почта",
  "cloud.password": "Пароль",
  "cloud.signIn": "Войти",
  "cloud.signUp": "Создать аккаунт",
  "cloud.continueGoogle": "Продолжить с Google",
  "cloud.signOut": "Выйти",
  "cloud.googleNotConfigured": "Вход через Google не настроен в этой сборке.",
  "cloud.googleCancelled": "Вход через Google отменён.",
  "cloud.googleFailed": "Не удалось войти через Google.",
  "cloud.connectDrive": "Подключить Google Диск",
  "cloud.disconnect": "Отключить",
  "cloud.saveNow": "Сохранить сейчас",
  "cloud.savedNow": "Сохранено в Google Диск",
  "cloud.check": "Проверить сохранение",
  "cloud.loadNow": "Загрузить из облака",
  "cloud.loadedNowDetails":
    "Загружено из облака: игр {games}, отметок {locations}",
  "cloud.loadedNoLocations":
    "Загружено игр: {games}, но в копии из облака нет ни одной отметки.",
  "cloud.cloudEmpty":
    "Загружать пока нечего: копия в облаке пустая.",
  "cloud.manualHint":
    "Автосохранение выключено: копия в облаке меняется только по кнопке «Сохранить сейчас».",
  "cloud.oneCopyHint":
    "Копия в облаке одна и обновляется автоматически через несколько секунд после изменения, поэтому загрузка возвращает последнее состояние, а не более раннее. Для старых копий делайте бэкап в файл.",
  "cloud.loadedNow": "Данные загружены из облака",
  "cloud.loadConfirm": "Заменить локальные данные копией из облака?",
  "cloud.clientId": "Client ID Google",
  "cloud.saveClientId": "Сохранить",
  "cloud.connectedAs": "Подключено: {email}",
  "cloud.notConnected": "Google Диск не подключён",
  "cloud.lastSaved": "Последнее сохранение",
  "cloud.lastChecked": "Последняя проверка",
  "cloud.cloudTime": "Копия в облаке",
  "cloud.never": "ещё не было",
  "cloud.configureHint": "Вставьте Client ID своего проекта Google Cloud. Бэкап сохраняется как fmg-backup.json в вашем Google Диске, и только это расширение имеет доступ к созданным им файлам.",
  "cloud.clientIdRequired": "Сначала укажите Client ID.",
  "cloud.saveFailed": "Не удалось сохранить в облако",
  "cloud.loadFailed": "Не удалось загрузить из облака",
  "cloud.checkFound": "Сохранение найдено: {time}",
  "cloud.checkEmpty":
    "Сохранения в облаке пока нет.",
  "cloud.checkFailed": "Не удалось проверить облако",
  "cloud.driveScopeMissing":
    "Google не выдал доступ к Диску. Добавьте https://www.googleapis.com/auth/drive.file в раздел Data Access проекта Google Cloud и нажмите «Подключить Google Диск» заново.",
  "cloud.driveAccessDenied":
    "Google не дал доступ к Диску. Проверьте, что Google Drive API включён в проекте и что вы разрешили доступ.",
  "cloud.details": "Подробности: {detail}",
  "cloud.sessionExpired": "Доступ к Диску истёк. Подключите Google Диск заново.",
  "cloud.quotaExceeded":
    "В Google Диске закончилось место. Освободите место (и очистите корзину Диска) или подключите другой аккаунт.",
  "cloud.hint":
    "Данные уже автоматически копируются в облако на этом устройстве. Привязывайте Google или почту, только если хотите открывать их и на другом устройстве.",

  "massMark.confirm":
    "Отметить все локации фильтра «{category}» как найденные? Всего: {count}.",
  "massMark.accept": "Отметить как найденные",
  "massMark.unmarkAccept": "Снять отметки",
  "massMark.confirmUnmark":
    "Снять отметки со всех локаций фильтра «{category}»? Всего: {count}.",
  "massMark.nothingUnmark": "В фильтре «{category}» ничего не отмечено.",
  "massMark.progressUnmark": "Снимаю {done} из {total} — фильтр «{category}»…",
  "massMark.doneUnmark": "Фильтр «{category}». Снято отметок: {count}.",
  "massMark.cancel": "Отмена",
  "massMark.noLocations": "В этом фильтре нет меток на текущей карте.",
  "massMark.noApi": "API MapGenie ещё не готово, попробуйте через мгновение.",
  "massMark.error": "Ошибка массовой отметки",
  "massMark.nothing": "В фильтре «{category}» всё уже найдено.",
  "massMark.progress": "Отмечаю {done} из {total} — фильтр «{category}»…",
  "massMark.done": "Фильтр «{category}». Отмечено отметок: {count}.",
  "massMark.failed": "Остановлено на {done} из {total} — фильтр «{category}».",
  "settings.hideFoundLocations": "Скрыть найденные места",
  "settings.hideFoundLocationsNote":
    "Запоминается после перезагрузки карты — в отличие от Hide found сайта.",
  "settings.groupTitle": "Free Map Genie Cloud",
  "status.title": "Статус и диагностика",
  "status.subtitle":
    "Проверяет всю цепочку: расширение, фоновый процесс, скрипты страницы, карту, перехватчик, службу данных, базу, профиль и облако. Ничего не отправляется, пока вы не нажмёте «Сообщить о проблеме».",
  "status.checkAgain": "Проверить снова",
  "status.checking": "Проверяю…",
  "status.copy": "Скопировать отчёт",
  "status.copied": "Скопировано",
  "status.report": "Сообщить о проблеме",
  "status.describeProblem": "Что пошло не так:",
  "status.extension": "Расширение",
  "status.browser": "Браузер",
  "status.page": "Активная вкладка",
  "status.pageHint": "Откройте карту MapGenie, чтобы проверить связь со страницей",
  "status.pageOtherTab":
    "Карта открыта в другой вкладке ({url}). Переключитесь на неё и нажмите «Проверить снова».",
  "status.connectionSkipped":
    "Не проверено: активна вкладка статусов. Откройте вкладку с картой и проверьте снова.",
  "status.profile": "Профиль",
  "status.profileMissing": "Активный профиль не найден",
  "status.background": "Фоновый процесс",
  "status.pageScript": "Скрипт на странице",
  "status.map": "Скрипты карты",
  "status.mapDetails": "Игра {game}, карта {map}, меток {count}",
  "status.mapLoading": "Карта ещё грузится или не запустилась",
  "status.interceptor": "Перехватчик запросов",
  "status.interceptorOn": "Установлен: отметки сохраняются",
  "status.interceptorOff": "Не установлен: отметки не будут сохраняться",
  "status.backend": "Служба данных",
  "status.database": "Локальная база",
  "status.databaseStats": "Локаций {locations}, заметок {notes}, пресетов {presets}",
  "status.notChecked": "Не проверено: предыдущий шаг не прошёл",
  "status.connection": "Связь со страницей",
  "status.connectionOk": "Страница отвечает",
  "status.connectionHint": "Скрипт страницы не отвечает на этой вкладке",
  "status.drive": "Google Диск",
  "status.driveConnected": "Подключён",
  "status.driveNotConnected": "Не подключён",
  "status.driveNotConfigured": "OAuth-клиент не настроен",
  "status.history": "История",
  "status.historyCount": "Последних записей: {count}",
  "status.timeout": "Превышено время ожидания",
  "status.okCount": "В порядке: {count}",
  "status.warnCount": "Предупреждений: {count}",
  "status.failCount": "Ошибок: {count}",
  "status.section": "Диагностика",
  "status.open": "Открыть страницу статусов",
  "settings.massMark": "Клик колесиком отмечает весь фильтр",
  "settings.showNotesOnLoad": "Показывать заметки при загрузке",
  "settings.rememberMapType": "Запоминать тип карты",
  "settings.rememberInteriorsOverlay": "Запоминать слой интерьеров",
  "settings.rememberTagFilters": "Запоминать фильтры тегов",
  "settings.swapTileCoordinates": "Поменять координаты тайлов X/Y",

  "notice.mapStuck":
    "Карта не загрузилась до конца. Перезагрузите страницу, чтобы попробовать снова. Сохранённый прогресс не затронут.",
  "notice.mapLoadError":
    "FMG не удалось загрузить данные запрошенной карты. Сохранённый прогресс не изменён.",
  "notice.retry": "Повторить",
  "notice.openOriginal": "Открыть исходную карту",
  "notice.proMarkers":
    "MapGenie больше не отправляет маркеры PRO-карт бесплатным аккаунтам, поэтому карта открывается без них. Сохранённый прогресс не изменён.",
  "notice.close": "Закрыть",

  "loading.initializing": "FMG запускается...",

  "language.label": "Язык",
  "settings.language": "Язык",
  "settings.cloud": "Облачный бэкап",
  "settings.autoCloudSave": "Сохранять в облако автоматически",
  "settings.autoCloudSaveHint":
    "Изменения уходят в облако через несколько секунд после действия. Кнопка «Сохранить сейчас» работает всегда.",
  "settings.autoCloudSaveLocked":
    "Подключите Google Диск на вкладке «Облако», чтобы включить.",
  "language.en": "English",
  "language.ru": "Русский",

  "manager.saves": "Сохранения",
  "manager.currentConfig": "Текущий конфиг",
  "manager.live": "актуально",
  "manager.loadCurrent": "Загрузить мой конфиг",
  "manager.currentHint":
    "Снимите галочку с игры, чтобы убрать её из конфига, затем нажмите «Применить».",
  "manager.apply": "Применить",
  "manager.applyConfirm":
    "Применить изменения? Игры без галочки будут удалены из конфига.",
  "manager.applied": "Конфиг обновлён",
  "manager.appliedRemoved": "Конфиг обновлён, удалено игр: {count}",
  "manager.applyFailed": "Не удалось применить изменения",
  "manager.selectAll": "Выбрать все",
  "manager.clearAll": "Снять все",
  "manager.import": "Импорт",
  "manager.unknownGame": "Неизвестная игра",
  "manager.locations": "Локации",
  "manager.categories": "Категории",
  "manager.presets": "Пресеты",
  "manager.notes": "Заметки",
  "manager.importConfirm":
    "Импортировать выбранные игры? Данные всех выбранных игр будут перезаписаны.",

  "toast.error": "Ошибка",
  "toast.success": "Готово",
  "toast.profilesGet": "Не удалось получить профили",
  "toast.profileAdd": "Не удалось добавить локальный профиль",
  "toast.profileDelete": "Не удалось удалить локальный профиль",
  "toast.profileActivate": "Не удалось переключить профиль",
  "toast.infoGet": "Не удалось получить сведения о странице",
  "toast.statusFetch": "Не удалось получить статус профиля",
  "toast.pageTypeFetch": "Не удалось определить тип страницы",
  "toast.managerOpen": "Не удалось открыть менеджер данных",
  "toast.importOk": "Данные импортированы из аккаунта Mapgenie",
  "toast.importFail": "Не удалось импортировать из аккаунта Mapgenie",
  "toast.mapCleared": "Данные карты очищены",
  "toast.mapClearFail": "Не удалось очистить данные карты",
  "toast.gameCleared": "Данные игры очищены",
  "toast.gameClearFail": "Не удалось очистить данные игры",
  "toast.userExported": "Данные пользователя экспортированы",
  "toast.userExportFail": "Не удалось экспортировать данные пользователя",
  "toast.gameExported": "Данные игры экспортированы",
  "toast.gameExportFail": "Не удалось экспортировать данные игры",
  "toast.googleSignIn": "Не удалось войти через Google",
  "toast.signUp": "Не удалось создать аккаунт",
  "toast.signIn": "Не удалось войти",
  "toast.signOut": "Не удалось выйти",
  "toast.bookmarkAdd": "Не удалось добавить закладку",
  "toast.bookmarkRemove": "Не удалось удалить закладку",
  "toast.bookmarkLoad": "Не удалось загрузить закладки",
  "toast.enabledGet": "Не удалось получить состояние расширения",
  "toast.enabledSet": "Не удалось изменить состояние расширения",
  "toast.versionFetch": "Не удалось получить номер версии",
  "toast.tabReload": "Не удалось перезагрузить вкладку",
  "toast.connectedUpdate": "Не удалось обновить состояние связи",
  "toast.iconFont": "Не удалось загрузить шрифт иконок",
  "toast.gamesFetch": "Не удалось получить список игр с MapGenie",
  "toast.savesRead": "Не удалось прочитать сохранения",
  "toast.savesImportOk": "Выбранные игры импортированы",
  "toast.savesImportFail": "Не удалось импортировать сохранение",
};

const dictionaries: Record<Locale, Record<MessageKey, string>> = { en, ru };

const listeners = new Set<() => void>();

const isLocale = (value: unknown): value is Locale =>
  value === "en" || value === "ru";

const detectLocale = (): Locale => {
  // A language the page script was told about by the content script wins.
  try {
    const fromDataset = document.documentElement?.dataset?.[LOCALE_DATASET_KEY];
    if (isLocale(fromDataset)) return fromDataset;
  } catch {
    // No DOM (unlikely) - fall through.
  }

  try {
    const languages = navigator.languages?.length
      ? navigator.languages
      : [navigator.language];
    for (const language of languages) {
      const lower = String(language ?? "").toLowerCase();
      if (lower.startsWith("ru")) return "ru";
      if (lower.startsWith("en")) return "en";
    }
  } catch {
    // No navigator - fall through to the default.
  }

  return "en";
};

let locale: Locale = detectLocale();

export const getLocale = (): Locale => locale;

export const t = (
  key: MessageKey,
  params?: Record<string, string | number>
): string => {
  let message = dictionaries[locale][key] ?? dictionaries.en[key] ?? key;
  if (params) {
    for (const [name, value] of Object.entries(params)) {
      message = message.replace(new RegExp(`\\{${name}\\}`, "g"), String(value));
    }
  }
  return message;
};

export const subscribeLocale = (callback: () => void) => {
  listeners.add(callback);
  return () => listeners.delete(callback);
};

/**
 * Stores the explicit choice where every context can see it: extension
 * storage for the popup, and the `data-fmg-locale` attribute for the page
 * script (set by the content script on every navigation).
 */
export const setLocale = async (next: Locale): Promise<void> => {
  locale = next;

  try {
    document.documentElement.dataset[LOCALE_DATASET_KEY] = next;
  } catch {
    // Not in a document; storage below is enough.
  }

  try {
    await browser.storage.local.set({ [LOCALE_STORAGE_KEY]: next });
  } catch {
    // The page's main world has no extension storage; the attribute covers it.
  }

  listeners.forEach((listener) => listener());
};

/**
 * Reads the explicit choice, if any, and applies it. Called once per context
 * before anything renders. Falls back silently to the detected language.
 */
export const initLocale = async (): Promise<Locale> => {
  try {
    const stored = await browser.storage.local.get(LOCALE_STORAGE_KEY);
    const value = stored?.[LOCALE_STORAGE_KEY];
    if (isLocale(value)) locale = value;
  } catch {
    // No extension storage in this context.
  }

  return locale;
};
