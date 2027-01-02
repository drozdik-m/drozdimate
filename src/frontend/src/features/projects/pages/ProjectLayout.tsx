import { useSuspenseQuery } from '@tanstack/react-query';
import { Outlet } from '@tanstack/react-router';
import { SectionLayout } from '@/components/layout/SectionLayout';
import { projectQuery } from '../api';
import { BoundariesProvider } from '../boundaries/BoundariesProvider';
import { SessionNotice } from '../changes/SessionNotice';
import { ProjectSectionMenu } from '../components/ProjectSectionMenu';
import { ExportProvider } from '../export/ExportProvider';
import { RisksProvider } from '../risks/RisksProvider';
import { VariantsProvider } from '../variants/VariantsProvider';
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
        <BoundariesProvider key={projectId} projectId={projectId}>
          <RisksProvider key={projectId} projectId={projectId}>
            <VariantsProvider key={projectId} projectId={projectId}>
              {/* What was chosen for an export stays while the member looks at other sections */}
              <ExportProvider key={projectId}>
                <SessionNotice />
                <SectionLayout.Root>
                  <ProjectSectionMenu key={projectId} projectId={projectId} />
                  <SectionLayout.Content>
                    <Outlet />
                  </SectionLayout.Content>
                </SectionLayout.Root>
              </ExportProvider>
            </VariantsProvider>
          </RisksProvider>
        </BoundariesProvider>
      </WorkItemsProvider>
    </section>
  );
}
