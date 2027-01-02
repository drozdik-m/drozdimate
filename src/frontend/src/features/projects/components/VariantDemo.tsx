import { useMemo, useState } from 'react';
import type { EffortUnit } from '../summary/effortUnit';
import type { ModuleItem } from '../variants/moduleItem';
import type { VariantItem, VariantStatus } from '../variants/variantItem';
import type { VariantNumbers } from '../variants/variantNumbers';
import { NewVariantCard } from './NewVariantCard';
import type { VariantCardActions } from './VariantCard';
import { VariantCards, type VariantCardsProps } from './VariantCards';
import { demoVariant, demoVariantActions } from './variantDemoData';

// Stories only: cards whose changes are kept here, as the page does with its queue. Their numbers are added up in a simple way

export interface VariantDemoProps {
  variants: readonly VariantItem[];
  modules: readonly ModuleItem[];
  /** The expected efforts of the modules by id, 80 MH unless given */
  efforts?: Record<string, number | null>;
  /** The expected effort of the work without a module */
  sharedEffort?: number | null;
  notEstimated?: number;
  /** The lists are not there yet */
  isLoading?: boolean;
  statuses?: Record<string, Partial<VariantStatus>>;
  unit?: EffortUnit;
  onMove?: VariantCardsProps['onMove'];
}

const stored: VariantStatus = { isNew: false, isSaving: false, isGone: false };
const totalOf = (expected: number) => ({ expected, low: expected * 0.85, high: expected * 1.15 });

export function VariantDemo({
  variants: initial,
  modules,
  efforts = {},
  sharedEffort = 1842.5,
  notEstimated = 0,
  isLoading = false,
  statuses = {},
  unit = 'mh',
  onMove,
}: VariantDemoProps) {
  const [variants, setVariants] = useState(initial);

  const basics = useMemo(
    () => ({
      modules: modules.map(({ id, text, color }) => ({ id, text, color, effort: isLoading ? undefined : id in efforts ? efforts[id] : 80 })),
      sharedEffort: isLoading ? undefined : sharedEffort,
      unit,
      warranty: 20,
    }),
    [modules, efforts, sharedEffort, isLoading, unit],
  );
  const numbers = useMemo(() => {
    const numbersOf = ({ moduleIds }: VariantItem): VariantNumbers => {
      const parts = [sharedEffort, ...basics.modules.filter(({ id }) => moduleIds.includes(id)).map(({ effort }) => effort ?? null)];
      const estimated = parts.filter((effort) => effort !== null);
      const expected = estimated.reduce((sum, effort) => sum + effort, 0);
      return {
        effort: estimated.length === 0 ? null : totalOf(expected),
        withWarranty: estimated.length === 0 ? null : totalOf(expected * 1.2),
        reserve: estimated.length === 0 ? null : expected * 0.131,
        notEstimatedCount: notEstimated,
      };
    };
    return new Map(isLoading ? [] : variants.map((variant) => [variant.id, numbersOf(variant)]));
  }, [variants, basics, sharedEffort, notEstimated, isLoading]);

  const actions = useMemo<VariantCardActions>(() => {
    const change = (id: string, next: (variant: VariantItem) => VariantItem) =>
      setVariants((current) => current.map((variant) => (variant.id === id ? next(variant) : variant)));
    return {
      ...demoVariantActions,
      onRename: (id, name) => change(id, (variant) => ({ ...variant, name })),
      onTick: (id, moduleId, isTicked) => {
        demoVariantActions.onTick(id, moduleId, isTicked);
        change(id, (variant) => ({ ...variant, moduleIds: isTicked ? [...variant.moduleIds, moduleId] : variant.moduleIds.filter((other) => other !== moduleId) }));
      },
      onDelete: (id) => setVariants((current) => current.filter((variant) => variant.id !== id)),
    };
  }, []);

  return (
    <VariantCards
      variants={variants}
      basics={basics}
      numbers={numbers}
      statuses={new Map(Object.entries(statuses).map(([id, status]) => [id, { ...stored, ...status }]))}
      actions={actions}
      onMove={(move) => {
        onMove?.(move);
        setVariants((current) => {
          const rest = current.filter(({ id }) => id !== move.id);
          return [...rest.slice(0, move.toIndex), ...current.filter(({ id }) => id === move.id), ...rest.slice(move.toIndex)];
        });
      }}
    >
      <NewVariantCard
        names={variants.map(({ name }) => name)}
        onAdd={(name) => setVariants((current) => [...current, demoVariant(crypto.randomUUID(), { name })])}
      />
    </VariantCards>
  );
}
