import type { ReactNode } from 'react';
import { InfoTrigger, Popover } from '@/components/ui/Popover';
import { cx } from '@/lib/cx';
import styles from './InfoNote.module.scss';

export interface InfoNoteProps {
  /** Names the (i) icon and its note, such as "About Expected" */
  label: string;
  /** Usually one of the notes in `summary/notes.tsx` */
  children: ReactNode;
  /** Layout only, such as margin */
  className?: string;
}

/** An (i) icon that opens a note, slim enough to stand in a heading or beside a number */
export function InfoNote({ label, children, className }: InfoNoteProps) {
  return (
    <Popover label={label} trigger={<InfoTrigger label={label} className={cx(styles.Trigger, className)} />}>
      {children}
    </Popover>
  );
}
