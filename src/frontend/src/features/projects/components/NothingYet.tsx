import type { ReactNode } from 'react';
import { SectionLink, type SectionLinkProps } from './SectionLink';
import styles from './NothingYet.module.scss';

export interface NothingYetProps extends Pick<SectionLinkProps, 'projectId' | 'to'> {
  /** What is missing and what to do */
  children: ReactNode;
  /** Such as "Go to Areas" */
  link: string;
}

/** Stands in place of a part of the Summary that has nothing to show yet, and leads to the next step */
export function NothingYet({ projectId, to, children, link }: NothingYetProps) {
  return (
    <div className={styles.Root}>
      <p>{children}</p>
      <SectionLink projectId={projectId} to={to}>
        {link}
      </SectionLink>
    </div>
  );
}
