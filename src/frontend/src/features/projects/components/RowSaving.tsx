import { LoaderCircle } from 'lucide-react';
import styles from './RowSaving.module.scss';

/** The sign in a row that a change is on its way */
export function RowSaving() {
  return (
    <span className={styles.Root}>
      <LoaderCircle aria-hidden="true" />
      <span className={styles.SrOnly}>Saving</span>
    </span>
  );
}
