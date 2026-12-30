import { useLocation } from '@tanstack/react-router';
import { useEffect, type ReactNode } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/SegmentedControl';
import { AreaEffortTable } from '../components/AreaEffortTable';
import { BoundarySummary } from '../components/BoundarySummary';
import { FinalNumbers } from '../components/FinalNumbers';
import { InfoNote } from '../components/InfoNote';
import { NothingYet } from '../components/NothingYet';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { RiskHeatMap } from '../components/RiskHeatMap';
import { RiskRange } from '../components/RiskRange';
import { RiskReserveSummary } from '../components/RiskReserveSummary';
import { SectionLink, type SectionLinkProps } from '../components/SectionLink';
import { SettingsLink } from '../components/SettingsLink';
import { StandoutList } from '../components/StandoutList';
import { TodoList } from '../components/TodoList';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { reserveNote } from '../risks/riskTexts';
import { projectSections } from '../sections';
import { hoursPerManDay, unitNames, type EffortUnit } from '../summary/effortUnit';
import { ReservePoint, TodoNote } from '../summary/notes';
import { todosOf, type SummaryPart } from '../summary/todos';
import { useEffortUnit } from '../summary/useEffortUnit';
import { useProjectSummary } from '../summary/useProjectSummary';
import styles from './ProjectSummaryPage.module.scss';

export interface ProjectSummaryPageProps {
  projectId: string;
}

const units: readonly SegmentedControlOption<EffortUnit>[] = [
  { value: 'mh', label: unitNames.mh, description: 'man-hours' },
  { value: 'md', label: unitNames.md, description: 'man-days' },
];

/** The Summary of a project: the final numbers for the client, where they come from and what is left to do. For reading only */
export function ProjectSummaryPage({ projectId }: ProjectSummaryPageProps) {
  const headingRef = useFocusHeading();
  const [unit, setUnit] = useEffortUnit();
  useFocusOnPart();

  return (
    <section className={styles.Root} aria-labelledby="summary-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="summary-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.summary.text}
        </h2>
        <div className={styles.Unit}>
          <span className={styles.Conversion}>1 MD = {hoursPerManDay} MH</span>
          <SegmentedControl label="Unit of effort" options={units} value={unit} onValueChange={setUnit} />
        </div>
      </div>
      <SummaryParts key={projectId} projectId={projectId} unit={unit} />
    </section>
  );
}

function SummaryParts({ projectId, unit }: ProjectSummaryPageProps & { unit: EffortUnit }) {
  const { project, summary, areas, checks, isProjectGone, ...parts } = useProjectSummary(projectId);
  const { estimate, riskRange, table, workItemsThatStandOut, risksThatStandOut, risks, reserve, boundaries } = parts;

  const isNothingEstimated = estimate.state === 'loaded' && !estimate.final;

  return (
    <>
      {isProjectGone && <ProjectGoneNotice />}

      <div className={styles.Overview}>
        <div className={styles.Columns}>
          <Part title="Final numbers" projectId={projectId} from={['workItems', 'risks']}>
            <FinalNumbers
              projectId={projectId}
              unit={unit}
              estimate={estimate}
              settings={project.estimation}
              warranty={project.warranty.percent}
              hasAreas={areas && areas.items.length > 0}
            />
            {!isNothingEstimated && <RiskRange projectId={projectId} unit={unit} range={riskRange} />}
          </Part>
          <Part
            title="To do before you send it"
            note={
              <InfoNote label="About the to-dos">
                <TodoNote />
              </InfoNote>
            }
          >
            <TodoList projectId={projectId} todos={todosOf(summary, areas)} checks={checks} />
          </Part>
        </div>
      </div>

      <Part title="Estimation" id="estimation" projectId={projectId} from={['workItems']}>
        <AreaEffortTable projectId={projectId} unit={unit} table={table} warranty={project.warranty.percent} />
      </Part>

      <Part title="What could blow up" id="blow-up" projectId={projectId} from={['workItems', 'risks']}>
        <StandoutList kind="workItems" projectId={projectId} unit={unit} standouts={workItemsThatStandOut} />
        <StandoutList kind="risks" projectId={projectId} unit={unit} standouts={risksThatStandOut} />
      </Part>

      <Part title="Risks" projectId={projectId} from={['risks']} settings={<SettingsLink projectId={projectId} to="risks" />}>
        {risks.state === 'loading' && <LoadingState label="Loading the risks…" />}
        {risks.state === 'failed' && <InlineError message="The risks could not be loaded." onRetry={risks.onRetry} retrying={risks.retrying} />}
        {risks.state === 'loaded' &&
          (risks.rated.length + risks.notRatedCount === 0 ? (
            <NothingYet projectId={projectId} to="risks" link="Go to Risks">
              No risks yet. Ask yourself what could go wrong.
            </NothingYet>
          ) : (
            <>
              <RiskReserveSummary reserve={reserve} unit={unit} share={summary.reserve?.share ?? undefined} note={noteOf(projectId, unit, summary.reserve)} />
              <RiskHeatMap projectId={projectId} unit={unit} risks={risks} />
            </>
          ))}
      </Part>

      <Part title="Boundaries" projectId={projectId} from={['boundaries']}>
        <BoundarySummary projectId={projectId} boundaries={boundaries} />
      </Part>
    </>
  );
}

/** The note about the reserve, with its percentage once it is known */
function noteOf(projectId: string, unit: EffortUnit, reserve: ReturnType<typeof useProjectSummary>['summary']['reserve']) {
  const { effort = null, projectEffort = null, share = null } = reserve ?? {};
  return reserveNote(
    projectId,
    effort !== null && projectEffort !== null && share !== null ? (
      <ReservePoint unit={unit} reserve={effort} projectEffort={projectEffort} share={share} />
    ) : undefined,
  );
}

interface PartProps {
  title: string;
  /** Part of the address, for the to-dos that lead here */
  id?: SummaryPart;
  /** The (i) icon beside the heading */
  note?: ReactNode;
  children: ReactNode;
}

/** The sections the data comes from (FR-020) */
type PartSources = { projectId: string; from: readonly SectionLinkProps['to'][]; settings?: ReactNode } | { projectId?: undefined; from?: undefined; settings?: undefined };

function Part({ title, id, note, children, projectId, from, settings }: PartProps & PartSources) {
  return (
    <div className={styles.Part}>
      <div className={styles.PartBar}>
        <div className={styles.PartTitle}>
          <h3 id={id} tabIndex={id && -1} className={styles.PartHeading}>
            {title}
          </h3>
          {note}
        </div>
        {from && (
          <div className={styles.Sources}>
            {from.map((section) => (
              <SectionLink key={section} projectId={projectId} to={section} />
            ))}
            {settings}
          </div>
        )}
      </div>
      {children}
    </div>
  );
}

const parts: readonly string[] = ['estimation', 'blow-up'] satisfies SummaryPart[];

/** Gives the focus to the heading of the part that the address names */
function useFocusOnPart() {
  const hash = useLocation({ select: (location) => location.hash });

  useEffect(() => {
    if (parts.includes(hash)) {
      document.getElementById(hash)?.focus();
    }
  }, [hash]);
}
