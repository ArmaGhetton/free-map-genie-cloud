import { createSlice } from "@reduxjs/toolkit";
import { createAppAsyncThunk } from "../../typed";
import { toastr } from "react-redux-toastr";
import { t, getLocale } from "@/common/i18n";

import type { DriveStatus } from "@/common/storage/cloud/driveSync";
import type { MessageKey } from "@/common/i18n";

export interface CloudState {
  loading: boolean;
  status: DriveStatus;
}

const emptyStatus: DriveStatus = {
  configured: false,
  connected: false,
  email: null,
  lastSavedAt: null,
  lastCheckedAt: null,
  cloudSavedAt: null,
  autoSave: false,
};

const initialState: CloudState = {
  loading: true,
  status: emptyStatus,
};

const errorText = (error: unknown) =>
  String(error instanceof Error ? error.message : error);

/**
 * Turns an error into something the user can act on. The generic "sign-in
 * failed" toast used to hide the real reason (a disabled Drive API, a missing
 * scope), so the specific case is picked first and the raw text is appended
 * for anything unrecognised.
 */
const failure = (error: unknown, fallback: MessageKey): string => {
  const text = errorText(error);

  if (/client id is not set|not configured/i.test(text)) {
    return t("cloud.googleNotConfigured");
  }
  if (/cancelled|denied|canceled/i.test(text)) {
    return t("cloud.googleCancelled");
  }
  if (/did not grant Drive access|driveScopeMissing/i.test(text)) {
    return t("cloud.driveScopeMissing");
  }
  if (/session expired/i.test(text)) {
    return t("cloud.sessionExpired");
  }
  // Google answers 403 both for a disabled API and for a full Drive, but they
  // need completely different actions from the user.
  if (/storage quota|quota has been exceeded|quotaExceeded/i.test(text)) {
    return t("cloud.quotaExceeded");
  }
  if (/HTTP 403|insufficient|access_denied|disabled|has not been used/i.test(text)) {
    return `${t("cloud.driveAccessDenied")} ${t("cloud.details", {
      detail: text.slice(0, 200),
    })}`;
  }

  return `${t(fallback)} ${t("cloud.details", { detail: text.slice(0, 160) })}`;
};

export const fetchCloudStatusAsync = createAppAsyncThunk<
  DriveStatus,
  void
>("cloud/fetchStatus", async (_, { extra: { services } }) => {
  try {
    return await services.backend.driveStatus();
  } catch (e) {
    logger.error("Failed to read the cloud status", e);
    return emptyStatus;
  }
});

export const setDriveClientIdAsync = createAppAsyncThunk<
  DriveStatus,
  string
>("cloud/setClientId", async (clientId, { extra: { services } }) => {
  await services.backend.driveSetClientId(clientId);
  return services.backend.driveStatus();
});

export const connectDriveAsync = createAppAsyncThunk<
  DriveStatus | undefined,
  void
>("cloud/connect", async (_, { extra: { services } }) => {
  try {
    return await services.backend.driveConnect();
  } catch (e) {
    toastr.error(t("toast.error"), failure(e, "cloud.googleFailed"));
    logger.error("Failed to connect Google Drive", e);
    return undefined;
  }
});

export const disconnectDriveAsync = createAppAsyncThunk<
  DriveStatus,
  void
>("cloud/disconnect", async (_, { extra: { services } }) => {
  return services.backend.driveDisconnect();
});

export const saveToDriveAsync = createAppAsyncThunk<
  DriveStatus | undefined,
  void
>("cloud/saveNow", async (_, { extra: { services } }) => {
  try {
    const status = await services.backend.driveSaveNow();
    toastr.success(t("toast.success"), t("cloud.savedNow"));
    return status;
  } catch (e) {
    toastr.error(t("toast.error"), failure(e, "cloud.saveFailed"));
    logger.error("Failed to save to Google Drive", e);
    return undefined;
  }
});

export const checkDriveAsync = createAppAsyncThunk<
  DriveStatus | undefined,
  void
>("cloud/check", async (_, { extra: { services } }) => {
  try {
    const status = await services.backend.driveCheck();

    // A check only reads the file's timestamp; say plainly what was found
    // instead of leaving the user to compare dates by eye.
    if (status.cloudSavedAt) {
      toastr.success(
        t("toast.success"),
        t("cloud.checkFound", {
          time: new Date(status.cloudSavedAt).toLocaleString(getLocale()),
        })
      );
    } else {
      toastr.warning(t("toast.success"), t("cloud.checkEmpty"));
    }

    return status;
  } catch (e) {
    toastr.error(t("toast.error"), failure(e, "cloud.checkFailed"));
    logger.error("Failed to check Google Drive", e);
    return undefined;
  }
});

export const loadFromDriveAsync = createAppAsyncThunk<
  DriveStatus | undefined,
  void
>("cloud/loadNow", async (_, { extra: { services } }) => {
  try {
    const { info, status } = await services.backend.driveLoadNow();

    // The data is already in the database, but the open map keeps what it
    // loaded before, so it has to be reloaded to show the restored marks.
    await services.background.reloadMapgenieTabs();

    if (info) {
      if (info.locations === 0) {
        toastr.warning(
          t("toast.success"),
          t("cloud.loadedNoLocations", { games: info.games })
        );
      } else {
        toastr.success(
          t("toast.success"),
          t("cloud.loadedNowDetails", {
            games: info.games,
            locations: info.locations,
          })
        );
      }
    } else {
      toastr.warning(t("toast.success"), t("cloud.cloudEmpty"));
    }

    return status;
  } catch (e) {
    toastr.error(t("toast.error"), failure(e, "cloud.loadFailed"));
    logger.error("Failed to load from Google Drive", e);
    return undefined;
  }
});

/** Toggles automatic saving; manual "Save now" is unaffected. */
export const setAutoCloudSaveAsync = createAppAsyncThunk<
  DriveStatus,
  boolean
>("cloud/setAutoSave", async (enabled, { extra: { services } }) => {
  return services.backend.setAutoCloudSave(enabled);
});

export const cloudSlice = createSlice({
  name: "cloud",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    const apply = (state: CloudState, action: { payload?: DriveStatus }) => {
      if (action.payload) state.status = action.payload;
    };

    builder
      .addCase(fetchCloudStatusAsync.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCloudStatusAsync.fulfilled, (state, action) => {
        state.status = action.payload;
        state.loading = false;
      })
      .addCase(setDriveClientIdAsync.fulfilled, apply)
      .addCase(connectDriveAsync.fulfilled, apply)
      .addCase(disconnectDriveAsync.fulfilled, apply)
      .addCase(saveToDriveAsync.fulfilled, apply)
      .addCase(checkDriveAsync.fulfilled, apply)
      .addCase(loadFromDriveAsync.fulfilled, apply)
      .addCase(setAutoCloudSaveAsync.fulfilled, apply);
  },
  selectors: {
    selectCloudLoading: (state) => state.loading,
    selectCloudStatus: (state) => state.status,
  },
});

export const {} = cloudSlice.actions;

export const { selectCloudLoading, selectCloudStatus } = cloudSlice.selectors;

export default cloudSlice.reducer;
