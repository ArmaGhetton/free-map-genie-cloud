import { useAppDispatch, useAppSelector } from "@/contexts/popup/hooks";
import { useI18n } from "@/common/i18n/react";
import { setLocale } from "@/common/i18n";
import {
  fetchCloudStatusAsync,
  setAutoCloudSaveAsync,
  selectCloudStatus,
} from "@/contexts/popup/store/features/cloud/cloudSlice";

import style from "./Settings.module.scss";

export const Settings = ({}: Settings.Props) => {
  const dispatch = useAppDispatch();
  const { t, locale } = useI18n();
  const cloud = useAppSelector(selectCloudStatus);

  React.useEffect(() => {
    dispatch(fetchCloudStatusAsync());
  }, []);

  return (
    <div className={style.settings}>
      <section className={style.section}>
        <h3>{t("settings.language")}</h3>
        <div className={style.segmented}>
          <button
            type="button"
            className={clsx({ [style.active]: locale === "ru" })}
            onClick={() => void setLocale("ru")}
          >
            {t("language.ru")}
          </button>
          <button
            type="button"
            className={clsx({ [style.active]: locale === "en" })}
            onClick={() => void setLocale("en")}
          >
            {t("language.en")}
          </button>
        </div>
      </section>

      <section className={style.section}>
        <h3>{t("settings.cloud")}</h3>
        <label
          className={clsx(style.toggle, {
            [style.disabled]: !cloud.connected,
          })}
        >
          <input
            type="checkbox"
            checked={cloud.autoSave}
            disabled={!cloud.connected}
            onChange={(e) => dispatch(setAutoCloudSaveAsync(e.target.checked))}
          />
          <span>{t("settings.autoCloudSave")}</span>
        </label>
        <p className={style.hint}>
          {cloud.connected
            ? t("settings.autoCloudSaveHint")
            : t("settings.autoCloudSaveLocked")}
        </p>
      </section>

    </div>
  );
};

namespace Settings {
  export interface Props {}
}
