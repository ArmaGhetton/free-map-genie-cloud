import { useAppDispatch, useAppSelector } from "./hooks";
import {
  selectAppLoading,
  selectAppConnected,
  injectIconFontAsync,
  updateConnectedStatusAsync,
} from "./store/features/app/appSlice";

import { useI18n } from "@/common/i18n/react";

import style from "./App.module.scss";

import { TabsContainer, TabView } from "@/components/Tabs";
import { Loading } from "@/components/Loading";
import { ThemeProvider } from "@/components/ThemeProvider";

import { Header } from "./store/features/app/Header";
import { Footer } from "./store/features/app/Footer";
import { Bookmarks } from "./store/features/bookmarks/Bookmarks";
import { Info } from "./store/features/info/Info";
import { Profiles } from "./store/features/profiles/Profiles";
import { Data } from "./store/features/data/Data";
import { Cloud } from "./store/features/cloud/Cloud";
import { Settings } from "./store/features/settings/Settings";
import { History } from "./store/features/history/History";
import { Status } from "./store/features/status/Status";

function App() {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectAppLoading);
  const connected = useAppSelector(selectAppConnected);
  const { t } = useI18n();

  React.useEffect(() => {
    dispatch(injectIconFontAsync());
    dispatch(updateConnectedStatusAsync());
  }, []);

  React.useLayoutEffect(() => {
    if (window.self === window.top) return;
    window.parent.postMessage(
      { type: "popup-mounted", height: document.body.clientHeight },
      "*"
    );
  }, []);

  return (
    <ThemeProvider theme="dark">
      <Loading loading={loading} spinnerSize={"2rem"}>
        <div className={style.container}>
          <Header />
          <TabsContainer>
            <TabView name="bookmarks" label={t("tabs.bookmarks")} icon="bookmark">
              <Bookmarks />
            </TabView>
            {/* Only meaningful on a MapGenie page: there is no page script to
                ask anywhere else, so the tab is hidden instead of spinning. */}
            {connected && (
              <TabView name="page" label={t("tabs.page")} icon="file">
                <Info />
              </TabView>
            )}
            <TabView name="profiles" label={t("tabs.profiles")} icon="user">
              <Profiles />
            </TabView>
            <TabView name="data" label={t("tabs.data")} icon="database">
              <Data />
            </TabView>
            <TabView name="cloud" label={t("tabs.cloud")} icon="cloud">
              <Cloud />
            </TabView>
            <TabView name="history" label={t("tabs.history")} icon="reload">
              <History />
            </TabView>
            <TabView name="status" label={t("tabs.status")} icon="info">
              <Status />
            </TabView>
            <TabView name="settings" label={t("tabs.settings")} icon="gear">
              <Settings />
            </TabView>
          </TabsContainer>
          <Footer />
        </div>
      </Loading>
    </ThemeProvider>
  );
}

export default App;
