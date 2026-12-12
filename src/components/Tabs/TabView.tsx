import type { FmgIconsId } from "../FontIcon";

export const TabView = (props: TabView.Props) => {
  return <>{props.children}</>;
};

export namespace TabView {
  export interface Props extends React.PropsWithChildren {
    name: string;
    /** Translated tooltip for the tab bar. */
    label?: string;
    icon: FmgIconsId;
  }
}
