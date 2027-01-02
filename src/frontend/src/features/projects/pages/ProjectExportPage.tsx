import { ClipboardCopy, FileText } from 'lucide-react';
import { useId, useMemo } from 'react';
import { Button } from '@/components/ui/Button';
import { TextAreaField } from '@/components/ui/Field';
import { formatNumber } from '@/lib/numbers';
import { CopyByHandDialog } from '../components/CopyByHandDialog';
import { EffortUnitSwitch } from '../components/EffortUnitSwitch';
import { ExportParts } from '../components/ExportParts';
import { PartLink } from '../components/PartLink';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { Remark } from '../components/Remark';
import { VariantSwitch } from '../components/VariantSwitch';
import { offeredTicks } from '../export/exportChoice';
import { useExport } from '../export/exportContext';
import { allExportParts, exportGroups, exportGroupsWithVariants, type ExportPartId } from '../export/exportParts';
import { exportTexts, missingItemsText } from '../export/exportTexts';
import { useExportActions } from '../export/useExportActions';
import { useExportFacts } from '../export/useExportFacts';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useHoldSession } from '../hooks/useHoldSession';
import { exportNoteMaxLength } from '../limits';
import { projectSections } from '../sections';
import { useEffortUnit } from '../summary/useEffortUnit';
import { wordFor } from '../summary/words';
import { useChosenVariant } from '../variants/useChosenVariant';
import styles from './ProjectExportPage.module.scss';

export interface ProjectExportPageProps {
  projectId: string;
}

/** The parts whose totals are too low while estimates are missing */
const partsWithTotals: readonly ExportPartId[] = ['final-numbers', 'if-risks-happen', 'effort-by-area'];

/** Export of a project: what it contains, a note, and the ways to take it out (017 FR-002) */
export function ProjectExportPage({ projectId }: ProjectExportPageProps) {
  const headingRef = useFocusHeading();
  const [unit, setUnit] = useEffortUnit();
  const { choice, choosePreset, changeTick, note, setNote } = useExport();
  const { chosen, switchProps } = useChosenVariant(projectId);
  // Only a project with a variant has a part for what is left out
  const groups = switchProps?.choices.state === 'loaded' ? exportGroupsWithVariants : exportGroups;
  const ticks = useMemo(() => offeredTicks(choice.ticks, groups), [choice.ticks, groups]);
  const { emptyParts, estimate, areChangesStuck, isProjectGone } = useExportFacts(projectId, chosen, ticks);
  const { running, isProjectGone: isFoundGone, copy, exportPdf, byHand } = useExportActions({ projectId, unit, variant: chosen.variant, ticks });
  const reasonId = useId();
  // The ticks and the note live only on this page, so an ended session must not leave it
  useHoldSession(true);

  const excess = note.length - exportNoteMaxLength;
  const hasMissingEstimates = estimate !== undefined && estimate.missingCount > 0 && partsWithTotals.some((id) => ticks.has(id));

  const unavailableReason = ((): string | undefined => {
    if (excess > 0) {
      return 'The note is too long.';
    }
    if (switchProps && switchProps.choices.state !== 'loaded') {
      return switchProps.choices.state === 'failed' ? 'The variants could not be loaded.' : 'The variants are still loading.';
    }
    if (allExportParts.every(({ id }) => emptyParts.has(id))) {
      return exportTexts.nothingToExport;
    }
    return [...ticks].every((id) => emptyParts.has(id)) ? 'Tick at least one part that has content.' : undefined;
  })();

  return (
    <section className={styles.Root} aria-labelledby="export-heading">
      <div className={styles.Bar}>
        <h2 ref={headingRef} id="export-heading" tabIndex={-1} className={styles.Heading}>
          {projectSections.export.text}
        </h2>
        <EffortUnitSwitch unit={unit} onUnitChange={setUnit} />
      </div>
      {switchProps && <VariantSwitch {...switchProps} />}
      {(isProjectGone || isFoundGone) && <ProjectGoneNotice />}

      <ExportParts groups={groups} choice={{ ...choice, ticks }} emptyParts={emptyParts} onPresetChange={choosePreset} onTickChange={changeTick} />

      <TextAreaField
        className={styles.Note}
        label="Note (optional)"
        description="Stands at the top of the PDF and the Markdown. It is not stored."
        rows={3}
        maxLength={exportNoteMaxLength}
        value={note}
        onChange={(event) => setNote(event.currentTarget.value)}
        error={
          excess > 0
            ? `${formatNumber(excess)} ${wordFor(excess, 'character', 'characters')} too long. A note can have at most ${formatNumber(exportNoteMaxLength)}.`
            : undefined
        }
      />

      {(hasMissingEstimates || areChangesStuck) && (
        <div className={styles.Warnings}>
          {hasMissingEstimates && (
            <Remark>
              {missingItemsText(estimate.missingCount, estimate.leafCount)}, see{' '}
              <PartLink projectId={projectId} part="to-do">
                to-do
              </PartLink>
            </Remark>
          )}
          {areChangesStuck && <Remark>Some changes are not stored and will be missing in the export.</Remark>}
        </div>
      )}

      <div className={styles.Actions}>
        <Button
          variant="secondary"
          iconStart={<ClipboardCopy />}
          loading={running === 'markdown'}
          disabled={unavailableReason !== undefined || running === 'pdf'}
          focusableWhenDisabled
          aria-describedby={unavailableReason && reasonId}
          onClick={() => void copy()}
        >
          Copy Markdown
        </Button>
        <Button
          iconStart={<FileText />}
          loading={running === 'pdf'}
          disabled={unavailableReason !== undefined || running === 'markdown'}
          focusableWhenDisabled
          aria-describedby={unavailableReason && reasonId}
          onClick={() => void exportPdf()}
        >
          Export PDF
        </Button>
        {unavailableReason && (
          <p id={reasonId} className={styles.Reason}>
            {unavailableReason}
          </p>
        )}
        {/* The result is announced by its message or dialog */}
        <span className={styles.SrOnly} role="status">
          {running === 'markdown' && 'Preparing the Markdown…'}
          {running === 'pdf' && 'Preparing the report…'}
        </span>
      </div>
      <CopyByHandDialog {...byHand} />
    </section>
  );
}
