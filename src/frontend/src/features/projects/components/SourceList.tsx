import { Link } from '@/components/ui/Link';
import type { SourceReference } from '../estimation/sources';

export interface SourceListProps {
  sources: readonly SourceReference[];
}

/** Links to documents, each in a new tab, so typed values stay. For use in `Prose` */
export function SourceList({ sources }: SourceListProps) {
  return (
    <ul>
      {sources.map(({ source, page }) => (
        <li key={source.address}>
          <Link href={source.address} external>
            {source.title}
          </Link>
          {page !== undefined && ` (page ${page})`}
        </li>
      ))}
    </ul>
  );
}
