import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, Link as RouterLink } from '@tanstack/react-router';
import { SectionLayout } from '@/components/layout/SectionLayout';
import { projectQuery } from '../api';
import { projectSections } from '../sections';
import { SessionNotice } from '../workItems/SessionNotice';
import { WorkItemsProvider } from '../workItems/WorkItemsProvider';
import styles from './ProjectLayout.module.scss';

export interface ProjectLayoutProps {
  projectId: string;
}

/** A project's page: its name as the heading, the section menu (left; a row on narrow screens) and the selected section */
export function ProjectLayout({ projectId }: ProjectLayoutProps) {
  // The route loader fetched it, so this never suspends on the first render
  const { data: project } = useSuspenseQuery(projectQuery(projectId));

  return (
    <section className={styles.Root} aria-labelledby="project-heading">
      <h1 id="project-heading" className={styles.Heading}>
        {project.name}
      </h1>
      {/* For every section, so changes on their way and "Undo" survive switching between them */}
      <WorkItemsProvider key={projectId} projectId={projectId}>
        <SessionNotice />
        <SectionLayout.Root>
          <SectionLayout.Nav aria-label="Project sections">
            {/* The router link sets aria-current="page" on the section in the address */}
            <SectionLayout.NavItem
              href={`/projects/${projectId}/description`}
              icon={<projectSections.description.icon />}
              render={<RouterLink to="/projects/$projectId/description" params={{ projectId }} />}
            >
              {projectSections.description.text}
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/areas`}
              icon={<projectSections.areas.icon />}
              render={<RouterLink to="/projects/$projectId/areas" params={{ projectId }} />}
            >
              {projectSections.areas.text}
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/work-items`}
              icon={<projectSections.workItems.icon />}
              render={<RouterLink to="/projects/$projectId/work-items" params={{ projectId }} />}
            >
              {projectSections.workItems.text}
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/settings`}
              icon={<projectSections.settings.icon />}
              render={<RouterLink to="/projects/$projectId/settings" params={{ projectId }} />}
            >
              {projectSections.settings.text}
            </SectionLayout.NavItem>
          </SectionLayout.Nav>
          <SectionLayout.Content>
            <Outlet />
          </SectionLayout.Content>
        </SectionLayout.Root>
      </WorkItemsProvider>
    </section>
  );
}
