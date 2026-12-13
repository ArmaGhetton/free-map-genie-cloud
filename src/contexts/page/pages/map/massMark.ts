import { t, getLocale } from "@/common/i18n";
import { MapInfo } from "@/common/mapgenie/mapInfo";
import { isMassMarkEnabled } from "./ui/components/Settings/customSettings/settings/massMarkEnabled";

/**
 * Middle click on a category filter marks every location of that category as
 * found. Repeating resources (herbs, fuel and the like) are pointless to tick
 * one by one when a category has a thousand of them.
 *
 * When everything in the category is already found, the same click offers to
 * remove the marks, so the action is reversible.
 */
const CATEGORY_ITEM_ID = /^category-item-(\d+)$/;
const BATCH_SIZE = 12;
const BATCH_PAUSE_MS = 120;

type Mode = "mark" | "unmark";

const sleep = (ms: number) =>
  new Promise((resolve) => window.setTimeout(resolve, ms));

const createBox = (extraCss = "", centered = false) => {
  const root = document.createElement("div");
  root.setAttribute("fmg-mass-mark", "");
  root.style.cssText = [
    "position:fixed",
    ...(centered
      ? ["left:50%", "top:50%", "transform:translate(-50%,-50%)"]
      : ["right:16px", "bottom:16px"]),
    "z-index:2147483647",
    "min-width:260px",
    "max-width:360px",
    "padding:12px 14px",
    "border-radius:8px",
    "background:rgba(20,20,20,.96)",
    "color:#f2f2f2",
    "font:13px/1.45 system-ui,sans-serif",
    "box-shadow:0 6px 24px rgba(0,0,0,.5)",
    extraCss,
  ].join(";");
  document.body.append(root);
  return root;
};

const createButton = (label: string, tone: "primary" | "danger" | "plain") => {
  const colors = {
    primary: { border: "#7cb342", background: "#7cb342" },
    danger: { border: "#e57373", background: "#e57373" },
    plain: { border: "rgba(255,255,255,.25)", background: "transparent" },
  }[tone];

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.style.cssText = [
    "margin-top:10px",
    "padding:6px 12px",
    "border-radius:6px",
    `border:1px solid ${colors.border}`,
    `background:${colors.background}`,
    "color:#fff",
    "font:inherit",
    "cursor:pointer",
    "pointer-events:auto",
  ].join(";");
  return button;
};

const askConfirm = (
  message: string,
  acceptLabel: string,
  tone: "primary" | "danger"
): Promise<boolean> =>
  new Promise((resolve) => {
    const root = createBox("pointer-events:auto", true);
    const text = document.createElement("div");
    text.textContent = message;

    const cancel = createButton(t("massMark.cancel"), "plain");
    const accept = createButton(acceptLabel, tone);
    accept.style.marginLeft = "8px";

    const finish = (value: boolean) => {
      root.remove();
      resolve(value);
    };

    cancel.addEventListener("click", () => finish(false));
    accept.addEventListener("click", () => finish(true));

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;justify-content:flex-end";
    actions.append(cancel, accept);

    root.append(text, actions);
    accept.focus();
  });

type Progress = {
  root: HTMLElement;
  text: HTMLElement;
  bar: HTMLElement;
};

const createProgress = (): Progress => {
  const root = createBox("pointer-events:none");

  const text = document.createElement("div");
  text.style.cssText = "margin-bottom:8px";

  const track = document.createElement("div");
  track.style.cssText =
    "height:4px;border-radius:2px;background:rgba(255,255,255,.18);overflow:hidden";

  const bar = document.createElement("div");
  bar.style.cssText =
    "height:100%;width:0;border-radius:2px;background:#7cb342;transition:width 120ms linear";

  track.append(bar);
  root.append(text, track);

  return { root, text, bar };
};

const showMessage = (message: string) => {
  const root = createBox();
  root.textContent = message;
  window.setTimeout(() => root.remove(), 5000);
};

