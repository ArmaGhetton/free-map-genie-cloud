import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import {
  fetchCloudStatusAsync,
  setDriveClientIdAsync,
  connectDriveAsync,
  disconnectDriveAsync,
  saveToDriveAsync,
  checkDriveAsync,
  loadFromDriveAsync,
  selectCloudLoading,
  selectCloudStatus,
} from "./cloudSlice";

import { useI18n } from "@/common/i18n/react";

import style from "./Cloud.module.scss";

const formatTime = (value: number | null, never: string, locale: string) =>
  value ? new Date(value).toLocaleString(locale) : never;

export const Cloud = ({}: Cloud.Props) => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectCloudLoading);
  const status = useAppSelector(selectCloudStatus);
  const { t, locale } = useI18n();

  const [clientId, setClientId] = React.useState("");

  React.useEffect(() => {
    dispatch(fetchCloudStatusAsync());
  }, []);

  const { state: confirmState, open: openConfirm } = useConfirm(
    (accepted) => accepted && dispatch(loadFromDriveAsync())
  );

  const onSaveClientId = async () => {
    if (!clientId.trim()) return;
    await dispatch(setDriveClientIdAsync(clientId.trim()));
    await dispatch(connectDriveAsync());
  };

  return (
    <Loading loading={loading} overlay spinnerSize="2rem">
      <Confirm message={t("cloud.loadConfirm")} {...confirmState} />

      <div className={style.cloud}>
        {!status.configured ? (
          <div className={style.form}>
            <p className={style.hint}>{t("cloud.configureHint")}</p>
            <input
              type="text"
              placeholder={t("cloud.clientId")}
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              spellCheck={false}
            />
            <Button onClick={onSaveClientId} disabled={!clientId.trim()}>
              {t("cloud.saveClientId")}
            </Button>
          </div>
        ) : (
          <>
            <div className={style.status}>
              <FontIcon
                icon={status.connected ? "cloud" : "user"}
                className={style.icon}
              />
              <span className={style.email}>
                {status.connected && status.email
                  ? t("cloud.connectedAs", { email: status.email })
                  : t("cloud.notConnected")}
              </span>
            </div>

            <div className={style.hint}>
              <div>
                {t("cloud.cloudTime")}:{" "}
                {status.cloudSavedAt
                  ? new Date(status.cloudSavedAt).toLocaleString(locale)
                  : t("cloud.never")}
              </div>
              <div>
                {t("cloud.lastChecked")}:{" "}
                {formatTime(status.lastCheckedAt, t("cloud.never"), locale)}
              </div>
            </div>

            {status.connected ? (
              <div className={style.actions}>
                <Button onClick={() => dispatch(saveToDriveAsync())}>
                  {t("cloud.saveNow")}
                </Button>
                <Button onClick={() => dispatch(checkDriveAsync())}>
                  {t("cloud.check")}
                </Button>
                <Button onClick={openConfirm}>{t("cloud.loadNow")}</Button>
                <Button
                  className={style.btn}
                  onClick={() => dispatch(disconnectDriveAsync())}
                >
                  {t("cloud.disconnect")}
                </Button>
                <p className={style.hint}>
                  {status.autoSave
                    ? t("cloud.oneCopyHint")
                    : t("cloud.manualHint")}
                </p>
              </div>
            ) : (
              <Button
                className={style.btn}
                onClick={() => dispatch(connectDriveAsync())}
              >
                {t("cloud.connectDrive")}
              </Button>
            )}
          </>
        )}
      </div>
    </Loading>
  );
};

namespace Cloud {
  export interface Props {}
}
