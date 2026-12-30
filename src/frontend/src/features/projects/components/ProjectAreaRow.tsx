import { useStore } from '@tanstack/react-form';
import { Trash2, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { IconButton } from '@/components/ui/Button';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { plainNumber, wholeNumberOf } from '@/lib/numbers';
import { hasMoreWorkItems, isProjectAreaChanged, isProjectGone, type ProjectArea } from '../api';
import { areaDescriptionMaxLength, areaShareMax, areaShareMin } from '../limits';
import { projectAreaFormSchema, type ProjectAreaFormValues } from '../schemas';
import { DeleteProjectAreaDialog } from './DeleteProjectAreaDialog';
import styles from './ProjectAreaRow.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import type { SaveProblem } from './toSaveProblem';

const fieldNames = ['name', 'description', 'targetWorkloadShare'] as const;

/** The values a row sends when it saves; the form has checked them */
export interface ProjectAreaValues {
  name: string;
  description: string;
  targetWorkloadShare: number;
}

/** An area that is not stored yet: a new row, or a changed row whose area someone else deleted */
export interface ProjectAreaDraft {
  /** A client id, stable while the draft exists */
  id: string;
  /** The values the row starts with */
  values: ProjectAreaFormValues;
  /** The row had unsaved changes when someone else deleted its area */
  deletedElsewhere?: boolean;
}

export interface ProjectAreaRowProps {
  /** The stored area; leave it out for a draft */
  area?: ProjectArea;
  /** The draft, when the row is not stored */
  draft?: ProjectAreaDraft;
  /** The names in the other rows, saved or typed, so a taken name shows at once */
  otherNames: readonly string[];
  /**
   * Stores the row: an update with the version, or an add without one.
   * Resolves with the stored area, or with `undefined` when the page dealt with the outcome itself (the area was deleted elsewhere).
   * Rejects with the error otherwise; the row shows it.
   */
  onSave: (values: ProjectAreaValues, version: string | undefined) => Promise<ProjectArea | undefined>;
  /** How many work items the area holds; `undefined` while not known */
  workItemCount?: number;
  /** The number of work items could not be loaded */
  workItemCountFailed?: boolean;
  /** How many risks are linked to its work items; `undefined` while not known */
  linkedRiskCount?: number;
  /** Set when the risks could not be loaded */
  onRetryRisks?: () => void;
  /** They are being loaded once more */
  retryingRisks?: boolean;
  /** The person thinks about deleting the area: load the current numbers of its work items and linked risks */
  onAskDelete?: () => void;
  /** Deletes the stored area with the version the row holds and the confirmed number of work items. Resolves once the area is gone, also when it already was */
  onDelete: (version: string, workItemCount: number) => Promise<void>;
  /** Removes a draft, without asking */
  onDiscard: () => void;
  /** The row has unsaved changes, or is a draft */
  onDirtyChange: (dirty: boolean) => void;
  /** The share typed in the row, `null` while it is no whole number; for the total with unsaved changes */
  onShareChange: (share: number | null) => void;
  /** Fetches the area as stored now. Resolves with `undefined` when it no longer exists */
  onLoadLatest: () => Promise<ProjectArea | undefined>;
  /** The drag handle, from `SortableList.Handle` */
  handle: ReactNode;
  /** Puts focus in the name field when the row appears, for a new draft */
  autoFocusName?: boolean;
}

interface Saved {
  values: ProjectAreaFormValues;
  /** `undefined` for a draft */
  version: string | undefined;
}

const savedFrom = (area: ProjectArea): Saved => ({
  values: { name: area.name, description: area.description, targetWorkloadShare: plainNumber(area.targetWorkloadShare) },
  version: area.version,
});

/** "10" and "10 " are the same share. A text that is no number differs from every stored one */
const isSameRow = (typed: ProjectAreaFormValues, saved: ProjectAreaFormValues) =>
  typed.name === saved.name &&
  typed.description === saved.description &&
  wholeNumberOf(typed.targetWorkloadShare) === wholeNumberOf(saved.targetWorkloadShare);

function toProblem(error: unknown, fallback: string): SaveProblem {
  if (isProjectAreaChanged(error)) {
    return { kind: 'changed' };
  }
  // A missing area is handled by the page; a 404 that reaches the row means the project is gone
  if (isProjectGone(error)) {
    return { kind: 'gone' };
  }
  if (error instanceof ApiError) {
    return { kind: 'failed', message: toFieldErrors(error, fieldNames).form ?? fallback };
  }
  return { kind: 'failed', message: 'The server could not be reached. Your changes are still here; try again.' };
}

/**
 * One area as an editable row: handle, name, description, share, Save and Delete (FR-011, FR-012).
 * The row owns its form; the page owns the requests. Its starting values come from the area when it mounts,
 * from its own saves, from "Load latest", and from a refetch only while the row is unchanged, so typed values
 * are never replaced in the background.
 */
export function ProjectAreaRow({
  area,
  draft,
  otherNames,
  onSave,
  workItemCount,
  workItemCountFailed = false,
  linkedRiskCount,
  onRetryRisks,
  retryingRisks,
  onAskDelete,
  onDelete,
  onDiscard,
  onDirtyChange,
  onShareChange,
  onLoadLatest,
  handle,
  autoFocusName = false,
}: ProjectAreaRowProps) {
  const isDraft = area === undefined;
  const [saved, setSaved] = useState<Saved>(() =>
    area ? savedFrom(area) : { values: draft?.values ?? { name: '', description: '', targetWorkloadShare: '0' }, version: undefined },
  );
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);
  const [deleting, setDeleting] = useState<{ open: boolean; pending: boolean; error?: string; hasGrown?: boolean }>({ open: false, pending: false });
  const nameRef = useRef<HTMLInputElement>(null);

  const schema = useMemo(() => projectAreaFormSchema(otherNames), [otherNames]);

  const form = useAppForm({
    defaultValues: saved.values,
    validators: { onChange: schema },
    onSubmit: async ({ value, formApi }) => {
      setProblem(undefined);
      try {
        const stored = await onSave(schema.parse(value), area ? saved.version : undefined);
        if (stored) {
          const next = savedFrom(stored);
          setSaved(next);
          formApi.reset(next.values);
        }
      } catch (error) {
        setProblem(toProblem(error, 'The area could not be saved. Try again.'));
        if (error instanceof ApiError) {
          setServerFieldErrors(formApi, toFieldErrors(error, fieldNames).fields);
        }
      }
    },
  });

  const isUnchanged = useStore(form.store, ({ values }) => isSameRow(values, saved.values));
  const share = useStore(form.store, ({ values }) => wholeNumberOf(values.targetWorkloadShare) ?? null);
  const dirty = isDraft || !isUnchanged;

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useEffect(() => onShareChange(share), [share, onShareChange]);

  // A refetch brought a version this row has not seen: take it, but only while nothing is typed and no save runs.
  // Comparing with the last version seen, not with `saved`, keeps "Load latest" and the row's own saves from being undone
  const seenVersion = useRef(area?.version);
  useLayoutEffect(() => {
    if (!area || area.version === seenVersion.current) {
      return;
    }
    seenVersion.current = area.version;
    if (area.version !== saved.version && isUnchanged && !form.state.isSubmitting) {
      const next = savedFrom(area);
      setSaved(next);
      form.reset(next.values);
    }
  }, [area, saved.version, form, isUnchanged]);

  useEffect(() => {
    if (autoFocusName) {
      nameRef.current?.focus();
    }
    // Only when the row appears
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Replaces the typed values with the area as stored now; only after the person confirms
  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await onLoadLatest();
      if (latest) {
        const next = savedFrom(latest);
        setSaved(next);
        form.reset(next.values);
      }
      setProblem(undefined);
    } catch (error) {
      setProblem(toProblem(error, 'The latest version could not be loaded. Try again.'));
    }
  };

  const confirmDelete = async () => {
    if (!saved.version || workItemCount === undefined) {
      return;
    }
    setDeleting({ open: true, pending: true });
    try {
      await onDelete(saved.version, workItemCount);
      setDeleting({ open: false, pending: false });
    } catch (error) {
      if (hasMoreWorkItems(error)) {
        setDeleting({ open: true, pending: false, hasGrown: true });
      } else if (isProjectAreaChanged(error) || isProjectGone(error)) {
        setDeleting({ open: false, pending: false });
        setProblem(toProblem(error, ''));
      } else {
        const failure = toProblem(error, 'The area could not be deleted. Try again.');
        setDeleting({ open: true, pending: false, error: failure.kind === 'failed' ? failure.message : undefined });
      }
    }
  };

  // The stored name, which does not change while typing; it tells screen-reader users which row a control is in
  const rowName = saved.values.name || 'new area';

  return (
    <div className={styles.Container}>
      <form
        className={styles.Row}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.handleSubmit();
        }}
      >
        <div className={styles.Handle}>{handle}</div>

        <form.AppField name="name">
          {(field) => (
            <field.TextField ref={nameRef} label="Name" labelContext={rowName} required className={styles.Name} autoComplete="off" />
          )}
        </form.AppField>

        <form.AppField name="description">
          {(field) => (
            <field.TextAreaField
              label="Description"
              labelContext={rowName}
              rows={2}
              maxLength={areaDescriptionMaxLength}
              className={styles.Description}
            />
          )}
        </form.AppField>

        <form.AppField name="targetWorkloadShare">
          {(field) => (
            <field.NumberField
              label="Share"
              labelContext={rowName}
              suffix="%"
              min={areaShareMin}
              max={areaShareMax}
              required
              className={styles.Share}
            />
          )}
        </form.AppField>

        <div className={styles.Footer}>
          {(draft?.deletedElsewhere || problem) && (
            <div className={styles.Messages}>
              {draft?.deletedElsewhere && (
                <p className={styles.Note}>This area was deleted by someone else. Save it to add it again, or discard it.</p>
              )}
              {problem && <SaveProblemMessage problem={problem} subject="area" onLoadLatest={() => setConfirmingReload(true)} />}
            </div>
          )}
          <div className={styles.Bar}>
            {dirty && <span className={styles.Badge}>Unsaved changes</span>}
            <div className={styles.Actions}>
              <form.AppForm>
                <form.SubmitButton
                  disabled={(!isDraft && isUnchanged) || problem?.kind === 'gone'}
                  // Focus stays here after a save, when the button disables
                  focusableWhenDisabled
                  className={styles.Action}
                >
                  Save<span className={styles.SrOnly}> {rowName}</span>
                </form.SubmitButton>
              </form.AppForm>
              {isDraft ? (
                <IconButton label={`Discard ${rowName}`} icon={<X />} variant="ghost" className={styles.Action} onClick={onDiscard} />
              ) : (
                <IconButton
                  label={`Delete ${rowName}`}
                  icon={<Trash2 />}
                  variant="ghostDanger"
                  className={styles.Action}
                  onClick={() => {
                    onAskDelete?.();
                    setDeleting({ open: true, pending: false });
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </form>

      <LoadLatestDialog subject="area" open={confirmingReload} onOpenChange={setConfirmingReload} onConfirm={() => void loadLatest()} />
      {!isDraft && (
        <DeleteProjectAreaDialog
          areaName={saved.values.name}
          workItemCount={workItemCount}
          linkedRiskCount={linkedRiskCount}
          onRetryRisks={onRetryRisks}
          retryingRisks={retryingRisks}
          hasGrown={deleting.hasGrown}
          hasUnsavedChanges={!isUnchanged}
          open={deleting.open}
          onOpenChange={(open) => setDeleting({ open, pending: false })}
          onConfirm={() => void confirmDelete()}
          pending={deleting.pending}
          error={
            deleting.error ?? (workItemCountFailed ? 'The number of work items in the area could not be loaded. Close this and try again.' : undefined)
          }
        />
      )}
    </div>
  );
}
