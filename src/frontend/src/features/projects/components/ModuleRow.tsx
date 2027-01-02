import { memo, useMemo, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import { formatNumber } from '@/lib/numbers';
import { moduleNameSchema } from '../schemas';
import { effortWithUnit, type EffortUnit } from '../summary/effortUnit';
import { wordFor } from '../summary/words';
import type { TextField, TextStatus } from '../textList/pendingTexts';
import type { ModuleItem } from '../variants/moduleItem';
import { entryTexts } from '../variants/moduleTexts';
import type { ModuleNumbers } from '../variants/variantNumbers';
import { ModuleDot } from './ModuleDot';
import styles from './ModuleRow.module.scss';
import { TextRow, type TextRowActions, type TextRowKind } from './TextRow';

export type ModuleRowActions = TextRowActions<ModuleItem, TextField>;

export interface ModuleRowProps {
  module: ModuleItem;
  /** All modules of the project, to refuse a taken name. Pass the same object while no name changes */
  names: readonly Pick<ModuleItem, 'id' | 'text'>[];
  unit: EffortUnit;
  /** `undefined` while the lists are not there. Pass the same object while the numbers stay the same */
  numbers: ModuleNumbers | undefined;
  /** How many variants contain it, `undefined` in a project without variants or while they are not known */
  variantCount: number | undefined;
  status: TextStatus;
  actions: ModuleRowActions;
  /** The details are open below the row */
  detailsOpen: boolean;
  /** Below the row, such as the open details */
  children?: ReactNode;
}

/** One module: its color, name, what it takes and where it is used (FR-006) */
export const ModuleRow = memo(function ModuleRow({ module, names, unit, numbers, variantCount, ...row }: ModuleRowProps) {
  const kind = useMemo<TextRowKind<TextField>>(
    () => ({
      noun: 'module',
      plural: 'modules',
      textWord: 'name',
      canDuplicate: false,
      schema: moduleNameSchema(names.filter(({ id }) => id !== module.id).map(({ text }) => text)),
      fields: ['text', 'description'],
    }),
    [names, module.id],
  );

  return (
    <TextRow
      {...row}
      item={module}
      kind={kind}
      className={styles.Row}
      textStart={<ModuleDot color={module.color} size="lg" />}
      columns={
        <div className={styles.Values}>
          {variantCount !== undefined && (
            <span className={cx(styles.Variants, styles.quiet)} data-part="variants">
              {variantsText(variantCount)}
            </span>
          )}
          {numbers && (
            <>
              <span className={styles.Effort} data-part="effort">
                {numbers.effort === null ? <span className={styles.quiet}>No effort</span> : effortWithUnit(unit, numbers.effort)}
              </span>
              <span className={cx(styles.Entries, styles.quiet)} data-part="entries">
                {entriesText(numbers)}
              </span>
              {numbers.notEstimatedCount > 0 && (
                <span className={cx(styles.Missing, styles.quiet)} data-part="missing">
                  {formatNumber(numbers.notEstimatedCount)} not estimated
                </span>
              )}
            </>
          )}
        </div>
      }
    />
  );
});

const variantsText = (count: number) => (count === 0 ? 'In no variant' : `In ${formatNumber(count)} ${wordFor(count, 'variant', 'variants')}`);

function entriesText(numbers: ModuleNumbers): string {
  const entries = entryTexts(numbers);
  return entries.length === 0 ? 'Nothing assigned yet' : entries.join(' · ');
}
