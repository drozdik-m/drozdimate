import { createContext, use } from 'react';
import type { VariantChoice } from './chosenVariant';
import type { ModuleQueue } from './moduleQueue';
import type { VariantQueue } from './variantQueue';

/** What the sections of a project share about its modules and variants */
export interface Variants {
  moduleQueue: ModuleQueue;
  variantQueue: VariantQueue;
  /** What the person chose, which `useChosenVariant` turns into the variant that is shown */
  choice: VariantChoice;
  choose: (id: string | null) => void;
}

export const VariantsContext = createContext<Variants | null>(null);

/** The modules and variants of the open project; only inside `VariantsProvider` */
export function useVariants(): Variants {
  const variants = use(VariantsContext);
  if (!variants) {
    throw new Error('Modules and variants need a VariantsProvider above them.');
  }
  return variants;
}
