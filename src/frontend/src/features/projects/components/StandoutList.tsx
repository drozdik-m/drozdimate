import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { expectedText } from '../estimation/effort';
import { impactOf, levelOf, likelihoodOf, riskLevelNames } from '../risks/riskScales';
import { effortWithUnit, sumIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import { StandoutRisksNote, StandoutWorkItemsNote } from '../summary/notes';
import type { StandoutRisk, Standouts, StandoutWorkItem } from '../summary/projectSummary';
import { InfoNote } from './InfoNote';
import { SectionLink } from './SectionLink';
import styles from './StandoutList.module.scss';

/** How many entries show before "Show all" */
const shownFirst = 5;

interface CommonProps {
  projectId: string;
  unit: EffortUnit;
}

export type StandoutListProps = CommonProps &
  ({ kind: 'workItems'; standouts: Loadable<Standouts<StandoutWorkItem>> } | { kind: 'risks'; standouts: Loadable<Standouts<StandoutRisk>> });

/** What could move the total most: the work items with the widest estimates, or the risks that cost the most on average (015 FR-013 to FR-015) */
export function StandoutList(props: StandoutListProps) {
  const { projectId, unit } = props;

  return props.kind === 'workItems' ? (
    <List
      title="Work items"
      note={<StandoutWorkItemsNote unit={unit} standouts={loaded(props.standouts)} />}
      advice="These estimates are very wide. Split the work items, or ask the client about them."
      standouts={props.standouts}
      renderEntry={({ id, name, place, gap, expected, shareOfProject }) => (
        <>
          <EntryName projectId={projectId} to="workItems" hash={id && `item-${id}`}>
            {name}
          </EntryName>
          <span className={styles.Place}>{place}</span>
          <Facts
            facts={[
              ['Gap', `${sumIn(unit, gap)} ${unitNames[unit]}, ${ofProject(shareOfProject)}`],
              ['Expected', effortWithUnit(unit, expected)],
            ]}
          />
        </>
      )}
    />
  ) : (
    <List
      title="Risks"
      note={<StandoutRisksNote projectId={projectId} unit={unit} standouts={loaded(props.standouts)} />}
      standouts={props.standouts}
      renderEntry={({ id, text, rating, impact, expected, shareOfProject }) => (
        <>
          <EntryName projectId={projectId} to="risks" hash={id && `risk-${id}`}>
            {text}
          </EntryName>
          <Facts
            badge={
              <Badge tone={levelOf(rating)}>
                {riskLevelNames[levelOf(rating)]} <span className={styles.SrOnly}>risk</span>
              </Badge>
            }
            facts={[
              ['Expected extra effort', `${effortWithUnit(unit, expected)}, ${ofProject(shareOfProject)}`],
              ['Likelihood', `${likelihoodOf(rating.likelihood).name}, ${likelihoodOf(rating.likelihood).percent} %`],
              ['Impact', `${impactOf(rating.impact).name}, ${effortWithUnit(unit, impact)}`],
            ]}
          />
        </>
      )}
    />
  );
}

/** With a space that does not break, so a line never starts with "%" */
const ofProject = (share: number) => `${expectedText(share)}\u00a0% of the project`;

const loaded = <T extends object>(loadable: Loadable<T>) => (loadable.state === 'loaded' ? loadable : undefined);

interface ListProps<T extends { key: string }> {
  title: string;
  note: ReactNode;
  /** What to do about the entries */
  advice?: string;
  standouts: Loadable<{ entries: readonly T[] }>;
  renderEntry: (entry: T) => ReactNode;
}

function List<T extends { key: string }>({ title, note, advice, standouts, renderEntry }: ListProps<T>) {
  const [isShowingAll, setShowingAll] = useState(false);
  const entries = standouts.state === 'loaded' ? standouts.entries : [];
  const shown = isShowingAll ? entries : entries.slice(0, shownFirst);

  return (
    <div className={styles.Root}>
      <div className={styles.Title}>
        <h4>{title}</h4>
        {entries.length > 0 && <span className={styles.Count}>{shown.length < entries.length ? `${shown.length} of ${entries.length}` : entries.length}</span>}
        <InfoNote label={`About the ${title.toLowerCase()} that could blow up`}>{note}</InfoNote>
      </div>
      {standouts.state === 'loading' && <LoadingState label={`Checking the ${title.toLowerCase()}…`} />}
      {standouts.state === 'failed' && (
        <InlineError message={`The ${title.toLowerCase()} could not be checked.`} onRetry={standouts.onRetry} retrying={standouts.retrying} />
      )}
      {standouts.state === 'loaded' && entries.length === 0 && <p>Nothing stands out.</p>}
      {entries.length > 0 && (
        <>
          {advice && <p>{advice}</p>}
          <ol className={styles.List}>
            {shown.map((entry) => (
              <li key={entry.key} className={styles.Entry}>
                {renderEntry(entry)}
              </li>
            ))}
          </ol>
        </>
      )}
      {entries.length > shownFirst && (
        // One button for both, so it keeps the focus
        <Button variant="secondary" size="sm" className={styles.Toggle} aria-expanded={isShowingAll} onClick={() => setShowingAll(!isShowingAll)}>
          {isShowingAll ? `Show the first ${shownFirst}` : `Show all ${entries.length}`}
        </Button>
      )}
    </div>
  );
}

/** A link to the entry in its section, or only its name while it is not stored there yet */
function EntryName({ projectId, to, hash, children }: { projectId: string; to: 'workItems' | 'risks'; hash: string | undefined; children: string }) {
  return hash ? (
    <SectionLink projectId={projectId} to={to} hash={hash} className={styles.Name}>
      {children}
    </SectionLink>
  ) : (
    <span className={styles.Name}>{children}</span>
  );
}

function Facts({ badge, facts }: { badge?: ReactNode; facts: readonly (readonly [name: string, value: string])[] }) {
  return (
    <div className={styles.Details}>
      {badge}
      <dl className={styles.Facts}>
        {facts.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt> <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
