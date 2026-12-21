import { useStore } from '@tanstack/react-form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MarkdownView } from '@/components/ui/MarkdownView';
import { Tabs } from '@/components/ui/Tabs';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { isProjectGone, projectKeys, projectQuery, useUpdateProjectDescription, type Project } from '../api';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { descriptionMaxLength } from '../limits';
import { projectDescriptionFormSchema } from '../schemas';
import styles from './ProjectForm.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import { toSaveProblem, type SaveProblem } from './toSaveProblem';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

const fieldNames = ['description'] as const;

export interface ProjectDescriptionFormProps {
  project: Project;
}

/**
 * Write / Preview editor for the description (FR-019 to FR-025).
 * The starting text and version come from `project` when the form mounts and from its own saves, never from a
 * background refetch, so typed text is never replaced (contracts/frontend.md "Behaviour rules").
 */
export function ProjectDescriptionForm({ project }: ProjectDescriptionFormProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const updateDescription = useUpdateProjectDescription(project.id);
  const [saved, setSaved] = useState(() => ({ description: project.description, version: project.version }));
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);

  const form = useAppForm({
    defaultValues: { description: saved.description },
    validators: { onChange: projectDescriptionFormSchema },
    onSubmit: async ({ value, formApi }) => {
      setProblem(undefined);
      try {
        const result = await updateDescription.mutateAsync({ description: value.description, version: saved.version });
        setSaved({ description: result.description, version: result.version });
        formApi.reset({ description: result.description });
        toast.success({ title: 'Description saved' });
      } catch (error) {
        setProblem(toSaveProblem(error, fieldNames, 'The description could not be saved. Try again.'));
        if (isProjectGone(error)) {
          void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
        } else if (error instanceof ApiError) {
          setServerFieldErrors(formApi, toFieldErrors(error, fieldNames).fields);
        }
      }
    },
  });

  const isUnchanged = useStore(form.store, (state) => state.isDefaultValue);
  const blocker = useUnsavedChangesGuard(!isUnchanged);

  // Replaces the typed text with the project as stored now; only after the person confirms
  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 });
      setSaved({ description: latest.description, version: latest.version });
      form.reset({ description: latest.description });
      setProblem(undefined);
    } catch (error) {
      setProblem(toSaveProblem(error, fieldNames, 'The latest version could not be loaded. Try again.'));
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
      <Tabs.Root defaultValue="write">
        <Tabs.List aria-label="Description view">
          <Tabs.Tab value="write">Write</Tabs.Tab>
          <Tabs.Tab value="preview">Preview</Tabs.Tab>
        </Tabs.List>
        {/* Kept mounted, so the text box keeps its text, caret and undo history while Preview shows */}
        <Tabs.Panel value="write" keepMounted>
          <form.AppField name="description">
            {(field) => (
              <field.TextAreaField
                label="Description"
                description="Markdown: # Heading, **bold**, *italic*, - list item, [link](https://example.com)."
                maxLength={descriptionMaxLength}
                monospace
                spellCheck
              />
            )}
          </form.AppField>
        </Tabs.Panel>
        <Tabs.Panel value="preview">
          <form.Subscribe selector={(state) => state.values.description}>
            {(description) => <MarkdownView source={description} />}
          </form.Subscribe>
        </Tabs.Panel>
      </Tabs.Root>

      {problem && <SaveProblemMessage problem={problem} onLoadLatest={() => setConfirmingReload(true)} />}

      <div className={styles.Actions}>
        <form.AppForm>
          <form.SubmitButton disableWhenUnchanged disabled={problem?.kind === 'gone'}>
            Save description
          </form.SubmitButton>
        </form.AppForm>
      </div>

      <LoadLatestDialog open={confirmingReload} onOpenChange={setConfirmingReload} onConfirm={() => void loadLatest()} />
      <UnsavedChangesDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
    </form>
  );
}
