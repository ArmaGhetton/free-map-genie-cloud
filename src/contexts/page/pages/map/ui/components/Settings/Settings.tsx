import { IntegratedComponent } from "@/common/ui";
import { waitForElement } from "@/common/dom";
import { t } from "@/common/i18n";
import { Setting } from "./Setting";
import { CustomSettings } from "./customSettings";

const SETTINGS_SECTION = "#settings-section";

export class Settings extends IntegratedComponent<Setting.Props> {
  public readonly settings = new CustomSettings();

  private observer?: MutationObserver;
  private ensureTimer?: number;

  public async css() {
    return {
      url: await BrowserUtils.getCssUrl(),
    };
  }

  public render() {
    return (
      // Own block with a heading, so these rows are not mistaken for the
      // site's settings above them.
      <div
        style={{
          marginTop: "18px",
          paddingTop: "12px",
          borderTop: "1px solid var(--border-color, rgba(128,128,128,.35))",
        }}
      >
        <div
          style={{
            marginBottom: "10px",
            fontSize: "0.95rem",
            fontWeight: 700,
            letterSpacing: "0.04em",
            textAlign: "center",
            textTransform: "uppercase",
            color: "var(--accent-color, #7cb342)",
          }}
        >
          {t("settings.groupTitle")}
        </div>
        {this.settings.all.map((setting) => {
          return <Setting key={setting.label} setting={setting} />;
        })}
      </div>
    );
  }

  public async mount() {
    // MapGenie builds its settings panel after the map boots, and rebuilds it
    // when the sidebar re-renders. Mounting immediately meant our rows were
    // silently skipped (or dropped later), which looked like the settings were
    // broken.
    const section = await waitForElement<HTMLElement>(
      document,
      SETTINGS_SECTION,
      { subtree: true, timeout: 120000 }
    ).catch(() => null);

    if (!section) {
      logger.warn("Settings section was not found, custom settings are off.");
      return;
    }

    await super.mount(section, "append");
    this.watch();
  }

  /** Puts the block back if the site replaces the panel contents. */
  private watch() {
    const ensure = () => {
      const element = this.element;
      if (!element) return;

      const section = document.querySelector<HTMLElement>(SETTINGS_SECTION);
      if (section && !element.isConnected) {
        section.append(element);
      }
    };

    this.observer?.disconnect();
    this.observer = new MutationObserver(ensure);
    this.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });

    // A cheap safety net for changes the observer may batch away.
    window.clearInterval(this.ensureTimer);
    this.ensureTimer = window.setInterval(ensure, 2000);
  }

  public unmount() {
    this.observer?.disconnect();
    this.observer = undefined;
    window.clearInterval(this.ensureTimer);
    super.unmount();
  }
}

namespace Setting {
  export interface Props {}
}
