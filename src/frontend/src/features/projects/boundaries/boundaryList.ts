import type { Boundary, BoundaryType } from '../api';

// Changes of the list as the server makes them. The list holds all types; the order counts only within a type.
// A boundary that did not change stays the same object, so its row need not render again.

/** Adds boundaries after the last ones of their types */
export const addBoundaries = (boundaries: readonly Boundary[], added: readonly Boundary[]): readonly Boundary[] => [...boundaries, ...added];

export const editBoundary = (boundaries: readonly Boundary[], id: string, change: Partial<Omit<Boundary, 'id'>>): readonly Boundary[] =>
  boundaries.map((boundary) => (boundary.id === id ? { ...boundary, ...change } : boundary));

export const removeBoundary = (boundaries: readonly Boundary[], id: string): readonly Boundary[] => boundaries.filter((boundary) => boundary.id !== id);

/** The boundaries of the same type before one, the nearest first */
export function previousOf(boundaries: readonly Boundary[], id: string): string[] {
  const index = boundaries.findIndex((boundary) => boundary.id === id);
  return boundaries
    .slice(0, Math.max(index, 0))
    .filter(({ type }) => type === boundaries[index].type)
    .map((boundary) => boundary.id)
    .reverse();
}

/** Puts a boundary after the first of these that has its type, else before all others of its type */
export function insertBoundary(boundaries: readonly Boundary[], inserted: Boundary, previousIds: readonly string[]): readonly Boundary[] {
  const positions = new Map(boundaries.map(({ id, type }, index) => [id, type === inserted.type ? index : undefined]));
  const after = previousIds.map((id) => positions.get(id)).find((index) => index !== undefined);
  const at = after === undefined ? 0 : after + 1;
  return [...boundaries.slice(0, at), inserted, ...boundaries.slice(at)];
}

/** Puts a copy directly after a boundary. It has no version until it is stored, because its first change would conflict with the version of the original */
export function duplicateBoundary(boundaries: readonly Boundary[], id: string, copyId: string): readonly Boundary[] {
  const original = boundaries.find((boundary) => boundary.id === id);
  return original ? insertBoundary(boundaries, { ...original, id: copyId, version: '' }, [id]) : boundaries;
}

/** Moves a boundary after the first of these that is in the group, else to its first place */
export function moveBoundary(boundaries: readonly Boundary[], id: string, type: BoundaryType, afterIds: readonly string[]): readonly Boundary[] {
  const moved = boundaries.find((boundary) => boundary.id === id);
  return moved ? insertBoundary(removeBoundary(boundaries, id), moved.type === type ? moved : { ...moved, type }, afterIds) : boundaries;
}

/** Makes a boundary the last one of another type. With its own type nothing changes */
export function changeBoundaryType(boundaries: readonly Boundary[], id: string, type: BoundaryType): readonly Boundary[] {
  const moved = boundaries.find((boundary) => boundary.id === id);
  return moved && moved.type !== type ? [...removeBoundary(boundaries, id), { ...moved, type }] : boundaries;
}
