import { useStore } from '@tanstack/react-form';
import { Link as RouterLink } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Link } from '@/components/ui/Link';
import { Prose } from '@/components/ui/Prose';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { isWarrantyChanged, type Warranty } from '../api';
import { defaultWarranty, warrantyMax, warrantyMin } from '../limits';
import { warrantyFormSchema, type WarrantyFormValues } from '../schemas';
import styles from './ProjectForm.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import { toSaveProblem, type SaveProblem } from './toSaveProblem';

const fieldNames = ['warranty'] as const;

export interface WarrantyFormProps {
  projectId: string;
  warranty: Warranty;
  /** Stores the warranty with the version it was edited from. Resolves with the stored one, rejects with the error */
  onSave: (warranty: Warranty) => Promise<Warranty>;
  /** Fetches the warranty as stored now */
  onLoadLatest: () => Promise<Warranty>;
  /** The form has unsaved changes. Pass the same function while the page stays */
  onDirtyChange: (dirty: boolean) => void;
}

const valuesOf = ({ percent }: Warranty): WarrantyFormValues => ({ warranty: percent });

function toProblem(error: unknown, fallback: string): SaveProblem {
  return isWarrantyChanged(error) ? { kind: 'changed' } : toSaveProblem(error, fieldNames, fallback);
}

/**
 * The warranty of a project in percent, with what it is for (013 FR-003, 014 FR-012 and FR-018).
 * Same starting-value rule as the project name: from `warranty` at mount, from the form's own saves and from "Load latest" only.
 */
export function WarrantyForm({ projectId, warranty, onSave, onLoadLatest, onDirtyChange }: WarrantyFormProps) {
  const toast = useToast();
  const [saved, setSaved] = useState(warranty);
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);

  const form = useAppForm({
    defaultValues: valuesOf(saved),
    validators: { onChange: warrantyFormSchema },
    onSubmit: async ({ value, formApi }) => {
      // The schema refuses an empty field before this runs
      if (value.warranty === null) {
        return;
      }
      setProblem(undefined);
      try {
        const stored = await onSave({ percent: value.warranty, version: saved.version });
        setSaved(stored);
        formApi.reset(valuesOf(stored));
        toast.success({ title: 'Warranty saved' });
      } catch (error) {
        setProblem(toProblem(error, 'The warranty could not be saved. Try again.'));
        if (error instanceof ApiError) {
          setServerFieldErrors(formApi, toFieldErrors(error, fieldNames).fields);
        }
      }
    },
  });

  const isUnchanged = useStore(form.store, (state) => state.isDefaultValue);
  const isDefault = useStore(form.store, ({ values }) => values.warranty === defaultWarranty);

  useEffect(() => onDirtyChange(!isUnchanged), [isUnchanged, onDirtyChange]);

  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await onLoadLatest();
      setSaved(latest);
      form.reset(valuesOf(latest));
      setProblem(undefined);
    } catch (error) {
      setProblem(toProblem(error, 'The latest warranty could not be loaded. Try again.'));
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
      <Prose>
        <p>
          Extra effort for fixing defects free of charge after delivery, as a percentage on top of the estimate. The default is {defaultWarranty}&nbsp;%.
        </p>
        <p>
          What may go wrong during the project belongs in the project&apos;s{' '}
          <Link href={`/projects/${projectId}/risks`} render={<RouterLink to="/projects/$projectId/risks" params={{ projectId }} />}>
            Risks section
          </Link>
          , which has its own reserve.
        </p>
      </Prose>

      <form.AppField name="warranty">
        {(field) => (
          <field.NumberField
            label="Warranty"
            suffix="%"
            min={warrantyMin}
            max={warrantyMax}
            required
            // In an English browser "2,5" would silently become 25. In Czech, a comma and a point both start decimals, which are refused
            locale="cs"
            className={styles.Percent}
          />
        )}
      </form.AppField>

      {problem && <SaveProblemMessage problem={problem} subject="warranty" onLoadLatest={() => setConfirmingReload(true)} />}

      <div className={styles.Actions}>
        <Button variant="secondary" disabled={isDefault} focusableWhenDisabled onClick={() => form.setFieldValue('warranty', defaultWarranty)}>
          Use default
        </Button>
        <form.AppForm>
          <form.SubmitButton disableWhenUnchanged disabled={problem?.kind === 'gone'} focusableWhenDisabled>
            Save<span className={styles.SrOnly}> warranty</span>
          </form.SubmitButton>
        </form.AppForm>
      </div>

      <LoadLatestDialog
        subject="warranty"
        open={confirmingReload}
        onOpenChange={setConfirmingReload}
        onConfirm={() => void loadLatest()}
      />
    </form>
  );
}
