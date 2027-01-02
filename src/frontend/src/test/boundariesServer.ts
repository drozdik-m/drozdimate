import { http, HttpResponse } from 'msw/http';
import type { Boundary, BoundaryType } from '@/features/projects/api';
import { byType, changeBoundaryType } from '@/features/projects/boundaries/boundaryList';
import { boundaryTypes } from '@/features/projects/boundaries/boundaryTypes';
import { addItems, duplicateItem, editItem, insertItem, moveItem, previousOf, removeItem } from '@/features/projects/textList/textList';
import type { components } from '@/lib/api/schema';
import { problem } from './msw';
import type { LinkedRisks } from './risksServer';

type Schemas = components['schemas'];

/** The changes of the API */
export type BoundaryAction = 'add' | 'text' | 'describe' | 'source' | 'assign' | 'move' | 'type' | 'duplicate' | 'remove' | 'restore';

/** One received request */
export interface SentBoundaryRequest {
  action: BoundaryAction;
  key: string | null;
  boundaryId?: string;
  body?: unknown;
}

/**
 * How the next request of an action goes wrong:
 * - `offline`: it never arrives
 * - `lost`: it is stored, but the answer is lost
 * - a response: it is refused with it
 */
type Fault = 'offline' | 'lost' | { status: number; code?: string };

const maxBoundaries = 500;
const textMaxLength = 500;

