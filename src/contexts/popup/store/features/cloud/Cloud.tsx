import { useAppSelector, useAppDispatch } from "@/contexts/popup/hooks";
import {
  fetchCloudStatusAsync,
  cloudSignInAsync,
  cloudSignUpAsync,
  cloudSignInWithGoogleAsync,
  cloudSignOutAsync,
  selectCloudConfigured,
  selectCloudLoading,
  selectCloudUser,
} from "./cloudSlice";

import { useI18n } from "@/common/i18n/react";

import style from "./Cloud.module.scss";

export const Cloud = ({}: Cloud.Props) => {
  const dispatch = useAppDispatch();
  const loading = useAppSelector(selectCloudLoading);
  const configured = useAppSelector(selectCloudConfigured);
  const user = useAppSelector(selectCloudUser);
  const { t } = useI18n();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    dispatch(fetchCloudStatusAsync());
  }, []);

  const onSignIn = async () => {
    setSubmitting(true);
    await dispatch(cloudSignInAsync({ email, password }));
    setSubmitting(false);
  };

  const onSignUp = async () => {
    setSubmitting(true);
    await dispatch(cloudSignUpAsync({ email, password }));
    setSubmitting(false);
  };

  const onSignInWithGoogle = async () => {
    setSubmitting(true);
    await dispatch(cloudSignInWithGoogleAsync());
    setSubmitting(false);
  };

  const onSignOut = () => {
    dispatch(cloudSignOutAsync());
  };

  if (!configured && !loading) {
    return (
      <div className={style.cloud}>
        <p className={style.hint}>{t("cloud.notConfigured")}</p>
      </div>
    );
  }

  const linked = !!user && !user.isAnonymous;

  return (
    <Loading loading={loading} overlay spinnerSize="2rem">
      <div className={style.cloud}>
        {linked ? (
          <div className={style.status}>
            <FontIcon icon="user" className={style.icon} />
            <span className={style.email}>{user!.email}</span>
            <Button className={style.signOutBtn} onClick={onSignOut}>
              <FontIcon icon="logout" title={t("cloud.signOut")} />
            </Button>
          </div>
        ) : (
          <>
            <div className={style.status}>
              <FontIcon icon="cloud" className={style.icon} />
              <span className={style.email}>{t("cloud.activeNotLinked")}</span>
            </div>
            <div className={style.form}>
              <input
                type="email"
                placeholder={t("cloud.email")}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
              />
              <input
                type="password"
                placeholder={t("cloud.password")}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <div className={style.actions}>
                <Button
                  onClick={onSignIn}
                  disabled={submitting || !email || !password}
                >
                  {t("cloud.signIn")}
                </Button>
                <Button
                  onClick={onSignUp}
                  disabled={submitting || !email || !password}
                >
                  {t("cloud.signUp")}
                </Button>
              </div>
              <Button
                className={style.btn}
                onClick={onSignInWithGoogle}
                disabled={submitting}
              >
                {t("cloud.continueGoogle")}
              </Button>
              <p className={style.hint}>{t("cloud.hint")}</p>
            </div>
          </>
        )}
      </div>
    </Loading>
  );
};

namespace Cloud {
  export interface Props {}
}
