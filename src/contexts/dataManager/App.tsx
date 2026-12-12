import { useAppSelector, useAppDispatch } from "./hooks";
import { t } from "@/common/i18n";
import {
  fetchGamesAsync,
  injectIconFontAsync,
  selectAppLoading,
} from "./store/features/app/appSlice";
import {
  importSelectedSave,
  applyCurrentConfig,
  loadCurrentConfig,
  selectCurrentSave,
} from "./store/features/saves/savesSlice";
import { SidePanel } from "./store/features/saves/sidepanel/SidePanel";
import { SaveView } from "./store/features/saves/view/SaveView";

import style from "./App.module.scss";

function App() {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectAppLoading);
  const save = useAppSelector(selectCurrentSave);
  const [sidePanelOpen, setSidePanelOpen] = React.useState(false);

  const isLive = Boolean(save?.live);

  React.useEffect(() => {
    dispatch(injectIconFontAsync());
    dispatch(fetchGamesAsync());
  }, []);

  const { state: confirmState, open: openConfirm } = useConfirm((accepted) => {
    if (!accepted) return;

    if (isLive) {
      // Re-read the config afterwards so the list reflects what was removed.
      void dispatch(applyCurrentConfig()).then(() =>
        dispatch(loadCurrentConfig())
      );
      return;
    }

    dispatch(importSelectedSave());
  });

  return (
    <ThemeProvider theme="dark">
      <Confirm
        message={
          isLive ? t("manager.applyConfirm") : t("manager.importConfirm")
        }
        {...confirmState}
      />
      <Loading loading={loading} spinnerSize="2rem" overlay>
        <div className={style.app}>
          <div className={style.panels}>
            <div
              className={clsx(
                style.panel,
                style.sidePanelContainer,
                !sidePanelOpen && style.sidePanelCollapsed
              )}
            >
              <SidePanel />
            </div>
            <Button
              className={clsx(
                style.sidePanelToggle,
                sidePanelOpen
                  ? style.sidePanelToggleOpen
                  : style.sidePanelToggleClosed
              )}
              type="normal"
              onClick={() => setSidePanelOpen((open) => !open)}
            >
              <FontIcon icon={sidePanelOpen ? "caret-left" : "caret-right"} />
            </Button>
            <div className={clsx(style.panel, style.content)}>
              <div className={style.view}>
                <SaveView />
              </div>
              <div className={style.bottomBar}>
                <Button
                  className={style.iconBtn}
                  type="confirm"
                  disabled={!save}
                  onClick={openConfirm}
                >
                  <FontIcon icon={isLive ? "check" : "upload"} />
                  <span>
                    {isLive ? t("manager.apply") : t("manager.import")}
                  </span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      </Loading>
    </ThemeProvider>
  );
}

export default App;
