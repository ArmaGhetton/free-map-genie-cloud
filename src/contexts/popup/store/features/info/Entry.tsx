import { useI18n } from "@/common/i18n/react";

import style from "./Info.module.scss";

import type { MessageKey } from "@/common/i18n";

// Page info keys come from `MapPage.info()`; only the ones we know are
// translated, everything else is shown as-is.
const INFO_LABELS: Record<string, MessageKey> = {
  pageType: "info.pageType",
  state: "info.state",
  userId: "info.userId",
  game: "info.game",
  gameId: "info.gameId",
  map: "info.map",
  mapId: "info.mapId",
};

const isRed = (name: string, value: any) => {
  switch (name) {
    case "state":
      return value === "crashed";
    case "userId":
      return value === null || value === "not logged in";
    default:
      return false;
  }
};

const isGreen = (name: string, value: any) => {
  switch (name) {
    case "state":
      return value === "running";
    default:
      return false;
  }
};

export const Entry = ({ name, value }: Entry.Props) => {
  const { t } = useI18n();

  const green = isGreen(name, value);
  const red = isRed(name, value);

  const label = INFO_LABELS[name] ? t(INFO_LABELS[name]) : name;
  // The page reports the signed-out account as the literal "not logged in".
  const shown =
    String(value) === "not logged in" ? t("info.notLoggedIn") : String(value);

  return (
    <div className={style.entry}>
      <strong>{label}</strong>
      <span
        style={{
          color: green ? "var(--green)" : red ? "var(--red)  " : undefined,
        }}
      >
        {shown}
      </span>
    </div>
  );
};

export namespace Entry {
  export interface Props {
    name: string;
    value: any;
  }
}
