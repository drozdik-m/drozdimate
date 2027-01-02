import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useCallback, useDeferredValue, useEffect, useMemo } from 'react';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree } from '@/components/ui/SortableTree';
import { useToast } from '@/components/ui/Toast';
import { projectBoundariesQuery, projectDocumentsQuery, projectKeys, type Boundary, type BoundaryType } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import { rowsForDragging } from '../boundaries/boundaryRows';
import { hasUnknownSource, sourcesIn } from '../boundaries/boundarySources';
import { assumptionsHash, boundaryTypes } from '../boundaries/boundaryTypes';
import { boundaryRules } from '../boundaries/pendingBoundaries';
import { useCollapsedIds } from '../changes/useCollapsedIds';
import { useQueueState } from '../changes/useQueueState';
import { AssignSeveralArea, AssignSeveralButton } from '../components/AssignSeveral';
import { BoundaryDetailsPanel, type SourceDocuments } from '../components/BoundaryDetailsPanel';
import { BoundaryGroupHeading } from '../components/BoundaryGroupHeading';
import { BoundaryGroups } from '../components/BoundaryGroups';
import { BoundaryRow, type BoundaryRowActions } from '../components/BoundaryRow';
import { LeftOutModules } from '../components/LeftOutModules';
import { ModulePicker } from '../components/ModulePicker';
import { NewBoundaryRow } from '../components/NewBoundaryRow';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { UndoDeleteMenu } from '../components/UndoDeleteMenu';
import { VariantSwitch } from '../components/VariantSwitch';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useIdFromHash, useRevealFromHash } from '../hooks/useRevealFromHash';
import { useStableActions } from '../hooks/useStableActions';
import { projectSections } from '../sections';
import { statusOf } from '../textList/pendingTexts';
import { shortText } from '../textList/shortText';
import { openTextMessage, useTextListPage } from '../textList/useTextListPage';
import { moduleOfBoundary } from '../variants/entryModules';
import { useAssigning } from '../variants/useAssigning';
import { useChosenVariant, type ChosenVariant } from '../variants/useChosenVariant';
import { useLeftOutModules } from '../variants/useLeftOutModules';
import { contentOf } from '../variants/variantContent';
import styles from './ProjectBoundariesPage.module.scss';

export interface ProjectBoundariesPageProps {
  projectId: string;
}

/** The Boundaries section of a project: constraints, assumptions and exclusions, changed in place */
export function ProjectBoundariesPage({ projectId }: ProjectBoundariesPageProps) {
  const queryClient = useQueryClient();
  const headingRef = useFocusHeading();
  const { chosen, switchProps } = useChosenVariant(projectId);

  return (
    <section className={styles.Root} aria-labelledby="boundaries-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="boundaries-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.boundaries.text}
        </h2>
        <UndoMenu />
      </div>
      {switchProps && (
        <VariantSwitch
          {...switchProps}
          effect="The modules it leaves out are listed below the exclusions."
          failedMessage="The variants could not be loaded."
        />
      )}
      <SectionBoundary
        message="The boundaries could not be shown."
        onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.boundaries(projectId) })}
      >
        <BoundariesEditor key={projectId} projectId={projectId} chosen={chosen} />
      </SectionBoundary>
    </section>
  );
}

/** The deletes of this visit */
function UndoMenu() {
  const queue = useBoundaryQueue();
  const deletes = useQueueState(queue, (state) => state.deletes);
  const entries = deletes
    .filter((entry) => entry.state !== 'unresolved')
    .map(({ id, title, state }) => ({ id, title, restoring: state === 'restoring' }))
    .reverse();
  return <UndoDeleteMenu entries={entries} onUndo={(id) => queue.undoDelete(id)} />;
}

const detailFields = ['description'] as const;

