import { useId } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Collapsible } from '@/components/ui/Collapsible';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { textsOf } from '../boundaries/boundaryTypes';
import type { SummaryBoundary } from '../summary/projectSummary';
import type { ModuleItem } from '../variants/moduleItem';
import styles from './BoundarySummary.module.scss';
import { ModuleDot } from './ModuleDot';
import { NameLabel } from './NameLabel';
import { SectionLink } from './SectionLink';

/** What the chosen variant does not contain, which is an exclusion too */
export interface LeftOut {
  variantName: string;
  /** In their order */
  modules: readonly Pick<ModuleItem, 'id' | 'text' | 'color'>[];
}

export interface BoundarySummaryProps {
  projectId: string;
  boundaries: Loadable<{ items: readonly SummaryBoundary[] }>;
  /** Missing for all work */
  leftOut?: LeftOut;
}

// The Summary starts with what the price does not include
const groups = [
  { type: 'exclusion', empty: 'No exclusions yet. Write down what the price does not include.' },
  { type: 'assumption', empty: 'No assumptions yet.' },
  { type: 'constraint', empty: 'No constraints yet.' },
] as const;

/** What the price does not include, relies on and must respect. Only the exclusions are unfolded at first (016 FR-023) */
export function BoundarySummary({ projectId, boundaries, leftOut }: BoundarySummaryProps) {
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
        const ofVariant = type === 'exclusion' && leftOut && leftOut.modules.length > 0 ? leftOut : undefined;
        const count = items.length + (ofVariant?.modules.length ?? 0);

        return (
          <Collapsible key={type} title={heading} count={count} headingLevel={4} defaultOpen={type === 'exclusion'}>
            <p className={styles.Explanation}>{explanation}</p>
            {count === 0 && <p>{empty}</p>}
            {items.length > 0 && <Rows projectId={projectId} items={items} />}
            {ofVariant && <LeftOutRows projectId={projectId} {...ofVariant} />}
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

/** The modules that the variant leaves out, below the exclusions the members wrote. They are changed in Variants, where each name leads */
function LeftOutRows({ projectId, variantName, modules }: LeftOut & { projectId: string }) {
  const headingId = useId();

  return (
    <div className={styles.LeftOut}>
      <h5 id={headingId} className={styles.Subheading}>
        Not in <NameLabel>{variantName}</NameLabel>
      </h5>
      <ul className={styles.Rows} aria-labelledby={headingId}>
        {modules.map(({ id, text, color }) => (
          <li key={id} className={styles.Row}>
            <span className={styles.Module}>
              <ModuleDot color={color} size="lg" />
              <SectionLink projectId={projectId} to="variants" className={styles.Link}>
                {text}
              </SectionLink>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
