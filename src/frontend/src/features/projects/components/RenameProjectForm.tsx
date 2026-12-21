import { useStore } from '@tanstack/react-form';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { isProjectGone, projectKeys, projectQuery, useRenameProject, type Project } from '../api';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { nameMaxLength } from '../limits';
import { projectNameFormSchema } from '../schemas';
import styles from './ProjectForm.module.scss';
import { LoadLatestDialog, SaveProblemMessage } from './SaveProblem';
import { toSaveProblem, type SaveProblem } from './toSaveProblem';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

const fieldNames = ['name'] as const;

export interface RenameProjectFormProps {
  project: Project;
}

/**
 * The project name, editable (FR-026 to FR-028). Same starting-value rule as the description form:
 * the name and version come from `project` at mount and from the form's own saves only.
 */
export function RenameProjectForm({ project }: RenameProjectFormProps) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const renameProject = useRenameProject(project.id);
  const [saved, setSaved] = useState(() => ({ name: project.name, version: project.version }));
  const [problem, setProblem] = useState<SaveProblem>();
  const [confirmingReload, setConfirmingReload] = useState(false);

  const form = useAppForm({
    defaultValues: { name: saved.name },
    validators: { onChange: projectNameFormSchema },
    onSubmit: async ({ value, formApi }) => {
      setProblem(undefined);
      try {
        const result = await renameProject.mutateAsync({ name: projectNameFormSchema.parse(value).name, version: saved.version });
        setSaved({ name: result.name, version: result.version });
        formApi.reset({ name: result.name });
        toast.success({ title: 'Name saved' });
      } catch (error) {
        setProblem(toSaveProblem(error, fieldNames, 'The name could not be saved. Try again.'));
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

  const loadLatest = async () => {
    setConfirmingReload(false);
    try {
      const latest = await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 });
      setSaved({ name: latest.name, version: latest.version });
      form.reset({ name: latest.name });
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
      <form.AppField name="name">
        {(field) => (
          <field.TextField label="Project name" required autoComplete="off" description={`Up to ${nameMaxLength} characters.`} />
        )}
      </form.AppField>

      {problem && <SaveProblemMessage problem={problem} onLoadLatest={() => setConfirmingReload(true)} />}

      <div className={styles.Actions}>
        <form.AppForm>
          <form.SubmitButton disableWhenUnchanged disabled={problem?.kind === 'gone'}>
            Save name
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
