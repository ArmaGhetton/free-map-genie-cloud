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
  const { t } = useI18n();

  const isMap = pageType === "map";
  const isGuide = pageType === "guide";
  const hasPageClient = fmgProfileAvailable && (isGuide || isMap);

  const importFromAccountEnabled = mapgenieLoggedIn && hasPageClient;
  const exportUserEnabled = fmgProfileAvailable;
  const exportGameEnabled = hasPageClient;
  const clearMapEnabled = fmgProfileAvailable && isMap;
  const clearGameEnabled = hasPageClient;

  React.useEffect(() => {
    dispatch(fetchDataStatusAsync());
    dispatch(fetchPageTypeAsync());
  }, []);

  const onOpenDataManager = () => {
    dispatch(openDataManagerAsync());
  };

  return (
    <Loading loading={busy} overlay spinnerSize="2rem">
      <div className={style.data}>
        <Button
          className={style.btn}
          onClick={onOpenDataManager}
          disabled={!fmgProfileAvailable}
        >
          <FontIcon icon="open-new-tab" className={style.icon} />
          <span>{t("data.openManager")}</span>
        </Button>
        <DataAction
          message={t("data.importConfirm")}
          text={t("data.importFromAccount")}
          icon="person-import"
          action={importFromMapgenieAccountAsync}
          disabled={!importFromAccountEnabled}
        />
        <DataAction
          message={t("data.exportAllConfirm")}
          text={t("data.exportAll")}
          icon="download"
          action={exportUserDataAsync}
          disabled={!exportUserEnabled}
        />
        <DataAction
          message={t("data.exportGameConfirm")}
          text={t("data.exportGame")}
          icon="download"
          action={exportGameDataAsync}
          disabled={!exportGameEnabled}
        />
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
      </div>
    </Loading>
  );
};

namespace Data {
  export interface Props {}
}
