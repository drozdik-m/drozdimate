// Which variant the sections of a project show (018 FR-023, R-16)

/** What a person chose: a variant, or `null` for all work. `undefined` while they chose nothing */
export type VariantChoice = string | null | undefined;

const allWorkValue = 'all';
const storageKeyOf = (projectId: string) => `drozdimate.variant.${projectId}`;

/** The choice remembered on this device */
export function readChoice(projectId: string): VariantChoice {
  try {
    const stored = window.localStorage.getItem(storageKeyOf(projectId));
    return stored === allWorkValue ? null : (stored ?? undefined);
  } catch {
    // Storage may be blocked; then the choice only lasts for this visit
    return undefined;
  }
}

export function storeChoice(projectId: string, choice: string | null) {
  try {
    window.localStorage.setItem(storageKeyOf(projectId), choice ?? allWorkValue);
  } catch {
    // Only the memory across visits is lost
  }
}

/**
 * The variant that is shown, `null` for all work. A choice that no longer exists counts as none.
 * Then it is the first variant that has a module, so the totals do not drop while variants are being set up.
 */
export function chosenOf<Variant extends { id: string; moduleIds: readonly string[] }>(choice: VariantChoice, variants: readonly Variant[]): Variant | null {
  if (choice === null) {
    return null;
  }
  return variants.find(({ id }) => id === choice) ?? variants.find(({ moduleIds }) => moduleIds.length > 0) ?? null;
}
