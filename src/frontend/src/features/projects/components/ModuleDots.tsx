import { formatNumber } from '@/lib/numbers';
import type { ModuleColor } from '../variants/moduleColors';
import { ModuleDot } from './ModuleDot';
import styles from './ModuleDots.module.scss';

export interface ModuleDotsProps {
  /** One for each module, in their order */
  colors: readonly ModuleColor[];
}

/** More than these would leave no room for the name beside them */
const maxDots = 6;

/** The colors of the modules in a variant. They only repeat what a text nearby says, so assistive technology skips them */
export function ModuleDots({ colors }: ModuleDotsProps) {
  const shown = colors.length > maxDots ? colors.slice(0, maxDots - 1) : colors;
  return (
    <span aria-hidden="true" className={styles.Root}>
      {shown.map((color, index) => (
        // Two modules can have the same color, and the dots have no state
        <ModuleDot key={index} color={color} size="lg" />
      ))}
      {shown.length < colors.length && <span className={styles.More}>+{formatNumber(colors.length - shown.length)}</span>}
    </span>
  );
}
