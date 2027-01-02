import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { projectKeys } from '../api';
import { NotStoredError } from '../changes/changeQueue';
import type { RowModule } from '../components/ModuleChip';
import type { ModulePickerProps } from '../components/ModulePicker';
import { statusOf, type TextStatus } from '../textList/pendingTexts';
import { useWorkItemQueue } from '../workItems/workItemsContext';
import type { EntryModule } from './entryModules';
import type { ModuleItem } from './moduleItem';
import { useAssignSeveral } from './useAssignSeveral';
import { useModulesView } from './useModulesView';
import { useVariants } from './variantsContext';

/** The queue of a list whose entries can have a module */
export interface AssigningQueue {
  /** `addedModule` names a module that was added for this entry, for the message when the entry does not get it */
  assign: (key: string, moduleId: string | null, addedModule?: string) => void;
}

/** One entry of the list, as the choice needs it */
export interface AssignableEntry {
  name: string;
  /** Its own module or a followed one, with the key of the work item it follows */
  module: EntryModule | undefined;
}

export interface AssigningOptions {
  projectId: string;
  queue: AssigningQueue;
  /** The entry of a row, `undefined` when it has left */
  entryOf: (key: string) => AssignableEntry | undefined;
  /** The name of a work item by the key of its row */
  nameOfWorkItem: (key: string) => string | undefined;
  /** The own modules of all entries */
  ownModuleIds: readonly (string | null)[];
  /** The modules of the entries are known. Without it, they are */
  ready?: boolean;
  /** There are entries, and they can be changed */
  canAssign: boolean;
  /** Closes the open inputs for "Assign several", or says why they cannot be closed and returns `false` */
  onStartSeveral: () => boolean;
  /** Shows a followed work item, when it stands in this list */
  onShow?: (workItemId: string) => void;
}

/** What a list of entries needs to show and change their modules. Without modules, or while they are not known, it offers nothing (FR-021) */
export function useAssigning({ projectId, queue, entryOf, nameOfWorkItem, ownModuleIds, ready = true, canAssign, onStartSeveral, onShow }: AssigningOptions) {
  const { moduleQueue } = useVariants();
  const workItemQueue = useWorkItemQueue();
  const { view } = useModulesView(projectId);
  const [target, setTarget] = useState<{ key: string; button: HTMLElement }>();

  const modules = useMemo(() => view?.items.filter(({ id }) => isThere(view.statuses, id)), [view]);
  const modulesByKey = useMemo(() => new Map(modules?.map((module) => [module.id, module])), [modules]);
  useUnknownModules(projectId, ownModuleIds);

  const moduleOf = (moduleId: string) => modulesByKey.get(moduleQueue.keyOf(moduleId));

  // The same object while nothing in it changes, so only rows with another chip render again
  const rowModules = useRef(new Map<string, RowModule>());
  const rowModuleOf = (module: EntryModule | undefined): RowModule | null => {
    const shown = module && moduleOf(module.moduleId);
    if (!shown) {
      return null;
    }
    const from = module.from === null ? undefined : (nameOfWorkItem(module.from) ?? '');
    const id = JSON.stringify([shown.text, shown.color, from]);
    const known = rowModules.current.get(id) ?? { name: shown.text, color: shown.color, ...(from !== undefined && { from }) };
    rowModules.current.set(id, known);
    return known;
  };

  /** Goes on when the member changes the section. Resolves with why the module was not added (018 research R-11) */
  const assign = async (key: string, moduleKey: string | null, addedModule?: string): Promise<string | undefined> => {
    const known = moduleKey === null ? null : moduleQueue.idOf(moduleKey);
    if (known !== undefined) {
      // At once, so the row shows it with the press
      queue.assign(key, known, addedModule);
      return undefined;
    }
    try {
      queue.assign(key, await moduleQueue.whenStored(moduleKey as string), addedModule);
      return undefined;
    } catch (error) {
      if (error instanceof NotStoredError) {
        return error.message;
      }
      throw error;
    }
  };

  const add = async (name: string) => {
    const { key } = target ?? {};
    if (key === undefined) {
      return undefined;
    }
    const [moduleKey] = moduleQueue.add(undefined, [name]);
    const reason = await assign(key, moduleKey, name);
    if (reason !== undefined) {
      // The name stays in the open choice, not in a row of the other section. A toast has said the reason too, for a choice that was closed
      moduleQueue.discard(moduleKey, 'text');
    }
    return reason;
  };

  const entry = target && entryOf(target.key);
  const hasModules = ready && modules !== undefined && modules.length > 0;
  const options = useMemo(() => (modules ?? []).map(({ id, text: name, color }: ModuleItem) => ({ id, name, color })), [modules]);
  const several = useAssignSeveral({
    modules: options,
    enabled: hasModules && canAssign,
    onStart: onStartSeveral,
    entryOf,
    nameOfWorkItem,
    assign: (key, moduleKey) => void assign(key, moduleKey),
  });
  const pickerProps: ModulePickerProps = {
    projectId,
    target:
      target && entry && hasModules
        ? {
            entry: entry.name,
            button: target.button,
            moduleId: entry.module ? (moduleOf(entry.module.moduleId)?.id ?? null) : null,
            ...(entry.module &&
              entry.module.from !== null && {
                from: { id: workItemQueue.idOf(entry.module.from) ?? entry.module.from, name: nameOfWorkItem(entry.module.from) ?? '' },
              }),
          }
        : undefined,
    modules: options,
    onAssign: (moduleKey) => {
      if (target) {
        void assign(target.key, moduleKey);
      }
    },
    onAdd: add,
    onClose: () => setTarget(undefined),
    onShow,
  };

  return {
    /** The project has modules, so its rows have a place for them */
    hasModules,
    rowModuleOf,
    /** Opens the choice of a module for an entry, or the note of a followed one */
    openPicker: (key: string, button: HTMLElement) => setTarget({ key, button }),
    /** For the one `ModulePicker` of the list */
    pickerProps,
    /** "Assign several" */
    several,
  };
}

/** Not deleted by someone else, and not a new one that was refused */
function isThere(statuses: ReadonlyMap<string, TextStatus>, id: string): boolean {
  const { isGone, isNew, textFailure } = statusOf(statuses, id);
  return !isGone && !(isNew && textFailure);
}

/** Someone else added or deleted a module: the lists were loaded at different moments. Once per module, because this may not help */
function useUnknownModules(projectId: string, ownModuleIds: readonly (string | null)[]) {
  const queryClient = useQueryClient();
  const { query } = useModulesView(projectId);
  const stored = query.data;
  const asked = useRef(new Set<string>());

  useEffect(() => {
    if (!stored) {
      return;
    }
    const known = new Set(stored.map(({ id }) => id));
    const unknown = [...new Set(ownModuleIds)].filter((id): id is string => id !== null && !known.has(id) && !asked.current.has(id));
    if (unknown.length > 0) {
      unknown.forEach((id) => asked.current.add(id));
      [projectKeys.modules, projectKeys.workItems, projectKeys.risks, projectKeys.boundaries].forEach(
        (keyOf) => void queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
      );
    }
  }, [stored, ownModuleIds, queryClient, projectId]);
}
