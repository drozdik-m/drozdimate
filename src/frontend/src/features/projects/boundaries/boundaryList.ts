import type { Boundary, BoundaryType } from '../api';
import { removeItem, type Grouping } from '../textList/textList';

/** The list holds all types; the order counts only within a type */
export const byType: Grouping<Boundary, BoundaryType> = {
  of: ({ type }) => type,
  into: (boundary, type) => (boundary.type === type ? boundary : { ...boundary, type }),
};

/** Makes a boundary the last one of another type. With its own type nothing changes */
export function changeBoundaryType(boundaries: readonly Boundary[], id: string, type: BoundaryType): readonly Boundary[] {
  const moved = boundaries.find((boundary) => boundary.id === id);
  return moved && moved.type !== type ? [...removeItem(boundaries, id), { ...moved, type }] : boundaries;
}
