import { useAppDispatch, useAppSelector } from "@/contexts/popup/hooks";
import { useI18n } from "@/common/i18n/react";
import {
  fetchHistoryAsync,
  undoHistoryAsync,
  undoLastAsync,
  clearHistoryAsync,
  focusLocationAsync,
  selectHistory,
  selectHistoryLoading,
  selectHistoryBusy,
} from "./historySlice";

import type { MessageKey } from "@/common/i18n";

import style from "./History.module.scss";

type Filter = "all" | "locations" | "notes" | "presets";

const isLocation = (action: string) => action.startsWith("location.");
const isNote = (action: string) => action.startsWith("note.");
const isPreset = (action: string) => action.startsWith("preset.");

export const History = ({}: History.Props) => {
  const dispatch = useAppDispatch();
  const { t, locale } = useI18n();

  const entries = useAppSelector(selectHistory);
  const loading = useAppSelector(selectHistoryLoading);
  const busy = useAppSelector(selectHistoryBusy);

  const [filter, setFilter] = React.useState<Filter>("all");

  React.useEffect(() => {
    dispatch(fetchHistoryAsync());
  }, []);

  const describe = (
    entry: (typeof entries)[number]
  ): { status: string; filter?: string; title?: string } => {
    const payload = entry.payload as {
      title?: unknown;
      category?: unknown;
      locationId?: number;
      found?: boolean;
      note?: { title?: string };
      preset?: { title?: string };
    };

    const name =
      typeof payload.title === "string" && payload.title.trim().length > 0
        ? payload.title
        : "";

    const category =
      typeof payload.category === "string" && payload.category.trim().length > 0
        ? payload.category
        : "";

    switch (entry.action) {
      case "location.set":
        return {
          status: payload.found
            ? t("history.statusMarked")
            : t("history.statusUnmarked"),
          filter: t("history.filterLine", { category: category || "—" }),
          title: t("history.markerName", {
            name: name || `#${payload.locationId ?? "?"}`,
          }),
        };
      case "note.add":
        return {
          status: t("history.statusNoteAdded"),
          title: name ? t("history.noteName", { name }) : "",
        };
      case "note.update":
        return { status: t("history.statusNoteUpdated"), title: "" };
      case "note.delete":
        return {
          status: t("history.statusNoteDeleted"),
          title: payload.note?.title
            ? t("history.noteName", { name: payload.note.title })
            : "",
        };
      case "preset.add":
        return {
          status: t("history.statusPresetAdded"),
          title: name ? t("history.presetName", { name }) : "",
        };
      case "preset.delete":
        return {
          status: t("history.statusPresetDeleted"),
          title: payload.preset?.title
            ? t("history.presetName", { name: payload.preset.title })
            : "",
        };
      default:
        return { status: entry.action, filter: "", title: "" };
    }
  };

  const icon = (action: string) => {
    if (isNote(action)) return "note";
    if (isPreset(action)) return "file";
    return "tag";
  };

  const visible = entries.filter((entry) => {
    if (filter === "all") return true;
    if (filter === "locations") return isLocation(entry.action);
    if (filter === "notes") return isNote(entry.action);
    return isPreset(entry.action);
  });

  const groups = React.useMemo(() => {
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);

    const sameDay = (a: Date, b: Date) =>
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate();

    const result: { key: string; label: string; items: typeof visible }[] = [];

    for (const entry of visible) {
      const date = new Date(entry.at);
      const key = date.toDateString();

      let group = result.find((item) => item.key === key);
      if (!group) {
        const label = sameDay(date, today)
          ? t("history.today")
          : sameDay(date, yesterday)
            ? t("history.yesterday")
            : date.toLocaleDateString(locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              });

        group = { key, label, items: [] };
        result.push(group);
      }

      group.items.push(entry);
    }

    return result;
  }, [visible, locale]);

  const counts = {
    all: entries.length,
    locations: entries.filter((entry) => isLocation(entry.action)).length,
    notes: entries.filter((entry) => isNote(entry.action)).length,
    presets: entries.filter((entry) => isPreset(entry.action)).length,
  };

  const filters: { value: Filter; label: MessageKey }[] = [
    { value: "all", label: "history.filters.all" },
    { value: "locations", label: "history.filters.locations" },
    { value: "notes", label: "history.filters.notes" },
    { value: "presets", label: "history.filters.presets" },
  ];

  const lastUndoable = entries.find((entry) => !entry.undone);

  return (
    <Loading loading={loading} spinnerSize="2rem" overlay>
      <div className={style.history}>
        <header className={style.header}>
          <div className={style.heading}>
            <span className={style.title}>{t("history.title")}</span>
            <span className={style.count}>
              {t("history.count", { count: entries.length })}
            </span>
          </div>

          <div className={style.filters}>
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                className={clsx(style.filter, {
                  [style.active]: filter === item.value,
                })}
                onClick={() => setFilter(item.value)}
              >
                {t(item.label)}
                <span className={style.filterCount}>{counts[item.value]}</span>
              </button>
            ))}
          </div>

          <div className={style.actions}>
            <Button
              type="confirm"
              className={style.action}
              disabled={!lastUndoable || busy}
              onClick={() => dispatch(undoLastAsync())}
            >
              {t("history.undoLast")}
            </Button>
            <Button
              className={style.actionSecondary}
              disabled={entries.length === 0 || busy}
              onClick={() => dispatch(clearHistoryAsync())}
            >
              {t("history.clear")}
            </Button>
          </div>
        </header>

        {visible.length === 0 ? (
          <div className={style.empty}>
            {entries.length === 0
              ? t("history.empty")
              : t("history.emptyFiltered")}
          </div>
        ) : (
          <div className={style.groups}>
            {groups.map((group) => (
              <section key={group.key} className={style.group}>
                <div className={style.groupLabel}>{group.label}</div>

                {group.items.map((entry) => (
                  <div
                    key={entry.id}
                    className={clsx(
                      style.entry,
                      entry.undone && style.undoneEntry
                    )}
                  >
                    <button
                      type="button"
                      className={style.icon}
                      title={
                        entry.action.startsWith("location.")
                          ? t("history.showOnMap")
                          : undefined
                      }
                      disabled={!entry.action.startsWith("location.")}
                      onClick={() => {
                        const payload = entry.payload as { locationId?: number };
                        if (payload.locationId !== undefined) {
                          void dispatch(focusLocationAsync(payload.locationId));
                        }
                      }}
                    >
                      <FontIcon icon={icon(entry.action)} />
                    </button>

                    <div className={style.info}>
                      <div className={style.statusRow}>
                        <span className={style.entryStatus}>
                          {describe(entry).status}
                        </span>
                        <span className={style.time}>
                          {new Date(entry.at).toLocaleTimeString(locale, {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                      {describe(entry).filter ? (
                        <div className={style.entryFilter}>
                          {describe(entry).filter}
                        </div>
                      ) : null}
                      {describe(entry).title ? (
                        <div className={style.entryTitle}>
                          {describe(entry).title}
                        </div>
                      ) : null}
                    </div>

                    {entry.undone ? (
                      <span className={style.undone}>{t("history.undone")}</span>
                    ) : (
                      <Button
                        className={style.undo}
                        disabled={busy}
                        onClick={() =>
                          entry.id !== undefined &&
                          dispatch(undoHistoryAsync(entry.id))
                        }
                      >
                        {t("history.undo")}
                      </Button>
                    )}
                  </div>
                ))}
              </section>
            ))}
          </div>
        )}
      </div>
    </Loading>
  );
};

namespace History {
  export interface Props {}
}
