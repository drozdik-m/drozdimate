import { useStore } from '@tanstack/react-form';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Prose } from '@/components/ui/Prose';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { formatPercent, plainNumber } from '@/lib/numbers';
import { isEstimationSettingsChanged, type EstimationSettings } from '../api';
import { settingTexts, type EstimationSettingName } from '../estimation/settingsTexts';
import { defaultEstimation, rangeConfidences } from '../limits';
import { estimationSettingsFormSchema, type EstimationSettingsFormValues } from '../schemas';
import styles from './EstimationSettingsForm.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import { SourceList } from './SourceList';
import { toSaveProblem, type SaveProblem } from './toSaveProblem';

const fieldNames = ['correlation', 'spreadDivisor', 'rangeConfidence'] as const satisfies readonly EstimationSettingName[];

const confidenceOptions = rangeConfidences.map((value) => ({ value, label: formatPercent(value) }));

export interface EstimationSettingsFormProps {
  settings: EstimationSettings;
  /** Stores the settings with the version they were edited from. Resolves with the stored ones, rejects with the error */
  onSave: (settings: EstimationSettings) => Promise<EstimationSettings>;
  /** Fetches the settings as stored now */
  onLoadLatest: () => Promise<EstimationSettings>;
  /** The form has unsaved changes. Pass the same function while the page stays */
  onDirtyChange: (dirty: boolean) => void;
}

const valuesOf = ({ correlation, spreadDivisor, rangeConfidence }: Omit<EstimationSettings, 'version'>): EstimationSettingsFormValues => ({
  correlation: plainNumber(correlation),
  spreadDivisor: plainNumber(spreadDivisor),
  rangeConfidence,
});

const defaults = valuesOf(defaultEstimation);

function toProblem(error: unknown, fallback: string): SaveProblem {
  return isEstimationSettingsChanged(error) ? { kind: 'changed' } : toSaveProblem(error, fieldNames, fallback);
}

/**
 * The three numbers that decide how wide the ranges are, each with its guidance, an example and its sources (FR-019, FR-020).
 * Same starting-value rule as the project name: from `settings` at mount, from the form's own saves and from "Load latest" only.
 */
export function EstimationSettingsForm({ settings, onSave, onLoadLatest, onDirtyChange }: EstimationSettingsFormProps) {
  const toast = useToast();
  const [saved, setSaved] = useState(settings);
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);

  const form = useAppForm({
    defaultValues: valuesOf(saved),
    validators: { onChange: estimationSettingsFormSchema },
    onSubmit: async ({ value, formApi }) => {
      setProblem(undefined);
      try {
        const stored = await onSave({ ...estimationSettingsFormSchema.parse(value), version: saved.version });
        setSaved(stored);
        formApi.reset(valuesOf(stored));
        toast.success({ title: 'Estimation settings saved' });
      } catch (error) {
        setProblem(toProblem(error, 'The settings could not be saved. Try again.'));
        if (error instanceof ApiError) {
          setServerFieldErrors(formApi, toFieldErrors(error, fieldNames).fields);
        }
      }
    },
  });

  const isUnchanged = useStore(form.store, (state) => state.isDefaultValue);
  const isDefault = useStore(form.store, ({ values }) => fieldNames.every((name) => values[name] === defaults[name]));

  useEffect(() => onDirtyChange(!isUnchanged), [isUnchanged, onDirtyChange]);

  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await onLoadLatest();
      setSaved(latest);
      form.reset(valuesOf(latest));
      setProblem(undefined);
    } catch (error) {
      setProblem(toProblem(error, 'The latest settings could not be loaded. Try again.'));
    }
  };

  return (
    <form
      className={styles.Root}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      {(['correlation', 'spreadDivisor'] as const).map((name) => (
        <div key={name} className={styles.Setting}>
          <form.AppField name={name}>
            {(field) => (
              <field.TextField
                label={settingTexts[name].label}
                required
                inputMode="decimal"
                autoComplete="off"
                className={styles.Number}
                description={<Prose size="sm">{settingTexts[name].description}</Prose>}
              />
            )}
          </form.AppField>
          <Guidance name={name} />
        </div>
      ))}

      <div className={styles.Setting}>
        <form.AppField name="rangeConfidence">
          {(field) => (
            <field.RadioGroupField
              label={settingTexts.rangeConfidence.label}
              options={confidenceOptions}
              required
              description={<Prose size="sm">{settingTexts.rangeConfidence.description}</Prose>}
            />
          )}
        </form.AppField>
        <Guidance name="rangeConfidence" />
      </div>

      {problem && <SaveProblemMessage problem={problem} subject="estimation" onLoadLatest={() => setConfirmingReload(true)} />}

      <div className={styles.Actions}>
        <Button
          variant="secondary"
          disabled={isDefault}
          focusableWhenDisabled
          onClick={() => {
            for (const name of fieldNames) {
              form.setFieldValue(name, defaults[name]);
            }
          }}
        >
          Use defaults
        </Button>
        <form.AppForm>
          <form.SubmitButton disableWhenUnchanged disabled={problem?.kind === 'gone'} focusableWhenDisabled>
            Save<span className={styles.SrOnly}> estimation settings</span>
          </form.SubmitButton>
        </form.AppForm>
      </div>

      <LoadLatestDialog
        subject="estimation"
        open={confirmingReload}
        onOpenChange={setConfirmingReload}
        onConfirm={() => void loadLatest()}
      />
    </form>
  );
}

/** Text of its own below the field: linked to it, a screen reader would read the table as one long sentence (research R-15) */
function Guidance({ name }: { name: EstimationSettingName }) {
  const { label, guidance, example, sources } = settingTexts[name];
  const context = <span className={styles.SrOnly}> for {label}</span>;

  return (
    <Prose size="sm" className={styles.Guidance}>
      <h3>How to choose{context}</h3>
      {guidance}
      <h3>Example{context}</h3>
      {example}
      <h3>Sources{context}</h3>
      <SourceList sources={sources} />
    </Prose>
  );
}
