import { http, HttpResponse } from 'msw/http';
import { toRiskContent, type Risk } from '@/features/projects/api';
import { riskRules } from '@/features/projects/risks/pendingRisks';
import { addItems, duplicateItem, editItem, insertItem, moveItem, previousOf, removeItem } from '@/features/projects/textList/textList';
import type { components } from '@/lib/api/schema';
import { problem } from './msw';

type Schemas = components['schemas'];

/** The path below a risk of every change that replaces one of its values */
const valuePaths = {
  text: 'text',
  describe: 'description',
  rate: 'rating',
  impact: 'impact-mh',
  respond: 'response',
  note: 'response-note',
  linkWorkItem: 'work-item',
  linkBoundary: 'boundary',
} as const;

/** The changes of the API */
export type RiskAction = keyof typeof valuePaths | 'add' | 'move' | 'assign' | 'duplicate' | 'remove' | 'restore';

/** One received request */
export interface SentRiskRequest {
  action: RiskAction;
  key: string | null;
  riskId?: string;
  body?: unknown;
}

/**
 * How the next request of an action goes wrong:
 * - `offline`: it never arrives
 * - `lost`: it is stored, but the answer is lost
 * - a response: it is refused with it
 */
type Fault = 'offline' | 'lost' | { status: number; code?: string };

const maxRisks = 500;
const textMaxLength = 500;
const { grouping } = riskRules;

