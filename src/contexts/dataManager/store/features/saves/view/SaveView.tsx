import { useAppSelector, useAppDispatch } from "@/contexts/dataManager/hooks";
import {
  selectErrors,
  selectErrorCount,
  selectCurrentSave,
  selectIsBusy,
  selectSelectedGameCount,
  selectAllGames,
  clearAllGames,
} from "../savesSlice";

import { useI18n } from "@/common/i18n/react";

import style from "./SaveView.module.scss";

import { Error } from "../errors/Error";
import { Game } from "./Game";

export const SaveView = ({}: SaveView.Props) => {
  const dispatch = useAppDispatch();
  const { t, locale } = useI18n();

  const errors = useAppSelector(selectErrors);
  const save = useAppSelector(selectCurrentSave);
  const selectedCount = useAppSelector(selectSelectedGameCount);
  const errorCount = useAppSelector((state) =>
    selectErrorCount(state, save ? save.filenames : [])
  );
  const busy = useAppSelector(selectIsBusy);

  if (save === null) {
    return null;
  }

  if (errorCount > 0) {
    return (
      <div className={style.saveView}>
        <div className={style.errors}>
          {save.filenames.map((filename) =>
            errors[filename]?.flatMap((error, i) => (
              <div key={i} className={style.error}>
                <div>Filename: {filename}</div>
                <Error error={error} />
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  const total = Object.keys(save.games).length;

  return (
    <Loading loading={busy} overlay spinnerSize="2rem">
      <div className={style.toolbar}>
        <div className={style.toolbarInfo}>
          {save.live ? <span>{t("manager.currentHint")}</span> : null}
          {save.createdAt ? (
            <span className={style.date}>
              {new Date(save.createdAt).toLocaleString(locale)}
            </span>
          ) : null}
        </div>
        <div className={style.toolbarActions}>
          <button type="button" onClick={() => dispatch(selectAllGames())}>
            {t("manager.selectAll")}
          </button>
          <button type="button" onClick={() => dispatch(clearAllGames())}>
            {t("manager.clearAll")}
          </button>
          <span className={style.counter}>
            {selectedCount}/{total}
          </span>
        </div>
      </div>

      <div className={style.saveView}>
        {Object.entries(save.games).map(([gameId, game]) => (
          <Game key={gameId} gameId={gameId} data={game} />
        ))}
      </div>
    </Loading>
  );
};

namespace SaveView {
  export interface Props {}
}
