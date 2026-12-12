import { IsolatedComponent } from "@/common/ui";
import { t } from "@/common/i18n";
import { Spinner } from "@/components/Spinner";
import { ScrollLock } from "@/components/ScrollLock";

import style from "./LoadingOverlay.module.scss";

export namespace LoadingOverlay {
  export interface Props {
    /** Defaults to the translated "initializing" message. */
    message?: string;
  }
}

export class LoadingOverlay extends IsolatedComponent<LoadingOverlay.Props> {
  public async css() {
    return {
      url: await BrowserUtils.getCssUrl(),
    };
  }

  private isMini() {
    if (window.isMini) {
      return true;
    }

    const params = new URLSearchParams(window.location.search);
    if (params.get("mini")) {
      return true;
    }

    return false;
  }

  public render() {
    const message = this.props.message ?? t("loading.initializing");

    if (this.isMini()) {
      return null;
    }

    const top = document.documentElement.scrollTop;

    return (
      <>
        <ScrollLock locked={true} />
        <div className={style.loading} style={{ top: `${top}px` }}>
          <div className={style.loadingContent}>
            <h1>{message}</h1>
            <Spinner className={style.spinner} />
          </div>
        </div>
      </>
    );
  }
}
