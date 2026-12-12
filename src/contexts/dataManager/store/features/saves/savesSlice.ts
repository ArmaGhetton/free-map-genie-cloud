import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import {
  createAppAsyncThunk,
  createAppSelector,
} from "@/contexts/dataManager/store/typed";
import { SaveHelper } from "@/common/storage/saves";
import { SerializedFile } from "@/common/storage/saves/file";
import { toastr } from "react-redux-toastr";

import type { Save } from "@/common/storage/saves";
import type { UserData } from "@/common/storage";
import { t } from "@/common/i18n";

const saveHelper = new SaveHelper();

/** A save can come from a file, or be the extension's own current data. */
export interface SaveEntryModel extends Save {
  id: string;
  /** True for the live copy of what is stored right now. */
  live?: boolean;
  /** Parsed from the export filename when available. */
  createdAt?: string;
}

export interface SavesState {
  list: SaveEntryModel[];
  selectedGames: Record<Id, UserData>;
  selected: number | null;
  errors: Record<string, string[]>;
  loading: boolean;
  busy: boolean;
}

const initialState: SavesState = {
  list: [],
  selectedGames: {},
  selected: null,
  errors: {},
  loading: false,
  busy: false,
};

/** `fmg_user_<id>_v3_<ISO>.json` carries the export time in its name. */
const createdAtFromFilename = (filename: string): string | undefined => {
  const match = filename.match(/_v\d+_(\d{4}-\d{2}-\d{2}T[\d:.]+Z)\.json$/);
  return match?.[1];
};

export const readSaves = createAppAsyncThunk(
  "saves/read",
  async (files: FileList | null) => {
    try {
      if (!files) {
        return { saves: [], errors: {} };
      }

      const serializedFiles = await Promise.all(
        Array.from(files).map(SerializedFile.fromInputFile)
      );

      const saves = saveHelper.read(serializedFiles);
      return saves;
    } catch (error) {
      toastr.error(t("toast.error"), t("toast.savesRead"));
      logger.error("Failed to read saves", error);
      return { saves: [], errors: {} };
    }
  }
);

/** Loads the extension's own data so it can be edited without a file. */
export const loadCurrentConfig = createAppAsyncThunk<
  { userId: number; games: Record<Id, UserData> } | null,
  void
>("saves/loadCurrent", async (_, { extra: { services } }) => {
  try {
    const { userId, games } = await services.backend.exportActiveUser();
    return { userId, games };
  } catch (error) {
    toastr.error(t("toast.error"), t("toast.statusFetch"));
    logger.error("Failed to load the current config", error);
    return null;
  }
});

export const importSelectedSave = createAppAsyncThunk(
  "saves/import",
  async (_, { getState, extra: { services } }) => {
    try {
      const state = getState();
      const save = selectCurrentSave(state);
      if (!save) {
        throw new Error("No save selected");
      }
      if (save.live) {
        throw new Error("The live config is applied, not imported");
      }

      const games = selectSelectedGames(state);
      await services.backend.import(games);
      await services.background.reloadMapgenieTabs();

      toastr.success(t("toast.success"), t("toast.savesImportOk"));
    } catch (error) {
      toastr.error(t("toast.error"), t("toast.savesImportFail"));
      logger.error("Failed to import selected save", error);
    }
  }
);

/**
 * Applies the edits made to the live config: every game whose box is clear is
 * removed from the active profile, the rest are left untouched.
 */
export const applyCurrentConfig = createAppAsyncThunk(
  "saves/applyCurrent",
  async (_, { getState, extra: { services } }) => {
    try {
      const state = getState();
      const save = selectCurrentSave(state);
      if (!save?.live) {
        throw new Error("The live config is not selected");
      }

      const kept = selectSelectedGames(state);
      const removed = Object.keys(save.games)
        .map(Number)
        .filter((gameId) => !kept[gameId]);

      for (const gameId of removed) {
        await services.backend.removeGameData(gameId);
      }

      await services.background.reloadMapgenieTabs();

      toastr.success(
        t("toast.success"),
        removed.length > 0
          ? t("manager.appliedRemoved", { count: removed.length })
          : t("manager.applied")
      );
    } catch (error) {
      toastr.error(t("toast.error"), t("manager.applyFailed"));
      logger.error("Failed to apply the config changes", error);
    }
  }
);

