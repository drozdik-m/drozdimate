import { Link } from '@/components/ui/Link';
import { formatNumber, plainNumber } from '@/lib/numbers';
import type { SourceReference } from '../estimation/sources';
import styles from './SourceList.module.scss';

export interface SourceListProps {
  sources: readonly SourceReference[];
}

/** Browsers open a PDF at the page after `#page=`, counted from the start of the file */
function copyAddress({ source: { copy }, page }: SourceReference): string | undefined {
  return copy && (page === undefined ? copy.address : `${copy.address}#page=${plainNumber(page + (copy.pagesBefore ?? 0))}`);
}

/**
 * Links to documents, each in a new tab, so typed values stay. For use in `Prose`.
 * The title opens the copy of this app, and "Original" the publisher's. Without a copy, the title opens the publisher's (FR-033).
 */
export function SourceList({ sources }: SourceListProps) {
  return (
    <ul>
      {sources.map((reference) => {
        const { source, page } = reference;
        const copy = copyAddress(reference);
        return (
          <li key={source.address}>
            <Link href={copy ?? source.address} external>
              {source.title}
            </Link>
            {page !== undefined && ` (page ${formatNumber(page)})`}
            {copy && (
              <>
                {' · '}
                <Link href={source.address} external>
                  Original<span className={styles.SrOnly}> of {source.title}</span>
                </Link>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
