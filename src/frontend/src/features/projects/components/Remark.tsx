import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './Remark.module.scss';

/** Something that makes numbers of the Summary less reliable, such as missing estimates. It stands beside them on the page, not in a note, and may end with a link */
export function Remark({ children }: { children: ReactNode }) {
  return (
    <div className={styles.Root}>
      <CircleAlert className={styles.Icon} aria-hidden="true" />
      <p className={styles.Text}>{children}</p>
    </div>
  );
}
