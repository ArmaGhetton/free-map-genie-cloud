import { createSlice } from "@reduxjs/toolkit";
import { SaveHelper } from "@/common/storage/saves";
import { SerializedFile } from "@/common/storage/saves/file";
import { createAppAsyncThunk } from "../../typed";
import { toastr } from "react-redux-toastr";

import type { PageType } from "@/common/mapgenie";
import { t } from "@/common/i18n";

const saveHelper = new SaveHelper();

const LAST_BACKUP_KEY = "fmg:lastBackupAt";

export interface DataState {
  busy: boolean;
  mapgenieLoggedIn: boolean;
  hasActiveProfile: boolean;
  pageType: PageType;
}

const initialState: DataState = {
  busy: false,
  mapgenieLoggedIn: false,
  hasActiveProfile: false,
  pageType: "unknown",
};

export interface DataStatus {
  mapgenieLoggedIn: boolean;
  hasActiveProfile: boolean;
}

export const fetchDataStatusAsync = createAppAsyncThunk<DataStatus, void>(
  "data/fetchDataStatus",
  async (_, { extra: { services } }) => {
    let mapgenieLoggedIn = false;
    let hasActiveProfile = false;

    try {
      mapgenieLoggedIn = await services.backend.isLoggedIn();
    } catch (e) {
      logger.debug("Failed to fetch MapGenie logged in status.", e);
    }

    try {
      hasActiveProfile = (await services.backend.getActiveProfile()) !== null;
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.statusFetch"));
      logger.error("Failed to fetch FMG profile status", e);
    }

    return { mapgenieLoggedIn, hasActiveProfile };
  }
);

export const fetchPageTypeAsync = createAppAsyncThunk<PageType, void>(
  "data/fetchPageType",
  async (_, { extra: { services } }) => {
    try {
      return services.page.getPageType();
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.pageTypeFetch"));
      logger.error("Failed to fetch page type", e);
      return "unknown";
    }
  }
);

export const openDataManagerAsync = createAppAsyncThunk<void, void>(
  "data/openDataManager",
  async (_, { extra: { services } }) => {
    try {
      await services.background.openDataManager();
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.managerOpen"));
      logger.error("Failed to open data manager", e);
    }
  }
);

export const importFromMapgenieAccountAsync = createAppAsyncThunk<void, void>(
  "data/importFromMapgenieAccount",
  async (_, { extra: { services } }) => {
    try {
      await services.client.importFromMapgenieAccount();
      await services.background.reloadMapgenieTabs();
      toastr.success(t("toast.success"), t("toast.importOk"));
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.importFail"));
      logger.error("Failed to import from Mapgenie account", e);
    }
  }
);

export const clearMapDataAsync = createAppAsyncThunk<void, void>(
  "data/clearMapData",
  async (_, { extra: { services } }) => {
    try {
      await services.client.clearMap();
      await services.background.reloadMapgenieTabs();
      toastr.success(t("toast.success"), t("toast.mapCleared"));
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.mapClearFail"));
      logger.error("Failed to clear map data", e);
    }
  }
);

export const clearGameDataAsync = createAppAsyncThunk<void, void>(
  "data/clearGameData",
  async (_, { extra: { services } }) => {
    try {
      await services.client.clearGame();
      await services.background.reloadMapgenieTabs();
      toastr.success(t("toast.success"), t("toast.gameCleared"));
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.gameClearFail"));
      logger.error("Failed to clear game data", e);
    }
  }
);

export const exportUserDataAsync = createAppAsyncThunk<void, void>(
  "data/exportUserData",
  async (_, { extra: { services } }) => {
    try {
      const { userId, games } = await services.backend.exportActiveUser();
      const file = saveHelper.write(userId, games);
      saveHelper.download(file);
      localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
      toastr.success(t("toast.success"), t("data.backupSaved"));
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.userExportFail"));
      logger.error("Failed to export user data", e);
    }
  }
);

export const readLastBackupAt = (): number | null => {
  const value = localStorage.getItem(LAST_BACKUP_KEY);
  const parsed = value ? Number(value) : NaN;
  return Number.isFinite(parsed) ? parsed : null;
};
/** Restores the active profile from a file the user picked. */
export const restoreFromFileAsync = createAppAsyncThunk<
  boolean,
  FileList | null
>("data/restoreFromFile", async (files, { extra: { services } }) => {
  if (!files || files.length === 0) return false;

  try {
    const serialized = await Promise.all(
      Array.from(files).map((file) => SerializedFile.fromInputFile(file))
    );
    const { saves } = saveHelper.read(serialized);
    const games = saves[0]?.games;

    if (!games || Object.keys(games).length === 0) {
      throw new Error("The file contains no saved games.");
    }

    await services.backend.import(games);
    await services.background.reloadMapgenieTabs();
    localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
    toastr.success(t("toast.success"), t("data.restoreOk"));
    return true;
  } catch (e) {
    toastr.error(t("toast.error"), t("data.restoreFail"));
    logger.error("Failed to restore data from a file", e);
    return false;
  }
});

export const exportGameDataAsync = createAppAsyncThunk<void, void>(
  "data/exportGameData",
  async (_, { extra: { services } }) => {
    try {
      const { userId, games } = await services.client.export();
      const file = saveHelper.write(userId, games);
      saveHelper.download(file);
      toastr.success(t("toast.success"), t("toast.gameExported"));
    } catch (e) {
      toastr.error(t("toast.error"), t("toast.gameExportFail"));
      logger.error("Failed to export game data", e);
    }
  }
);

export const infoSlice = createSlice({
  name: "data",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchDataStatusAsync.fulfilled, (state, action) => {
        state.mapgenieLoggedIn = action.payload.mapgenieLoggedIn;
        state.hasActiveProfile = action.payload.hasActiveProfile;
      })
      .addCase(fetchPageTypeAsync.fulfilled, (state, action) => {
        state.pageType = action.payload;
      })
      .addCase(importFromMapgenieAccountAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(importFromMapgenieAccountAsync.fulfilled, (state) => {
        state.busy = false;
      })
      .addCase(clearMapDataAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(clearMapDataAsync.fulfilled, (state) => {
        state.busy = false;
      })
      .addCase(clearGameDataAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(clearGameDataAsync.fulfilled, (state) => {
        state.busy = false;
      });
  },
  selectors: {
    isBusy: (state) => state.busy,
    isMapgenieLoggedIn: (state) => state.mapgenieLoggedIn,
    hasActiveProfile: (state) => state.hasActiveProfile,
    getPageType: (state) => state.pageType,
  },
});

export const {} = infoSlice.actions;

export const {
  isBusy,
  isMapgenieLoggedIn,
  hasActiveProfile,
  getPageType,
} = infoSlice.selectors;

export default infoSlice.reducer;
