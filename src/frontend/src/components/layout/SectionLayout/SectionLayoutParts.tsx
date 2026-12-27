import { Collapsible } from '@base-ui/react/collapsible';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { ChevronRight } from 'lucide-react';
import { Children, useLayoutEffect, useRef, type ComponentPropsWithRef, type ReactElement, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/Button';
import { Tooltip } from '@/components/ui/Tooltip';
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
export function SectionLayoutNavItem(props: SectionLayoutNavItemProps) {
  return <li className={styles.ListItem}>{useItemLink(props)}</li>;
}

function useItemLink({ current, icon, render, className, children, ...props }: SectionLayoutNavItemProps): ReactElement {
  return useRender({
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
}

export interface SectionLayoutNavGroupProps extends Omit<SectionLayoutNavItemProps, 'children'> {
  /** The text of the link */
  label: ReactNode;
  /** The entries of the second level are shown */
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Names the button that folds and unfolds the entries, such as "Show documents" */
  toggleLabel: string;
  /** The current page is one of the entries. The link then carries a mark of its own while the entries are not shown */
  containsCurrent?: boolean;
  /** The entries, as `NavSubItem`; without any there is no button */
  children?: ReactNode;
}

/**
 * A section with a second level: a link to the section and, beside it, a button that folds and unfolds its entries.
 * The second level exists only from lg, where the menu is a column. In the row above the content the group is one link.
 */
export function SectionLayoutNavGroup({
  label,
  expanded,
  onExpandedChange,
  toggleLabel,
  containsCurrent = false,
  children,
  ...item
}: SectionLayoutNavGroupProps) {
  // "page" belongs to the entry. "true" says that the current page is inside, also where the entries are not displayed
  const link = useItemLink({ ...item, children: label, ...(containsCurrent && { 'aria-current': 'true' as const }) });
  const hasEntries = Children.count(children) > 0;
  const isOpen = expanded && hasEntries;

  return (
    <Collapsible.Root
      open={isOpen}
      onOpenChange={(open) => onExpandedChange(open)}
      render={<li />}
      className={cx(styles.ListItem, styles.Group)}
      data-expanded={isOpen || undefined}
    >
      <div className={styles.GroupRow}>
        {link}
        {hasEntries && (
          <Collapsible.Trigger
            render={<IconButton label={toggleLabel} icon={<ChevronRight className={styles.Arrow} />} variant="ghost" className={styles.Toggle} />}
          />
        )}
      </div>
      <Collapsible.Panel className={styles.Panel}>
        <SubList>{children}</SubList>
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

/** The list scrolls inside itself. Whenever another entry becomes the current one, the list brings it into sight and the page stays where it is */
function SubList({ children }: { children: ReactNode }) {
  const listRef = useRef<HTMLUListElement>(null);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) {
      return;
    }

    let shown: Element | null = null;
    const showCurrent = () => {
      const current = list.querySelector('[aria-current="page"]');
      if (current && current !== shown) {
        const entry = current.getBoundingClientRect();
        const box = list.getBoundingClientRect();
        // Half an entry of room, so its frame is not cut and the next entry shows that the list goes on
        const room = entry.height / 2;
        list.scrollTop += Math.min(0, entry.top - room - box.top) + Math.max(0, entry.bottom + room - box.bottom);
      }
      shown = current;
    };
    showCurrent();

    // A router link sets aria-current itself, so the change is not visible in the properties here
    const observer = new MutationObserver(showCurrent);
    observer.observe(list, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current'] });
    return () => observer.disconnect();
  }, []);

  return (
    <ul ref={listRef} className={styles.SubList}>
      {children}
    </ul>
  );
}

export interface SectionLayoutNavSubItemProps extends Omit<SectionLayoutNavItemProps, 'icon' | 'children'> {
  /** The name of the entry, shown on one line */
  children: string;
  /** Marks the entry with an icon; screen readers hear the text after the name */
  mark?: { icon: ReactElement; text: string };
}

/** One entry of a group. A name that does not fit is cut, and its tooltip shows it in full */
export function SectionLayoutNavSubItem({ current, render, className, children, mark, ...props }: SectionLayoutNavSubItemProps) {
  const labelRef = useRef<HTMLSpanElement>(null);
  const link = useRender({
    defaultTagName: 'a',
    render,
    props: mergeProps<'a'>(
      {
        className: cx(styles.Item, styles.SubItem, className),
        ...(current && { 'aria-current': 'page' as const }),
        children: (
          <>
            <span ref={labelRef} className={styles.SubLabel}>
              {children}
            </span>
            {mark && (
              <>
                <span className={styles.Icon} aria-hidden="true">
                  {mark.icon}
                </span>
                <span className={styles.SrOnly}> {mark.text}</span>
              </>
            )}
          </>
        ),
      },
      props,
    ),
  });

  return (
    <li className={styles.SubListItem}>
      {/* The link already has the full name, so the tooltip adds nothing for screen readers */}
      <Tooltip
        content={children}
        describe={false}
        when={() => labelRef.current !== null && labelRef.current.scrollWidth > labelRef.current.clientWidth}
      >
        {link}
      </Tooltip>
    </li>
  );
}

/** The selected section's content */
export function SectionLayoutContent({ className, ...props }: DivProps) {
  return <div {...props} className={cx(styles.Content, className)} />;
}
