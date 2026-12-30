import { memo, startTransition, useEffect, useEffectEvent, useState } from 'react';
import { Link } from '@/components/ui/Link';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { originParts } from '../documents/originParts';
import type { DocumentContent, DocumentsBlock } from '../export/blocks';
import { exportTexts, lastChangeDay } from '../export/exportTexts';
import styles from './ReportDocuments.module.scss';

export interface ReportDocumentsProps extends Pick<DocumentsBlock, 'documents'> {
  /** How many documents are on the page, called after each one. All of them are there when it is their number */
  onShown?: (count: number) => void;
}

/**
 * The formatted documents, each on a new page. They are added one after the other, because formatting all of them at once
 * would block the page for many seconds (017 R-09). Load the renderer with `loadMarkdownRenderer` first.
 */
export function ReportDocuments({ documents, onShown }: ReportDocumentsProps) {
  const [count, setCount] = useState(1);
  const tellShown = useEffectEvent((shownCount: number) => onShown?.(shownCount));

  useEffect(() => {
    tellShown(Math.min(count, documents.length));
    if (count >= documents.length) {
      return;
    }
    // Between two documents, the browser can draw and answer the person.
    // Opening another page is a transition too, and a more urgent update would start it again with every document
    const timer = setTimeout(() => startTransition(() => setCount(count + 1)));
    return () => clearTimeout(timer);
  }, [count, documents.length]);

  return (
    <div className={styles.Root}>
      {documents.slice(0, count).map((document) => (
        <ReportDocument key={document.key} document={document} />
      ))}
    </div>
  );
}

/** Formatting a document can take a second, so it must not happen again when the next one is added */
const ReportDocument = memo(function ReportDocument({ document }: { document: DocumentContent }) {
  const { name, shortDescription, origin, lastChangedAt, content } = document;
  return (
    <article className={styles.Document}>
      <header className={styles.Header}>
        <h4 className={styles.Name}>{name}</h4>
        <p className={styles.Fact}>{exportTexts.lastChanged(lastChangeDay(lastChangedAt))}</p>
        {origin && (
          <p className={styles.Fact}>
            {exportTexts.origin}
            {originParts(origin).map(({ kind, text }, index) =>
              kind === 'address' ? (
                <Link key={index} href={text} external>
                  {text}
                </Link>
              ) : (
                text
              ),
            )}
          </p>
        )}
        {shortDescription.trim() && <MarkdownView source={shortDescription} headingLevel={5} className={styles.ShortDescription} />}
      </header>
      <MarkdownView source={content} headingLevel={5} emptyText={exportTexts.noContent} className={styles.Content} />
    </article>
  );
});
