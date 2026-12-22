import { useSuspenseQuery } from '@tanstack/react-query';
import { projectQuery } from '../api';

export interface ProjectNameProps {
  /** The parameters of the project's route */
  params: Readonly<Record<string, string>>;
}

/** A project's current name; it follows a rename at the same moment as the page heading */
export function ProjectName({ params }: ProjectNameProps) {
  const { data: project } = useSuspenseQuery(projectQuery(params.projectId));
  return project.name;
}
