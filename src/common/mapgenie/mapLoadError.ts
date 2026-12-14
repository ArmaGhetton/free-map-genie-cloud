import { t } from "@/common/i18n";

export const showMapLoadError = (
  options: { message?: string; showOriginal?: boolean } = {}
) => {
  if (document.getElementById("fmg-map-load-error")) return;

  const alert = document.createElement("section");
  alert.id = "fmg-map-load-error";
  alert.setAttribute("role", "alert");
  Object.assign(alert.style, {
    position: "fixed", top: "16px", left: "50%", transform: "translateX(-50%)",
    zIndex: "2147483647", width: "min(480px, calc(100vw - 32px))",
    boxSizing: "border-box", padding: "16px", background: "#202020",
    color: "#fff", border: "1px solid #d77265", borderRadius: "4px",
    font: "14px/1.5 sans-serif",
  });
  const message = document.createElement("p");
  message.textContent = options.message ?? t("notice.mapLoadError");
  message.style.margin = "0 0 12px";

  const retry = document.createElement("button");
  retry.textContent = t("notice.retry");
  retry.type = "button";
  retry.addEventListener("click", () => window.location.reload());
  alert.append(message, retry);

  if (options.showOriginal !== false) {
    const original = document.createElement("a");
    const url = new URL(window.location.href);
    url.searchParams.delete("fmgMapId");
    original.href = url.href;
    original.textContent = t("notice.openOriginal");
    original.style.color = "#a9d4ff";
    original.style.marginLeft = "16px";
    alert.append(original);
  }
  document.body.append(alert);
};

// Not an error: the map loaded, MapGenie just doesn't send Pro markers to free
// accounts any more. Saved progress is untouched.
export const showProMarkersNotice = () => {
  if (document.getElementById("fmg-pro-markers-notice")) return;

  const notice = document.createElement("section");
  notice.id = "fmg-pro-markers-notice";
  notice.setAttribute("role", "status");
  Object.assign(notice.style, {
    position: "fixed", top: "16px", left: "50%", transform: "translateX(-50%)",
    zIndex: "2147483647", width: "min(480px, calc(100vw - 32px))",
    boxSizing: "border-box", padding: "16px", background: "#202020",
    color: "#fff", border: "1px solid #c9a227", borderRadius: "4px",
    font: "14px/1.5 sans-serif",
  });
  const message = document.createElement("p");
  message.textContent = t("notice.proMarkers");
  message.style.margin = "0 0 12px";

  const close = document.createElement("button");
  close.textContent = t("notice.close");
  close.type = "button";
  close.addEventListener("click", () => notice.remove());

  notice.append(message, close);
  document.body.append(notice);
};
