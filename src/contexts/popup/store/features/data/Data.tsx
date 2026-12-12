import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import {
  fetchDataStatusAsync,
  fetchPageTypeAsync,
  openDataManagerAsync,
  importFromMapgenieAccountAsync,
  clearMapDataAsync,
  clearGameDataAsync,
  exportUserDataAsync,
  exportGameDataAsync,
  restoreFromFileAsync,
  readLastBackupAt,
  isBusy,
  isMapgenieLoggedIn,
  hasActiveProfile,
  getPageType,
} from "./dataSlice";
import { DataAction } from "./DataAction";

import { useI18n } from "@/common/i18n/react";

import style from "./Data.module.scss";

export const Data = ({}: Data.Props) => {
  const dispatch = useAppDispatch();
  const busy = useAppSelector(isBusy);
  const mapgenieLoggedIn = useAppSelector(isMapgenieLoggedIn);
  const fmgProfileAvailable = useAppSelector(hasActiveProfile);
  const pageType = useAppSelector(getPageType);
  const { t, locale } = useI18n();

  const fileInput = React.useRef<HTMLInputElement>(null);

  const isMap = pageType === "map";
  const isGuide = pageType === "guide";
  const hasPageClient = fmgProfileAvailable && (isGuide || isMap);

  const importFromAccountEnabled = mapgenieLoggedIn && hasPageClient;
  const backupEnabled = fmgProfileAvailable;
  const exportGameEnabled = hasPageClient;
  const clearMapEnabled = fmgProfileAvailable && isMap;
  const clearGameEnabled = hasPageClient;

  React.useEffect(() => {
    dispatch(fetchDataStatusAsync());
    dispatch(fetchPageTypeAsync());
  }, []);

  const lastBackup = readLastBackupAt();

  const { state: restoreState, open: openRestore } = useConfirm((accepted) => {
    if (!accepted) return;
    fileInput.current?.click();
  });

  const onFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(restoreFromFileAsync(e.target.files));
    // Allow picking the same file again.
    e.target.value = "";
  };

  return (
    <Loading loading={busy} overlay spinnerSize="2rem">
      <Confirm message={t("data.restoreConfirm")} {...restoreState} />
      <input
        ref={fileInput}
        type="file"
        accept="application/json"
        style={{ display: "none" }}
        onChange={onFilePicked}
      />

      <div className={style.data}>
        <div className={style.section}>{t("data.backupSection")}</div>

        <DataAction
          message={t("data.saveBackupConfirm")}
          text={t("data.saveBackup")}
          icon="download"
          action={exportUserDataAsync}
          disabled={!backupEnabled}
        />
        <Button
          className={style.btn}
          onClick={openRestore}
          disabled={!backupEnabled}
        >
          <FontIcon icon="upload" className={style.icon} />
          <span>{t("data.restoreBackup")}</span>
        </Button>
        <div className={style.hint}>
          {t("data.lastBackup")}:{" "}
          {lastBackup
            ? new Date(lastBackup).toLocaleString(locale)
            : t("cloud.never")}
        </div>

        <div className={style.section}>{t("data.fromAccountSection")}</div>
        <DataAction
          message={t("data.importConfirm")}
          text={t("data.importFromAccount")}
          icon="person-import"
          action={importFromMapgenieAccountAsync}
          disabled={!importFromAccountEnabled}
        />

        <div className={style.section}>{t("data.exportSection")}</div>
        <DataAction
          message={t("data.exportGameConfirm")}
          text={t("data.exportGame")}
          icon="download"
          action={exportGameDataAsync}
          disabled={!exportGameEnabled}
        />

        <div className={style.section}>{t("data.dangerSection")}</div>
        <DataAction
          message={t("data.clearMapConfirm")}
          text={t("data.clearMap")}
          type="cancel"
          icon="trash"
          action={clearMapDataAsync}
          disabled={!clearMapEnabled}
        />
        <DataAction
          message={t("data.clearGameConfirm")}
          text={t("data.clearGame")}
          type="cancel"
          icon="trash"
          action={clearGameDataAsync}
          disabled={!clearGameEnabled}
        />

        <div className={style.section}>{t("data.advancedSection")}</div>
        <Button
          className={style.btn}
          onClick={() => dispatch(openDataManagerAsync())}
          disabled={!fmgProfileAvailable}
        >
          <FontIcon icon="open-new-tab" className={style.icon} />
          <span>{t("data.openManager")}</span>
        </Button>
      </div>
    </Loading>
  );
};

namespace Data {
  export interface Props {}
}