let nextId = 1;
const createId = () => `0193f0e9-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;

/** A stored risk with fresh ids */
export function risk(text: string, values: Partial<Risk> = {}): Risk {
  const id = createId();
  return { ...riskRules.create(id, text, undefined, []), version: `${id}-v1`, moduleVersion: `${id}-m1`, ...values };
}

type LinkProperty = 'workItemId' | 'boundaryId';

/** What the servers of work items and boundaries do with the risks linked to an entry */
export type LinkedRisks = Pick<ReturnType<typeof risksServer>, 'unlink' | 'relink'>;

export interface RisksServerOptions {
  /** The entries risks can be linked to; every one by default */
  workItemIds?: () => readonly string[];
  boundaryIds?: () => readonly string[];
  /** The modules of the project; every one by default */
  moduleIds?: () => readonly string[];
  /** Whether a work item has or follows a module, which its risks then follow; none by default */
  hasModule?: (workItemId: string) => boolean;
}

/** The risks of one project as the server holds them, with its refusals, idempotency keys, versions and new ids after an undo */
export function risksServer(initial: readonly Risk[] = [], { workItemIds, boundaryIds, moduleIds, hasModule }: RisksServerOptions = {}) {
  const state = {
    items: [...initial] as readonly Risk[],
    sent: [] as SentRiskRequest[],
    reads: 0,
    /** Answers `GET` with this status when set, as for a deleted project */
    readStatus: undefined as number | undefined,
  };
  const faults: { action: RiskAction; fault: Fault }[] = [];
  const answers = new Map<string, { fingerprint: string; answer: object }>();
  let gate: Promise<void> | undefined;

  const toModel = (item: Risk): Schemas['ProjectRiskModel'] => ({ ...item, position: state.items.findIndex(({ id }) => id === item.id) + 1 });
  const find = (id: string) => state.items.find((item) => item.id === id);
  const isMissing = (id: string | null | undefined, ids: (() => readonly string[]) | undefined) => !!id && ids !== undefined && !ids().includes(id);

  /** Stores the change and builds the answer, or refuses it */
  function change(action: RiskAction, id: string, body: unknown): Response | object {
    if (action === 'add') {
      const { texts } = body as Schemas['AddProjectRisksRequest'];
      if (texts.some((text) => text.trim() === '' || text.trim().length > textMaxLength)) {
        // The page checks the texts itself, so a refused one is a mistake of the page
        return problem(400, { code: 'RiskTextTooLong' });
      }
      if (state.items.length + texts.length > maxRisks) {
        return problem(400, { code: 'RiskLimitReached' });
      }
      const added = texts.map((text) => risk(text.trim()));
      state.items = addItems(state.items, added);
      return { items: added.map(toModel) };
    }
    if (action === 'restore') {
      const { previousRiskIds, ...values } = body as Schemas['RestoreProjectRiskRequest'];
      if (state.items.length >= maxRisks) {
        return problem(400, { code: 'RiskLimitReached' });
      }
      const workItemRemoved = isMissing(values.workItemId, workItemIds);
      const boundaryRemoved = isMissing(values.boundaryId, boundaryIds);
      const moduleRemoved = isMissing(values.moduleId, moduleIds);
      const restored = risk(values.text, {
        ...(values as Partial<Risk>),
        ...(workItemRemoved && { workItemId: null }),
        ...(boundaryRemoved && { boundaryId: null }),
        ...(moduleRemoved && { moduleId: null }),
      });
      state.items = insertItem(state.items, restored, previousRiskIds, grouping);
      return { risk: toModel(restored), workItemRemoved, boundaryRemoved, moduleRemoved };
    }

    const item = find(id);
    if (!item) {
      return problem(404);
    }
    switch (action) {
      case 'move': {
        const { afterRiskId } = body as Schemas['MoveProjectRiskRequest'];
        if (afterRiskId !== null && (afterRiskId === id || !find(afterRiskId))) {
          return problem(409, { code: 'RiskMoveTargetChanged' });
        }
        state.items = moveItem(state.items, id, undefined, afterRiskId === null ? [] : [afterRiskId], grouping);
        break;
      }
      case 'assign': {
        const { moduleId, version } = body as Schemas['AssignModuleRequest'];
        if (item.moduleVersion !== version) {
          return problem(409, { code: 'EntryModuleChanged' });
        }
        if (item.workItemId !== null && hasModule?.(item.workItemId)) {
          return problem(409, { code: 'RiskFollowsWorkItem' });
        }
        if (isMissing(moduleId, moduleIds)) {
          return problem(400, { code: 'ModuleNotFound' });
        }
        state.items = editItem(state.items, id, { moduleId, moduleVersion: `${id}-${createId()}` });
        break;
      }
      case 'duplicate': {
        if (state.items.length >= maxRisks) {
          return problem(400, { code: 'RiskLimitReached' });
        }
        const copyId = createId();
        state.items = editItem(duplicateItem(state.items, id, copyId, grouping), copyId, { version: `${copyId}-v1`, moduleVersion: `${copyId}-m1` });
        return toModel(find(copyId) as Risk);
      }
      case 'remove': {
        const copy: Schemas['DeletedProjectRiskModel'] = { ...toRiskContent(toModel(item)), previousRiskIds: previousOf(state.items, id, grouping) };
        state.items = removeItem(state.items, id);
        return copy;
      }
      // The changes of one value
      default: {
        const { version, note, ...rest } = body as { version: string; note?: string } & Partial<Risk>;
        const values: Partial<Risk> = note === undefined ? rest : { responseNote: note };
        if (isMissing(values.workItemId, workItemIds)) {
          return problem(400, { code: 'RiskWorkItemNotFound' });
        }
        if (isMissing(values.boundaryId, boundaryIds)) {
          return problem(400, { code: 'RiskBoundaryNotFound' });
        }
        if (item.version !== version) {
          return problem(409, { code: 'RiskChanged' });
        }
        state.items = editItem(state.items, id, { ...values, version: `${id}-${createId()}` });
      }
    }
    return toModel(find(id) as Risk);
  }

  const handle =
    (action: RiskAction) =>
    async ({ params, request }: { params: Record<string, unknown>; request: Request }) => {
      const content = await request.text();
      const body: unknown = content === '' ? undefined : JSON.parse(content);
      const key = request.headers.get('Idempotency-Key');
      const riskId = params.riskId === undefined ? '' : String(params.riskId);
      state.sent.push({ action, key, ...(riskId && { riskId }), ...(body !== undefined && { body }) });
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
      const fingerprint = JSON.stringify([action, riskId, body]);
      const known = answers.get(key);
      if (known && known.fingerprint !== fingerprint) {
        return problem(400, { code: 'IdempotencyKeyReused' });
      }
      const answer = known?.answer ?? change(action, riskId, body);
      if (answer instanceof Response) {
        return answer;
      }
      answers.set(key, { fingerprint, answer });
      return fault === 'lost' ? HttpResponse.error() : HttpResponse.json(answer);
    };

  const root = '*/api/projects/:projectId/risks';
  const handlers = [
    http.get(root, () => {
      state.reads++;
      return state.readStatus ? problem(state.readStatus) : HttpResponse.json({ items: state.items.map(toModel) });
    }),
    http.post(`${root}/restore`, handle('restore')),
    http.post(root, handle('add')),
    ...Object.entries(valuePaths).map(([action, path]) => http.put(`${root}/:riskId/${path}`, handle(action as RiskAction))),
    http.put(`${root}/:riskId/place`, handle('move')),
    http.put(`${root}/:riskId/module`, handle('assign')),
    http.post(`${root}/:riskId/duplicate`, handle('duplicate')),
    http.delete(`${root}/:riskId`, handle('remove')),
  ];

  const byText = (text: string) => {
    const found = state.items.find((item) => item.text === text);
    if (!found) {
      throw new Error(`There is no risk "${text}".`);
    }
    return found;
  };

  return {
    state,
    handlers,
    find,
    byText,
    texts: () => state.items.map((item) => item.text),
    /** An entry was deleted: removes the links to it and tells which risks had them */
    unlink: (property: LinkProperty, entryId: string): string[] => {
      const linked = state.items.filter((item) => item[property] === entryId).map(({ id }) => id);
      state.items = state.items.map((item) => (item[property] === entryId ? { ...item, [property]: null } : item));
      return linked;
    },
    /** The delete was undone: links the risk again, unless it is gone or has another link */
    relink: (property: LinkProperty, riskId: string, entryId: string) => {
      state.items = state.items.map((item) => (item.id === riskId && item[property] === null ? { ...item, [property]: entryId } : item));
    },
    /** The module was deleted */
    forgetModule: (moduleId: string) => {
      state.items = state.items.map((item) => (item.moduleId === moduleId ? { ...item, moduleId: null, moduleVersion: createId() } : item));
    },
    actions: () => state.sent.map(({ action }) => action),
    /** Makes the next requests of an action go wrong, one fault each */
    fail: (action: RiskAction, ...next: Fault[]) => faults.push(...next.map((fault) => ({ action, fault }))),
    /** What another member does meanwhile */
    byOther: {
      edit: (text: string, values: Partial<Omit<Risk, 'id'>>) => {
        const { id } = byText(text);
        state.items = editItem(state.items, id, { ...values, version: `${id}-${createId()}` });
      },
      assign: (text: string, moduleId: string | null) => {
        const { id } = byText(text);
        state.items = editItem(state.items, id, { moduleId, moduleVersion: `${id}-${createId()}` });
      },
      remove: (text: string) => {
        state.items = removeItem(state.items, byText(text).id);
      },
    },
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
