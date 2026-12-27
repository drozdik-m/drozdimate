import { formatLastChange } from '../documents/formatLastChange';

export interface LastChangeProps {
  /** ISO 8601 */
  at: string;
  /** The name of the member, or the e-mail when there is no name */
  by: string;
  className?: string;
}

/** When a document was last changed and by whom (FR-029) */
export function LastChange({ at, by, className }: LastChangeProps) {
  return (
    <p className={className}>
      Last changed <time dateTime={at}>{formatLastChange(at)}</time> by {by}
    </p>
  );
}
