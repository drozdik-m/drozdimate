import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';
import { ApiError } from '@/lib/api/errors';
import { isProjectGone, useDeleteProject, type Project } from '../api';
import styles from './DeleteProjectArea.module.scss';
import { DeleteProjectDialog } from './DeleteProjectDialog';

export interface DeleteProjectAreaProps {
  project: Pick<Project, 'id' | 'name'>;
}

/** The danger area of the General settings: deletes the project for every member after two confirmations (FR-029 to FR-032) */
export function DeleteProjectArea({ project }: DeleteProjectAreaProps) {
  const navigate = useNavigate();
  const toast = useToast();
  const deleteProject = useDeleteProject(project.id);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();

  const confirm = async () => {
    setError(undefined);
    try {
      await deleteProject.mutateAsync();
    } catch (failure) {
      setError(toMessage(failure));
      return;
    }
    // A confirmed delete leaves even with an edited name on the page; there is nothing left to save
    await navigate({ to: '/', ignoreBlocker: true });
    deleteProject.forget();
    toast.success({ title: 'Project deleted', description: project.name });
  };

  return (
    <section className={styles.Root} aria-labelledby="delete-project-heading">
      <h3 id="delete-project-heading" className={styles.Heading}>
        Delete project
      </h3>
      <p className={styles.Text}>
        Deleting removes the project and its description for every member. This cannot be undone.
      </p>
      <Button variant="danger" className={styles.Button} onClick={() => setOpen(true)}>
        Delete project
      </Button>
      <DeleteProjectDialog
        projectName={project.name}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) {
            setError(undefined);
          }
        }}
        onConfirm={() => void confirm()}
        pending={deleteProject.isPending}
        error={error}
      />
    </section>
  );
}

function toMessage(failure: unknown): string {
  if (isProjectGone(failure)) {
    return 'This project no longer exists, or you are no longer a member.';
  }
  if (failure instanceof ApiError) {
    return 'The project could not be deleted. Try again.';
  }
  return 'The server could not be reached. Try again.';
}
