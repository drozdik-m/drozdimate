import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '@/components/ui/Link';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { SortableTree } from '@/components/ui/SortableTree';
import { useToast } from '@/components/ui/Toast';
import { projectBoundariesQuery, projectDocumentsQuery, projectKeys, type Boundary, type BoundaryType } from '../api';
import { useBoundaryQueue } from '../boundaries/boundariesContext';
import type { BoundaryField } from '../boundaries/boundaryMessages';
import { viewBoundaries } from '../boundaries/boundaryQueue';
import { rowsForDragging } from '../boundaries/boundaryRows';
import { hasUnknownSource, sourcesIn } from '../boundaries/boundarySources';
import { boundaryTypes } from '../boundaries/boundaryTypes';
import { statusOf, type PendingView } from '../boundaries/pendingBoundaries';
import { useCollapsedIds } from '../changes/useCollapsedIds';
import { useQueueState } from '../changes/useQueueState';
import { BoundaryDetailsPanel, type SourceDocuments } from '../components/BoundaryDetailsPanel';
import { BoundaryGroupHeading } from '../components/BoundaryGroupHeading';
import { BoundaryGroups } from '../components/BoundaryGroups';
import { BoundaryRow, type BoundaryRowActions } from '../components/BoundaryRow';
import { NewBoundaryRow } from '../components/NewBoundaryRow';
import { UndoDeleteMenu } from '../components/UndoDeleteMenu';
import { projectSections } from '../sections';
import styles from './ProjectBoundariesPage.module.scss';

export interface ProjectBoundariesPageProps {
  projectId: string;
}

