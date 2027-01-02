import { http, HttpResponse } from 'msw/http';
import { moduleOfRisk, modulesOfWorkItems } from '@/features/projects/variants/entryModules';
import type { ModuleItem } from '@/features/projects/variants/moduleItem';
import { moduleRules } from '@/features/projects/variants/pendingModules';
import { duplicateVariant, newVariant, grouping as variantGrouping, withModule } from '@/features/projects/variants/pendingVariants';
import type { VariantItem } from '@/features/projects/variants/variantItem';
import { addItems, editItem, moveItem, previousOf, removeItem } from '@/features/projects/textList/textList';
import type { components } from '@/lib/api/schema';
import type { boundariesServer } from './boundariesServer';
import { problem } from './msw';
import type { risksServer } from './risksServer';
import type { workItemsServer } from './workItemsServer';

type Schemas = components['schemas'];

/** The changes of the API for modules */
export type ModuleAction = 'add' | 'rename' | 'describe' | 'recolor' | 'move' | 'remove';

/** The changes of the API for variants */
export type VariantAction = 'addVariant' | 'renameVariant' | 'include' | 'moveVariant' | 'duplicateVariant' | 'removeVariant';

type Action = ModuleAction | VariantAction;

/** One received request */
export interface SentModuleRequest {
  action: Action;
  key: string | null;
  moduleId?: string;
  variantId?: string;
  body?: unknown;
  /** The counts of a delete */
  counts?: Record<string, string>;
}

/**
 * How the next request of an action goes wrong:
 * - `offline`: it never arrives
 * - `lost`: it is stored, but the answer is lost
 * - a response: it is refused with it
 */
type Fault = 'offline' | 'lost' | { status: number; code?: string };

const maxModules = 30;
const maxVariants = 10;
const { grouping } = moduleRules;

let nextId = 1;
const createId = () => `0193f0eb-0000-7000-8000-${String(nextId++).padStart(12, '0')}`;

/** A stored module with fresh ids, violet unless told otherwise */
export function module(name: string, values: Partial<ModuleItem> = {}): ModuleItem {
  const id = createId();
  return { ...moduleRules.create(id, name, undefined, []), version: `${id}-v1`, ...values };
}

/** A stored variant with fresh ids, that contains these modules */
export function variant(name: string, modules: readonly ModuleItem[] = []): VariantItem {
  const id = createId();
  return { ...newVariant(id, name), moduleIds: modules.map((module) => module.id), version: `${id}-v1` };
}

/** The lists whose entries can have a module */
export interface EntryServers {
  workItems?: ReturnType<typeof workItemsServer>;
  risks?: ReturnType<typeof risksServer>;
  boundaries?: ReturnType<typeof boundariesServer>;
}

/**
 * The modules and variants of one project as the server holds them, with its refusals, idempotency keys and versions.
 * `entries` are asked for what has a module when one is deleted.
 */
