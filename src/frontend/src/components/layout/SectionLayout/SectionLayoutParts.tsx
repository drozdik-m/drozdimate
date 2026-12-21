import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import type { ComponentPropsWithRef, ReactElement, ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './SectionLayout.module.scss';

type DivProps = ComponentPropsWithRef<'div'>;

/** The page area below a heading: section menu and content side by side from md, stacked below it */
export function SectionLayoutRoot({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Root, className)} />;
}

export interface SectionLayoutNavProps extends Omit<ComponentPropsWithRef<'nav'>, 'aria-label'> {
  /** Names the menu for screen readers, such as "Project sections" */
  'aria-label': string;
  children: ReactNode;
}

/** The section menu: a row that scrolls inside itself on small screens, a column on the left from md */
export function SectionLayoutNav({ className, children, ...props }: SectionLayoutNavProps) {
  return (
    <nav {...props} className={cx(styles.Nav, className)}>
      <ul className={styles.List}>{children}</ul>
    </nav>
  );
}

export interface SectionLayoutNavItemProps extends Omit<ComponentPropsWithRef<'a'>, 'className'> {
  /** Marks the item as the current page; a router link that sets aria-current itself needs no flag */
  current?: boolean;
  /** A lucide icon before the label; hidden from assistive technology */
  icon?: ReactElement;
  /** Replaces the default <a>, for example with a router link; it must render an <a> */
  render?: useRender.RenderProp;
  className?: string;
  children: ReactNode;
}

/**
 * One section link. The current one shows a thick border, a surface and bold text,
 * so it does not rely on color alone; styling follows aria-current="page".
 */
export function SectionLayoutNavItem({ current, icon, render, className, children, ...props }: SectionLayoutNavItemProps) {
  const link = useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: cx(styles.Item, className),
        ...(current && { 'aria-current': 'page' as const }),
        children: (
          <>
            {icon && (
              <span className={styles.Icon} aria-hidden="true">
                {icon}
              </span>
            )}
            <span className={styles.Label}>{children}</span>
          </>
        ),
      },
      props,
    ),
  });

  return <li className={styles.ListItem}>{link}</li>;
}

/** The selected section's content */
export function SectionLayoutContent({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Content, className)} />;
}
