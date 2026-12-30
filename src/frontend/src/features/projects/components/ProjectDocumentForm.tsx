import { useStore } from '@tanstack/react-form';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Button } from '@/components/ui/Button';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { plainNumber } from '@/lib/numbers';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { documentContentMaxLength, documentShortDescriptionMaxLength } from '../limits';
import { projectDocumentFormSchema, type ProjectDocumentFormValues } from '../schemas';
import { MarkdownTabs, type MarkdownTab } from './MarkdownTabs';
import styles from './ProjectDocumentForm.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import { toSaveProblem, type SaveProblem } from './toSaveProblem';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

/** In the order of the form */
const fieldNames = ['name', 'shortDescription', 'origin', 'content'] as const;

type FieldName = (typeof fieldNames)[number];

const markdownHint = 'Markdown: # Heading, **bold**, *italic*, - list item, [link](https://example.com).';

/** The stored texts of a document with the version they were loaded with */
export interface ProjectDocumentTexts extends ProjectDocumentFormValues {
  version: string;
}

export interface ProjectDocumentFormProps {
  /** The document to edit; leave it out to add one. Only its value at the start counts */
  document?: ProjectDocumentTexts;
  /** The names of the project's other documents, for the quick name check. Pass the same array while they stay the same */
  otherNames: readonly string[];
  /**
   * Stores the texts: a save with the version, or an add without one.
   * Resolves with the stored texts, or with `undefined` when the page dealt with the outcome itself, such as by opening the new document.
   * Rejects with the error otherwise; the form shows it.
   */
  onSave: (values: ProjectDocumentFormValues, version: string | undefined) => Promise<ProjectDocumentTexts | undefined>;
  /** Fetches the texts as stored now. Resolves with `undefined` when the document no longer exists */
  onLoadLatest?: () => Promise<ProjectDocumentTexts | undefined>;
  /** Leaves the form. The person has agreed to lose unsaved changes */
  onClose: () => void;
  /** Someone deleted the document meanwhile: the texts can be saved as another document or discarded */
  deletedElsewhere?: boolean;
  /** The form has unsaved changes. Pass the same function while the page stays */
  onDirtyChange?: (dirty: boolean) => void;
}

const emptyValues: ProjectDocumentFormValues = { name: '', shortDescription: '', origin: '', content: '' };

const valuesOf = ({ name, shortDescription, origin, content }: ProjectDocumentFormValues): ProjectDocumentFormValues => ({
  name,
  shortDescription,
  origin,
  content,
});

/**
 * The four texts of a document as fields, for adding and for editing (FR-012 to FR-015).
 * The starting texts and the version come from `document` at mount, from the form's own saves and from "Load latest",
 * never from a background refetch, so typed text is never replaced.
 */
