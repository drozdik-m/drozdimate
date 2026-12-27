import type { useRender } from '@base-ui/react/use-render';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Link } from '@/components/ui/Link';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { cx } from '@/lib/cx';
import { LastChange, type LastChangeProps } from './LastChange';
import styles from './ProjectDocumentRow.module.scss';

export interface ProjectDocumentRowProps {
  name: string;
  /** Markdown, shown in full; may be empty */
  shortDescription: string;
  outdated: boolean;
  lastChange: Pick<LastChangeProps, 'at' | 'by'>;
  /** The address of the document */
  href: string;
  /** The router link to the document */
  link?: useRender.RenderProp;
  /** The drag handle, from `SortableList.Handle` */
  handle?: ReactNode;
}

/** One document in the overview: its name as the link that opens it, the short description and the last change (FR-008) */
export function ProjectDocumentRow({ name, shortDescription, outdated, lastChange, href, link, handle }: ProjectDocumentRowProps) {
  return (
    <div className={cx(styles.Root, handle !== undefined && styles.withHandle)}>
      {handle !== undefined && <div className={styles.Handle}>{handle}</div>}
      <div className={styles.Body}>
        <div className={styles.Title}>
          <Link variant="standalone" href={href} render={link} className={styles.Name}>
            {name}
          </Link>
          {outdated && <Badge>Outdated</Badge>}
        </div>
        {shortDescription.trim() !== '' && <MarkdownView source={shortDescription} />}
        <LastChange {...lastChange} className={styles.LastChange} />
      </div>
    </div>
  );
}
