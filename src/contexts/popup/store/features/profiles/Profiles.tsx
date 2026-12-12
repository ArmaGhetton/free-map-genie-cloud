import { Profile } from "./Profile";
import { useAppDispatch, useAppSelector } from "@/contexts/popup/hooks";
import {
  selectProfiles,
  selectProfilesLoading,
  getProfilesAsync,
  addGuestProfileAsync,
  deleteGuestProfileAsync,
} from "./profilesSlice";

import { useI18n } from "@/common/i18n/react";

import style from "./Profiles.module.scss";

import { Loading } from "@/components/Loading";
import { FontIcon } from "@/components/FontIcon";
import { ScrollContainer } from "@/components/ScrollContainer/ScrollContainer";

export const Profiles = ({}: Profiles.Props) => {
  const dispatch = useAppDispatch();
  const profiles = useAppSelector(selectProfiles);
  const loading = useAppSelector(selectProfilesLoading);
  const { t } = useI18n();

  React.useEffect(() => {
    dispatch(getProfilesAsync());
  }, []);

  return (
    <Loading loading={loading} spinnerSize={"2rem"}>
      <ScrollContainer className={style.profiles}>
        {profiles.length === 0 && <p>{t("profiles.notLoggedIn")}</p>}
        {profiles.map((profile) => (
          <Profile key={profile.id} profile={profile} />
        ))}
        {profiles.length > 0 && (
          <div>
            <button
              id={style.addProfileButton}
              onClick={() => dispatch(addGuestProfileAsync())}
              title={t("profiles.add")}
            >
              <FontIcon icon="plus" />
            </button>
            <button
              id={style.deleteProfileButton}
              onClick={() => dispatch(deleteGuestProfileAsync())}
              title={t("profiles.remove")}
            >
              <FontIcon icon="minus" />
            </button>
          </div>
        )}
      </ScrollContainer>
    </Loading>
  );
};

export namespace Profiles {
  export interface Props {}
}
