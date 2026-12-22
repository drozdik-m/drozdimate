import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet, Link as RouterLink } from '@tanstack/react-router';
import { ArrowLeft, FileText, Layers, ListTree, Settings } from 'lucide-react';
import { SectionLayout } from '@/components/layout/SectionLayout';
import { Link } from '@/components/ui/Link';
import { projectQuery } from '../api';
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
      {/* The way back home; the spec has people return to the list after visiting a project */}
      <Link href="/" render={<RouterLink to="/" />} className={styles.Back}>
        <ArrowLeft className={styles.BackIcon} aria-hidden="true" />
        All projects
      </Link>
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
              icon={<FileText />}
              render={<RouterLink to="/projects/$projectId/description" params={{ projectId }} />}
            >
              Description
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/areas`}
              icon={<Layers />}
              render={<RouterLink to="/projects/$projectId/areas" params={{ projectId }} />}
            >
              Areas
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/work-items`}
              icon={<ListTree />}
              render={<RouterLink to="/projects/$projectId/work-items" params={{ projectId }} />}
            >
              Work items
            </SectionLayout.NavItem>
            <SectionLayout.NavItem
              href={`/projects/${projectId}/settings`}
              icon={<Settings />}
              render={<RouterLink to="/projects/$projectId/settings" params={{ projectId }} />}
            >
              Settings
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
