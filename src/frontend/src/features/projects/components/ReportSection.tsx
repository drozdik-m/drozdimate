import type { ExportBlock, ExportSection } from '../export/blocks';
import { plainText } from '../export/plainText';
import { ReportDocuments, type ReportDocumentsProps } from './ReportDocuments';
import { ReportEntries } from './ReportEntries';
import { ReportFigures } from './ReportFigures';
import { ReportMatrix } from './ReportMatrix';
import styles from './ReportSection.module.scss';
import { ReportTable } from './ReportTable';
import { ReportTree } from './ReportTree';

export interface ReportSectionProps {
  section: ExportSection;
  onDocumentsShown?: ReportDocumentsProps['onShown'];
}

/** A part of a report or a section within one, below the name of the project, which has level 2 */
export function ReportSection({ section: { title, titleNote, level, blocks }, onDocumentsShown }: ReportSectionProps) {
  const Heading = level === 2 ? 'h3' : 'h4';
  const beginsPage = blocks.some(({ kind }) => kind === 'documents');
  return (
    <section className={styles.Root} data-level={level} data-begins-page={beginsPage || undefined}>
      <Heading className={styles.Heading} data-before={blocks[0]?.kind}>
        {plainText(title)}
        {titleNote && <span className={styles.HeadingNote}> {titleNote}</span>}
      </Heading>
      {blocks.map((block, index) => (
        // The blocks of a finished export never change their order
        <Block key={index} block={block} onDocumentsShown={onDocumentsShown} />
      ))}
    </section>
  );
}

function Block({ block, onDocumentsShown }: { block: ExportBlock; onDocumentsShown: ReportSectionProps['onDocumentsShown'] }) {
  switch (block.kind) {
    case 'paragraph':
      return <p className={styles.Paragraph}>{plainText(block.text)}</p>;
    case 'figures':
      return <ReportFigures {...block} />;
    case 'table':
      return <ReportTable {...block} />;
    case 'tree':
      return <ReportTree {...block} />;
    case 'entries':
      return <ReportEntries {...block} />;
    case 'matrix':
      return <ReportMatrix {...block} />;
    case 'documents':
      return <ReportDocuments {...block} onShown={onDocumentsShown} />;
  }
}
