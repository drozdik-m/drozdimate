import { Badge } from '@/components/ui/Badge';
import { Collapsible } from '@/components/ui/Collapsible';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import type { SummaryBoundary } from '../summary/projectSummary';
import { shortText } from '../textList/shortText';
import { InfoNote } from './InfoNote';
import { SectionLink } from './SectionLink';
import styles from './BoundarySummary.module.scss';

export interface BoundarySummaryProps {
  projectId: string;
  boundaries: Loadable<{ items: readonly SummaryBoundary[] }>;
}

/** What the price does not include, in full. What it relies on and must respect is folded below (015 FR-019) */
export function BoundarySummary({ projectId, boundaries }: BoundarySummaryProps) {
  if (boundaries.state === 'loading') {
    return <LoadingState label="Loading the boundaries…" />;
  }
  if (boundaries.state === 'failed') {
    return <InlineError message="The boundaries could not be loaded." onRetry={boundaries.onRetry} retrying={boundaries.retrying} />;
  }

  const ofType = (type: SummaryBoundary['type']) => boundaries.items.filter((boundary) => boundary.type === type);
  const [exclusions, assumptions, constraints] = [ofType('exclusion'), ofType('assumption'), ofType('constraint')];

  return (
    <div className={styles.Root}>
      <h4 className={styles.Title}>Exclusions ({exclusions.length})</h4>
      {exclusions.length > 0 ? <List projectId={projectId} items={exclusions} /> : <p>No exclusions yet. Write down what the price does not include.</p>}
      <Collapsible title={`Assumptions (${assumptions.length})`} headingLevel={4}>
        {assumptions.length > 0 ? <List projectId={projectId} items={assumptions} /> : <p>No assumptions yet.</p>}
      </Collapsible>
      <Collapsible title={`Constraints (${constraints.length})`} headingLevel={4}>
        {constraints.length > 0 ? <List projectId={projectId} items={constraints} /> : <p>No constraints yet.</p>}
      </Collapsible>
    </div>
  );
}

function List({ projectId, items }: { projectId: string; items: readonly SummaryBoundary[] }) {
  return (
    <ul className={styles.List}>
      {items.map(({ key, id, text, description, hasOutdatedSource }) => (
        <li key={key} className={styles.Entry}>
          <span className={styles.Text}>
            {id ? (
              <SectionLink projectId={projectId} to="boundaries" hash={`boundary-${id}`}>
                {text}
              </SectionLink>
            ) : (
              text
            )}
            {hasOutdatedSource && (
              <>
                {' '}
                <Badge tone="muted">Outdated source</Badge>
              </>
            )}
          </span>
          {description && (
            <InfoNote label={`Description of ${shortText(text)}`} className={styles.Info}>
              {description}
            </InfoNote>
          )}
        </li>
      ))}
    </ul>
  );
}
