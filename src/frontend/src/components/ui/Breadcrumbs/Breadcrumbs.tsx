import type { useRender } from '@base-ui/react/use-render';
import { ChevronRight } from 'lucide-react';
import { useRef, type ReactElement, type ReactNode } from 'react';
import { Link } from '@/components/ui/Link';
import { Tooltip } from '@/components/ui/Tooltip';
import { cx } from '@/lib/cx';
import styles from './Breadcrumbs.module.scss';
import { useCompactWhenOverflowing } from './useCompactWhenOverflowing';

export interface BreadcrumbItem {
  /** Stable key, such as the route's id */
  id: string;
  /** A lucide icon; hidden from assistive technology */
  icon: ReactElement;
  text: ReactNode;
  href: string;
  /** Replaces the default <a>, for example with a router link */
  render?: useRender.RenderProp;
}

export interface BreadcrumbsProps {
  /** From the first page to the current one; the last is shown as the current page, without a link */
  items: readonly BreadcrumbItem[];
}

/**
 * The way from the first page to the current one, on a single line at any width.
 * When the texts do not fit, the parents shrink to their icons; then the current text is cut.
 */
export function Breadcrumbs({ items }: BreadcrumbsProps) {
  if (items.length === 0) {
    return null;
  }
  return <BreadcrumbList parents={items.slice(0, -1)} current={items[items.length - 1]} />;
}

function BreadcrumbList({ parents, current }: { parents: readonly BreadcrumbItem[]; current: BreadcrumbItem }) {
  const listRef = useRef<HTMLOListElement>(null);
  useCompactWhenOverflowing(listRef);

  return (
    <nav aria-label="Breadcrumbs" className={styles.Root}>
      <ol ref={listRef} className={styles.List}>
        {parents.map(({ id, icon, text, href, render }) => (
          <li key={id} className={styles.Item}>
            {/* The link's name already holds the text, so the tooltip only helps sighted people */}
            <Tooltip content={text} describe={false} when={() => listRef.current?.dataset.compact !== undefined}>
              <Link href={href} render={render} className={cx(styles.Crumb, styles.Parent)}>
                <CrumbContent icon={icon} text={text} />
              </Link>
            </Tooltip>
            <ChevronRight className={styles.Separator} aria-hidden="true" />
          </li>
        ))}
        <li className={cx(styles.Item, styles.CurrentItem)}>
          <span aria-current="page" className={cx(styles.Crumb, styles.Current)}>
            <CrumbContent icon={current.icon} text={current.text} />
          </span>
        </li>
      </ol>
    </nav>
  );
}

function CrumbContent({ icon, text }: Pick<BreadcrumbItem, 'icon' | 'text'>) {
  return (
    <>
      <span className={styles.Icon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.Label}>{text}</span>
    </>
  );
}
