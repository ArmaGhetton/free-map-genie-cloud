import { useSyncExternalStore } from "react";

import { getLocale, subscribeLocale, t, type MessageKey } from "./index";

/**
 * React binding for the translation layer. Re-renders the component when the
 * language is switched in the popup.
 */
export const useI18n = () => {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);

  return {
    locale,
    t: (key: MessageKey, params?: Record<string, string | number>) =>
      t(key, params),
  };
};