function BoundariesEditor({ projectId, chosen: { variant } }: ProjectBoundariesPageProps & { chosen: ChosenVariant }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queue = useBoundaryQueue();
  // The route loader fetched them, so this never suspends on the first render
  const { data: storedItems } = useSuspenseQuery(projectBoundariesQuery(projectId));
  // Only for the names and the choice of sources, so nothing waits for them
  const documents = useQuery(projectDocumentsQuery(projectId));

  const { collapsedIds, toggle, expand } = useCollapsedIds('boundaries', projectId);
  const showGroup = useCallback((type: BoundaryType) => expand([type]), [expand]);
  const list = useTextListPage({ queue, rules: boundaryRules, storedItems, detailFields, showGroup });
  const { items, statuses, isProjectGone, adding, listRef } = list;
  useRevealFromHash('boundary-', queue);

  // The address can name the assumptions, as a to-do of the Summary does. A group is no entry of the queue, so the page opens it itself
  const namesAssumptions = useIdFromHash(assumptionsHash) === '';
  useEffect(() => {
    if (namesAssumptions) {
      showGroup('assumption');
      listRef.current?.querySelector<HTMLElement>('[data-group="assumption"] [data-part="toggle"]')?.focus();
    }
  }, [namesAssumptions, showGroup, listRef]);

  // The heading of a group answers at once; its rows, which may be hundreds, follow in a render that does not block (SC-003)
  const shownCollapsedIds = useDeferredValue(collapsedIds);
  const groups = useMemo(() => rowsForDragging(items, statuses, shownCollapsedIds), [items, statuses, shownCollapsedIds]);

  const documentItems = documents.data?.items;
  const sourceOf = useMemo(() => sourcesIn(documentItems), [documentItems]);
  const sourceDocuments: SourceDocuments = documentItems
    ? { state: 'loaded', items: documentItems }
    : documents.isError
      ? { state: 'failed', onRetry: () => void documents.refetch(), retrying: documents.isFetching }
      : { state: 'loading' };

  // Someone else added or deleted a document: the two lists were loaded at different moments. Once, because this may not help
  const isSourceUnknown = documentItems !== undefined && hasUnknownSource(storedItems, documentItems);
  useEffect(() => {
    if (isSourceUnknown) {
      void queryClient.invalidateQueries({ queryKey: projectKeys.documentList(projectId) });
      void queryClient.invalidateQueries({ queryKey: projectKeys.boundaries(projectId) });
    }
  }, [isSourceUnknown, queryClient, projectId]);

  const toggleGroup = (type: BoundaryType) => {
    if (list.isTypingIn(type) && !collapsedIds.has(type)) {
      toast.error(openTextMessage);
      return;
    }
    toggle(type);
  };

  // Nothing is outside while the variant is not known
  const insideKeys = useMemo(
    () => variant && new Set(contentOf(variant.moduleIds, { workItems: [], risks: [], boundaries: items }).boundaries.map(({ id }) => id)),
    [variant, items],
  );
  const leftOutModules = useLeftOutModules(projectId, variant);

  const ownModuleIds = useMemo(() => storedItems.map(({ moduleId }) => moduleId), [storedItems]);
  const { hasModules, rowModuleOf, openPicker, pickerProps, several } = useAssigning({
    projectId,
    queue,
    entryOf: (key) => {
      const boundary = items.find(({ id }) => id === key);
      return boundary && { name: shortText(boundary.text), module: moduleOfBoundary(boundary) };
    },
    // A boundary follows nothing
    nameOfWorkItem: () => undefined,
    ownModuleIds,
    canAssign: list.count > 0 && !isProjectGone,
    onStartSeveral: list.closeInputs,
  });

  const actions = useStableActions<BoundaryRowActions>({
    ...list.handlers,
    onModule: openPicker,
    onAssign: several.press,
    onChangeType: (key, type) => {
      if (!isProjectGone) {
        list.focusNeighbors(key, 'move');
        queue.changeType(key, type);
      }
    },
  });

  const renderRow = (boundary: Boundary) => {
    const key = boundary.id;
    const status = statusOf(statuses, key);
    const isOpen = !several.active && list.isDetailsOpen(key);
    return (
      <BoundaryRow
        key={key}
        boundary={boundary}
        projectId={projectId}
        source={sourceOf(boundary.sourceDocumentId)}
        module={hasModules ? rowModuleOf(moduleOfBoundary(boundary)) : undefined}
        assigning={several.active}
        status={status}
        actions={actions}
        textOpen={list.openTextKey === key}
        detailsOpen={isOpen}
        outsideOf={variant && !status.isGone && !insideKeys?.has(key) ? variant.name : undefined}
      >
        {isOpen && (
          <BoundaryDetailsPanel
            boundary={boundary}
            projectId={projectId}
            documents={sourceDocuments}
            failure={status.descriptionFailure}
            actions={actions}
            {...list.detailsProps(boundary)}
            resume={list.typedIn('description', boundary)}
            onSourceChange={(documentId) => queue.setSource(key, documentId)}
            onStore={(text, version) => queue.describe(key, text, version)}
            onDraftChange={(text, version) => list.setDraft('description', boundary, text, version)}
          />
        )}
      </BoundaryRow>
    );
  };

  return (
    <>
      {isProjectGone && <ProjectGoneNotice />}
      {several.canStart && (
        <div className={styles.ListActions}>
          <AssignSeveralButton {...several.buttonProps} />
        </div>
      )}
      <AssignSeveralArea {...several}>
        <div ref={listRef}>
          <BoundaryGroups
            modules={hasModules}
            groups={groups}
            disabled={isProjectGone}
            onDraggingChange={list.holdView}
            onMove={({ id, groupId, afterId }) => {
              const target = boundaryTypes.find(({ type }) => type === groupId);
              if (target) {
                queue.move(id, target.type, afterId);
              }
            }}
          >
            {boundaryTypes.map(({ type, heading }) => {
              const ofType = items.filter((item) => item.type === type);
              const isShown = ofType.length > 0 && !shownCollapsedIds.has(type);
              return (
                <SortableTree.Group
                  key={type}
                  id={type}
                  label={heading}
                  heading={
                    <div data-group={type}>
                      <BoundaryGroupHeading
                        type={type}
                        count={ofType.filter((item) => !statusOf(statuses, item.id).isGone).length}
                        collapsed={collapsedIds.has(type)}
                        onToggle={() => toggleGroup(type)}
                        onAdd={() => {
                          several.leave();
                          list.startAdding(type);
                        }}
                      />
                    </div>
                  }
                  footer={
                    adding?.group === type && (
                      <div data-new-text-row="">
                        <NewBoundaryRow key={adding.key} type={type} count={list.count} {...list.newRowProps(adding)} />
                      </div>
                    )
                  }
                >
                  {isShown && ofType.map(renderRow)}
                </SortableTree.Group>
              );
            })}
          </BoundaryGroups>
        </div>
      </AssignSeveralArea>
      {variant && leftOutModules && leftOutModules.length > 0 && <LeftOutModules projectId={projectId} variantName={variant.name} modules={leftOutModules} />}
      {hasModules && <ModulePicker {...pickerProps} />}
    </>
  );
}
