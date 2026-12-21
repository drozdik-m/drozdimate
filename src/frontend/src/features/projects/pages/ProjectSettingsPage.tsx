import { useSuspenseQuery } from '@tanstack/react-query';
import { projectQuery } from '../api';
import { DeleteProjectArea } from '../components/DeleteProjectArea';
import { RenameProjectForm } from '../components/RenameProjectForm';
import styles from './ProjectSettingsPage.module.scss';

export interface ProjectSettingsPageProps {
  projectId: string;
}

/** The Settings section of a project: its name, then the danger area */
export function ProjectSettingsPage({ projectId }: ProjectSettingsPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));

  return (
    <div className={styles.Root}>
      <section className={styles.Section} aria-labelledby="settings-name-heading">
        <h2 id="settings-name-heading" className={styles.Heading}>
          Name
        </h2>
        <RenameProjectForm key={project.id} project={project} />
      </section>
      <DeleteProjectArea project={project} />
    </div>
  );
}
