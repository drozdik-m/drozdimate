import { Tabs as BaseTabs } from '@base-ui/react/tabs';
import { cx } from '@/lib/cx';
import styles from './Tabs.module.scss';

// Styled wrappers over the Base UI Tabs parts: real ARIA tabs for switching views of one thing on one address.
// Base UI handles arrow keys, Home and End, roving focus and the panel labelling.

type WithClassName<Props> = Omit<Props, 'className'> & { className?: string };

export function TabsRoot({ className, ...props }: WithClassName<BaseTabs.Root.Props>) {
  return <BaseTabs.Root {...props} className={cx(styles.Root, className)} />;
}

export function TabsList({ className, ...props }: WithClassName<BaseTabs.List.Props>) {
  return <BaseTabs.List {...props} className={cx(styles.List, className)} />;
}

export function TabsTab({ className, ...props }: WithClassName<BaseTabs.Tab.Props>) {
  return <BaseTabs.Tab {...props} className={cx(styles.Tab, className)} />;
}

export function TabsPanel({ className, ...props }: WithClassName<BaseTabs.Panel.Props>) {
  return <BaseTabs.Panel {...props} className={cx(styles.Panel, className)} />;
}
