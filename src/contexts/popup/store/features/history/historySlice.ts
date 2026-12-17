import { createSlice } from "@reduxjs/toolkit";
import { toastr } from "react-redux-toastr";

import { createAppAsyncThunk } from "@/contexts/popup/store/typed";
import { t } from "@/common/i18n";

import type { HistoryEntryModel } from "@/common/storage/databases/dexie/repositories";

export interface HistoryState {
  entries: HistoryEntryModel[];
  loading: boolean;
  busy: boolean;
}

const initialState: HistoryState = {
  entries: [],
  loading: true,
  busy: false,
};

export const fetchHistoryAsync = createAppAsyncThunk<
  HistoryEntryModel[],
  void
>("history/fetch", async (_, { extra: { services } }) => {
  return services.backend.getHistory(100);
});

/**
 * Shows an undone entry on the map. A mark is applied live through the page
 * script (no reload, no network); notes, presets and anything else still need
 * the page to reload because their markers live only in the page's own state.
 */
const applyUndoToMap = async (
  entry: HistoryEntryModel | null | undefined,
  applyFoundChange: (locationId: number, found: boolean) => Promise<boolean>,
  reloadTabs: () => Promise<void>
) => {
  if (entry?.action === "location.set") {
    const { locationId, found } = entry.payload as {
      locationId: number;
      found: boolean;
    };

    try {
      if (await applyFoundChange(locationId, !found)) return;
    } catch (error) {
      logger.warn("Could not apply the undo to the live map.", error);
    }
  }

  await reloadTabs();
};

export const undoHistoryAsync = createAppAsyncThunk<
  boolean,
  number
>("history/undo", async (entryId, { dispatch, extra: { services } }) => {
  try {
    const entries = await services.backend.getHistory(100);
    const entry = entries.find((item) => item.id === entryId);
    const undone = await services.backend.undoHistory(entryId);
    await dispatch(fetchHistoryAsync());

    if (undone) {
      await applyUndoToMap(
        entry,
        (locationId, found) =>
          services.page.applyFoundChange(locationId, found),
        () => services.background.reloadMapgenieTabs()
      );
    }

    return undone;
  } catch (error) {
    toastr.error(t("toast.error"), t("history.undoFailed"));
    logger.error("Could not undo the history entry.", error);
    return false;
  }
});

export const undoLastAsync = createAppAsyncThunk<
  HistoryEntryModel | null,
  void
>("history/undoLast", async (_, { dispatch, extra: { services } }) => {
  try {
    const entry = await services.backend.undoLastHistory();
    await dispatch(fetchHistoryAsync());

    if (entry) {
      await applyUndoToMap(
        entry,
        (locationId, found) =>
          services.page.applyFoundChange(locationId, found),
        () => services.background.reloadMapgenieTabs()
      );
    }

    return entry ?? null;
  } catch (error) {
    toastr.error(t("toast.error"), t("history.undoFailed"));
    logger.error("Could not undo the last action.", error);
    return null;
  }
});

export const clearHistoryAsync = createAppAsyncThunk<void, void>(
  "history/clear",
  async (_, { dispatch, extra: { services } }) => {
    await services.backend.clearHistory();
    await dispatch(fetchHistoryAsync());
  }
);

export const focusLocationAsync = createAppAsyncThunk<
  boolean,
  number
>("history/focusLocation", async (locationId, { extra: { services } }) => {
  try {
    return await services.page.focusLocation(locationId);
  } catch (error) {
    logger.error("Could not focus the location on the map.", error);
    return false;
  }
});

export const historySlice = createSlice({
  name: "history",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchHistoryAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchHistoryAsync.fulfilled, (state, action) => {
        state.entries = action.payload;
        state.loading = false;
      })
      .addCase(fetchHistoryAsync.rejected, (state) => {
        state.loading = false;
      })
      .addCase(undoHistoryAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(undoHistoryAsync.fulfilled, (state) => {
        state.busy = false;
      })
      .addCase(undoLastAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(undoLastAsync.fulfilled, (state) => {
        state.busy = false;
      })
      .addCase(clearHistoryAsync.pending, (state) => {
        state.busy = true;
      })
      .addCase(clearHistoryAsync.fulfilled, (state) => {
        state.busy = false;
      });
  },
  selectors: {
    selectHistory: (state) => state.entries,
    selectHistoryLoading: (state) => state.loading,
    selectHistoryBusy: (state) => state.busy,
  },
});

export const {} = historySlice.actions;

export const { selectHistory, selectHistoryLoading, selectHistoryBusy } =
  historySlice.selectors;

export default historySlice.reducer;
