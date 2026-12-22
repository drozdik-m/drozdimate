import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ButtonLink } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Link } from '@/components/ui/Link';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree, type SortableTreeGroup } from '@/components/ui/SortableTree';
import { useToast } from '@/components/ui/Toast';
import { projectAreasQuery, projectKeys, projectWorkItemsQuery, type WorkItem } from '../api';
import { NewWorkItemRow } from '../components/NewWorkItemRow';
import { WorkItemAreaHeading } from '../components/WorkItemAreaHeading';
import { WorkItemDescriptionPanel } from '../components/WorkItemDescriptionPanel';
import { WorkItemRow, type WorkItemRowActions } from '../components/WorkItemRow';
import { WorkItemTree } from '../components/WorkItemTree';
import { WorkItemUndoMenu } from '../components/WorkItemUndoMenu';
import { maxWorkItemLevels } from '../limits';
import { statusOf, type PendingView } from '../workItems/pendingWorkItems';
import { useCollapsedWorkItems } from '../workItems/useCollapsedWorkItems';
import { rowsToExpand, viewWorkItems } from '../workItems/workItemQueue';
import { useWorkItemQueue, useWorkItemQueueState } from '../workItems/workItemsContext';
import { flattenWorkItems, rowsOfArea, subtreeOf, type WorkItemPlace, type WorkItemTreeRow } from '../workItems/workItemTree';
import styles from './ProjectWorkItemsPage.module.scss';

export interface ProjectWorkItemsPageProps {
  projectId: string;
}

/** The Work items section of a project: the tree of every area, changed in place */
export function ProjectWorkItemsPage({ projectId }: ProjectWorkItemsPageProps) {
  const queryClient = useQueryClient();
  const retry = () => {
    void queryClient.resetQueries({ queryKey: projectKeys.areas(projectId) });
    void queryClient.resetQueries({ queryKey: projectKeys.workItems(projectId) });
  };

  return (
    <section className={styles.Root} aria-labelledby="work-items-heading">
      <div className={styles.Bar}>
        <h2 id="work-items-heading" className={styles.Heading}>
          Work items
        </h2>
        <UndoMenu projectId={projectId} />
      </div>
      <SectionBoundary message="The work items could not be shown." onRetry={retry}>
        <WorkItemsEditor key={projectId} projectId={projectId} />
      </SectionBoundary>
    </section>
  );
}

/** The deletes of this visit. Hidden while there are no areas, so nothing that could be deleted either */
function UndoMenu({ projectId }: ProjectWorkItemsPageProps) {
  const queue = useWorkItemQueue();
  const deletes = useWorkItemQueueState(queue, (state) => state.deletes);
  // Only reads what the section below has loaded
  const { data: areas } = useQuery({ ...projectAreasQuery(projectId), enabled: false });
  if (!areas || (areas.items.length === 0 && deletes.length === 0)) {
    return null;
  }

  const entries = deletes
    .filter((entry) => entry.state !== 'unresolved')
    .map((entry) => ({
      id: entry.id,
      title: entry.title,
      restoring: entry.state === 'restoring',
      unavailable: areas.items.some((area) => area.id === entry.place.areaId) ? undefined : 'Its area no longer exists.',
    }))
    .reverse();
  return <WorkItemUndoMenu entries={entries} onUndo={(id) => queue.undoDelete(id)} />;
}

/** The one open input for new items */
interface Adding {
  /** Its row, and the text's key while it is not stored */
  key: string;
  place: WorkItemPlace;
}

/** Where focus can go */
type FocusPlace = { key: string; part: 'handle' | 'name' | 'describe' } | { addToArea: string };

interface FocusRequest {
  /** The first one on screen gets the focus */
  places: readonly FocusPlace[];
  /** Wait until this row has left */
  removedKey?: string;
}

const partSelectors = {
  handle: ['[data-part="handle"] button'],
  name: ['[data-part="name"] button', '[data-part="handle"] button'],
  // On narrow screens the action is in the row's menu
  describe: ['button[data-part="describe"]', '[data-part="menu"] button'],
} as const;

const rowSelector = (key: string) => `[data-work-item="${key}"]`;

function elementsOf(root: HTMLElement, place: FocusPlace): HTMLElement[] {
  const selectors =
    'addToArea' in place
      ? [`[data-area="${place.addToArea}"] [data-part="add"]`]
      : partSelectors[place.part].map((selector) => `${rowSelector(place.key)} ${selector}`);
  return selectors.flatMap((selector) => Array.from(root.querySelectorAll<HTMLElement>(selector)));
}

