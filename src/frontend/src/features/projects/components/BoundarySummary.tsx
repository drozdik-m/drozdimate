import { Badge } from '@/components/ui/Badge';
import { Collapsible } from '@/components/ui/Collapsible';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { textsOf } from '../boundaries/boundaryTypes';
import type { SummaryBoundary } from '../summary/projectSummary';
import { SectionLink } from './SectionLink';
import styles from './BoundarySummary.module.scss';

export interface BoundarySummaryProps {
  projectId: string;
  boundaries: Loadable<{ items: readonly SummaryBoundary[] }>;
}

// The Summary starts with what the price does not include
const groups = [
  { type: 'exclusion', empty: 'No exclusions yet. Write down what the price does not include.' },
  { type: 'assumption', empty: 'No assumptions yet.' },
  { type: 'constraint', empty: 'No constraints yet.' },
] as const;

/** What the price does not include, relies on and must respect. Only the exclusions are unfolded at first (016 FR-023) */
export function BoundarySummary({ projectId, boundaries }: BoundarySummaryProps) {
  if (boundaries.state === 'loading') {
    return <LoadingState label="Loading the boundaries…" />;
  }
  if (boundaries.state === 'failed') {
    return <InlineError message="The boundaries could not be loaded." onRetry={boundaries.onRetry} retrying={boundaries.retrying} />;
  }

  return (
    <div className={styles.Root}>
      {groups.map(({ type, empty }) => {
        const { heading, explanation } = textsOf(type);
        const items = boundaries.items.filter((boundary) => boundary.type === type);

        return (
          <Collapsible key={type} title={heading} count={items.length} headingLevel={4} defaultOpen={type === 'exclusion'}>
            <p className={styles.Explanation}>{explanation}</p>
            {items.length > 0 ? <Rows projectId={projectId} items={items} /> : <p>{empty}</p>}
          </Collapsible>
        );
      })}
    </div>
  );
}

function Rows({ projectId, items }: { projectId: string; items: readonly SummaryBoundary[] }) {
  return (
    <ul className={styles.Rows}>
      {items.map(({ key, id, text, hasOutdatedSource }) => (
        <li key={key} className={styles.Row}>
          <span className={styles.Text}>
            {id ? (
              <SectionLink projectId={projectId} to="boundaries" hash={`boundary-${id}`} className={styles.Link}>
                {text}
              </SectionLink>
            ) : (
              text
            )}
          </span>
          {hasOutdatedSource && <Badge tone="muted">Outdated source</Badge>}
        </li>
      ))}
    </ul>
  );
}
