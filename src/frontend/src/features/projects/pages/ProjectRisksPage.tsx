import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree } from '@/components/ui/SortableTree';
import { projectKeys, projectRisksQuery, type Risk } from '../api';
import { presentRows } from '../changes/presentRows';
import { useQueueState } from '../changes/useQueueState';
import { AssignSeveralArea, AssignSeveralButton } from '../components/AssignSeveral';
import { EffortSummary } from '../components/EffortSummary';
import { ModulePicker } from '../components/ModulePicker';
import { NewRiskRow } from '../components/NewRiskRow';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { RiskDetailsPanel } from '../components/RiskDetailsPanel';
import { RiskRow, type RiskRowActions } from '../components/RiskRow';
import { RiskRows } from '../components/RiskRows';
import { RiskReserveSummary } from '../components/RiskReserveSummary';
import { UndoDeleteMenu } from '../components/UndoDeleteMenu';
import { VariantSwitch } from '../components/VariantSwitch';
import { TotalNote } from '../estimation/notes';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useRevealFromHash } from '../hooks/useRevealFromHash';
import { useStableActions } from '../hooks/useStableActions';
import { riskRules } from '../risks/pendingRisks';
import { effortOfRisk, reserveOf } from '../risks/riskEffort';
import { useRiskQueue } from '../risks/risksContext';
import { reserveNote } from '../risks/riskTexts';
import { useRiskLinks } from '../risks/useRiskLinks';
import { projectSections } from '../sections';
import { draggableGroup } from '../textList/draggableGroup';
import { statusOf } from '../textList/pendingTexts';
import { shortText } from '../textList/shortText';
import { useTextListPage } from '../textList/useTextListPage';
import { moduleOfRisk, modulesOfWorkItems } from '../variants/entryModules';
import { useAssigning } from '../variants/useAssigning';
import { useChosenVariant, type ChosenVariant } from '../variants/useChosenVariant';
import { withItemKeys } from '../variants/useProjectLists';
import { contentOf } from '../variants/variantContent';
import { expectedEffortOf, useProjectEffort } from '../workItems/useProjectEffort';
import { useWorkItemsView } from '../workItems/useWorkItemsView';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import styles from './ProjectRisksPage.module.scss';

export interface ProjectRisksPageProps {
  projectId: string;
}

/** The Risks section of a project: what may happen and would cost extra effort, changed in place */
export function ProjectRisksPage({ projectId }: ProjectRisksPageProps) {
  const queryClient = useQueryClient();
  const headingRef = useFocusHeading();
  const { chosen, switchProps } = useChosenVariant(projectId);

  return (
    <section className={styles.Root} aria-labelledby="risks-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="risks-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.risks.text}
        </h2>
        <UndoMenu />
      </div>
      {switchProps && <VariantSwitch {...switchProps} />}
      <SectionBoundary message="The risks could not be shown." onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.risks(projectId) })}>
        <RisksEditor key={projectId} projectId={projectId} chosen={chosen} />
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

