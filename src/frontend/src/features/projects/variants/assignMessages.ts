// What the lists of work items, risks and boundaries say about the modules of their entries

/** Why the module of an entry was not changed, by the code of the server */
export const assignRefusals = {
  EntryModuleChanged: 'Someone else has changed the module meanwhile.',
  ModuleNotFound: 'This module no longer exists.',
} as const;

/** The entry follows a work item that got a module by then */
export const followsMessage = (source: string) => `Its module now comes from “${source}”.`;

/** A new module was added for an entry, which did not get it */
export const addedOnlyMessage = (moduleName: string) => `“${moduleName}” was added, but not assigned.`;

/** An undo of a delete brought an entry back whose module was deleted meanwhile */
export const lostModuleNote = 'Restored without its module, which no longer exists.';

/** What is different about entries that came back, `undefined` when all is as before */
export const joinNotes = (...notes: readonly (string | false | undefined)[]): string | undefined => notes.filter(Boolean).join(' ') || undefined;
