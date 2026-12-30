import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { ApiError } from '@/lib/api/errors';
import { setServerFieldErrors, toFieldErrors, useAppForm } from '@/lib/forms';
import { formatNumber } from '@/lib/numbers';
import { useCreateProject } from '../api';
import { nameMaxLength } from '../limits';
import { projectNameFormSchema } from '../schemas';
import styles from './CreateProjectDialog.module.scss';

export interface CreateProjectDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Asks for a name, creates the project and opens it. Cancelling creates nothing. */
export function CreateProjectDialog({ open, onOpenChange }: CreateProjectDialogProps) {
  const navigate = useNavigate();
  const createProject = useCreateProject();
  const [formError, setFormError] = useState<string>();

  const form = useAppForm({
    defaultValues: { name: '' },
    validators: { onChange: projectNameFormSchema },
    onSubmit: async ({ value, formApi }) => {
      setFormError(undefined);
      try {
        const project = await createProject.mutateAsync(projectNameFormSchema.parse(value).name);
        onOpenChange(false);
        await navigate({ to: '/projects/$projectId', params: { projectId: project.id } });
      } catch (error) {
        const errors = error instanceof ApiError ? toFieldErrors(error, ['name'], { fallback: 'The project could not be created. Try again.' }) : undefined;
        setServerFieldErrors(formApi, errors?.fields ?? {});
        setFormError(errors ? errors.form : 'The server could not be reached. Try again.');
      }
    },
  });

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(next) => {
        // The request cannot be abandoned halfway; it is short
        if (!form.state.isSubmitting) {
          onOpenChange(next);
        }
      }}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) {
          form.reset();
          setFormError(undefined);
        }
      }}
    >
      <AlertDialog.Popup>
        <AlertDialog.Title>New project</AlertDialog.Title>
        <form
          className={styles.Form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void form.handleSubmit();
          }}
        >
          <form.AppField name="name">
            {(field) => (
              <field.TextField
                label="Name"
                required
                autoComplete="off"
                description={`Up to ${formatNumber(nameMaxLength)} characters. You can change it later.`}
              />
            )}
          </form.AppField>
          {formError && (
            <p className={styles.Error} role="alert">
              {formError}
            </p>
          )}
          <AlertDialog.Actions>
            <AlertDialog.Close>Cancel</AlertDialog.Close>
            <form.AppForm>
              <form.SubmitButton>Create project</form.SubmitButton>
            </form.AppForm>
          </AlertDialog.Actions>
        </form>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  );
}