function RisksEditor({ projectId, chosen }: ProjectRisksPageProps & { chosen: ChosenVariant }) {
  const queue = useRiskQueue();
  // The route loader fetched them, so this never suspends on the first render
  const { data: storedItems } = useSuspenseQuery(projectRisksQuery(projectId));

  const list = useTextListPage({ queue, rules: riskRules, storedItems, detailFields });
  const { items, statuses, isProjectGone, adding } = list;
  const links = useRiskLinks(projectId, items);
  useRevealFromHash('risk-', queue);

  const { variant } = chosen;
  const projectEffort = useProjectEffort(projectId, chosen);
  const expectedEffort = expectedEffortOf(projectEffort);
  // Rows of risks that someone else deleted only hold typed text
  const present = useMemo(() => presentRows({ items, statuses }), [items, statuses]);
  const workItemQueue = useWorkItemQueue();
  const { view: workItemsView } = useWorkItemsView(projectId);
  const workItems = useMemo(() => workItemsView && presentRows(workItemsView), [workItemsView]);
  // Which ones the variant has follows from their work items. Until those are there, no risk is dimmed and there is no reserve
  const counted = useMemo(
    () =>
      variant && workItems
        ? contentOf(variant.moduleIds, { workItems, risks: withItemKeys(present, workItemQueue), boundaries: [] }).risks
        : present,
    [variant, workItems, present, workItemQueue],
  );
  const countedKeys = useMemo(() => new Set(counted.map(({ id }) => id)), [counted]);

  // The module of a linked risk follows from its work item, so there are none until the work items are known
  const itemNames = useMemo(() => new Map(workItems?.map(({ id, name }) => [id, name])), [workItems]);
  const modulesByRisk = useMemo(() => {
    const ofWorkItems = workItems && modulesOfWorkItems(workItems);
    return ofWorkItems && new Map(withItemKeys(items, workItemQueue).map((risk) => [risk.id, moduleOfRisk(risk, ofWorkItems)]));
  }, [items, workItems, workItemQueue]);
  const ownModuleIds = useMemo(() => storedItems.map(({ moduleId }) => moduleId), [storedItems]);
  const { hasModules, rowModuleOf, openPicker, pickerProps, several } = useAssigning({
    projectId,
    queue,
    entryOf: (key) => {
      const risk = items.find(({ id }) => id === key);
      return risk && { name: shortText(risk.text), module: modulesByRisk?.get(key) };
    },
    nameOfWorkItem: (key) => itemNames.get(key),
    ownModuleIds,
    ready: modulesByRisk !== undefined,
    canAssign: list.count > 0 && !isProjectGone,
    onStartSeveral: list.closeInputs,
  });

  const groups = useMemo(() => [draggableGroup({ id: listId, label: listLabel }, items, statuses)], [items, statuses]);
  const actions = useStableActions<RiskRowActions>({ ...list.handlers, onModule: openPicker, onAssign: several.press });

  const addButton = (
    <Button size="sm" variant="secondary" iconStart={<Plus />} data-part="add" onClick={() => list.startAdding(undefined)}>
      Add risk
    </Button>
  );

  const renderRow = (risk: Risk) => {
    const key = risk.id;
    const status = statusOf(statuses, key);
    const isOpen = !several.active && list.isDetailsOpen(key);
    return (
      <RiskRow
        key={key}
        risk={risk}
        projectId={projectId}
        effort={effortOfRisk(risk, expectedEffort).expected}
        workItem={links.targetOf('workItem', risk.workItemId)}
        boundary={links.targetOf('boundary', risk.boundaryId)}
        module={hasModules ? rowModuleOf(modulesByRisk?.get(key)) : undefined}
        assigning={several.active}
        status={status}
        actions={actions}
        textOpen={list.openTextKey === key}
        detailsOpen={isOpen}
        outsideOf={variant && !status.isGone && !countedKeys.has(key) ? variant.name : undefined}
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
      {isProjectGone && <ProjectGoneNotice />}
      {/* While the variant is not known, the switch says why there are no totals */}
      {present.length > 0 && variant !== undefined && (
        <div className={styles.Summary}>
          {projectEffort.state === 'loaded' && projectEffort.total.leafCount > 0 && (
            <EffortSummary
              {...projectEffort.total}
              kind="project"
              name="the project"
              confidence={projectEffort.settings.rangeConfidence}
              variantName={variant?.name}
              note={<TotalNote of="project" variantName={variant?.name} projectId={projectId} settings={projectEffort.settings} />}
            />
          )}
          <RiskReserveSummary
            reserve={projectEffort.state === 'loaded' ? { state: 'loaded', ...reserveOf(counted, expectedEffort ?? null) } : projectEffort}
            variantName={variant?.name}
            note={reserveNote(projectId)}
          />
        </div>
      )}
      <div ref={list.listRef}>
        <div className={styles.Intro}>
          <p>What may happen during the project and would cost extra effort.</p>
          {(items.length > 0 || adding) && !several.active && (
            <div className={styles.Actions}>
              {several.canStart && <AssignSeveralButton {...several.buttonProps} />}
              {addButton}
            </div>
          )}
        </div>
        {items.length === 0 && !adding && (
          <EmptyState title="No risks yet" level={3} action={addButton}>
            A risk is something that may or may not happen. Ask yourself: the project went badly, so what was the reason?
          </EmptyState>
        )}
        <AssignSeveralArea {...several}>
          <RiskRows modules={hasModules} groups={groups} disabled={isProjectGone} onDraggingChange={list.holdView} onMove={({ id, afterId }) => queue.move(id, undefined, afterId)}>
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
        </AssignSeveralArea>
        {hasModules && <ModulePicker {...pickerProps} />}
      </div>
    </>
  );
}
