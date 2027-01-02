import { http, HttpResponse } from 'msw/http';
import { toEstimate, type WorkItem } from '@/features/projects/api';
import { modulesOfWorkItems } from '@/features/projects/variants/entryModules';
import {
  addWorkItem,
  assignWorkItem,
  editWorkItem,
  moveWorkItem,
  previousSiblingsOf,
  removeWorkItem,
  restoreModules,
  restoreWorkItem,
  subtreeOf,
} from '@/features/projects/workItems/workItemTree';
import type { components } from '@/lib/api/schema';
import { problem } from './msw';
import type { LinkedRisks } from './risksServer';

type Schemas = components['schemas'];

/** The changes of the API */
export type WorkItemAction = 'add' | 'rename' | 'describe' | 'estimate' | 'move' | 'assign' | 'restoreModules' | 'duplicate' | 'remove' | 'restore';

/** One received request */
export interface SentWorkItemRequest {
  action: WorkItemAction;
  key: string | null;
  itemId?: string;
  body?: unknown;
}

/**
 * How the next request of an action goes wrong:
 * - `offline`: it never arrives
 * - `lost`: it is stored, but the answer is lost
 * - a response: it is refused with it
 */
type Fault = 'offline' | 'lost' | { status: number; code?: string };

let nextId = 1;
const createId = () => `0193f0e0-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;

/** A stored item with fresh ids */
export function workItem(name: string, areaId: string, parentWorkItemId: string | null = null, description = ''): WorkItem {
  const id = createId();
  return {
    id,
    areaId,
    parentWorkItemId,
    name,
    description,
    version: `${id}-v1`,
    estimate: null,
    estimateVersion: `${id}-e1`,
    moduleId: null,
    moduleVersion: `${id}-m1`,
  };
}

/**
 * The work items of one project as the server holds them, with its idempotency keys, versions and new ids after an undo.
 * `moduleIds` tells which modules the project has; every one by default.
 */
export function workItemsServer(initial: readonly WorkItem[] = [], risks?: LinkedRisks, moduleIds?: () => readonly string[]) {
  const state = {
    items: [...initial] as readonly WorkItem[],
    sent: [] as SentWorkItemRequest[],
    reads: 0,
    /** Answers `GET` with this status when set, as for a deleted project */
    readStatus: undefined as number | undefined,
  };
  const faults: { action: WorkItemAction; fault: Fault }[] = [];
  const answers = new Map<string, unknown>();
  let gate: Promise<void> | undefined;

  const toModel = (item: WorkItem): Schemas['ProjectWorkItemModel'] => ({
    ...item,
    position: previousSiblingsOf(state.items, item.id).length + 1,
    isBranch: state.items.some((other) => other.parentWorkItemId === item.id),
  });
  const find = (id: string) => state.items.find((item) => item.id === id);
  const hasModule = (id: string) => moduleIds?.().includes(id) ?? true;

  /** Stores a list with other own modules, gives each changed one a new version and lists the changes */
  function storeModules(next: readonly WorkItem[]): Schemas['WorkItemModuleChangeModel'][] {
    const before = new Map(state.items.map((item) => [item.id, item]));
    const changes: Schemas['WorkItemModuleChangeModel'][] = [];
    state.items = next.map((item) => {
      const previousModuleId = before.get(item.id)?.moduleId ?? null;
      if (previousModuleId === item.moduleId) {
        return item;
      }
      const moduleVersion = `${item.id}-${createId()}`;
      changes.push({ workItemId: item.id, moduleId: item.moduleId, previousModuleId, moduleVersion });
      return { ...item, moduleVersion };
    });
    return changes;
  }

  /** Stores the change and builds the answer, or refuses it */
  function change(action: WorkItemAction, itemId: string, body: unknown): Response | object {
    const item = find(itemId);
    if (action !== 'add' && action !== 'restore' && !item) {
      return problem(404);
    }
    switch (action) {
      case 'add': {
        const { areaId, parentWorkItemId, name } = body as Schemas['AddWorkItemRequest'];
        const added = workItem(name.trim(), areaId, parentWorkItemId);
        const next = addWorkItem(state.items, added);
        if (next === state.items) {
          return problem(404);
        }
        state.items = next;
        return toModel(added);
      }
      case 'rename':
      case 'describe': {
        const { version, ...values } = body as { version: string; name?: string; description?: string };
        if (item?.version !== version) {
          return problem(409, { code: 'WorkItemChanged' });
        }
        state.items = editWorkItem(state.items, itemId, { ...values, version: `${itemId}-${createId()}` });
        break;
      }
      case 'estimate': {
        const { version, estimate: model } = body as Schemas['EstimateWorkItemRequest'];
        const estimate = toEstimate(model);
        // The page checks the numbers itself, so refused ones are a mistake of the page
        const numbers = estimate ? [estimate.optimistic, estimate.mostLikely, estimate.pessimistic] : [];
        if (numbers.some((number, index) => !(number >= (numbers[index - 1] ?? 0) && number <= 1000))) {
          return problem(400, { code: 'ManHoursOutOfRange' });
        }
        if (state.items.some((other) => other.parentWorkItemId === itemId)) {
          return problem(400, { code: 'WorkItemIsBranch' });
        }
        if (item?.estimateVersion !== version) {
          return problem(409, { code: 'WorkItemEstimateChanged' });
        }
        state.items = editWorkItem(state.items, itemId, { estimate, estimateVersion: `${itemId}-${createId()}` });
        break;
      }
      case 'move': {
        const { afterItemId, ...place } = body as Schemas['MoveWorkItemRequest'];
        const next = moveWorkItem(state.items, itemId, place, afterItemId);
        if (next === state.items) {
          return problem(409, { code: 'WorkItemMoveTargetChanged' });
        }
        const moduleChanges = storeModules(next);
        return { item: toModel(find(itemId) as WorkItem), moduleChanges };
      }
      case 'assign':
      case 'restoreModules': {
        const { moduleId, version, below = [] } = body as Schemas['AssignModuleRequest'] & Partial<Schemas['RestoreWorkItemModulesRequest']>;
        if (action === 'assign' && moduleId !== null && !hasModule(moduleId)) {
          return problem(400, { code: 'ModuleNotFound' });
        }
        if (item?.moduleVersion !== version) {
          return problem(409, { code: 'EntryModuleChanged' });
        }
        if (modulesOfWorkItems(state.items).get(itemId)?.from) {
          return problem(409, { code: 'WorkItemFollowsModule' });
        }
        if (action === 'assign') {
          return { changes: storeModules(assignWorkItem(state.items, itemId, moduleId)) };
        }
        const inside = new Set(subtreeOf(state.items, itemId).map(({ id }) => id));
        const former = below
          .filter((entry) => inside.has(entry.workItemId) && find(entry.workItemId)?.moduleVersion === entry.version && hasModule(entry.moduleId))
          .map((entry) => ({ id: entry.workItemId, moduleId: entry.moduleId }));
        return { changes: storeModules(restoreModules(state.items, [{ id: itemId, moduleId: moduleId && hasModule(moduleId) ? moduleId : null }, ...former])) };
      }
      case 'duplicate': {
        const originals = subtreeOf(state.items, itemId);
        const ids = new Map(originals.map((original) => [original.id, createId()]));
        const copies = originals.map((original) => ({
          ...original,
          id: ids.get(original.id) ?? '',
          parentWorkItemId: original.id === itemId ? original.parentWorkItemId : (ids.get(original.parentWorkItemId ?? '') ?? null),
          version: createId(),
          estimateVersion: createId(),
          moduleVersion: createId(),
        }));
        const at = state.items.findIndex((other) => other.id === itemId) + 1;
        state.items = [...state.items.slice(0, at), ...copies, ...state.items.slice(at)];
        return { items: copies.map(toModel) };
      }
      case 'remove': {
        const items = subtreeOf(state.items, itemId);
        const copy: Schemas['DeletedWorkItemsModel'] = {
          areaId: items[0].areaId,
          parentWorkItemId: items[0].parentWorkItemId,
          previousSiblingIds: previousSiblingsOf(state.items, itemId),
          items: items.map(({ id, parentWorkItemId, name, description, estimate, moduleId }) => ({ id, parentWorkItemId, name, description, estimate, moduleId })),
          riskLinks: items.flatMap(({ id }) => (risks?.unlink('workItemId', id) ?? []).map((riskId) => ({ riskId, workItemId: id }))),
        };
        state.items = removeWorkItem(state.items, itemId);
        return copy;
      }
      case 'restore': {
        const { areaId, parentWorkItemId, previousSiblingIds, items, riskLinks } = body as Schemas['RestoreWorkItemsRequest'];
        const ids = new Map(items.map((deleted) => [deleted.id, createId()]));
        const restored = items.map((deleted, index) => ({
          ...deleted,
          areaId,
          id: ids.get(deleted.id) ?? '',
          parentWorkItemId: index === 0 ? parentWorkItemId : (ids.get(deleted.parentWorkItemId ?? '') ?? null),
          version: createId(),
          estimate: toEstimate(deleted.estimate),
          estimateVersion: createId(),
          moduleId: deleted.moduleId && hasModule(deleted.moduleId) ? deleted.moduleId : null,
          moduleVersion: createId(),
        }));
        state.items = restoreWorkItem(state.items, restored, previousSiblingIds, 8);
        riskLinks.forEach(({ riskId, workItemId }) => risks?.relink('workItemId', riskId, ids.get(workItemId) ?? ''));
        const stored = subtreeOf(state.items, restored[0].id);
        return {
          items: stored.map(toModel),
          ids: [...ids].map(([oldId, newId]) => ({ oldId, newId })),
          atTopLevel: stored[0].parentWorkItemId !== parentWorkItemId,
          moduleRemoved: items.some(({ moduleId }) => moduleId !== null && !hasModule(moduleId)),
        };
      }
    }
    return toModel(find(itemId) as WorkItem);
  }

  const handle =
    (action: WorkItemAction) =>
    async ({ params, request }: { params: Record<string, unknown>; request: Request }) => {
      const text = await request.text();
      const body: unknown = text === '' ? undefined : JSON.parse(text);
      const key = request.headers.get('Idempotency-Key');
      const itemId = params.itemId === undefined ? '' : String(params.itemId);
      state.sent.push({ action, key, ...(itemId && { itemId }), ...(body !== undefined && { body }) });
      await gate;

      const at = faults.findIndex((entry) => entry.action === action);
      const fault = at < 0 ? undefined : faults.splice(at, 1)[0].fault;
      if (fault === 'offline') {
        return HttpResponse.error();
      }
      if (typeof fault === 'object') {
        return problem(fault.status, { code: fault.code });
      }
      if (key === null) {
        return problem(400, { code: 'IdempotencyKeyRequired' });
      }

      // A repeat gets the answer of the first try; other content under the same key is a mistake of the page
      const fingerprint = JSON.stringify([action, itemId, body]);
      const known = answers.get(key) as { fingerprint: string; answer: object } | undefined;
      if (known && known.fingerprint !== fingerprint) {
        return problem(400, { code: 'IdempotencyKeyReused' });
      }
      const answer = known?.answer ?? change(action, itemId, body);
      if (answer instanceof Response) {
        return answer;
      }
      answers.set(key, { fingerprint, answer });
      return fault === 'lost' ? HttpResponse.error() : HttpResponse.json(answer);
    };

  const root = '*/api/projects/:projectId/work-items';
  const handlers = [
    http.get(root, () => {
      state.reads++;
      return state.readStatus ? problem(state.readStatus) : HttpResponse.json({ items: state.items.map(toModel) });
    }),
    http.post(`${root}/restore`, handle('restore')),
    http.post(`${root}/:itemId/duplicate`, handle('duplicate')),
    http.post(root, handle('add')),
    http.put(`${root}/:itemId/name`, handle('rename')),
    http.put(`${root}/:itemId/description`, handle('describe')),
    http.put(`${root}/:itemId/estimate`, handle('estimate')),
    http.put(`${root}/:itemId/place`, handle('move')),
    http.put(`${root}/:itemId/module`, handle('assign')),
    http.put(`${root}/:itemId/module/restore`, handle('restoreModules')),
    http.delete(`${root}/:itemId`, handle('remove')),
  ];

  return {
    state,
    handlers,
    find,
    byName: (name: string) => state.items.find((item) => item.name === name),
    /** What another member does meanwhile */
    byOther: {
      assign: (name: string, moduleId: string | null) => {
        const id = state.items.find((item) => item.name === name)?.id ?? '';
        storeModules(assignWorkItem(state.items, id, moduleId));
      },
    },
    /** The module was deleted */
    forgetModule: (moduleId: string) => {
      storeModules(state.items.map((item) => (item.moduleId === moduleId ? { ...item, moduleId: null } : item)));
    },
    /** Makes the next requests of an action go wrong, one fault each */
    fail: (action: WorkItemAction, ...next: Fault[]) => faults.push(...next.map((fault) => ({ action, fault }))),
    /** Holds every change until the returned function is called */
    hold: () => {
      let release = () => {};
      gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      return () => {
        gate = undefined;
        release();
      };
    },
  };
}
