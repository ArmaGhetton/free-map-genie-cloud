import { FontIcon, type FmgIconsId } from "@/components/FontIcon";

import style from "./Tabs.module.scss";

export const Tab = (props: Tab.Props) => {
  return (
    <div
      className={clsx(style.tab, { [style.active]: props.selected })}
      onClick={() => props.onClick?.(props.name)}
      // The technical name stays on the element so tests and scripts do not
      // depend on the translated tooltip.
      data-tab={props.name}
      title={props.label ?? props.name}
    >
      <FontIcon icon={props.icon} size="1rem" />
    </div>
  );
};

export namespace Tab {
  export interface Props {
    name: string;
    label?: string;
    icon: FmgIconsId;
    selected?: boolean;
    onClick?: (name: string) => void;
  }
}