export const savesSlice = createSlice({
  name: "saves",
  initialState,
  reducers: {
    setSelected: (state, action: PayloadAction<number | null>) => {
      state.selected = action.payload;
      state.selectedGames = {};

      if (state.selected === null) return;

      const save = state.list[state.selected];
      if (!save) return;

      for (const gameId in save.games) {
        state.selectedGames[gameId] = save.games[gameId];
      }
    },
    setGameSelected: (
      state,
      action: PayloadAction<{ gameId: Id; selected: boolean }>
    ) => {
      const { gameId, selected } = action.payload;
      if (selected) {
        const save = state.list[state.selected!];
        state.selectedGames[gameId] = save.games[gameId];
      } else {
        delete state.selectedGames[gameId];
      }
    },
    selectAllGames: (state) => {
      if (state.selected === null) return;
      const save = state.list[state.selected];
      if (!save) return;

      state.selectedGames = { ...save.games };
    },
    clearAllGames: (state) => {
      state.selectedGames = {};
    },
    removeSave: (state, action: PayloadAction<number>) => {
      const index = action.payload;

      state.list = [...state.list];
      state.list.splice(index, 1);

      if (state.selected === null) return;

      if (state.selected === index) {
        state.selected = null;
      } else if (state.selected > index) {
        state.selected -= 1;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(readSaves.pending, (state) => {
        // Keep the live entry: it is not tied to the files being read.
        state.list = state.list.filter((save) => save.live);
        state.errors = {};
        state.loading = true;
        state.selected = null;
        state.selectedGames = {};
      })
      .addCase(readSaves.fulfilled, (state, action) => {
        const files = action.payload.saves.map<SaveEntryModel>((save) => ({
          id: save.filenames.join("|"),
          createdAt: createdAtFromFilename(save.filenames[0] ?? ""),
          ...save,
        }));

        const live = state.list.filter((save) => save.live);
        state.list = [...live, ...files];
        state.errors = action.payload.errors;
        state.loading = false;

        if (state.list.length > 0) {
          state.selected = 0;
          state.selectedGames = { ...state.list[0].games };
        }
      })
      .addCase(loadCurrentConfig.pending, (state) => {
        state.loading = true;
      })
      .addCase(loadCurrentConfig.fulfilled, (state, action) => {
        state.loading = false;
        if (!action.payload) return;

        const live: SaveEntryModel = {
          id: "current",
          live: true,
          version: 3,
          userId: action.payload.userId,
          games: action.payload.games,
          filenames: [],
          createdAt: new Date().toISOString(),
        };

        const withoutLive = state.list.filter((save) => !save.live);
        state.list = [live, ...withoutLive];
        state.selected = 0;
        state.selectedGames = { ...live.games };
      })
      .addCase(importSelectedSave.pending, (state) => {
        state.busy = true;
      })
      .addCase(importSelectedSave.fulfilled, (state) => {
        state.busy = false;
      })
      .addCase(applyCurrentConfig.pending, (state) => {
        state.busy = true;
      })
      .addCase(applyCurrentConfig.fulfilled, (state) => {
        state.busy = false;
      });
  },
  selectors: {
    selectSaves: (state) => state.list,
    selectIsLoading: (state) => state.loading,
    selectIsBusy: (state) => state.busy,
    selectSelected: (state) => state.selected,
    selectIsSelected: (state, index: number) => state.selected === index,
    selectIsGameSelected: (state, gameId: Id) => !!state.selectedGames[gameId],
    selectErrors: (state) => state.errors,
    selectCurrentSave: (state) => {
      if (state.selected === null) return null;
      return state.list[state.selected] || null;
    },
    selectSelectedGames: (state) => {
      if (state.selected === null) return {};
      return state.selectedGames;
    },
    selectSelectedGameCount: (state) =>
      Object.keys(state.selectedGames).length,
  },
});

export const {
  setSelected,
  removeSave,
  setGameSelected,
  selectAllGames,
  clearAllGames,
} = savesSlice.actions;

export const {
  selectSaves,
  selectIsLoading,
  selectIsBusy,
  selectSelected,
  selectIsSelected,
  selectIsGameSelected,
  selectErrors,
  selectCurrentSave,
  selectSelectedGames,
  selectSelectedGameCount,
} = savesSlice.selectors;

export const selectErrorsForSave = createAppSelector(
  [selectErrors, (_, save: Save | null) => (save ? save.filenames : [])],
  (errors, filenames) => {
    return filenames.flatMap((filename) => errors[filename] || []);
  }
);

export const selectErrorCount = createAppSelector(
  [selectErrors, (_, filenames: string[]) => filenames],
  (errors, filenames) => {
    return filenames.reduce((acc, filename) => {
      return acc + (errors[filename]?.length || 0);
    }, 0);
  }
);

export default savesSlice.reducer;