let nextId = 1;
const createId = () => `0193f0e8-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;

/** A stored boundary with fresh ids */
export function boundary(type: BoundaryType, text: string, values: Partial<Boundary> = {}): Boundary {
  const id = createId();
  return { id, type, text, description: '', sourceDocumentId: null, version: `${id}-v1`, moduleId: null, moduleVersion: `${id}-m1`, ...values };
}

/**
 * The boundaries of one project as the server holds them, with its refusals, idempotency keys, versions and new ids after an undo.
 * `documentIds` tells which documents can be sources, and `moduleIds` which modules the project has; every one by default.
 */
export function boundariesServer(initial: readonly Boundary[] = [], documentIds?: () => readonly string[], risks?: LinkedRisks, moduleIds?: () => readonly string[]) {
  const state = {
    items: [...initial] as readonly Boundary[],
    sent: [] as SentBoundaryRequest[],
    reads: 0,
    /** Answers `GET` with this status when set, as for a deleted project */
    readStatus: undefined as number | undefined,
  };
  const faults: { action: BoundaryAction; fault: Fault }[] = [];
  const answers = new Map<string, { fingerprint: string; answer: object }>();
  let gate: Promise<void> | undefined;

  const toModel = (item: Boundary): Schemas['ProjectBoundaryModel'] => ({ ...item, position: previousOf(state.items, item.id, byType).length + 1 });
  const find = (id: string) => state.items.find((item) => item.id === id);
  const isDocument = (id: string) => documentIds?.().includes(id) ?? true;

  const hasModule = (id: string) => moduleIds?.().includes(id) ?? true;

  /** Stores the change and builds the answer, or refuses it */
  function change(action: BoundaryAction, id: string, body: unknown): Response | object {
    if (action === 'add') {
      const { type, texts } = body as Schemas['AddProjectBoundariesRequest'];
      if (texts.some((text) => text.trim() === '' || text.trim().length > textMaxLength)) {
        // The page checks the texts itself, so a refused one is a mistake of the page
        return problem(400, { code: 'BoundaryTextTooLong' });
      }
      if (state.items.length + texts.length > maxBoundaries) {
        return problem(400, { code: 'BoundaryLimitReached' });
      }
      const added = texts.map((text) => boundary(type, text.trim()));
      state.items = addItems(state.items, added);
      return { items: added.map(toModel) };
    }
    if (action === 'restore') {
      const { previousBoundaryIds, linkedRiskIds, ...values } = body as Schemas['RestoreProjectBoundaryRequest'];
      if (state.items.length >= maxBoundaries) {
        return problem(400, { code: 'BoundaryLimitReached' });
      }
      const sourceRemoved = values.sourceDocumentId !== null && !isDocument(values.sourceDocumentId);
      const moduleRemoved = values.moduleId !== null && !hasModule(values.moduleId);
      const restored = boundary(values.type, values.text, {
        ...values,
        ...(sourceRemoved && { sourceDocumentId: null }),
        ...(moduleRemoved && { moduleId: null }),
      });
      state.items = insertItem(state.items, restored, previousBoundaryIds, byType);
      linkedRiskIds.forEach((riskId) => risks?.relink('boundaryId', riskId, restored.id));
      return { boundary: toModel(restored), sourceRemoved, moduleRemoved };
    }

    const item = find(id);
    if (!item) {
      return problem(404);
    }
    switch (action) {
      case 'text':
      case 'describe':
      case 'source': {
        const { version, ...values } = body as { version: string } & Partial<Boundary>;
        if (values.sourceDocumentId && !isDocument(values.sourceDocumentId)) {
          return problem(400, { code: 'BoundarySourceNotFound' });
        }
        if (item.version !== version) {
          return problem(409, { code: 'BoundaryChanged' });
        }
        state.items = editItem(state.items, id, { ...values, version: `${id}-${createId()}` });
        break;
      }
      case 'assign': {
        const { moduleId, version } = body as Schemas['AssignModuleRequest'];
        if (moduleId !== null && !hasModule(moduleId)) {
          return problem(400, { code: 'ModuleNotFound' });
        }
        if (item.moduleVersion !== version) {
          return problem(409, { code: 'EntryModuleChanged' });
        }
        state.items = editItem(state.items, id, { moduleId, moduleVersion: `${id}-${createId()}` });
        break;
      }
      case 'move': {
        const { type, afterBoundaryId } = body as Schemas['MoveProjectBoundaryRequest'];
        if (afterBoundaryId !== null && (afterBoundaryId === id || find(afterBoundaryId)?.type !== type)) {
          return problem(409, { code: 'BoundaryMoveTargetChanged' });
        }
        state.items = moveItem(state.items, id, type, afterBoundaryId === null ? [] : [afterBoundaryId], byType);
        break;
      }
      case 'type':
        state.items = changeBoundaryType(state.items, id, (body as Schemas['ChangeProjectBoundaryTypeRequest']).type);
        break;
      case 'duplicate': {
        if (state.items.length >= maxBoundaries) {
          return problem(400, { code: 'BoundaryLimitReached' });
        }
        const copyId = createId();
        state.items = editItem(duplicateItem(state.items, id, copyId, byType), copyId, { version: `${copyId}-v1`, moduleVersion: `${copyId}-m1` });
        return toModel(find(copyId) as Boundary);
      }
      case 'remove': {
        const { type, text, description, sourceDocumentId, moduleId } = item;
        const copy: Schemas['DeletedProjectBoundaryModel'] = {
          type,
          previousBoundaryIds: previousOf(state.items, id, byType),
          text,
          description,
          sourceDocumentId,
          moduleId,
          linkedRiskIds: risks?.unlink('boundaryId', id) ?? [],
        };
        state.items = removeItem(state.items, id);
        return copy;
      }
    }
    return toModel(find(id) as Boundary);
  }

  const handle =
    (action: BoundaryAction) =>
    async ({ params, request }: { params: Record<string, unknown>; request: Request }) => {
      const content = await request.text();
      const body: unknown = content === '' ? undefined : JSON.parse(content);
      const key = request.headers.get('Idempotency-Key');
      const boundaryId = params.boundaryId === undefined ? '' : String(params.boundaryId);
      state.sent.push({ action, key, ...(boundaryId && { boundaryId }), ...(body !== undefined && { body }) });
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
      const fingerprint = JSON.stringify([action, boundaryId, body]);
      const known = answers.get(key);
      if (known && known.fingerprint !== fingerprint) {
        return problem(400, { code: 'IdempotencyKeyReused' });
      }
      const answer = known?.answer ?? change(action, boundaryId, body);
      if (answer instanceof Response) {
        return answer;
      }
      answers.set(key, { fingerprint, answer });
      return fault === 'lost' ? HttpResponse.error() : HttpResponse.json(answer);
    };

  const root = '*/api/projects/:projectId/boundaries';
  const handlers = [
    http.get(root, () => {
      state.reads++;
      // Ordered by type, then position
      const items = boundaryTypes.flatMap(({ type }) => state.items.filter((item) => item.type === type));
      return state.readStatus ? problem(state.readStatus) : HttpResponse.json({ items: items.map(toModel) });
    }),
    http.post(`${root}/restore`, handle('restore')),
    http.post(root, handle('add')),
    http.put(`${root}/:boundaryId/text`, handle('text')),
    http.put(`${root}/:boundaryId/description`, handle('describe')),
    http.put(`${root}/:boundaryId/source`, handle('source')),
    http.put(`${root}/:boundaryId/module`, handle('assign')),
    http.put(`${root}/:boundaryId/place`, handle('move')),
    http.put(`${root}/:boundaryId/type`, handle('type')),
    http.post(`${root}/:boundaryId/duplicate`, handle('duplicate')),
    http.delete(`${root}/:boundaryId`, handle('remove')),
  ];

  const byText = (text: string) => {
    const found = state.items.find((item) => item.text === text);
    if (!found) {
      throw new Error(`There is no boundary "${text}".`);
    }
    return found;
  };

  return {
    state,
    handlers,
    find,
    byText,
    /** The texts of one group in their order */
    texts: (type: BoundaryType) => state.items.filter((item) => item.type === type).map((item) => item.text),
    /** The module was deleted */
    forgetModule: (moduleId: string) => {
      state.items = state.items.map((item) => (item.moduleId === moduleId ? { ...item, moduleId: null, moduleVersion: createId() } : item));
    },
    actions: () => state.sent.map(({ action }) => action),
    /** Makes the next requests of an action go wrong, one fault each */
    fail: (action: BoundaryAction, ...next: Fault[]) => faults.push(...next.map((fault) => ({ action, fault }))),
    /** What another member does meanwhile */
    byOther: {
      edit: (text: string, values: Partial<Omit<Boundary, 'id'>>) => {
        const { id } = byText(text);
        state.items = editItem(state.items, id, { ...values, version: `${id}-${createId()}` });
      },
      assign: (text: string, moduleId: string | null) => {
        const { id } = byText(text);
        state.items = editItem(state.items, id, { moduleId, moduleVersion: `${id}-${createId()}` });
      },
      changeType: (text: string, type: BoundaryType) => {
        state.items = changeBoundaryType(state.items, byText(text).id, type);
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
