import type { useRender } from '@base-ui/react/use-render';
import { Pencil, Trash2 } from 'lucide-react';
import { useId, type Ref } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Link } from '@/components/ui/Link';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { originParts } from '../documents/originParts';
import { LastChange, type LastChangeProps } from './LastChange';
import styles from './ProjectDocumentView.module.scss';

export interface ProjectDocumentViewProps {
  name: string;
  shortDescription: string;
  origin: string;
  content: string;
  outdated: boolean;
  lastChange: Pick<LastChangeProps, 'at' | 'by'>;
  onEdit: () => void;
  onDelete: () => void;
  /** Marks the document as outdated, or as current again */
  onMark: () => void;
  /** The mark is being stored */
  marking?: boolean;
  /** Read by screen readers when it changes, such as the state after marking */
  announcement?: string;
  /** Someone deleted the document while it was read: its last loaded texts stay, without actions */
  deletedElsewhere?: boolean;
  /** The address of the overview, offered when the document is gone */
  overviewHref: string;
  overviewLink?: useRender.RenderProp;
  headingRef?: Ref<HTMLHeadingElement>;
  editRef?: Ref<HTMLButtonElement>;
}

/** One document for reading, with its three actions (FR-010, FR-011, FR-024) */
export function ProjectDocumentView({
  name,
  shortDescription,
  origin,
  content,
  outdated,
  lastChange,
  onEdit,
  onDelete,
  onMark,
  marking = false,
  announcement,
  deletedElsewhere = false,
  overviewHref,
  overviewLink,
  headingRef,
  editRef,
}: ProjectDocumentViewProps) {
  const headingId = useId();

  return (
    <article className={styles.Root} aria-labelledby={headingId}>
      <header className={styles.Header}>
        <div className={styles.Title}>
          {/* Focusable, so focus has a place to go after adding */}
          <h2 ref={headingRef} id={headingId} tabIndex={-1} className={styles.Heading}>
            {name}
          </h2>
          {outdated && <Badge>Outdated</Badge>}
        </div>
        <LastChange {...lastChange} className={styles.LastChange} />
        {!deletedElsewhere && (
          <div className={styles.Actions}>
            <Button ref={editRef} variant="secondary" iconStart={<Pencil />} onClick={onEdit}>
              Edit
            </Button>
            <Button variant="secondary" loading={marking} onClick={onMark}>
              {outdated ? 'Mark as current' : 'Mark as outdated'}
            </Button>
            <Button variant="ghostDanger" iconStart={<Trash2 />} onClick={onDelete}>
              Delete
            </Button>
          </div>
        )}
      </header>

      <span className={styles.SrOnly} role="status">
        {announcement}
      </span>

      {deletedElsewhere && (
        <div className={styles.Note} role="alert">
          <p>Someone deleted this document. You see it as it was when it was loaded.</p>
          <Link href={overviewHref} render={overviewLink}>
            Go to the documents
          </Link>
        </div>
      )}
      {outdated && !deletedElsewhere && (
        <div className={styles.Note}>
          <p>This document is outdated and disregarded in contexts.</p>
        </div>
      )}

      {origin !== '' && (
        <p className={styles.Origin}>
          <span className={styles.Label}>Origin: </span>
          {originParts(origin).map((part, index) =>
            part.kind === 'address' ? (
              <Link key={index} href={part.text} external>
                {part.text}
              </Link>
            ) : (
              part.text
            ),
          )}
        </p>
      )}

      {shortDescription.trim() !== '' && (
        <section aria-label="Short description" className={styles.ShortDescription}>
          <MarkdownView source={shortDescription} />
        </section>
      )}

      <section aria-label="Content" className={styles.Content}>
        <MarkdownView source={content} emptyText="This document has no content yet." />
      </section>
    </article>
  );
}
