import type { CSSProperties, ReactNode } from 'react';
import { SortableList, type SortableMove } from '@/components/ui/SortableList';
import { useSameWhileEqual } from '../hooks/useSameWhileEqual';
import { statusOf } from '../variants/pendingVariants';
import type { VariantItem, VariantStatus } from '../variants/variantItem';
import type { VariantNumbers } from '../variants/variantNumbers';
import { fixedCardRows } from './cardRows';
import { VariantCard, type VariantCardProps } from './VariantCard';
import styles from './VariantCards.module.scss';

export interface VariantCardsProps extends Pick<VariantCardProps, 'basics' | 'actions'> {
  variants: readonly VariantItem[];
  /** By id; one that is missing is not known yet */
  numbers: ReadonlyMap<string, VariantNumbers>;
  /** Only variants that differ from a stored one */
  statuses: ReadonlyMap<string, VariantStatus>;
  /** The variant whose name opens for editing, such as a new copy. Another number opens it again */
  openName?: { id: string; sequence: number };
  onMove: (move: SortableMove) => void;
  disabled?: boolean;
  /** After the last card, such as `NewVariantCard` */
  children?: ReactNode;
}

/** The variants side by side, so they can be compared, and on more lines when there is no room (FR-011). Dragging a card changes the order */
export function VariantCards({ variants, basics, numbers, statuses, openName, actions, onMove, disabled, children }: VariantCardsProps) {
  const shownFirst = variants.find(({ moduleIds }) => moduleIds.length > 0);
  const names = useSameWhileEqual(variants.filter(({ id }) => !statusOf(statuses, id).isGone).map(({ id, name }) => ({ id, name })));
  const rows = { '--variant-card-rows': fixedCardRows + basics.modules.length } as CSSProperties;

  return (
    <div className={styles.Container}>
      <div className={styles.Grid} style={rows}>
        <SortableList.Root items={variants} label="Variants" getItemLabel={({ name }) => name} onMove={onMove} disabled={disabled} className={styles.List}>
          {(variant, index) => {
            const status = statusOf(statuses, variant.id);
            return (
              <SortableList.Item key={variant.id} id={variant.id} index={index} disabled={status.isNew || status.isGone} className={styles.Item}>
                <VariantCard
                  variant={variant}
                  names={names}
                  basics={basics}
                  numbers={numbers.get(variant.id)}
                  isShownFirst={variant === shownFirst}
                  status={status}
                  openName={openName?.id === variant.id ? openName.sequence : undefined}
                  actions={actions}
                />
              </SortableList.Item>
            );
          }}
        </SortableList.Root>
        {children}
      </div>
    </div>
  );
}
