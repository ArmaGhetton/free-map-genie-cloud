import { useI18n } from "@/common/i18n/react";
import { useServices } from "./types";
import { buildReport, runChecks, type CheckResult } from "./checks";

import style from "./Status.module.scss";

const ISSUES_URL =
  "https://github.com/ArmaGhetton/free-map-genie-cloud/issues/new";

export const Status = ({}: Status.Props) => {
  const services = useServices();
  const { t } = useI18n();

  const [checks, setChecks] = React.useState<CheckResult[]>([]);
  const [running, setRunning] = React.useState(true);
  const [copied, setCopied] = React.useState(false);

  const run = React.useCallback(async () => {
    setRunning(true);
    const results = await runChecks(services);
    setChecks(results);
    setRunning(false);
  }, [services]);

  React.useEffect(() => {
    void run();
  }, [run]);

  const copyReport = async () => {
    await navigator.clipboard.writeText(buildReport(checks));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const reportIssue = () => {
    const body = encodeURIComponent(
      `${buildReport(checks)}\n\n${t("status.describeProblem")}\n`
    );
    void browser.tabs.create({
      url: `${ISSUES_URL}?title=${encodeURIComponent(
        "[status] "
      )}&body=${body}`,
    });
  };

  const summary = {
    ok: checks.filter((check) => check.status === "ok").length,
    warn: checks.filter((check) => check.status === "warn").length,
    fail: checks.filter((check) => check.status === "fail").length,
  };

  return (
    <div className={style.status}>
      <div className={style.toolbar}>
        <button
          type="button"
          className={style.primary}
          onClick={() => void run()}
          disabled={running}
        >
          {running ? t("status.checking") : t("status.checkAgain")}
        </button>
        <button type="button" onClick={() => void copyReport()}>
          {copied ? t("status.copied") : t("status.copy")}
        </button>
      </div>

      <div className={style.summary}>
        <span className={style.ok}>{t("status.okCount", { count: summary.ok })}</span>
        <span className={style.warn}>
          {t("status.warnCount", { count: summary.warn })}
        </span>
        <span className={style.fail}>
          {t("status.failCount", { count: summary.fail })}
        </span>
      </div>

      <div className={style.list}>
        {checks.map((check) => (
          <div key={check.id} className={style.row}>
            <span className={style[check.status]} aria-hidden>
              {check.status === "ok" ? "✓" : check.status === "fail" ? "✕" : "!"}
            </span>
            <div className={style.info}>
              <div className={style.label}>{check.label}</div>
              {check.detail ? (
                <div className={style.detail}>{check.detail}</div>
              ) : null}
            </div>
          </div>
        ))}
      </div>

      <p className={style.hint}>{t("status.subtitle")}</p>

      <button type="button" className={style.report} onClick={reportIssue}>
        {t("status.report")}
      </button>
    </div>
  );
};

namespace Status {
  export interface Props {}
}
