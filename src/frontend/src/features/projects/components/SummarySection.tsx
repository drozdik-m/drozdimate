import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './SummarySection.module.scss';

export interface SummarySectionProps {
  title: string;
  /** 4 for a part inside another one */
  level?: 3 | 4;
  /** Part of the address. A link to it focuses the heading */
  id?: string;
  /** Decoration that tells the sections apart at a glance */
  icon?: LucideIcon;
  /** The (i) icon beside the heading */
  note?: ReactNode;
  /** Where the data comes from, at the end of the heading row */
  links?: ReactNode;
  /** The background of parts that say what to look at next, in contrast to facts of the estimate */
  guidance?: boolean;
  children: ReactNode;
}

/** A part of the Summary with its heading (016 FR-009, FR-010) */
export function SummarySection({ title, level = 3, id, icon: Icon, note, links, guidance = false, children }: SummarySectionProps) {
  const Heading = level === 4 ? 'h4' : 'h3';

  return (
    <section className={cx(styles.Root, guidance && styles.Guidance)}>
      <div className={styles.Bar}>
        <div className={styles.Title}>
          {Icon && (
            <span className={styles.Tile} aria-hidden="true">
              <Icon className={styles.Icon} />
            </span>
          )}
          <Heading id={id} tabIndex={id === undefined ? undefined : -1} className={cx(styles.Heading, level === 4 && styles.Small)}>
            {title}
          </Heading>
          {note}
        </div>
        {links && <div className={styles.Links}>{links}</div>}
      </div>
      {children}
    </section>
  );
}
