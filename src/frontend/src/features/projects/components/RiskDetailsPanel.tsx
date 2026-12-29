import { Link as RouterLink } from '@tanstack/react-router';
import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode, type Ref } from 'react';
import { IconButton } from '@/components/ui/Button';
import { ComboboxField, MatrixField, SelectField, type ComboboxOption, type SelectOption } from '@/components/ui/Field';
import { InlineError } from '@/components/ui/InlineError';
import { Link } from '@/components/ui/Link';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Risk } from '../api';
import type { ChangeFailure } from '../changes/pendingChange';
import { useTypedText, type TypedTextHandle } from '../hooks/useTypedText';
import { riskDescriptionMaxLength, riskResponseNoteMaxLength } from '../limits';
import type { RiskField, RiskStatus } from '../risks/pendingRisks';
import { aboutText } from '../risks/riskEffort';
import { impactAxis, likelihoodAxis, riskCellOf } from '../risks/riskMatrix';
import { impactOf, riskResponses, type RiskRating, type RiskResponse } from '../risks/riskScales';
import { riskDescriptionFormSchema, riskImpactMhSchema, riskResponseNoteFormSchema } from '../schemas';
import { partOf, shortText } from '../textList/shortText';
import { DescriptionEditor } from './DescriptionEditor';
import { FailureActions, type FailureHandlers } from './FailureActions';
import styles from './RiskDetailsPanel.module.scss';

/** The entries of the project a risk can be linked to */
export type LinkChoices =
  | { state: 'loading' }
  | { state: 'failed'; onRetry: () => void; retrying: boolean }
  | { state: 'loaded'; options: readonly ComboboxOption[] };

export interface RiskDetailsPanelProps {
  risk: Risk;
  projectId: string;
  /** The expected effort of the project in man-hours: `null` when nothing is estimated, `undefined` while it is not known */
  expectedEffort: number | null | undefined;
  /** Takes the focus when it appears */
  focusOnMount: boolean;
  onClose: () => void;
  /** Something typed that is not stored, `undefined` once it is; `version` is the one the person saw */
  onDraftChange: (field: RiskField, text: string | undefined, version: string) => void;
  onDescribe: (text: string, version: string) => void;
  /** The choices are stored at once, `null` removes them */
  onRate: (rating: RiskRating | null) => void;
  onSetImpactMh: (impactMh: number | null, version: string) => void;
  onRespond: (response: RiskResponse | null) => void;
  onNoteResponse: (note: string, version: string) => void;
  onLinkWorkItem: (workItemId: string | null) => void;
  onLinkBoundary: (boundaryId: string | null) => void;
  workItems: LinkChoices;
  boundaries: LinkChoices;
  /** Why something typed is not stored */
  status: Pick<RiskStatus, `${RiskField}Failure`>;
  actions: FailureHandlers<RiskField>;
}

const responseOptions: readonly SelectOption<RiskResponse>[] = [
  { value: null, label: 'No response' },
  ...riskResponses.map(({ value, name, explanation }) => ({ value, label: name, explanation })),
];

