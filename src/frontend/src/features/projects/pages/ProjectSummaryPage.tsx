import { useLocation } from '@tanstack/react-router';
import { MoveHorizontal } from 'lucide-react';
import { useEffect } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { AreaEffortTable } from '../components/AreaEffortTable';
import { BoundarySummary } from '../components/BoundarySummary';
import { CostliestRisks } from '../components/CostliestRisks';
import { EffortUnitSwitch } from '../components/EffortUnitSwitch';
import { FinalNumbers } from '../components/FinalNumbers';
import { InfoNote } from '../components/InfoNote';
import { NothingYet } from '../components/NothingYet';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { RiskFigures } from '../components/RiskFigures';
import { RiskHeatMap } from '../components/RiskHeatMap';
import { RiskRange } from '../components/RiskRange';
import { SectionLink, type SectionLinkProps } from '../components/SectionLink';
import { SettingsLink } from '../components/SettingsLink';
import { SummarySection } from '../components/SummarySection';
import { TodoList } from '../components/TodoList';
import { VariantSwitch } from '../components/VariantSwitch';
import { WidestEstimates } from '../components/WidestEstimates';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { reserveNote } from '../risks/riskTexts';
import { projectSections } from '../sections';
import type { EffortUnit } from '../summary/effortUnit';
import { ReservePoint, StandoutRisksNote, StandoutWorkItemsNote, TodoNote } from '../summary/notes';
import { todosOf, type SummaryPart } from '../summary/todos';
import { useEffortUnit } from '../summary/useEffortUnit';
import { useProjectSummary } from '../summary/useProjectSummary';
import { useLeftOutModules } from '../variants/useLeftOutModules';
import { useChosenVariant, type ChosenVariant } from '../variants/useChosenVariant';
import styles from './ProjectSummaryPage.module.scss';

export interface ProjectSummaryPageProps {
  projectId: string;
}

/** The Summary of a project: the final numbers for the client, where they come from and what is left to do. For reading only */
export function ProjectSummaryPage({ projectId }: ProjectSummaryPageProps) {
  const headingRef = useFocusHeading();
  const [unit, setUnit] = useEffortUnit();
  const { chosen, switchProps } = useChosenVariant(projectId);
  useFocusOnPart();

  return (
    <section className={styles.Root} aria-labelledby="summary-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="summary-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.summary.text}
        </h2>
        <EffortUnitSwitch unit={unit} onUnitChange={setUnit} />
      </div>
      {switchProps && <VariantSwitch {...switchProps} />}
      {/* Without the variants nothing can be said, and the switch says so. The parts would only name wrong reasons */}
      {switchProps?.choices.state !== 'failed' && <SummaryParts key={projectId} projectId={projectId} unit={unit} chosen={chosen} />}
    </section>
  );
}

function SummaryParts({ projectId, unit, chosen }: ProjectSummaryPageProps & { unit: EffortUnit; chosen: ChosenVariant }) {
  const { project, summary, areas, checks, isProjectGone, ...parts } = useProjectSummary(projectId, chosen);
  const { estimate, riskRange, table, workItemsThatStandOut, risksThatStandOut, risks, reserve, boundaries } = parts;
  const { variant } = chosen;
  const leftOutModules = useLeftOutModules(projectId, variant);

  /** The sections the data comes from (015 FR-020) */
  const linksTo = (...sections: SectionLinkProps['to'][]) => sections.map((section) => <SectionLink key={section} projectId={projectId} to={section} />);

  return (
    <>
      {isProjectGone && <ProjectGoneNotice />}

      <div className={styles.Overview}>
        <SummarySection title="Final numbers" links={linksTo('workItems', 'risks')}>
          <FinalNumbers
            projectId={projectId}
            unit={unit}
            estimate={estimate}
            settings={project.estimation}
            warranty={project.warranty.percent}
            hasAreas={areas && areas.items.length > 0}
            aside={<RiskRange projectId={projectId} unit={unit} range={riskRange} />}
          />
        </SummarySection>
        <SummarySection
          title="To do before you send it"
          id={partIds.todo}
          guidance
          note={
            <InfoNote label="About the to-dos">
              <TodoNote />
            </InfoNote>
          }
        >
          <TodoList projectId={projectId} todos={todosOf(summary, areas)} checks={checks} />
        </SummarySection>
      </div>

      <SummarySection title="Estimation" id={partIds.estimation} icon={projectSections.areas.icon} links={linksTo('workItems')}>
        <AreaEffortTable projectId={projectId} unit={unit} table={table} warranty={project.warranty.percent} />
      </SummarySection>

      <SummarySection
        title="Widest estimates"
        id={partIds.widestEstimates}
        icon={MoveHorizontal}
        guidance
        links={linksTo('workItems')}
        note={
          <InfoNote label="About Widest estimates">
            <StandoutWorkItemsNote unit={unit} standouts={summary.workItemsThatStandOut} />
          </InfoNote>
        }
      >
        <WidestEstimates projectId={projectId} unit={unit} standouts={workItemsThatStandOut} />
      </SummarySection>

      <SummarySection
        title="Risks"
        icon={projectSections.risks.icon}
        links={
          <>
            {linksTo('risks')}
            <SettingsLink projectId={projectId} to="risks" />
          </>
        }
      >
        {risks.state === 'loading' && <LoadingState label="Loading the risks…" />}
        {risks.state === 'failed' && <InlineError message="The risks could not be loaded." onRetry={risks.onRetry} retrying={risks.retrying} />}
        {risks.state === 'loaded' &&
          (risks.rated.length + risks.notRatedCount === 0 ? (
            <NothingYet projectId={projectId} to="risks" link="Go to Risks">
              No risks yet. Ask yourself what could go wrong.
            </NothingYet>
          ) : (
            <div className={styles.Risks}>
              <RiskHeatMap
                projectId={projectId}
                unit={unit}
                risks={risks}
                aside={<RiskFigures unit={unit} risks={risks} reserve={reserve} note={noteOf(projectId, unit, summary.reserve)} />}
              />
              <SummarySection
                level={4}
                title="Costliest on average"
                guidance
                note={
                  <InfoNote label="About Costliest on average">
                    <StandoutRisksNote projectId={projectId} unit={unit} standouts={summary.risksThatStandOut} />
                  </InfoNote>
                }
              >
                <CostliestRisks projectId={projectId} unit={unit} standouts={risksThatStandOut} />
              </SummarySection>
            </div>
          ))}
      </SummarySection>

      <SummarySection title="Boundaries" icon={projectSections.boundaries.icon} links={linksTo('boundaries')}>
        <BoundarySummary projectId={projectId} boundaries={boundaries} leftOut={variant && leftOutModules ? { variantName: variant.name, modules: leftOutModules } : undefined} />
      </SummarySection>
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

const partIds = { todo: 'to-do', estimation: 'estimation', widestEstimates: 'widest-estimates' } as const satisfies Record<string, SummaryPart>;
const parts: readonly string[] = Object.values(partIds);

/** Gives the focus to the heading of the part that the address names */
function useFocusOnPart() {
  const hash = useLocation({ select: (location) => location.hash });

  useEffect(() => {
    if (parts.includes(hash)) {
      document.getElementById(hash)?.focus();
    }
  }, [hash]);
}