export function ProjectDocumentForm({
  document: stored,
  otherNames,
  onSave,
  onLoadLatest,
  onClose,
  deletedElsewhere = false,
  onDirtyChange,
}: ProjectDocumentFormProps) {
  const [saved, setSaved] = useState(() => ({ values: stored ? valuesOf(stored) : emptyValues, version: stored?.version }));
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);
  const [confirmingClose, setConfirmingClose] = useState(false);
  const [tabs, setTabs] = useState<{ shortDescription: MarkdownTab; content: MarkdownTab }>({ shortDescription: 'write', content: 'write' });
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const schema = useMemo(() => projectDocumentFormSchema(otherNames), [otherNames]);

  // The field can be far above the button that was pressed, or behind a preview
  const focusField = (name: FieldName | undefined) => {
    if (name === undefined) {
      return;
    }
    flushSync(() => setTabs((current) => ({ ...current, [name]: 'write' })));
    formRef.current?.querySelector<HTMLElement>(`[name="${name}"]`)?.focus();
  };

  const form = useAppForm({
    defaultValues: saved.values,
    validators: { onChange: schema },
    onSubmitInvalid: ({ formApi }) => focusField(fieldNames.find((name) => (formApi.getFieldMeta(name)?.errors.length ?? 0) > 0)),
    onSubmit: async ({ value, formApi }) => {
      setProblem(undefined);
      try {
        const result = await onSave({ ...value, name: value.name.trim(), origin: value.origin.trim() }, deletedElsewhere ? undefined : saved.version);
        if (result) {
          const typed = formApi.state.values;
          setSaved({ values: valuesOf(result), version: result.version });
          formApi.reset(valuesOf(result));
          // What was typed while the save ran is newer than the stored text
          for (const name of fieldNames) {
            if (typed[name] !== value[name]) {
              formApi.setFieldValue(name, typed[name]);
            }
          }
        }
      } catch (error) {
        setProblem(toSaveProblem(error, fieldNames, 'The document could not be saved. Try again.'));
        if (error instanceof ApiError) {
          const { fields } = toFieldErrors(error, fieldNames);
          setServerFieldErrors(formApi, fields);
          focusField(fieldNames.find((name) => fields[name] !== undefined));
        }
      }
    },
  });

  const isUnchanged = useStore(form.store, (state) => state.isDefaultValue);
  const isSubmitting = useStore(form.store, (state) => state.isSubmitting);
  const isDirty = deletedElsewhere || !isUnchanged;
  const blocker = useUnsavedChangesGuard(isDirty);

  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

  useEffect(() => nameRef.current?.focus(), []);

  // The bar covers the bottom edge of the window: the page scrolls fields and the line being typed clear of it, and toasts stand above it
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar || typeof ResizeObserver === 'undefined') {
      return;
    }
    const page = window.document.documentElement;
    const observer = new ResizeObserver(() => {
      page.style.setProperty('--bottom-bar-size', `${plainNumber(bar.offsetHeight)}px`);
    });
    observer.observe(bar);
    return () => {
      observer.disconnect();
      page.style.removeProperty('--bottom-bar-size');
    };
  }, []);

  // Replaces the typed texts with the document as stored now; only after the person confirms
  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await onLoadLatest?.();
      if (latest) {
        setSaved({ values: valuesOf(latest), version: latest.version });
        form.reset(valuesOf(latest));
      }
      setProblem(undefined);
    } catch (error) {
      setProblem(toSaveProblem(error, fieldNames, 'The latest version could not be loaded. Try again.'));
    }
  };

  return (
    <form
      ref={formRef}
      className={styles.Root}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}
    >
      <form.AppField name="name">{(field) => <field.TextField ref={nameRef} label="Name" required autoComplete="off" />}</form.AppField>

      <MarkdownTabs
        label="Short description view"
        tab={tabs.shortDescription}
        onTabChange={(tab) => setTabs((current) => ({ ...current, shortDescription: tab }))}
        preview={
          <form.Subscribe selector={(state) => state.values.shortDescription}>
            {(shortDescription) => <MarkdownView source={shortDescription} />}
          </form.Subscribe>
        }
      >
        <form.AppField name="shortDescription">
          {(field) => (
            <field.TextAreaField
              label="Short description"
              description={markdownHint}
              rows={3}
              unlimitedHeight
              maxLength={documentShortDescriptionMaxLength}
              monospace
              spellCheck
            />
          )}
        </form.AppField>
      </MarkdownTabs>

      <form.AppField name="origin">
        {(field) => (
          <field.TextField
            label="Origin"
            description="Where the document comes from, such as a link to the original file or who sent it."
            autoComplete="off"
          />
        )}
      </form.AppField>

      <MarkdownTabs
        label="Content view"
        tab={tabs.content}
        onTabChange={(tab) => setTabs((current) => ({ ...current, content: tab }))}
        preview={
          <form.Subscribe selector={(state) => state.values.content}>{(content) => <MarkdownView source={content} />}</form.Subscribe>
        }
      >
        <form.AppField name="content">
          {(field) => (
            <field.TextAreaField
              label="Content"
              description={markdownHint}
              unlimitedHeight
              maxLength={documentContentMaxLength}
              monospace
              spellCheck
            />
          )}
        </form.AppField>
      </MarkdownTabs>

      <div ref={barRef} className={styles.Bar}>
        {deletedElsewhere && (
          <SaveProblemMessage
            problem={{ kind: 'documentGone' }}
            subject="document"
            onLoadLatest={() => {}}
            onSaveAsNew={() => void form.handleSubmit()}
            onDiscard={onClose}
            savingAsNew={isSubmitting}
          />
        )}
        {problem && <SaveProblemMessage problem={problem} subject="document" onLoadLatest={() => setConfirmingReload(true)} />}
        {!deletedElsewhere && (
          <div className={styles.Actions}>
            <Button variant="secondary" className={styles.Action} onClick={() => (isDirty ? setConfirmingClose(true) : onClose())}>
              Close
            </Button>
            <form.AppForm>
              <form.SubmitButton
                disableWhenUnchanged={stored !== undefined}
                disabled={problem?.kind === 'gone'}
                // Focus stays here after a save, when the button disables
                focusableWhenDisabled
                className={styles.Action}
              >
                Save
              </form.SubmitButton>
            </form.AppForm>
          </div>
        )}
      </div>

      <LoadLatestDialog subject="document" open={confirmingReload} onOpenChange={setConfirmingReload} onConfirm={() => void loadLatest()} />
      <UnsavedChangesDialog
        open={blocker.status === 'blocked' || confirmingClose}
        onStay={() => {
          setConfirmingClose(false);
          blocker.reset?.();
        }}
        onLeave={() => {
          if (blocker.status === 'blocked') {
            blocker.proceed();
          } else {
            setConfirmingClose(false);
            onClose();
          }
        }}
      />
    </form>
  );
}