/** The Boundaries section of a project: constraints, assumptions and exclusions, changed in place */
export function ProjectBoundariesPage({ projectId }: ProjectBoundariesPageProps) {
  const queryClient = useQueryClient();

  return (
    <section className={styles.Root} aria-labelledby="boundaries-heading">
      <div className={styles.Bar}>
        <h2 id="boundaries-heading" className={styles.Heading}>
          {projectSections.boundaries.text}
        </h2>
        <UndoMenu />
      </div>
      <SectionBoundary
        message="The boundaries could not be shown."
        onRetry={() => void queryClient.resetQueries({ queryKey: projectKeys.boundaries(projectId) })}
      >
        <BoundariesEditor key={projectId} projectId={projectId} />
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

/** The one open input for new boundaries */
interface Adding {
  key: string;
  type: BoundaryType;
}

/** Where focus can go */
type FocusPlace = { key: string; part: keyof typeof partSelectors } | { addTo: BoundaryType };

interface FocusRequest {
  /** The first one on screen gets the focus */
  places: readonly FocusPlace[];
  /** Wait until this row has left */
  removedKey?: string;
}

const rowSelector = (key: string) => `[data-boundary="${key}"]`;

const partSelectors = {
  handle: ['[data-part="handle"] button'],
  text: ['[data-part="text"] button', '[data-part="handle"] button'],
  // On narrow screens the moves and the details are in the row's menu
  move: ['[data-part="move"] button', '[data-part="menu"] button'],
  details: ['button[data-part="details"]', '[data-part="menu"] button'],
} as const;

function elementsOf(root: HTMLElement, place: FocusPlace): HTMLElement[] {
  const selectors =
    'addTo' in place
      ? [`[data-group="${place.addTo}"] [data-part="add"]`]
      : partSelectors[place.part].map((selector) => `${rowSelector(place.key)} ${selector}`);
  return selectors.flatMap((selector) => Array.from(root.querySelectorAll<HTMLElement>(selector)));
}

/** Focuses the first element that takes it; one hidden by the width of the list does not. The list scrolls only when it is out of sight (research R-13) */
function focusFirst(elements: readonly HTMLElement[]) {
  const focused = elements.find((element) => {
    element.focus({ preventScroll: true });
    return document.activeElement === element;
  });
  // jsdom has no layout and no such method
  focused?.scrollIntoView?.({ block: 'nearest' });
}

/** A second click within this time was meant for the row that just left (005 contracts/frontend.md "Repeated clicks") */
const repeatedClickTime = 300;

const newDraftId = 'new';
const draftIdOf = (field: BoundaryField, key: string) => `${field}:${key}`;

function BoundariesEditor({ projectId }: ProjectBoundariesPageProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queue = useBoundaryQueue();
  // The route loader fetched them, so this never suspends on the first render
  const { data: storedItems } = useSuspenseQuery(projectBoundariesQuery(projectId));
  // Only for the names and the choice of sources, so nothing waits for them
  const documents = useQuery(projectDocumentsQuery(projectId));

  const operations = useQueueState(queue, (state) => state.operations);
  const deletes = useQueueState(queue, (state) => state.deletes);
  const keysById = useQueueState(queue, (state) => state.keysById);
  const reveal = useQueueState(queue, (state) => state.reveal);
  const isProjectGone = useQueueState(queue, (state) => state.isProjectGone);

  const { collapsedIds, toggle, expand } = useCollapsedIds('boundaries', projectId);
  const [adding, setAdding] = useState<Adding>();
  /** The open details, and whether each takes the focus when it appears */
  const [details, setDetails] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [focusRequest, setFocusRequest] = useState<FocusRequest>();
  /** What was on screen when a drag started. New lists wait for its end */
  const [heldView, setHeldView] = useState<PendingView>();
  const listRef = useRef<HTMLDivElement>(null);
  const lastDelete = useRef(-Infinity);
  /** The rows whose text is open */
  const openTexts = useRef(new Set<string>());
  /** The copy whose text opens by itself */
  const [openTextKey, setOpenTextKey] = useState<string>();

  const currentView = useMemo(
    () => viewBoundaries(storedItems, { operations, deletes, keysById }),
    [storedItems, operations, deletes, keysById],
  );
  const { items, statuses } = heldView ?? currentView;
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

  // The queue asks to show a row: a dragged, restored or saved one, or a copy, whose text opens
  const lastReveal = useRef(reveal?.sequence);
  useEffect(() => {
    if (!reveal || reveal.sequence === lastReveal.current) {
      return;
    }
    lastReveal.current = reveal.sequence;
    const boundary = currentView.items.find((item) => item.id === reveal.key);
    if (boundary) {
      expand([boundary.type]);
    }
    if (reveal.target === 'text') {
      // The input takes the focus itself. Counted as open, it stays so when the row is made anew in another group
      openTexts.current.add(reveal.key);
      setOpenTextKey(reveal.key);
      return;
    }
    setFocusRequest({ places: [{ key: reveal.key, part: 'handle' }] });
  }, [reveal, currentView.items, expand]);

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

  // They have the focus now. Appearing again in another group, after someone moved the boundary, they must not take it from other work
  useEffect(() => {
    if ([...details.values()].includes(true)) {
      setDetails(new Map([...details.keys()].map((key) => [key, false])));
    }
  }, [details]);

  // A description that could not be stored opens again with its text, also when it was closed meanwhile (005 FR-018)
  const failedDescriptionKeys = [...statuses]
    .filter(([, status]) => status.descriptionFailure && !status.isGone)
    .map(([key]) => key)
    .join('\n');
  useEffect(() => {
    if (failedDescriptionKeys !== '') {
      setDetails((current) => new Map([...failedDescriptionKeys.split('\n').map((key) => [key, false] as const), ...current]));
    }
  }, [failedDescriptionKeys]);

  /** The rows of the same group around one that leaves, the next one first, then the action that adds to the group */
  const neighborsOf = (key: string, part: 'handle' | 'move'): FocusPlace[] => {
    const type = items.find((item) => item.id === key)?.type;
    if (!type) {
      return [];
    }
    const rows = items.filter((item) => item.type === type && (item.id === key || !statusOf(statuses, item.id).isGone));
    const index = rows.findIndex((row) => row.id === key);
    const neighbors = [rows[index + 1], rows[index - 1]].filter((row): row is Boundary => row !== undefined);
    return [...neighbors.map((row) => ({ key: row.id, part })), { addTo: type }];
  };

  const toggleGroup = (type: BoundaryType) => {
    const keys = new Set(items.filter((item) => item.type === type).map((item) => item.id));
    const isOpen = [...queue.getState().drafts.values()].some((draft) => (draft.kind === 'new' ? draft.type === type : keys.has(draft.key)));
    if (isOpen && !collapsedIds.has(type)) {
      // An open input holds a text that is too long. Hiding it would lose it
      toast.error({ title: 'Finish the open text first', description: 'It cannot be stored as it is.' });
      return;
    }
    toggle(type);
  };

  const startAdding = (type: BoundaryType) => {
    if (isProjectGone) {
      return;
    }
    if (queue.getState().drafts.has(newDraftId)) {
      // The open input holds a text that is too long; it must not be replaced
      listRef.current?.querySelector<HTMLElement>('[data-new-boundary] textarea')?.focus();
      return;
    }
    expand([type]);
    setAdding({ key: crypto.randomUUID(), type });
  };

  const closeDetails = (key: string) =>
    setDetails((current) => {
      const next = new Map(current);
      next.delete(key);
      return next;
    });

  const setTextDraft = (kind: BoundaryField, boundary: Boundary, text: string | undefined, baseVersion: string) => {
    queue.lastSeen.set(boundary.id, boundary);
    queue.setDraft(draftIdOf(kind, boundary.id), text === undefined ? undefined : { kind, key: boundary.id, text, baseVersion });
  };

  /** What is typed for a row and not stored, with the version it is based on */
  const typedIn = (field: BoundaryField, { id, version }: Boundary) => {
    const draft = queue.getState().drafts.get(draftIdOf(field, id));
    return draft && { text: draft.text, version: draft.baseVersion ?? version };
  };

  /** Where focus goes when the button that was pressed disappears with its message */
  const focusField = (key: string, field: BoundaryField) => setFocusRequest({ places: [{ key, part: field === 'text' ? 'text' : 'details' }] });

  const handlers: BoundaryRowActions = {
    onChangeText: (key, text, version) => queue.changeText(key, text, version),
    onTextEmpty: () => toast.error({ title: 'A text is required', description: 'The previous text is back.' }),
    onTextDraft: (boundary, text, version) => setTextDraft('text', boundary, text, version),
    onTextEditing: (key, editing) => {
      if (editing) {
        openTexts.current.add(key);
      } else {
        openTexts.current.delete(key);
        setOpenTextKey((current) => (current === key ? undefined : current));
      }
    },
    resumeText: (key) => {
      const boundary = openTexts.current.has(key) ? items.find((item) => item.id === key) : undefined;
      return boundary && (typedIn('text', boundary) ?? { text: boundary.text, version: boundary.version });
    },
    onChangeType: (key, type) => {
      if (!isProjectGone) {
        setFocusRequest({ places: neighborsOf(key, 'move') });
        queue.changeType(key, type);
      }
    },
    onDetails: (key) => {
      if (!details.has(key)) {
        setDetails((current) => new Map(current).set(key, true));
      } else if (!queue.getState().drafts.has(draftIdOf('description', key))) {
        closeDetails(key);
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
      openTexts.current.delete(key);
      setFocusRequest({ places: neighborsOf(key, 'handle'), removedKey: key });
      queue.remove(key);
    },
    onRetry: (key, field) => {
      queue.retry(key, field);
      focusField(key, field);
    },
    onDiscard: (key, field) => {
      const { isNew, isGone } = statusOf(statuses, key);
      if (isGone || (isNew && field === 'text')) {
        setFocusRequest({ places: neighborsOf(key, 'handle'), removedKey: key });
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

  // One object for every render, so a change renders only the rows it concerns (005 research R-11)
  const latest = useRef(handlers);
  latest.current = handlers;
  const [actions] = useState<BoundaryRowActions>(() => ({
    onChangeText: (...args) => latest.current.onChangeText(...args),
    onTextEmpty: () => latest.current.onTextEmpty(),
    onTextDraft: (...args) => latest.current.onTextDraft(...args),
    onTextEditing: (...args) => latest.current.onTextEditing(...args),
    resumeText: (...args) => latest.current.resumeText(...args),
    onChangeType: (...args) => latest.current.onChangeType(...args),
    onDetails: (...args) => latest.current.onDetails(...args),
    onDuplicate: (...args) => latest.current.onDuplicate(...args),
    onDelete: (...args) => latest.current.onDelete(...args),
    onRetry: (...args) => latest.current.onRetry(...args),
    onDiscard: (...args) => latest.current.onDiscard(...args),
    onLoadLatest: (...args) => latest.current.onLoadLatest(...args),
    onSaveAsNew: (...args) => latest.current.onSaveAsNew(...args),
  }));

  const renderRow = (boundary: Boundary) => {
    const key = boundary.id;
    const status = statusOf(statuses, key);
    const isOpen = !status.isGone && (details.has(key) || status.descriptionFailure !== undefined);
    return (
      <BoundaryRow
        key={key}
        boundary={boundary}
        projectId={projectId}
        source={sourceOf(boundary.sourceDocumentId)}
        status={status}
        actions={actions}
        textOpen={openTextKey === key}
        detailsOpen={isOpen}
      >
        {isOpen && (
          <BoundaryDetailsPanel
            boundary={boundary}
            projectId={projectId}
            documents={sourceDocuments}
            failure={status.descriptionFailure}
            actions={actions}
            focusOnMount={details.get(key) ?? false}
            resume={typedIn('description', boundary)}
            onSourceChange={(documentId) => queue.setSource(key, documentId)}
            onStore={(text, version) => queue.describe(key, text, version)}
            onDraftChange={(text, version) => setTextDraft('description', boundary, text, version)}
            onClose={() => {
              closeDetails(key);
              setFocusRequest({ places: [{ key, part: 'details' }] });
            }}
          />
        )}
      </BoundaryRow>
    );
  };

  const count = items.filter((item) => !statusOf(statuses, item.id).isGone).length;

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
        <BoundaryGroups
          groups={groups}
          disabled={isProjectGone}
          onDraggingChange={(dragging) => setHeldView(dragging ? currentView : undefined)}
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
                      onAdd={() => startAdding(type)}
                    />
                  </div>
                }
                footer={
                  adding?.type === type && (
                    <div data-new-boundary="">
                      <NewBoundaryRow
                        key={adding.key}
                        type={type}
                        count={count}
                        onAdd={(texts, tooLong) => queue.add(type, [...texts, ...tooLong])}
                        onDraftChange={(text) => queue.setDraft(newDraftId, text === undefined ? undefined : { kind: 'new', key: adding.key, type, text })}
                        onClose={(byKeyboard) => {
                          setAdding(undefined);
                          if (byKeyboard) {
                            setFocusRequest({ places: [{ addTo: type }] });
                          }
                        }}
                      />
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
    </>
  );
}
