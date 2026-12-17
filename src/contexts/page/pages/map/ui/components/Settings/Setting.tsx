import { CustomSetting } from "./customSettings";

import style from "./Setting.module.scss";

export const Setting = (props: Setting.Props) => {
  const [loading, setLoading] = React.useState(true);
  const [enabled, setEnabled] = useState(false);

  const readEnabled = () => {
    try {
      return props.setting.enabled;
    } catch (error) {
      logger.warn("Could not read setting state.", error);
      return false;
    }
  };

  React.useEffect(() => {
    props.setting.onLoaded(() => {
      setEnabled(readEnabled());
      setLoading(false);
    });
  }, [props.setting]);

  const onClick = () => {
    setEnabled((prev) => {
      const newValue = !prev;
      try {
        // A setting whose map globals arrived late may still throw here; the
        // row must stay usable instead of breaking the whole list.
        props.setting.onChange(newValue);
      } catch (error) {
        logger.warn("Could not change setting.", error);
      }
      return newValue;
    });
  };

  // A failed initialisation must not hide the row: on a slow boot the map can
  // publish its globals after the timeout, and the switch would stay usable.
  if (!props.setting.applicable) {
    return null;
  }

  return (
    <div
      className={clsx(style.setting, loading && style.skeleton)}
      onClick={onClick}
      role="checkbox"
      aria-checked={enabled}
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          onClick();
        }
      }}
    >
      <span className={style.text}>
        <span className={style.label}>{props.setting.label}</span>
        {props.setting.note ? (
          <span className={style.note}>{props.setting.note}</span>
        ) : null}
      </span>

      {/* Own box instead of Bootstrap's ::after: the site theme overrides that
          rule, so the tick never appeared even though the setting worked. */}
      <span
        className={clsx(style.box, enabled && style.checked)}
        aria-hidden="true"
      >
        {enabled && (
          <svg viewBox="0 0 16 16" className={style.tick}>
            <path
              d="M3.5 8.5l3 3 6-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
    </div>
  );
};

namespace Setting {
  export interface Props {
    setting: CustomSetting;
  }
}
