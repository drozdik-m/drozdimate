import type { Ref } from 'react';
import type { ExportContent } from '../export/blocks';
import { exportDayText, exportTexts, unitText } from '../export/exportTexts';
import styles from './ReportHeader.module.scss';

export interface ReportHeaderProps extends Pick<ExportContent, 'projectName' | 'variantName' | 'exportedAt' | 'unit' | 'note'> {
  /** The member who made the export. Left out for one without a name, never replaced by an e-mail address (017 FR-013) */
  memberName?: string;
  headingRef?: Ref<HTMLHeadingElement>;
}

/** The beginning of a report: what it is about, when and by whom it was made, and the note of the member */
export function ReportHeader({ projectName, exportedAt, unit, note, memberName, variantName, headingRef }: ReportHeaderProps) {
  return (
    <header className={styles.Root}>
      <h2 ref={headingRef} tabIndex={-1} className={styles.Heading}>
        {projectName}
      </h2>
      {variantName !== undefined && <p className={styles.Variant}>{exportTexts.variant(variantName)}</p>}
      <p className={styles.Facts}>
        {exportTexts.exportedOn(exportDayText(exportedAt), memberName)}
        <span className={styles.Dot}> · </span>
        {unitText(unit)}
      </p>
      {note && <p className={styles.Note}>{note}</p>}
    </header>
  );
}
