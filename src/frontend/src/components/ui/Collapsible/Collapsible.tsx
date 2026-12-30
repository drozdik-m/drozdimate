import { Collapsible as BaseCollapsible } from '@base-ui/react/collapsible';
import { ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { formatNumber, plainNumber } from '@/lib/numbers';
import styles from './Collapsible.module.scss';

export interface CollapsibleProps {
  /** Opens and closes the content */
  title: string;
  /** How many entries it holds. Such a group has no frame, because its entries bring their own */
  count?: number;
  /** The level of the title among the headings of the page */
  headingLevel: 2 | 3 | 4;
  defaultOpen?: boolean;
  /** Goes on the title button, so a link can lead to it */
  id?: string;
  children: ReactNode;
  /** Layout only, such as margin */
  className?: string;
}

/**
 * A title that opens and closes the content below it, for details most people do not need.
 * The page search of the browser finds closed content too and opens it.
 */
export function Collapsible({ title, count, headingLevel, defaultOpen = false, id, children, className }: CollapsibleProps) {
  const Heading = `h${plainNumber(headingLevel)}` as const;

  return (
    <BaseCollapsible.Root defaultOpen={defaultOpen} className={cx(count === undefined ? styles.Framed : styles.Group, className)}>
      <Heading className={styles.Heading}>
        <BaseCollapsible.Trigger id={id} className={styles.Trigger}>
          <ChevronRight className={styles.Arrow} aria-hidden="true" />
          <span className={styles.Title}>
            {title}
            {count !== undefined && (
              <>
                {' '}
                <span className={styles.Count}>{formatNumber(count)}</span>
              </>
            )}
          </span>
        </BaseCollapsible.Trigger>
      </Heading>
      <BaseCollapsible.Panel hiddenUntilFound>
        {/* Closed, the panel keeps its box, so the space around the content belongs to an element inside it */}
        <div className={styles.Content}>{children}</div>
      </BaseCollapsible.Panel>
    </BaseCollapsible.Root>
  );
}