export function variantsServer(initial: readonly ModuleItem[] = [], entries: () => EntryServers = () => ({}), initialVariants: readonly VariantItem[] = []) {
  const state = {
    modules: [...initial] as readonly ModuleItem[],
    variants: [...initialVariants] as readonly VariantItem[],
    sent: [] as SentModuleRequest[],
    reads: 0,
    /** Answers `GET` with this status when set, as for a deleted project */
    readStatus: undefined as number | undefined,
    /** The same for the variants alone */
    variantsReadStatus: undefined as number | undefined,
  };
  const faults: { action: Action; fault: Fault }[] = [];
  const answers = new Map<string, { fingerprint: string; answer: object }>();
  let gate: Promise<void> | undefined;

  const toModel = ({ text, ...module }: ModuleItem): Schemas['ProjectModuleModel'] => ({
    ...module,
    name: text,
    position: previousOf(state.modules, module.id, grouping).length + 1,
  });
  const find = (id: string) => state.modules.find((module) => module.id === id);
  const isTaken = (name: string, id?: string) => state.modules.some((module) => module.id !== id && module.text.toLowerCase() === name.trim().toLowerCase());

  const toVariantModel = ({ moduleIds, ...variant }: VariantItem): Schemas['ProjectVariantModel'] => ({
    ...variant,
    position: previousOf(state.variants, variant.id, variantGrouping).length + 1,
    moduleIds: state.modules.map(({ id }) => id).filter((id) => moduleIds.includes(id)),
  });
  const findVariant = (id: string) => state.variants.find((variant) => variant.id === id);
  const isVariantTaken = (name: string, id?: string) =>
    state.variants.some((variant) => variant.id !== id && variant.name.toLowerCase() === name.trim().toLowerCase());

  /** How many entries have a module, their own or a followed one */
  function countsOf(moduleId: string) {
    const { workItems, risks, boundaries } = entries();
    const items = workItems?.state.items ?? [];
    const ofItems = modulesOfWorkItems(items);
    const branches = new Set(items.map(({ parentWorkItemId }) => parentWorkItemId));
    return {
      workItems: items.filter(({ id }) => !branches.has(id) && ofItems.get(id)?.moduleId === moduleId).length,
      risks: (risks?.state.items ?? []).filter((risk) => moduleOfRisk(risk, ofItems)?.moduleId === moduleId).length,
      boundaries: (boundaries?.state.items ?? []).filter((boundary) => boundary.moduleId === moduleId).length,
    };
  }

  function remove(moduleId: string) {
    state.modules = removeItem(state.modules, moduleId);
    state.variants = state.variants.map((variant) => ({ ...variant, moduleIds: withModule(variant.moduleIds, moduleId, false) }));
    const { workItems, risks, boundaries } = entries();
    workItems?.forgetModule(moduleId);
    risks?.forgetModule(moduleId);
    boundaries?.forgetModule(moduleId);
  }

  /** Stores the change and builds the answer, or refuses it */
  function change(action: ModuleAction, id: string, body: unknown, counts: Record<string, string>): Response | object {
    if (action === 'add') {
      const { name } = body as Schemas['AddProjectModuleRequest'];
      if (isTaken(name)) {
        return problem(400, { code: 'ModuleNameTaken' });
      }
      if (state.modules.length >= maxModules) {
        return problem(400, { code: 'ModuleLimitReached' });
      }
      const added = { ...module(name.trim()), color: moduleRules.create('', '', undefined, state.modules).color };
      state.modules = addItems(state.modules, [added]);
      return toModel(added);
    }

    const stored = find(id);
    if (!stored) {
      return problem(404);
    }
    switch (action) {
      case 'move': {
        const { afterModuleId } = body as Schemas['MoveProjectModuleRequest'];
        if (afterModuleId !== null && (afterModuleId === id || !find(afterModuleId))) {
          return problem(409, { code: 'ModuleMoveTargetChanged' });
        }
        state.modules = moveItem(state.modules, id, undefined, afterModuleId === null ? [] : [afterModuleId], grouping);
        break;
      }
      case 'remove': {
        const current = countsOf(id);
        if (Object.entries(current).some(([name, count]) => count > Number(counts[name]))) {
          return problem(409, { code: 'ModuleEntriesChanged' });
        }
        remove(id);
        return {};
      }
      // The changes of one value
      default: {
        const { version, name, ...values } = body as { version: string; name?: string } & Partial<ModuleItem>;
        if (name !== undefined && isTaken(name, id)) {
          return problem(400, { code: 'ModuleNameTaken' });
        }
        if (stored.version !== version) {
          return problem(409, { code: 'ModuleChanged' });
        }
        state.modules = editItem(state.modules, id, { ...values, ...(name !== undefined && { text: name.trim() }), version: `${id}-${createId()}` });
      }
    }
    return toModel(find(id) as ModuleItem);
  }

  /** The same for a variant */
  function changeVariant(action: VariantAction, id: string, moduleId: string, body: unknown): Response | object {
    const isNew = action === 'addVariant';
    if ((isNew || action === 'duplicateVariant') && state.variants.length >= maxVariants) {
      return problem(400, { code: 'VariantLimitReached' });
    }
    if (isNew) {
      const { name } = body as Schemas['AddProjectVariantRequest'];
      if (isVariantTaken(name)) {
        return problem(400, { code: 'VariantNameTaken' });
      }
      const added = variant(name.trim());
      state.variants = [...state.variants, added];
      return toVariantModel(added);
    }

    const stored = findVariant(id);
    if (!stored) {
      return problem(404);
    }
    const edit = (values: Partial<VariantItem>) => {
      state.variants = editItem(state.variants, id, values);
    };
    switch (action) {
      case 'renameVariant': {
        const { name, version } = body as Schemas['RenameProjectVariantRequest'];
        if (isVariantTaken(name, id)) {
          return problem(400, { code: 'VariantNameTaken' });
        }
        if (stored.version !== version) {
          return problem(409, { code: 'VariantChanged' });
        }
        edit({ name: name.trim(), version: `${id}-${createId()}` });
        break;
      }
      case 'include': {
        if (!find(moduleId)) {
          return problem(400, { code: 'ModuleNotFound' });
        }
        edit({ moduleIds: withModule(stored.moduleIds, moduleId, (body as Schemas['IncludeModuleRequest']).isIncluded) });
        break;
      }
      case 'moveVariant': {
        const { afterVariantId } = body as Schemas['MoveProjectVariantRequest'];
        if (afterVariantId !== null && (afterVariantId === id || !findVariant(afterVariantId))) {
          return problem(409, { code: 'VariantMoveTargetChanged' });
        }
        state.variants = moveItem(state.variants, id, undefined, afterVariantId === null ? [] : [afterVariantId], variantGrouping);
        break;
      }
      case 'duplicateVariant': {
        const copyId = createId();
        state.variants = editItem(duplicateVariant(state.variants, id, copyId), copyId, { version: `${copyId}-v1` });
        return toVariantModel(findVariant(copyId) as VariantItem);
      }
      case 'removeVariant':
        state.variants = removeItem(state.variants, id);
        return {};
    }
    return toVariantModel(findVariant(id) as VariantItem);
  }

  const isOfVariant = (action: Action): action is VariantAction => action === 'include' || action.endsWith('Variant');

  const handle =
    (action: Action) =>
    async ({ params, request }: { params: Record<string, unknown>; request: Request }) => {
      const content = await request.text();
      const body: unknown = content === '' ? undefined : JSON.parse(content);
      const key = request.headers.get('Idempotency-Key');
      const moduleId = params.moduleId === undefined ? '' : String(params.moduleId);
      const variantId = params.variantId === undefined ? '' : String(params.variantId);
      const counts = Object.fromEntries(new URL(request.url).searchParams);
      state.sent.push({ action, key, ...(moduleId && { moduleId }), ...(variantId && { variantId }), ...(body !== undefined && { body }), ...(action === 'remove' && { counts }) });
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
      const fingerprint = JSON.stringify([action, variantId, moduleId, body, counts]);
      const known = answers.get(key);
      if (known && known.fingerprint !== fingerprint) {
        return problem(400, { code: 'IdempotencyKeyReused' });
      }
      const answer = known?.answer ?? (isOfVariant(action) ? changeVariant(action, variantId, moduleId, body) : change(action, moduleId, body, counts));
      if (answer instanceof Response) {
        return answer;
      }
      answers.set(key, { fingerprint, answer });
      if (fault === 'lost') {
        return HttpResponse.error();
      }
      return action === 'remove' || action === 'removeVariant' ? new HttpResponse(null, { status: 204 }) : HttpResponse.json(answer);
    };

  const root = '*/api/projects/:projectId/modules';
  const variantsRoot = '*/api/projects/:projectId/variants';
  const handlers = [
    http.get(root, () => {
      state.reads++;
      return state.readStatus ? problem(state.readStatus) : HttpResponse.json({ items: state.modules.map(toModel) });
    }),
    http.post(root, handle('add')),
    http.put(`${root}/:moduleId/name`, handle('rename')),
    http.put(`${root}/:moduleId/description`, handle('describe')),
    http.put(`${root}/:moduleId/color`, handle('recolor')),
    http.put(`${root}/:moduleId/place`, handle('move')),
    http.delete(`${root}/:moduleId`, handle('remove')),
    http.get(variantsRoot, () => {
      const status = state.readStatus ?? state.variantsReadStatus;
      return status ? problem(status) : HttpResponse.json({ items: state.variants.map(toVariantModel) });
    }),
    http.post(variantsRoot, handle('addVariant')),
    http.put(`${variantsRoot}/:variantId/name`, handle('renameVariant')),
    http.put(`${variantsRoot}/:variantId/modules/:moduleId`, handle('include')),
    http.put(`${variantsRoot}/:variantId/place`, handle('moveVariant')),
    http.post(`${variantsRoot}/:variantId/duplicate`, handle('duplicateVariant')),
    http.delete(`${variantsRoot}/:variantId`, handle('removeVariant')),
  ];

  const byName = (name: string) => {
    const found = state.modules.find((module) => module.text === name);
    if (!found) {
      throw new Error(`There is no module "${name}".`);
    }
    return found;
  };

  const variantByName = (name: string) => {
    const found = state.variants.find((variant) => variant.name === name);
    if (!found) {
      throw new Error(`There is no variant "${name}".`);
    }
    return found;
  };

  return {
    state,
    handlers,
    find,
    byName,
    moduleIds: () => state.modules.map(({ id }) => id),
    names: () => state.modules.map(({ text }) => text),
    variantByName,
    /** Each variant with its modules, such as "Basic user: Sign-in" */
    variants: () => state.variants.map((variant) => `${variant.name}: ${state.modules.filter(({ id }) => variant.moduleIds.includes(id)).map(({ text }) => text).join(', ')}`),
    actions: () => state.sent.map(({ action }) => action),
    /** Makes the next requests of an action go wrong, one fault each */
    fail: (action: Action, ...next: Fault[]) => faults.push(...next.map((fault) => ({ action, fault }))),
    /** What another member does meanwhile */
    byOther: {
      edit: (name: string, values: Partial<Omit<ModuleItem, 'id'>>) => {
        const { id } = byName(name);
        state.modules = editItem(state.modules, id, { ...values, version: `${id}-${createId()}` });
      },
      remove: (name: string) => remove(byName(name).id),
      renameVariant: (name: string, next: string) => {
        const { id } = variantByName(name);
        state.variants = editItem(state.variants, id, { name: next, version: `${id}-${createId()}` });
      },
      removeVariant: (name: string) => {
        state.variants = removeItem(state.variants, variantByName(name).id);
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
