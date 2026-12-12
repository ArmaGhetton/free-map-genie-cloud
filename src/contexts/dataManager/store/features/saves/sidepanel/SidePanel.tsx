import { useAppSelector, useAppDispatch } from "@/contexts/dataManager/hooks";
import { t } from "@/common/i18n";
import {
  loadCurrentConfig,
  selectIsBusy,
  selectIsLoading,
} from "../savesSlice";

import { SaveList } from "./SaveList";
import { Import } from "./Import";

import style from "./SidePanel.module.scss";
import btn from "./CurrentConfigButton.module.scss";

export const SidePanel = ({}: SidePanel.Props) => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectIsLoading);
  const busy = useAppSelector(selectIsBusy);

  return (
    <div className={style.sidePanel}>
      <button
        type="button"
        className={btn.button}
        disabled={loading || busy}
        onClick={() => dispatch(loadCurrentConfig())}
      >
        <FontIcon icon="reload" />
        <span>{t("manager.loadCurrent")}</span>
      </button>
      <SaveList />
      <Import />
    </div>
  );
};

namespace SidePanel {
  export interface Props {}
}
