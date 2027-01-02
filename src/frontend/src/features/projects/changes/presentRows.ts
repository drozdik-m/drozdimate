/** Rows of entries that are gone stay in their section for copying their text, but count no more */
export const presentRows = <T extends { id: string }>({ items, statuses }: { items: readonly T[]; statuses: ReadonlyMap<string, { isGone: boolean }> }): readonly T[] =>
  items.filter(({ id }) => !statuses.get(id)?.isGone);
