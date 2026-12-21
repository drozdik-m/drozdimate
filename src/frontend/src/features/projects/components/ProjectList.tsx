import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { projectListQuery } from '../api';
import styles from './ProjectList.module.scss';

export interface ProjectListProps {
  /** Opens the create dialog from the empty state */
  onCreateProject: () => void;
}

/** The signed-in person's projects in the server's order, each a card linking to the project */
export function ProjectList({ onCreateProject }: ProjectListProps) {
  const projects = useQuery(projectListQuery);

  if (projects.isPending) {
    return <LoadingState label="Loading your projects…" />;
  }

  if (projects.isError) {
    return (
      <InlineError
        message="Your projects could not be loaded."
        onRetry={() => void projects.refetch()}
        retrying={projects.isFetching}
      />
    );
  }

  if (projects.data.length === 0) {
    return (
      <EmptyState
        title="No projects yet"
        action={
          <Button iconStart={<Plus />} onClick={onCreateProject}>
            New project
          </Button>
        }
      >
        <p>Projects you create or are a member of appear here.</p>
      </EmptyState>
    );
  }

  return (
    <ul className={styles.List} aria-label="Projects">
      {projects.data.map((project) => (
        <Card.Root key={project.id} interactive render={<li />}>
          <Card.Title level={2}>
            <Card.Link
              href={`/projects/${project.id}`}
              render={<RouterLink to="/projects/$projectId" params={{ projectId: project.id }} />}
            >
              {project.name}
            </Card.Link>
          </Card.Title>
        </Card.Root>
      ))}
    </ul>
  );
}
