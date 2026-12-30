import { Link as RouterLink } from '@tanstack/react-router';
import { ArrowLeft, Printer } from 'lucide-react';
import { ButtonLink, Button } from '@/components/ui/Button';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { formatNumber } from '@/lib/numbers';
import { exportTexts } from '../export/exportTexts';
import { Remark } from './Remark';
import styles from './ReportBar.module.scss';

/** What the report below the bar is doing (017 data-model.md "States") */
export type ReportState =
  | { kind: 'loading' }
  | { kind: 'failed'; onRetry: () => void; retrying: boolean }
  /** Nothing of what was chosen has any content */
  | { kind: 'empty' }
  /** Documents are added one after the other */
  | { kind: 'preparing'; documentNumber: number; documentCount: number }
  | { kind: 'ready' };

export interface ReportBarProps {
  projectId: string;
  state: ReportState;
  /** Whether a change of the member was not stored, so the report does not have it */
  isChangeMissing?: boolean;
  onPrint: () => void;
}

/** Stands above a report and is not printed: it prints, leads back to Export and says what is still going on */
export function ReportBar({ projectId, state, isChangeMissing = false, onPrint }: ReportBarProps) {
  return (
    <div className={styles.Root}>
      <div className={styles.Actions}>
        <ButtonLink
          variant="secondary"
          iconStart={<ArrowLeft />}
          href={`/projects/${projectId}/export`}
          render={<RouterLink to="/projects/$projectId/export" params={{ projectId }} state={{ focusHeading: true }} />}
        >
          Back to Export
        </ButtonLink>
        <Button iconStart={<Printer />} disabled={state.kind !== 'ready'} focusableWhenDisabled onClick={onPrint}>
          Print or save as PDF
        </Button>
        {/* Always there, or a screen reader does not notice its text */}
        <div role="status">
          {state.kind === 'preparing' &&
            `Preparing document ${formatNumber(state.documentNumber)} of ${formatNumber(state.documentCount)}…`}
        </div>
      </div>
      {state.kind === 'loading' && <LoadingState label="Loading the report" />}
      {state.kind === 'failed' && <InlineError message="The report could not be loaded." onRetry={state.onRetry} retrying={state.retrying} />}
      {state.kind === 'empty' && <p className={styles.Text}>{exportTexts.nothingToExport}</p>}
      {isChangeMissing && <Remark>{exportTexts.changesMissing}</Remark>}
    </div>
  );
}
