import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Link } from '@/components/ui/Link';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree } from '@/components/ui/SortableTree';
import { projectKeys, projectRisksQuery, type Risk } from '../api';
import { useQueueState } from '../changes/useQueueState';
import { EffortSummary } from '../components/EffortSummary';
import { NewRiskRow } from '../components/NewRiskRow';
import { RiskDetailsPanel } from '../components/RiskDetailsPanel';
import { RiskRow, type RiskRowActions } from '../components/RiskRow';
import { RiskRows } from '../components/RiskRows';
import { RiskReserveSummary } from '../components/RiskReserveSummary';
import { UndoDeleteMenu } from '../components/UndoDeleteMenu';
import { TotalNote } from '../estimation/notes';
import { useStableActions } from '../hooks/useStableActions';
import { riskRules } from '../risks/pendingRisks';
import { effortOfRisk, reserveOf } from '../risks/riskEffort';
import { useRiskQueue } from '../risks/risksContext';
import { reserveNote } from '../risks/riskTexts';
import { useRiskLinks } from '../risks/useRiskLinks';
import { projectSections } from '../sections';
import { draggableGroup } from '../textList/draggableGroup';
import { statusOf } from '../textList/pendingTexts';
import { useTextListPage } from '../textList/useTextListPage';
import { expectedEffortOf, useProjectEffort } from '../workItems/useProjectEffort';
import styles from './ProjectRisksPage.module.scss';

export interface ProjectRisksPageProps {
  projectId: string;
}

/** The Risks section of a project: what may happen and would cost extra effort, changed in place */
export function ProjectRisksPage({ projectId }: ProjectRisksPageProps) {
  const queryClient = useQueryClient();

  return (
    <section className={styles.Root} aria-labelledby="risks-heading">
      <div className={styles.Bar}>
        <h2 id="risks-heading" className={styles.Heading}>
          {projectSections.risks.text}
        </h2>
        <UndoMenu />
      </div>
      <SectionBoundary message="The risks could not be shown." onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.risks(projectId) })}>
        <RisksEditor key={projectId} projectId={projectId} />
      </SectionBoundary>
    </section>
  );
}

/** The deletes of this visit */
function UndoMenu() {
  const queue = useRiskQueue();
  const deletes = useQueueState(queue, (state) => state.deletes);
  const entries = deletes
    .filter((entry) => entry.state !== 'unresolved')
    .map(({ id, title, state }) => ({ id, title, restoring: state === 'restoring' }))
    .reverse();
  return <UndoDeleteMenu entries={entries} onUndo={(id) => queue.undoDelete(id)} />;
}

const listId = 'risks';
const listLabel = projectSections.risks.text;
const detailFields = ['impactMh', 'responseNote', 'description'] as const;

function RisksEditor({ projectId }: ProjectRisksPageProps) {
  const queue = useRiskQueue();
  // The route loader fetched them, so this never suspends on the first render
  const { data: storedItems } = useSuspenseQuery(projectRisksQuery(projectId));

  const list = useTextListPage({ queue, rules: riskRules, storedItems, detailFields });
  const { items, statuses, isProjectGone, adding } = list;
  const links = useRiskLinks(projectId, items);

  const projectEffort = useProjectEffort(projectId);
  const expectedEffort = expectedEffortOf(projectEffort);
  // Rows of risks that someone else deleted only hold typed text
  const present = useMemo(() => items.filter((risk) => !statusOf(statuses, risk.id).isGone), [items, statuses]);

  const groups = useMemo(() => [draggableGroup({ id: listId, label: listLabel }, items, statuses)], [items, statuses]);
  const actions = useStableActions<RiskRowActions>(list.handlers);

  const addButton = (
    <Button size="sm" variant="secondary" iconStart={<Plus />} data-part="add" onClick={() => list.startAdding(undefined)}>
      Add risk
    </Button>
  );

  const renderRow = (risk: Risk) => {
    const key = risk.id;
    const status = statusOf(statuses, key);
    const isOpen = list.isDetailsOpen(key);
    return (
      <RiskRow
        key={key}
        risk={risk}
        projectId={projectId}
        effort={effortOfRisk(risk, expectedEffort).expected}
        workItem={links.targetOf('workItem', risk.workItemId)}
        boundary={links.targetOf('boundary', risk.boundaryId)}
        status={status}
        actions={actions}
        textOpen={list.openTextKey === key}
        detailsOpen={isOpen}
      >
        {isOpen && (
          <RiskDetailsPanel
            risk={risk}
            projectId={projectId}
            expectedEffort={expectedEffort}
            workItems={links.workItems}
            boundaries={links.boundaries}
            status={status}
            actions={actions}
            {...list.detailsProps(risk)}
            onRate={(rating) => queue.rate(key, rating)}
            onSetImpactMh={(impactMh, version) => queue.setImpactMh(key, impactMh, version)}
            onRespond={(response) => queue.respond(key, response)}
            onNoteResponse={(note, version) => queue.noteResponse(key, note, version)}
            onLinkWorkItem={(workItemId) => queue.linkWorkItem(key, workItemId)}
            onLinkBoundary={(boundaryId) => queue.linkBoundary(key, boundaryId)}
            onDescribe={(text, version) => queue.describe(key, text, version)}
            onDraftChange={(field, text, version) => list.setDraft(field, risk, text, version)}
          />
        )}
      </RiskRow>
    );
  };

  return (
    <>
      {isProjectGone && (
        <div role="alert" className={styles.Gone}>
          <p>This project no longer exists, or you are no longer a member. Nothing more can be saved here.</p>
          <Link href="/" render={<RouterLink to="/" />}>
            Go to your projects
          </Link>
        </div>
      )}
      {present.length > 0 && (
        <div className={styles.Summary}>
          {projectEffort.state === 'loaded' && projectEffort.total.leafCount > 0 && (
            <EffortSummary
              {...projectEffort.total}
              kind="project"
              name="the project"
              confidence={projectEffort.settings.rangeConfidence}
              note={<TotalNote of="project" projectId={projectId} settings={projectEffort.settings} />}
            />
          )}
          <RiskReserveSummary
            reserve={projectEffort.state === 'loaded' ? { state: 'loaded', ...reserveOf(present, expectedEffort ?? null) } : projectEffort}
            note={reserveNote(projectId)}
          />
        </div>
      )}
      <div ref={list.listRef}>
        <div className={styles.Intro}>
          <p>What may happen during the project and would cost extra effort.</p>
          {(items.length > 0 || adding) && addButton}
        </div>
        {items.length === 0 && !adding && (
          <EmptyState title="No risks yet" level={3} action={addButton}>
            A risk is something that may or may not happen. Ask yourself: the project went badly, so what was the reason?
          </EmptyState>
        )}
        <RiskRows groups={groups} disabled={isProjectGone} onDraggingChange={list.holdView} onMove={({ id, afterId }) => queue.move(id, undefined, afterId)}>
          <SortableTree.Group
            id={listId}
            label={listLabel}
            heading={null}
            footer={
              adding && (
                <div data-new-text-row="">
                  <NewRiskRow key={adding.key} count={list.count} {...list.newRowProps(adding)} />
                </div>
              )
            }
          >
            {items.length > 0 && items.map(renderRow)}
          </SortableTree.Group>
        </RiskRows>
      </div>
    </>
  );
}