/** Focuses the first element that takes it; one hidden by the width of the list does not */
function focusFirst(elements: readonly HTMLElement[]) {
  elements.find((element) => {
    element.focus();
    return document.activeElement === element;
  });
}

/** A second click within this time was meant for the row that just left (contracts/frontend.md "Repeated clicks") */
const repeatedClickTime = 300;

const newDraftId = 'new';
const nameDraftId = (key: string) => `name:${key}`;
const descriptionDraftId = (key: string) => `description:${key}`;

function WorkItemsEditor({ projectId }: ProjectWorkItemsPageProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queue = useWorkItemQueue();
  // The route loader fetched both, so these never suspend on the first render
  const { data: areas } = useSuspenseQuery(projectAreasQuery(projectId));
  const { data: storedItems } = useSuspenseQuery(projectWorkItemsQuery(projectId));

  const operations = useWorkItemQueueState(queue, (state) => state.operations);
  const deletes = useWorkItemQueueState(queue, (state) => state.deletes);
  const keysById = useWorkItemQueueState(queue, (state) => state.keysById);
  const reveal = useWorkItemQueueState(queue, (state) => state.reveal);
  const isProjectGone = useWorkItemQueueState(queue, (state) => state.isProjectGone);

  const { collapsedIds, toggle, expand } = useCollapsedWorkItems(projectId);
  const [adding, setAdding] = useState<Adding>();
  /** The copy whose name opens by itself */
  const [openNameKey, setOpenNameKey] = useState<string>();
  /** The open descriptions, and whether each was opened by the person */
  const [describing, setDescribing] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [focusRequest, setFocusRequest] = useState<FocusRequest>();
  /** What was on screen when a drag started. New lists wait for its end */
  const [heldView, setHeldView] = useState<PendingView>();
  const listRef = useRef<HTMLDivElement>(null);
  const lastDelete = useRef(-Infinity);

  const currentView = useMemo(
    () => viewWorkItems(storedItems, { operations, deletes, keysById }),
    [storedItems, operations, deletes, keysById],
  );
  const { items, statuses } = heldView ?? currentView;

  // Storage remembers the server's ids, so it still fits after a reload; rows are known by their keys
  const collapsedKeys = useMemo(() => new Set([...collapsedIds].map((id) => keysById.get(id) ?? id)), [collapsedIds, keysById]);
  // The heading of an area answers at once; its rows, which may be hundreds, follow in a render that does not block (SC-004)
  const shownCollapsedKeys = useDeferredValue(collapsedKeys);
  const rowsByArea = useMemo(() => flattenWorkItems(items, collapsedKeys), [items, collapsedKeys]);
  const areaIds = useMemo(() => new Set(areas.items.map((area) => area.id)), [areas.items]);

  const expandKeys = useCallback((keys: readonly string[]) => expand(keys.flatMap((key) => [key, queue.idOf(key) ?? key])), [expand, queue]);

  // Someone else added or deleted an area: the two lists were loaded at different moments
  const isAreaUnknown = storedItems.some((item) => !areaIds.has(item.areaId));
  useEffect(() => {
    if (isAreaUnknown) {
      void queryClient.invalidateQueries({ queryKey: projectKeys.areas(projectId) });
      void queryClient.invalidateQueries({ queryKey: projectKeys.workItems(projectId) });
    }
  }, [isAreaUnknown, queryClient, projectId]);

  // The queue asks to show a row: a moved, restored or copied one
  const lastReveal = useRef(reveal?.sequence);
  useEffect(() => {
    if (!reveal || reveal.sequence === lastReveal.current) {
      return;
    }
    lastReveal.current = reveal.sequence;
    expandKeys(rowsToExpand(currentView.items, reveal.key));
    if (reveal.target === 'name') {
      // It takes the focus itself
      setOpenNameKey(reveal.key);
    } else {
      setFocusRequest({ places: [{ key: reveal.key, part: 'handle' }] });
    }
  }, [reveal, currentView.items, expandKeys]);

  // After the rows changed: the row may appear, or leave, some renders later. So this runs after every render, and at most once per request
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const list = listRef.current;
    // After a drop, the rows of the drag may still be shown for one render. A row in its old place would take the focus and leave with it
    if (heldView) {
      return;
    }
    if (!focusRequest || !list || (focusRequest.removedKey !== undefined && list.querySelector(rowSelector(focusRequest.removedKey)))) {
      return;
    }
    const targets = focusRequest.places.flatMap((place) => elementsOf(list, place));
    if (targets.length > 0) {
      setFocusRequest(undefined);
      focusFirst(targets);
    }
  });

  // A description that could not be stored opens again with its text, also when it was closed meanwhile (FR-018)
  const failedDescriptions = [...statuses].filter(([, status]) => status.descriptionFailure && !status.isGone).map(([key]) => key);
  const failedDescriptionKeys = failedDescriptions.join('\n');
  useEffect(() => {
    if (failedDescriptionKeys !== '') {
      setDescribing((current) => new Map([...failedDescriptionKeys.split('\n').map((key) => [key, false] as const), ...current]));
    }
  }, [failedDescriptionKeys]);

  // The place of the open input is gone; the queue has turned its text into a row that is not saved
  const isPlaceThere = (place: WorkItemPlace) =>
    place.parentWorkItemId === null ? areaIds.has(place.areaId) : items.some((item) => item.id === place.parentWorkItemId);
  const openAdding = adding && isPlaceThere(adding.place) ? adding : undefined;

  /** The neighbors of a row that leaves, the next one first (FR-036) */
  const neighborsOf = (key: string): FocusPlace[] => {
    const areaId = items.find((item) => item.id === key)?.areaId ?? '';
    const { rows } = rowsOfArea(rowsByArea, areaId);
    const index = rows.findIndex((row) => row.item.id === key);
    const level = rows[index]?.level ?? 1;
    const next = rows.slice(index + 1).find((row) => row.level <= level);
    const neighbors = [next, rows[index - 1]].filter((row): row is WorkItemTreeRow => row !== undefined);
    return [...neighbors.map((row) => ({ key: row.item.id, part: 'handle' }) as const), { addToArea: areaId }];
  };

  /** Whether an open input in one of these rows holds text that cannot be stored as it is. Hiding or moving the row would lose it */
  const holdsOpenText = (isInside: (place: { key: string | null; areaId?: string }) => boolean) => {
    const isOpen = [...queue.getState().drafts.values()].some((draft) =>
      isInside(draft.kind === 'new' ? { key: draft.place?.parentWorkItemId ?? null, areaId: draft.place?.areaId } : { key: draft.key }),
    );
    if (isOpen) {
      toast.error({ title: 'Finish the open text first', description: 'It cannot be stored as it is.' });
    }
    return isOpen;
  };

  const holdsTextIn = (key: string) => {
    const keys = new Set(subtreeOf(items, key).map((item) => item.id));
    return holdsOpenText((place) => place.key !== null && keys.has(place.key));
  };

  const toggleBranch = (key: string) => {
    if (collapsedKeys.has(key)) {
      expandKeys([key]);
    } else if (!holdsTextIn(key)) {
      toggle(queue.idOf(key) ?? key);
    }
  };

  const toggleArea = (areaId: string) => {
    const keys = new Set(items.filter((item) => item.areaId === areaId).map((item) => item.id));
    if (collapsedKeys.has(areaId) || !holdsOpenText((place) => place.areaId === areaId || (place.key !== null && keys.has(place.key)))) {
      toggle(areaId);
    }
  };

  const startAdding = (place: WorkItemPlace) => {
    if (isProjectGone) {
      return;
    }
    if (queue.getState().drafts.has(newDraftId)) {
      // The open input holds a name that is too long; it must not be replaced
      listRef.current?.querySelector<HTMLElement>('[data-new-item] input')?.focus();
      return;
    }
    expandKeys([place.areaId, ...(place.parentWorkItemId === null ? [] : [place.parentWorkItemId])]);
    setAdding({ key: crypto.randomUUID(), place });
  };

  const closeDescription = (key: string) =>
    setDescribing((current) => {
      const next = new Map(current);
      next.delete(key);
      return next;
    });

  const setTextDraft = (kind: 'name' | 'description', item: WorkItem, text: string | undefined, baseVersion: string) => {
    queue.lastSeen.set(item.id, item);
    const id = kind === 'name' ? nameDraftId(item.id) : descriptionDraftId(item.id);
    queue.setDraft(id, text === undefined ? undefined : { kind, key: item.id, text, baseVersion });
  };

  /** Where focus goes when the button that was pressed disappears with its message */
  const focusField = (key: string, field: 'name' | 'description') =>
    setFocusRequest({ places: [{ key, part: field === 'name' ? 'name' : 'describe' }] });

  const handlers: WorkItemRowActions = {
    onToggle: toggleBranch,
    onRename: (key, name, version) => queue.rename(key, name, version),
    onNameEmpty: () => toast.error({ title: 'A name is required', description: 'The previous name is back.' }),
    onNameDraft: (item, text, version) => setTextDraft('name', item, text, version),
    onNameEditing: (key, editing) => {
      if (!editing) {
        setOpenNameKey((current) => (current === key ? undefined : current));
      }
    },
    onAddChild: (key) => {
      const parent = items.find((item) => item.id === key);
      if (parent) {
        startAdding({ areaId: parent.areaId, parentWorkItemId: key });
      }
    },
    onDescribe: (key) => {
      if (!describing.has(key)) {
        setDescribing((current) => new Map(current).set(key, true));
      } else if (!queue.getState().drafts.has(descriptionDraftId(key))) {
        closeDescription(key);
      }
    },
    onDuplicate: (key) => {
      if (!isProjectGone) {
        queue.duplicate(key);
      }
    },
    onDelete: (key) => {
      if (isProjectGone || performance.now() - lastDelete.current < repeatedClickTime) {
        return;
      }
      lastDelete.current = performance.now();
      setFocusRequest({ places: neighborsOf(key), removedKey: key });
      queue.remove(key);
    },
    onRetry: (key, field) => {
      queue.retry(key, field);
      focusField(key, field);
    },
    onDiscard: (key, field) => {
      const { isNew, isGone } = statusOf(statuses, key);
      if (isGone || (isNew && field === 'name')) {
        setFocusRequest({ places: neighborsOf(key), removedKey: key });
      } else {
        focusField(key, field);
      }
      queue.discard(key, field);
    },
    onLoadLatest: (key, field) => {
      queue.loadLatest(key, field).then(
        () => focusField(key, field),
        () => toast.error({ title: 'The latest version could not be loaded', description: 'Your text is still here. Try again.' }),
      );
    },
    onSaveAsNew: (key) => queue.saveAsNew(key),
  };

  // One object for every render, so a change renders only the rows it concerns (research R-11)
  const latest = useRef(handlers);
  latest.current = handlers;
  const [actions] = useState<WorkItemRowActions>(() => ({
    onToggle: (...args) => latest.current.onToggle(...args),
    onRename: (...args) => latest.current.onRename(...args),
    onNameEmpty: () => latest.current.onNameEmpty(),
    onNameDraft: (...args) => latest.current.onNameDraft(...args),
    onNameEditing: (...args) => latest.current.onNameEditing(...args),
    onAddChild: (...args) => latest.current.onAddChild(...args),
    onDescribe: (...args) => latest.current.onDescribe(...args),
    onDuplicate: (...args) => latest.current.onDuplicate(...args),
    onDelete: (...args) => latest.current.onDelete(...args),
    onRetry: (...args) => latest.current.onRetry(...args),
    onDiscard: (...args) => latest.current.onDiscard(...args),
    onLoadLatest: (...args) => latest.current.onLoadLatest(...args),
    onSaveAsNew: (...args) => latest.current.onSaveAsNew(...args),
  }));

  const groups = useMemo(
    () =>
      areas.items.map(({ id, name }): SortableTreeGroup => {
        const { rows, lastChildId } = rowsOfArea(rowsByArea, id);
        const collapsed = shownCollapsedKeys.has(id);
        return {
          id,
          label: name,
          collapsed,
          lastChildId,
          rows: collapsed
            ? []
            : rows.map((row) => {
                const { isNew, isGone } = statusOf(statuses, row.item.id);
                return {
                  id: row.item.id,
                  label: row.item.name,
                  depth: row.level,
                  hasChildren: row.isBranch,
                  collapsed: row.collapsed,
                  lastChildId: row.lastChildId,
                  height: row.height,
                  // Nothing may depend on an item that may never be stored
                  disabled: isNew || isGone,
                  childless: isNew || isGone,
                };
              }),
        };
      }),
    [areas.items, rowsByArea, shownCollapsedKeys, statuses],
  );

  const renderRow = (row: WorkItemTreeRow, areaGone = false) => {
    const { item, level } = row;
    const key = item.id;
    const status = statusOf(statuses, key);
    const isDescribing = !status.isGone && (describing.has(key) || status.descriptionFailure !== undefined);
    return (
      <WorkItemRow
        key={key}
        item={item}
        level={level}
        isBranch={row.isBranch}
        collapsed={row.collapsed}
        hiddenCount={row.hiddenCount}
        status={status}
        actions={actions}
        nameOpen={openNameKey === key}
        describing={isDescribing}
        areaGone={areaGone}
      >
        {isDescribing && (
          <WorkItemDescriptionPanel
            item={item}
            level={level}
            failure={status.descriptionFailure}
            actions={actions}
            focusOnMount={describing.get(key) ?? false}
            onStore={(text, version) => queue.describe(key, text, version)}
            onDraftChange={(text, version) => setTextDraft('description', item, text, version)}
            onClose={() => {
              closeDescription(key);
              setFocusRequest({ places: [{ key, part: 'describe' }] });
            }}
          />
        )}
      </WorkItemRow>
    );
  };

  const renderNewRow = ({ key, place }: Adding, parent: WorkItemTreeRow | undefined, areaName: string) => (
    // The same key while items are added above it, so the input keeps its focus
    <li key={`new-${key}`} data-new-item="">
      <NewWorkItemRow
        level={(parent?.level ?? 0) + 1}
        placeName={parent?.item.name ?? areaName}
        onAdd={(name) => queue.add(place, name)}
        onDraftChange={(text) => queue.setDraft(newDraftId, text === undefined ? undefined : { kind: 'new', key, place, text })}
        onClose={(byKeyboard) => {
          setAdding(undefined);
          if (byKeyboard) {
            setFocusRequest({
              places: [...(parent ? [{ key: parent.item.id, part: 'handle' } as const] : []), { addToArea: place.areaId }],
            });
          }
        }}
      />
    </li>
  );

  const renderRows = (areaId: string, areaName: string): ReactNode => {
    const rows = shownCollapsedKeys.has(areaId) ? [] : rowsOfArea(rowsByArea, areaId).rows;
    const added = openAdding?.place.areaId === areaId ? openAdding : undefined;
    if (rows.length === 0 && !added) {
      return undefined;
    }

    // After the last row of the parent's subtree; after all rows on the top level
    const parentIndex = rows.findIndex((row) => row.item.id === added?.place.parentWorkItemId);
    const parent = rows[parentIndex];
    const end = parent ? rows.findIndex((row, index) => index > parentIndex && row.level <= parent.level) : -1;
    const at = end < 0 ? rows.length : end;
    return [
      ...rows.slice(0, at).map((row) => renderRow(row)),
      added && renderNewRow(added, parent, areaName),
      ...rows.slice(at).map((row) => renderRow(row)),
    ];
  };

  // Text of items whose area is gone too. It stays for copying until it is discarded
  const lostRows = [...rowsByArea].filter(([areaId]) => !areaIds.has(areaId)).flatMap(([, { rows }]) => rows.filter((row) => statusOf(statuses, row.item.id).isGone));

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
      <div ref={listRef}>
        {lostRows.length > 0 && (
          <WorkItemTree groups={lostGroups} maxDepth={1} disabled onMove={() => undefined}>
            <SortableTree.Group
              id="lost"
              label="Texts from deleted areas"
              heading={<h3 className={styles.LostHeading}>From an area that no longer exists</h3>}
            >
              {lostRows.map((row) => renderRow(row, true))}
            </SortableTree.Group>
          </WorkItemTree>
        )}
        {areas.items.length === 0 ? (
          <EmptyState
            title="Add areas first"
            level={3}
            action={
              <ButtonLink
                href={`/projects/${projectId}/areas`}
                render={<RouterLink to="/projects/$projectId/areas" params={{ projectId }} />}
              >
                Go to Areas
              </ButtonLink>
            }
          >
            Every work item belongs to an area, and this project has none yet.
          </EmptyState>
        ) : (
          <WorkItemTree
            groups={groups}
            maxDepth={maxWorkItemLevels}
            disabled={isProjectGone}
            onExpand={(key) => expandKeys([key])}
            onDraggingChange={(dragging) => setHeldView(dragging ? currentView : undefined)}
            onMove={({ id, groupId, parentId, afterId }) => {
              if (!holdsTextIn(id)) {
                queue.move(id, { areaId: groupId, parentWorkItemId: parentId }, afterId);
              }
            }}
          >
            {areas.items.map(({ id, name }) => (
              <SortableTree.Group
                key={id}
                id={id}
                label={`Work items of ${name}`}
                heading={
                  <div data-area={id}>
                    <WorkItemAreaHeading
                      name={name}
                      count={rowsOfArea(rowsByArea, id).count}
                      collapsed={collapsedKeys.has(id)}
                      onToggle={() => toggleArea(id)}
                      onAdd={() => startAdding({ areaId: id, parentWorkItemId: null })}
                    />
                  </div>
                }
              >
                {renderRows(id, name)}
              </SortableTree.Group>
            ))}
          </WorkItemTree>
        )}
      </div>
    </>
  );
}

const lostGroups: readonly SortableTreeGroup[] = [{ id: 'lost', label: 'Texts from deleted areas', rows: [] }];
