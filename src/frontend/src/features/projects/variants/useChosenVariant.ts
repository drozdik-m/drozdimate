import type { UseQueryResult } from '@tanstack/react-query';
import { useMemo } from 'react';
import { loadableOf } from '../api/loadable';
import { presentRows } from '../changes/presentRows';
import type { VariantSwitchProps } from '../components/VariantSwitch';
import { chosenOf } from './chosenVariant';
import { useModulesView } from './useModulesView';
import { useVariantsView } from './useVariantsView';
import type { VariantItem } from './variantItem';
import { useVariants } from './variantsContext';

/** The variant whose entries count in a section */
export interface ChosenVariant {
  /** `null` for all work. `undefined` while it is not known, which is not the same: then there is no total */
  variant: VariantItem | null | undefined;
  /** The reads it needs, for the state of everything that depends on it */
  queries: readonly UseQueryResult[];
}

/** For sections and pages without a switch (FR-023) */
export const allWork: ChosenVariant = { variant: null, queries: [] };

/** The variant that the sections with a switch show, and the switch itself */
export function useChosenVariant(projectId: string): { chosen: ChosenVariant; switchProps: VariantSwitchProps | undefined } {
  const { moduleQueue, variantQueue, choice, choose } = useVariants();
  const { query: modulesQuery, view: modulesView } = useModulesView(projectId);
  const { query: variantsQuery, view: variantsView } = useVariantsView(projectId);

  const variants = useMemo(() => variantsView && presentRows(variantsView), [variantsView]);
  // Without variants there is nothing to choose, whatever the modules are
  const isKnown = variants !== undefined && (variants.length === 0 || modulesView !== undefined);
  const variant = useMemo(
    () => (isKnown && variants ? chosenOf(choice && variantQueue.keyOf(choice), variants) : undefined),
    [isKnown, variants, choice, variantQueue],
  );
  const queries = useMemo(() => [variantsQuery, modulesQuery], [variantsQuery, modulesQuery]);

  if (variants?.length === 0) {
    return { chosen: { variant, queries }, switchProps: undefined };
  }

  const modules = (modulesView ? presentRows(modulesView) : []).map(({ id, text, color }) => ({ id: moduleQueue.idOf(id) ?? id, name: text, color }));
  const choices =
    variants && variant !== undefined
      ? {
          variants: variants.map(({ id, name, moduleIds }) => ({ id, name, colors: modules.filter((module) => moduleIds.includes(module.id)).map(({ color }) => color) })),
          allColors: modules.map(({ color }) => color),
          chosenId: variant?.id ?? null,
          moduleNames: modules.filter(({ id }) => variant?.moduleIds.includes(id)).map(({ name }) => name),
        }
      : undefined;
  return { chosen: { variant, queries }, switchProps: { choices: loadableOf(choices, queries), onChoose: choose } };
}