/** Everything about a risk except its text, unfolded below its row. Every part is stored on its own (R-17) */
export function RiskDetailsPanel({
  risk,
  projectId,
  expectedEffort,
  focusOnMount,
  onClose,
  onDraftChange,
  onDescribe,
  onRate,
  onSetImpactMh,
  onRespond,
  onNoteResponse,
  onLinkWorkItem,
  onLinkBoundary,
  workItems,
  boundaries,
  status,
  actions,
}: RiskDetailsPanelProps) {
  const { rating, impactMh, version } = risk;
  const name = shortText(risk.text);
  const rootRef = useRef<HTMLDivElement>(null);
  const impactRef = useRef<TypedTextHandle>(null);
  const noteRef = useRef<TypedTextHandle>(null);
  const descriptionRef = useRef<TypedTextHandle>(null);

  useEffect(() => {
    if (focusOnMount) {
      // The cell of the matrix that Tab leads to
      rootRef.current?.querySelector<HTMLElement>('[data-cell][tabindex="0"]')?.focus();
    }
    // Only when it appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Closes unless something typed cannot be stored as it is; then all problems show */
  const close = async () => {
    const stored = await Promise.all([impactRef, noteRef, descriptionRef].map((typed) => typed.current?.store() ?? true));
    if (!stored.includes(false)) {
      onClose();
    }
  };

  const problemOf = (field: RiskField, part: string, failure: ChangeFailure | undefined) =>
    failure && (
      <div className={styles.Failure}>
        <FailureActions id={risk.id} what={partOf(part, risk.text)} field={field} failure={failure} actions={actions} />
      </div>
    );

  return (
    // eslint-disable-next-line jsx-a11y-x/no-static-element-interactions -- it only listens to the controls inside
    <div
      ref={rootRef}
      className={styles.Root}
      onKeyDown={(event) => {
        const { target } = event;
        // An open list of choices closes itself. It is outside of this element, or the input it belongs to says that it is open
        const isHere = target instanceof HTMLElement && event.currentTarget.contains(target) && target.getAttribute('aria-expanded') !== 'true';
        if (isHere && event.key === 'Escape' && !event.nativeEvent.isComposing) {
          event.stopPropagation();
          void close();
        }
      }}
    >
      <div className={styles.Header}>
        <span className={styles.Title}>Details</span>
        <IconButton label={`Close the details of ${name}`} icon={<X />} size="sm" variant="ghost" onClick={() => void close()} />
      </div>

      <MatrixField
        className={styles.Full}
        label={`Rating of ${name}`}
        rows={likelihoodAxis}
        columns={impactAxis(expectedEffort)}
        cellOf={riskCellOf}
        value={rating && { row: rating.likelihood, column: rating.impact }}
        onValueChange={(cell) => onRate(cell && { likelihood: cell.row, impact: cell.column })}
        removeLabel="Remove the rating"
        description={
          <>
            {expectedEffort === null && (
              <p className={styles.Text}>The impact is a share of the project&apos;s expected effort. Estimate some work items to see it in MH.</p>
            )}
            <p className={styles.Text}>
              Practically certain? Then it is not a risk. Add it to{' '}
              <Link href={`/projects/${projectId}/work-items`} render={<RouterLink to="/projects/$projectId/work-items" params={{ projectId }} />}>
                Work items
              </Link>
              .
            </p>
            <p className={styles.Text}>
              <Link
                className={styles.Rated}
                href={`/projects/${projectId}/settings/risks`}
                render={<RouterLink to="/projects/$projectId/settings/risks" params={{ projectId }} state={{ focusHeading: true }} />}
              >
                How risks are rated
              </Link>
            </p>
          </>
        }
      />

      <div className={styles.Half}>
        <ImpactMhField
          ref={impactRef}
          name={name}
          impactMh={impactMh}
          version={version}
          rating={rating}
          expectedEffort={expectedEffort}
          onStore={onSetImpactMh}
          onDraftChange={(text, seenVersion) => onDraftChange('impactMh', text, seenVersion)}
        />
        {problemOf('impactMh', 'impact', status.impactMhFailure)}
      </div>

      <SelectField<RiskResponse>
        className={styles.Half}
        label="Response"
        labelContext={name}
        options={responseOptions}
        value={risk.response}
        onValueChange={onRespond}
        description="Lower the rating once this has worked. If it takes effort, add it as a work item too."
      />

      <DescriptionEditor
        ref={noteRef}
        label="Note about the response"
        name={name}
        description={risk.responseNote}
        version={version}
        schema={riskResponseNoteFormSchema}
        maxLength={riskResponseNoteMaxLength}
        focusOnMount={false}
        onStore={onNoteResponse}
        onDraftChange={(text, seenVersion) => onDraftChange('responseNote', text, seenVersion)}
        className={styles.Editor}
      >
        {problemOf('responseNote', 'note about the response', status.responseNoteFailure)}
      </DescriptionEditor>

      <LinkField
        label="Work item"
        name={name}
        value={risk.workItemId}
        choices={workItems}
        onChange={onLinkWorkItem}
        unknownLabel="Linked work item"
        failedMessage="The work items could not be loaded, so this link cannot be changed now."
        loadingLabel="Loading the work items…"
        nothingYet={
          <>
            This project has no work items to link yet. Add them in{' '}
            <Link href={`/projects/${projectId}/work-items`} render={<RouterLink to="/projects/$projectId/work-items" params={{ projectId }} />}>
              Work items
            </Link>
            .
          </>
        }
      />
      <LinkField
        label="Boundary"
        name={name}
        value={risk.boundaryId}
        choices={boundaries}
        onChange={onLinkBoundary}
        unknownLabel="Linked boundary"
        failedMessage="The boundaries could not be loaded, so this link cannot be changed now."
        loadingLabel="Loading the boundaries…"
        nothingYet={
          <>
            This project has no boundaries to link yet. Add them in{' '}
            <Link href={`/projects/${projectId}/boundaries`} render={<RouterLink to="/projects/$projectId/boundaries" params={{ projectId }} />}>
              Boundaries
            </Link>
            .
          </>
        }
      />

      <DescriptionEditor
        ref={descriptionRef}
        name={name}
        description={risk.description}
        version={version}
        schema={riskDescriptionFormSchema}
        maxLength={riskDescriptionMaxLength}
        focusOnMount={false}
        onStore={onDescribe}
        onDraftChange={(text, seenVersion) => onDraftChange('description', text, seenVersion)}
        className={styles.Editor}
      >
        {problemOf('description', 'description', status.descriptionFailure)}
      </DescriptionEditor>
    </div>
  );
}

interface ImpactMhFieldProps {
  name: string;
  impactMh: number | null;
  version: string;
  rating: RiskRating | null;
  expectedEffort: number | null | undefined;
  onStore: (impactMh: number | null, version: string) => void;
  onDraftChange: (text: string | undefined, version: string) => void;
  ref: Ref<TypedTextHandle>;
}

/** The impact in man-hours for a person who knows it. Enter stores it and stays, Escape brings the stored number back */
function ImpactMhField({ name, impactMh, version, rating, expectedEffort, onStore, onDraftChange, ref }: ImpactMhFieldProps) {
  const { form, listeners, store, restore } = useTypedText({
    text: impactMh === null ? '' : String(impactMh),
    version,
    schema: riskImpactMhSchema,
    onStore: (text, seenVersion) => {
      const typed = riskImpactMhSchema.parse(text);
      // "120.0" is the same number as "120"
      if (typed !== impactMh) {
        onStore(typed, seenVersion);
      }
    },
    onDraftChange,
    ref,
  });

  return (
    <div onBlur={() => void store()}>
      <form.AppField name="text" listeners={listeners}>
        {(field) => (
          <field.TextField
            label="Impact in MH, if you know it"
            labelContext={name}
            inputMode="decimal"
            autoComplete="off"
            className={styles.ImpactMh}
            description={impactMhDescription(impactMh, rating, expectedEffort)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void store();
              } else if (event.key === 'Escape' && !event.nativeEvent.isComposing && restore()) {
                // The next one closes the details
                event.stopPropagation();
              }
            }}
          />
        )}
      </form.AppField>
    </div>
  );
}

