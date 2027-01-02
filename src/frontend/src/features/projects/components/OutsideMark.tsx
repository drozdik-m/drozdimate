import { CircleSlash } from 'lucide-react';
import styles from './OutsideMark.module.scss';

/** After the name of an entry that the chosen variant does not contain. It says so without color, and to screen readers (018 FR-026) */
export function OutsideMark({ variant }: { variant: string }) {
  const text = `Not in “${variant}”`;
  return (
    <span className={styles.Root} data-part="outside" title={text}>
      <CircleSlash aria-hidden="true" />
      <span className={styles.SrOnly}>{text}</span>
    </span>
  );
}
