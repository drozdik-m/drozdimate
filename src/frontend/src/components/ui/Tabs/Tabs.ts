import { TabsList, TabsPanel, TabsRoot, TabsTab } from './TabsParts';

/**
 * Compound tabs following Base UI: Root, List, Tab and Panel.
 * Use them to switch views of one thing (such as Write and Preview); use links for separate addresses.
 * Set `keepMounted` on a Panel whose content must survive while hidden, such as a text box with its undo history.
 */
export const Tabs = {
  Root: TabsRoot,
  List: TabsList,
  Tab: TabsTab,
  Panel: TabsPanel,
};
