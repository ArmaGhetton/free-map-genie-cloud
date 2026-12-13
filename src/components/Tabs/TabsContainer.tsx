import { TabView } from "./TabView";
import { Tab } from "./Tab";

import style from "./Tabs.module.scss";

export type TabViewElement = React.ReactElement<TabView.Props, typeof TabView>;

const getTabViews = (children: React.ReactNode): TabViewElement[] =>
  React.Children.toArray(children).filter(
    React.isValidElement
  ) as TabViewElement[];

export const TabsContainer = (props: TabsContainer.Props) => {
  // Tabs can be conditional: the page tab only exists on MapGenie. Anything
  // that is not an element (false, null) is simply skipped.
  const views = getTabViews(props.children);

  const [currentPageName, setCurrentPageName] = React.useState(
    views[0]?.props.name ?? ""
  );

  return (
    <div className={style.tabsContainer}>
      <div className={style.tabBar}>
        {views.map((view) => (
          <Tab
            key={view.props.name}
            name={view.props.name}
            label={view.props.label}
            icon={view.props.icon}
            selected={view.props.name === currentPageName}
            onClick={(name) => setCurrentPageName(name)}
          />
        ))}
      </div>
      <div className={style.tabViews}>
        {views.map((view) => (
          <div
            className={clsx(style.tabViewContainer, {
              [style.active]: view.props.name === currentPageName,
            })}
            key={view.props.name}
          >
            {view}
          </div>
        ))}
      </div>
    </div>
  );
};

export namespace TabsContainer {
  export interface Props {
    children?: React.ReactNode;
  }
}