function impactMhDescription(impactMh: number | null, rating: RiskRating | null, expectedEffort: number | null | undefined): string {
  if (impactMh !== null && rating === null) {
    return 'Pick a cell to say how likely it is. Until then this number does not count.';
  }
  if (impactMh !== null && rating !== null && typeof expectedEffort === 'number') {
    return `Used instead of ${aboutText((expectedEffort * impactOf(rating.impact).percent) / 100)} from the matrix.`;
  }
  return 'Optional. Picking a cell is usually the better guess.';
}

interface LinkFieldProps {
  label: string;
  name: string;
  value: string | null;
  choices: LinkChoices;
  onChange: (id: string | null) => void;
  unknownLabel: string;
  failedMessage: string;
  loadingLabel: string;
  /** Instead of the field when there is nothing to choose from */
  nothingYet: ReactNode;
}

function LinkField({ label, name, value, choices, onChange, unknownLabel, failedMessage, loadingLabel, nothingYet }: LinkFieldProps) {
  return (
    <div className={styles.Half}>
      {choices.state === 'loading' && <LoadingState label={loadingLabel} />}
      {choices.state === 'failed' && <InlineError message={failedMessage} onRetry={choices.onRetry} retrying={choices.retrying} />}
      {choices.state === 'loaded' &&
        (choices.options.length === 0 && value === null ? (
          <p className={styles.Text}>{nothingYet}</p>
        ) : (
          <ComboboxField
            label={label}
            labelContext={name}
            options={choices.options}
            value={value}
            onValueChange={onChange}
            unknownLabel={unknownLabel}
            removeLabel="Remove link"
          />
        ))}
    </div>
  );
}
