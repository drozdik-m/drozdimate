import { cx } from '@/lib/cx';
import type { ModuleColor } from '../variants/moduleColors';
import styles from './ModuleDot.module.scss';

export interface ModuleDotProps {
  color: ModuleColor;
  /** Larger beside the names of a list */
  size?: 'sm' | 'lg';
}

/** The color of a module, always beside its name. Risk levels have no dot, so the two are not mixed up */
export function ModuleDot({ color, size = 'sm' }: ModuleDotProps) {
  return <span aria-hidden="true" data-module-color={color} className={cx(styles.Dot, size === 'lg' && styles.large)} />;
}
