import { useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { useQueueState } from '../changes/useQueueState';
import type { TextRowActions } from '../components/TextRow';
import { keepInSight } from '../hooks/keepInSight';
import { failureOf, statusOf, viewTexts, type TextField, type TextListRules, type TextListTypes, type TextListView } from './pendingTexts';
import type { TextDraft, TextListQueue } from './textListQueue';

/** The one open input for new entries */
interface Adding<Group> {
  key: string;
  group: Group;
}

const partSelectors = {
  handle: ['[data-part="handle"] button'],
  text: ['[data-part="text"] button', '[data-part="handle"] button'],
  // On narrow screens the moves and the details are in the row's menu
  move: ['[data-part="move"] button', '[data-part="menu"] button'],
  details: ['button[data-part="details"]', '[data-part="menu"] button'],
} as const;

type RowPart = keyof typeof partSelectors;

/** Where focus can go: a part of a row, or the action that adds to a group */
type FocusPlace<Group> = { key: string; part: RowPart } | { addTo: Group };

interface FocusRequest<Group> {
  /** The first one on screen gets the focus */
  places: readonly FocusPlace<Group>[];
  /** Wait until this row has left */
  removedKey?: string;
}

const rowSelector = (key: string) => `[data-text-row="${key}"]`;

function elementsOf(root: HTMLElement, place: FocusPlace<string | undefined>): HTMLElement[] {
  const selectors =
    'addTo' in place
      ? [`${place.addTo === undefined ? '' : `[data-group="${place.addTo}"] `}[data-part="add"]`]
      : partSelectors[place.part].map((selector) => `${rowSelector(place.key)} ${selector}`);
  return selectors.flatMap((selector) => Array.from(root.querySelectorAll<HTMLElement>(selector)));
}

/** Focuses the first element that takes it; one hidden by the width of the list does not. The list scrolls only when it is out of sight (010 research R-13) */
function focusFirst(elements: readonly HTMLElement[]) {
  const focused = elements.find((element) => {
    element.focus({ preventScroll: true });
    return document.activeElement === element;
  });
  if (focused) {
    keepInSight(focused);
  }
}

/** A second click within this time was meant for the row that just left (005 contracts/frontend.md "Repeated clicks") */
const repeatedClickTime = 300;

/** An input holds something too long. Hiding it would lose the text */
export const openTextMessage = { title: 'Finish the open text first', description: 'It cannot be stored as it is.' };

const newDraftId = 'new';
const draftIdOf = (field: string, key: string) => `${field}:${key}`;

export interface TextListPageOptions<T extends TextListTypes> {
  queue: TextListQueue<T>;
  rules: TextListRules<T>;
  storedItems: readonly T['item'][];
  /** What is typed in the open details of a row */
  detailFields: readonly T['field'][];
  /** Shows the entries of a group that may be collapsed */
  showGroup?: (group: T['group']) => void;
}

/**
 * What the pages of all lists of texts do around their queue: which details, texts and inputs are open, what is typed in them,
 * and where the focus goes. The page adds what only its entries have.
 *
 * It finds rows and actions in `listRef` by the marks of `TextRow` and by `data-part="add"`, `data-group` and `data-new-text-row`.
 */
export function useTextListPage<T extends TextListTypes>({ queue, rules, storedItems, detailFields, showGroup }: TextListPageOptions<T>) {
  type Item = T['item'];
  type Group = T['group'];
  type Field = T['field'] | TextField;
  const { grouping } = rules;
  const toast = useToast();

  const operations = useQueueState(queue, (state) => state.operations);
  const deletes = useQueueState(queue, (state) => state.deletes);
  const keysById = useQueueState(queue, (state) => state.keysById);
  const reveal = useQueueState(queue, (state) => state.reveal);
  const isProjectGone = useQueueState(queue, (state) => state.isProjectGone);

  const [adding, setAdding] = useState<Adding<Group>>();
  /** The open details, and whether each takes the focus when it appears */
  const [details, setDetails] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [focusRequest, setFocusRequest] = useState<FocusRequest<Group>>();
  /** What was on screen when a drag started. New lists wait for its end */
  const [heldView, setHeldView] = useState<TextListView<T>>();
  /** The copy whose text opens by itself */
  const [openTextKey, setOpenTextKey] = useState<string>();
  /** The rows whose text is open */
  const openTexts = useRef(new Set<string>());
  const listRef = useRef<HTMLDivElement>(null);
  const lastDelete = useRef(-Infinity);

  const currentView = useMemo(
    () => viewTexts<T>(rules, storedItems, { operations, deletes, keysById }),
    [rules, storedItems, operations, deletes, keysById],
  );
  const { items, statuses } = heldView ?? currentView;

  // The queue asks to show a row: a dragged, restored or saved one, or a copy, whose text opens
  const lastReveal = useRef(reveal?.sequence);
  useEffect(() => {
    if (!reveal || reveal.sequence === lastReveal.current) {
      return;
    }
    lastReveal.current = reveal.sequence;
    const item = currentView.items.find(({ id }) => id === reveal.key);
    if (item) {
      showGroup?.(grouping.of(item));
    }
    if (reveal.target === 'text') {
      // The input takes the focus itself. Counted as open, it stays so when the row is made anew in another group
      openTexts.current.add(reveal.key);
      setOpenTextKey(reveal.key);
      return;
    }
    setFocusRequest({ places: [{ key: reveal.key, part: 'handle' }] });
  }, [reveal, currentView.items, grouping, showGroup]);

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

  // They have the focus now. Appearing again in another group, after someone moved the entry, they must not take it from other work
  useEffect(() => {
    if ([...details.values()].includes(true)) {
      setDetails(new Map([...details.keys()].map((key) => [key, false])));
    }
  }, [details]);

  const hasDetailFailure = (key: string) => detailFields.some((field) => failureOf<T['field']>(statusOf(statuses, key), field) !== undefined);

  // Something typed in the details that could not be stored opens them again, also when they were closed meanwhile (005 FR-018)
  const failedDetailKeys = [...statuses]
    .filter(([key, status]) => !status.isGone && hasDetailFailure(key))
    .map(([key]) => key)
    .join('\n');
  useEffect(() => {
    if (failedDetailKeys !== '') {
      setDetails((current) => new Map([...failedDetailKeys.split('\n').map((key) => [key, false] as const), ...current]));
    }
  }, [failedDetailKeys]);

  const focusOn = (key: string, part: RowPart) => setFocusRequest({ places: [{ key, part }] });

  /** The rows of the same group around one that leaves, the next one first, then the action that adds to the group */
  const neighborsOf = (key: string, part: RowPart): FocusPlace<Group>[] => {
    const item = items.find(({ id }) => id === key);
    if (!item) {
      return [];
    }
    const group = grouping.of(item);
    const rows = items.filter((other) => grouping.of(other) === group && (other.id === key || !statusOf(statuses, other.id).isGone));
    const index = rows.findIndex((row) => row.id === key);
    const neighbors = [rows[index + 1], rows[index - 1]].filter((row): row is Item => row !== undefined);
    return [...neighbors.map((row) => ({ key: row.id, part })), { addTo: group }];
  };

  /** Whether an input of the group is open and holds something that is not stored */
  const isTypingIn = (group: Group) => {
    const keys = new Set(items.filter((item) => grouping.of(item) === group).map(({ id }) => id));
    return [...queue.getState().drafts.values()].some((draft) => (draft.kind === 'new' ? 'group' in draft && draft.group === group : keys.has(draft.key)));
  };

  /** Closes all open inputs. Returns `false`, with a message, when one holds something that cannot be stored: closing it would lose the text */
  const closeInputs = () => {
    if (queue.getState().drafts.size > 0) {
      toast.error(openTextMessage);
      return false;
    }
    setAdding(undefined);
    setDetails(new Map());
    return true;
  };

  const startAdding = (group: Group) => {
    if (isProjectGone) {
      return;
    }
    if (queue.getState().drafts.has(newDraftId)) {
      // The open input holds a text that is too long; it must not be replaced
      listRef.current?.querySelector<HTMLElement>('[data-new-text-row] textarea')?.focus();
      return;
    }
    showGroup?.(group);
    setAdding({ key: crypto.randomUUID(), group });
  };

  /** What the open input for new entries needs */
  const newRowProps = ({ key, group }: Adding<Group>) => ({
    onAdd: (texts: readonly string[], tooLong: readonly string[]) => void queue.add(group, [...texts, ...tooLong]),
    onDraftChange: (text: string | undefined) => queue.setDraft(newDraftId, text === undefined ? undefined : { kind: 'new', key, group, text }),
    onClose: (byKeyboard: boolean) => {
      setAdding(undefined);
      if (byKeyboard) {
        setFocusRequest({ places: [{ addTo: group }] });
      }
    },
  });

  const closeDetails = (key: string) =>
    setDetails((current) => {
      const next = new Map(current);
      next.delete(key);
      return next;
    });

  /** Keeps what is typed for a row and not stored, `undefined` once it is stored or empty */
  const setDraft = (field: Field, item: Item, text: string | undefined, baseVersion: string) => {
    queue.lastSeen.set(item.id, item);
    const draft: TextDraft<T> | undefined = text === undefined ? undefined : { kind: field, key: item.id, text, baseVersion };
    queue.setDraft(draftIdOf(field, item.id), draft);
  };

  /** What is typed for a row and not stored, with the version it is based on */
  const typedIn = (field: Field, { id, version }: Item) => {
    const draft = queue.getState().drafts.get(draftIdOf(field, id));
    return draft && { text: draft.text, version: draft.baseVersion ?? version };
  };

  /** Where focus goes when the button that was pressed disappears with its message */
  const focusField = (key: string, field: Field) => focusOn(key, field === 'text' ? 'text' : 'details');

  /** What every row can ask for. The page adds its own and makes them stable with `useStableActions` */
  const handlers: TextRowActions<Item, Field> = {
    onChangeText: (key, text, version) => queue.changeText(key, text, version),
    onTextEmpty: () => toast.error({ title: 'A text is required', description: 'The previous text is back.' }),
    onTextDraft: (item, text, version) => setDraft('text', item, text, version),
    onTextEditing: (key, editing) => {
      if (editing) {
        openTexts.current.add(key);
      } else {
        openTexts.current.delete(key);
        setOpenTextKey((current) => (current === key ? undefined : current));
      }
    },
    resumeText: (key) => {
      const item = openTexts.current.has(key) ? items.find(({ id }) => id === key) : undefined;
      return item && (typedIn('text', item) ?? { text: item.text, version: item.version });
    },
    onDetails: (key) => {
      if (!details.has(key)) {
        setDetails((current) => new Map(current).set(key, true));
      } else if (!detailFields.some((field) => queue.getState().drafts.has(draftIdOf(field, key)))) {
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

  return {
    items,
    statuses,
    /** The entries that exist, for the limit and the headings */
    count: items.filter((item) => !statusOf(statuses, item.id).isGone).length,
    isProjectGone,
    /** Around everything that can get the focus */
    listRef,
    /** While a row is dragged, the list on screen stays as it is */
    holdView: (dragging: boolean) => setHeldView(dragging ? currentView : undefined),
    adding,
    startAdding,
    newRowProps,
    isTypingIn,
    closeInputs,
    openTextKey,
    isDetailsOpen: (key: string) => !statusOf(statuses, key).isGone && (details.has(key) || hasDetailFailure(key)),
    /** For the open details of a row */
    detailsProps: (item: Item) => ({
      focusOnMount: details.get(item.id) ?? false,
      onClose: () => {
        closeDetails(item.id);
        focusOn(item.id, 'details');
      },
    }),
    setDraft,
    typedIn,
    /** Asks for the focus on the rows around one that is being deleted, once it has left */
    focusAfterLeaving: (key: string) => setFocusRequest({ places: neighborsOf(key, 'handle'), removedKey: key }),
    /** Asks for the focus on the rows around one that leaves its group */
    focusNeighbors: (key: string, part: RowPart) => setFocusRequest({ places: neighborsOf(key, part) }),
    handlers,
  };
}
