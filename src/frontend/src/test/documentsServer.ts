import { http, HttpResponse } from 'msw/http';
import type { components } from '@/lib/api/schema';
import { problem } from './msw';

type Schemas = components['schemas'];
export type StoredDocument = Schemas['ProjectDocumentModel'];

/** The requests of the API */
export type DocumentAction = 'list' | 'one' | 'context' | 'add' | 'save' | 'mark' | 'move' | 'delete';

/** One received change */
export interface SentDocumentRequest {
  action: DocumentAction;
  key?: string | null;
  documentId?: string;
  /** The body; for a delete the version from the address */
  body?: unknown;
}

/**
 * How the next request of an action goes wrong:
 * - `offline`: it never arrives
 * - `lost`: it is stored, but the answer is lost
 * - a response: it is refused with it
 */
type Fault = 'offline' | 'lost' | { status: number; code?: string; traceId?: string };

let nextId = 1;
const createId = () => `0193f0f0-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;

/** A stored document with fresh ids */
export function storedDocument(name: string, values: Partial<StoredDocument> = {}): StoredDocument {
  return {
    id: createId(),
    name,
    shortDescription: '',
    origin: '',
    content: '',
    state: 'current',
    position: 0,
    lastChangedAt: '2026-12-01T09:30:00Z',
    lastChangedBy: 'Petr Example',
    version: createId(),
    ...values,
  };
}

/**
 * The documents of one project as the server holds them, with its refusals and the answers it keeps for repeated requests.
 * `countBoundaries` tells how many boundaries the context has.
 */
export function documentsServer(initial: readonly StoredDocument[] = [], countBoundaries: () => number = () => 0) {
  const state = {
    documents: [...initial],
    version: createId(),
    sent: [] as SentDocumentRequest[],
    /** How often each read was answered */
    reads: { list: 0, one: 0, context: 0 },
  };
  const faults: { action: DocumentAction; fault: Fault }[] = [];
  const answers = new Map<string, { fingerprint: string; answer: object }>();
  let gate: Promise<void> | undefined;

  const toItem = (document: StoredDocument): Schemas['ProjectDocumentListModel'] => {
    const { content, ...item } = document;
    void content;
    return { ...item, position: state.documents.indexOf(document) + 1 };
  };
  const toList = (): Schemas['ProjectDocumentsModel'] => ({ version: state.version, items: state.documents.map(toItem) });
  const isTaken = (name: string, exceptId?: string) =>
    state.documents.some((other) => other.id !== exceptId && other.name.toLowerCase() === name.trim().toLowerCase());
  const nameTaken = () =>
    problem(400, { code: 'ProjectDocumentNameTaken', errors: { Name: ['Another document of this project already has this name.'] } });
  const touched = { lastChangedAt: '2026-12-27T13:05:00Z', lastChangedBy: 'Jana Nováková' };
  const replace = (id: string, changes: Partial<StoredDocument>) => {
    state.documents = state.documents.map((other) => (other.id === id ? { ...other, ...changes } : other));
  };

  /** Stores the change and builds the answer, or refuses it */
  function change(action: DocumentAction, documentId: string, body: unknown): Response | object {
    const document = state.documents.find((other) => other.id === documentId);
    if (action === 'add') {
      const texts = body as Schemas['AddProjectDocumentRequest'];
      if (isTaken(texts.name)) {
        return nameTaken();
      }
      if (state.documents.length >= 50) {
        return problem(400, { code: 'ProjectDocumentLimitReached' });
      }
      const added = storedDocument(texts.name.trim(), { ...texts, name: texts.name.trim(), origin: texts.origin.trim(), ...touched });
      state.documents = [...state.documents, added];
      state.version = createId();
      return toItem(added);
    }
    if (!document) {
      return problem(404);
    }
    switch (action) {
      case 'save': {
        const { version, ...texts } = body as Schemas['UpdateProjectDocumentRequest'];
        if (version !== document.version) {
          return problem(409, { code: 'ProjectDocumentChanged' });
        }
        if (isTaken(texts.name, documentId)) {
          return nameTaken();
        }
        replace(documentId, { ...texts, name: texts.name.trim(), origin: texts.origin.trim(), version: createId(), ...touched });
        break;
      }
      case 'mark': {
        const { state: next } = body as Schemas['MarkProjectDocumentRequest'];
        if (next !== document.state) {
          replace(documentId, { state: next, ...touched });
        }
        break;
      }
      case 'move': {
        const { position, version } = body as Schemas['MoveProjectDocumentRequest'];
        if (version !== state.version) {
          return problem(409, { code: 'ProjectDocumentsChanged' });
        }
        const others = state.documents.filter((other) => other.id !== documentId);
        state.documents = [...others.slice(0, Number(position) - 1), document, ...others.slice(Number(position) - 1)];
        state.version = createId();
        return toList();
      }
      case 'delete':
        if (body !== document.version) {
          return problem(409, { code: 'ProjectDocumentChanged' });
        }
        state.documents = state.documents.filter((other) => other.id !== documentId);
        state.version = createId();
        return toList();
    }
    return toItem(state.documents.find((other) => other.id === documentId) as StoredDocument);
  }

  const takeFault = (action: DocumentAction) => {
    const at = faults.findIndex((entry) => entry.action === action);
    return at < 0 ? undefined : faults.splice(at, 1)[0].fault;
  };
  const refuse = (fault: Fault) => (typeof fault === 'object' ? problem(fault.status, { ...fault }) : HttpResponse.error());

  type Info = { params: Record<string, unknown>; request: Request };

  const read = (action: 'list' | 'one' | 'context', answer: (documentId: string) => object | undefined) => ({ params }: Info) => {
    const fault = takeFault(action);
    if (fault) {
      return refuse(fault);
    }
    state.reads[action]++;
    const found = answer(String(params.documentId));
    if (found instanceof Response) {
      return found;
    }
    return found ? HttpResponse.json(found) : problem(404);
  };

  const handle =
    (action: DocumentAction) =>
    async ({ params, request }: Info) => {
      const text = await request.text();
      const body: unknown = text === '' ? new URL(request.url).searchParams.get('version') : JSON.parse(text);
      const documentId = params.documentId === undefined ? '' : String(params.documentId);
      const key = request.headers.get('Idempotency-Key');
      state.sent.push({ action, ...(action === 'add' && { key }), ...(documentId && { documentId }), body });
      await gate;

      const fault = takeFault(action);
      if (fault && fault !== 'lost') {
        return refuse(fault);
      }
      if (action === 'add' && key === null) {
        return problem(400, { code: 'IdempotencyKeyRequired' });
      }

      // A repeat gets the answer of the first try; other content under the same key is a mistake of the page
      const fingerprint = JSON.stringify(body);
      const known = action === 'add' ? answers.get(String(key)) : undefined;
      if (known && known.fingerprint !== fingerprint) {
        return problem(400, { code: 'IdempotencyKeyReused' });
      }
      const answer = known?.answer ?? change(action, documentId, body);
      if (answer instanceof Response) {
        return answer;
      }
      if (action === 'add') {
        answers.set(String(key), { fingerprint, answer });
      }
      return fault === 'lost' ? HttpResponse.error() : HttpResponse.json(answer);
    };

  const context = () => {
    const current = state.documents.filter((document) => document.state === 'current');
    const boundaryCount = countBoundaries();
    if (current.length === 0 && boundaryCount === 0) {
      return problem(400, { code: 'ProjectContextEmpty' });
    }
    // Only the names and contents: the exact text is the server's and has its tests there
    const model: Schemas['ProjectContextModel'] = {
      text: [...(boundaryCount > 0 ? [`Boundaries: ${boundaryCount}`] : []), ...current.map(({ name, content }) => `${name}: ${content}`)].join('\n'),
      documentCount: current.length,
      outdatedCount: state.documents.length - current.length,
      boundaryCount,
    };
    return model;
  };

  const root = '*/api/projects/:projectId/documents';
  const byName = (name: string) => {
    const found = state.documents.find((document) => document.name === name);
    if (!found) {
      throw new Error(`There is no document "${name}".`);
    }
    return found;
  };

  return {
    state,
    handlers: [
      http.get(root, read('list', toList)),
      http.get(`${root}/context`, read('context', context)),
      http.get(
        `${root}/:documentId`,
        read('one', (id) => {
          const found = state.documents.find((document) => document.id === id);
          return found && { ...toItem(found), content: found.content };
        }),
      ),
      http.post(root, handle('add')),
      http.put(`${root}/:documentId`, handle('save')),
      http.put(`${root}/:documentId/state`, handle('mark')),
      http.put(`${root}/:documentId/position`, handle('move')),
      http.delete(`${root}/:documentId`, handle('delete')),
    ],
    byName,
    names: () => state.documents.map((document) => document.name),
    /** Makes the next requests of an action go wrong, one fault each */
    fail: (action: DocumentAction, ...next: Fault[]) => faults.push(...next.map((fault) => ({ action, fault }))),
    /** What another member does meanwhile */
    byOther: {
      add: (name: string) => {
        state.documents = [...state.documents, storedDocument(name)];
        state.version = createId();
      },
      save: (name: string, texts: Partial<StoredDocument>) => replace(byName(name).id, { ...texts, version: createId() }),
      mark: (name: string, next: StoredDocument['state']) => replace(byName(name).id, { state: next }),
      remove: (name: string) => {
        const { id } = byName(name);
        state.documents = state.documents.filter((document) => document.id !== id);
        state.version = createId();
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
