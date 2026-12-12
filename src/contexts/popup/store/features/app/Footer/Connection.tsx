import clsx from "clsx";
import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import {
  selectAppConnected,
  reloadActiveTabAsync,
  updateConnectedStatusAsync,
} from "../appSlice";

import { useI18n } from "@/common/i18n/react";

import { FontIcon } from "@/components/FontIcon";

import style from "./Connection.module.scss";

export const Connection = () => {
  const disptach = useAppDispatch();
  const { t } = useI18n();

  const connected = useAppSelector(selectAppConnected);

  async function reloadActiveTab() {
    disptach(reloadActiveTabAsync());
  }

  React.useEffect(() => {
    disptach(updateConnectedStatusAsync());
  }, []);

  return (
    <span className={clsx(style.connection, { [style.connected]: connected })}>
      {connected ? (
        <>{t("footer.connected")}</>
      ) : (
        <>
          <FontIcon
            icon="reload"
            size="0.8rem"
            onClick={reloadActiveTab}
            title={t("footer.reload")}
          />
          {t("footer.disconnected")}
        </>
      )}
    </span>
  );
};
