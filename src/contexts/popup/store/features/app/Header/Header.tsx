import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import {
  selectAppEnabled,
  fetchIsAppEnabledAsync,
  setIsAppEnabledAsync,
  closeWindowAsync,
} from "../appSlice";

import { useI18n } from "@/common/i18n/react";
import { setLocale } from "@/common/i18n";

import { FontIcon } from "@/components/FontIcon";

import style from "./Header.module.scss";

export const Header = () => {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(selectAppEnabled);
  const { t, locale } = useI18n();

  React.useEffect(() => {
    dispatch(fetchIsAppEnabledAsync());
  });

  const reload = () => {
    browser.runtime.reload();
  };

  const openLogoLink = async (e: React.MouseEvent) => {
    if (e.button === 1 || (e.button === 0 && e.ctrlKey)) {
      await browser.tabs.create({ url: "https://mapgenie.io" });
      window.close();
    } else if (e.button === 0) {
      await browser.tabs.update({ url: "https://mapgenie.io" });
      window.close();
    }
  };

  const close = () => {
    dispatch(closeWindowAsync());
  };

  const toggle = () => {
    dispatch(setIsAppEnabledAsync(!enabled));
  };

  return (
    <div className={style.header}>
      <div className={style.left}>
        <FontIcon
          className={clsx(style.power, { [style.on]: enabled })}
          size="1.2rem"
          icon="power"
          onClick={toggle}
          title={t("header.toggle")}
        />
        <FontIcon
          className={style.btn}
          size="1.2rem"
          icon="reload"
          onClick={reload}
          title={t("header.reload")}
        />
        <FontIcon
          className={style.btn}
          size="1.2rem"
          icon="g"
          onClick={openLogoLink}
          auxClick={openLogoLink}
          title={t("header.openSite")}
        />
      </div>
      <div className={style.center}>
        <div className={style.title}>
          <span className={style.bold}>Map</span>
          <span className={style.light}>Genie</span>
          <sup className={style.pro}>PRO</sup>
        </div>
      </div>
      <div className={style.right}>
        <button
          type="button"
          className={style.lang}
          onClick={() => void setLocale(locale === "ru" ? "en" : "ru")}
          title={t("language.label")}
        >
          {locale === "ru" ? "RU" : "EN"}
        </button>
        <FontIcon
          className={style.btn}
          size="1.2rem"
          icon="cross"
          onClick={close}
          title={t("header.close")}
        />
      </div>
    </div>
  );
};