const runBatch = async (
  locations: MG.Location[],
  categoryTitle: string,
  mode: Mode
) => {
  const markLocation = window.mapManager?.markLocationAsFound as
    | ((id: number) => void)
    | undefined;

  if (typeof markLocation !== "function") {
    showMessage(t("massMark.noApi"));
    return;
  }

  const progress = createProgress();
  const update = (done: number, total: number) => {
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    progress.text.textContent =
      mode === "mark"
        ? t("massMark.progress", { done, total, category: categoryTitle })
        : t("massMark.progressUnmark", {
            done,
            total,
            category: categoryTitle,
          });
    progress.bar.style.width = `${percent}%`;
  };

  update(0, locations.length);

  let done = 0;
  try {
    for (let index = 0; index < locations.length; index += 1) {
      markLocation(locations[index].id);
      done += 1;

      if (done % BATCH_SIZE === 0) {
        update(done, locations.length);
        await sleep(BATCH_PAUSE_MS);
      }
    }

    update(done, locations.length);
  } catch (error) {
    progress.text.textContent = t("massMark.failed", {
      done,
      total: locations.length,
      category: categoryTitle,
    });
    logger.error("Mass marking stopped.", error);
    window.setTimeout(() => progress.root.remove(), 6000);
    return;
  }

  progress.text.textContent =
    mode === "mark"
      ? t("massMark.done", { count: done, category: categoryTitle })
      : t("massMark.doneUnmark", { count: done, category: categoryTitle });
  window.setTimeout(() => progress.root.remove(), 4000);
};

const markCategory = async (categoryId: number, force: Mode | null) => {
  const locations = (window.mapData?.locations ?? []).filter(
    (location) =>
      location.category_id === categoryId && MapInfo.isMarker(location)
  );

  if (locations.length === 0) {
    showMessage(t("massMark.noLocations"));
    return;
  }

  // The site keeps the live marks in its store; window.user can lag behind
  // right after a mark is toggled, which would offer "mark" again.
  const found =
    window.store?.getState?.().user?.foundLocations ??
    window.user?.locations ??
    {};
  const foundLocations = locations.filter((location) => found[location.id]);
  const unfoundLocations = locations.filter((location) => !found[location.id]);
  const categoryTitle = locations[0]?.category?.title ?? `#${categoryId}`;

  // Shift forces "remove marks" even when only some are found.
  const mode: Mode =
    force ?? (unfoundLocations.length > 0 ? "mark" : "unmark");

  const targets = mode === "mark" ? unfoundLocations : foundLocations;

  if (targets.length === 0) {
    showMessage(
      mode === "mark"
        ? t("massMark.nothing", { category: categoryTitle })
        : t("massMark.nothingUnmark", { category: categoryTitle })
    );
    return;
  }

  const accepted = await askConfirm(
    mode === "mark"
      ? t("massMark.confirm", {
          count: targets.length,
          category: categoryTitle,
        })
      : t("massMark.confirmUnmark", {
          count: targets.length,
          category: categoryTitle,
        }),
    mode === "mark" ? t("massMark.accept") : t("massMark.unmarkAccept"),
    mode === "mark" ? "primary" : "danger"
  );

  if (!accepted) return;

  await runBatch(targets, categoryTitle, mode);
};

/** Installs the middle-click handler once per page. */
export const installMassMark = () => {
  if (document.querySelector("[fmg-mass-mark-listener]")) return;

  document.documentElement.setAttribute("fmg-mass-mark-listener", "1");

  let lastRunAt = 0;

  const handle = (event: MouseEvent) => {
    if (event.button !== 1) return;

    // The switch lives in the map settings; when it is off the browser keeps
    // its normal middle-click behaviour.
    if (!isMassMarkEnabled()) return;

    const target = event.target as HTMLElement | null;
    const item = target?.closest<HTMLElement>(".category-item");
    if (!item) return;

    const match = item.id.match(CATEGORY_ITEM_ID);
    if (!match) return;

    event.preventDefault();
    event.stopPropagation();

    // Ignore a repeated press while the previous run is still starting.
    if (Date.now() - lastRunAt < 1000) return;
    lastRunAt = Date.now();

    void markCategory(
      Number(match[1]),
      event.shiftKey ? "unmark" : null
    ).catch((error) => {
      logger.error("Mass marking failed.", error);
      showMessage(
        `${t("massMark.error")}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    });
  };

  // `mousedown`, not `auxclick`: browsers such as Opera start their own
  // auto-scroll on the middle button and may never emit `auxclick` for the
  // press. Preventing the default here stops that auto-scroll.
  document.addEventListener("mousedown", handle, true);
  document.addEventListener("auxclick", handle, true);

  logger.debug(`Mass mark ready (locale ${getLocale()}).`);
};
