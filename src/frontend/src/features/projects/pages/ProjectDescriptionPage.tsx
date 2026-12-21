import { useSuspenseQuery } from '@tanstack/react-query';
import { ProjectDescriptionForm } from '../components/ProjectDescriptionForm';
import { projectQuery } from '../api';

export interface ProjectDescriptionPageProps {
  projectId: string;
}

/** The Description section of a project */
export function ProjectDescriptionPage({ projectId }: ProjectDescriptionPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));

  // Keyed by project, so moving to another project starts a fresh form
  return <ProjectDescriptionForm key={project.id} project={project} />;
}
