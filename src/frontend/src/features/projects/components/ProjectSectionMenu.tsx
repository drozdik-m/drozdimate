import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink } from '@tanstack/react-router';
import { ArchiveX } from 'lucide-react';
import { SectionLayout } from '@/components/layout/SectionLayout';
import { projectDocumentsQuery } from '../api';
import { useSubmenu } from '../hooks/useSubmenu';
import { projectSections } from '../sections';
import { settingsPages } from '../settingsPages';

export interface ProjectSectionMenuProps {
  projectId: string;
}

/**
 * The sections of a project, with its documents below "Documents" (research R-10) and the pages of Settings below "Settings"
 * (014 FR-007). Key it by project, so another project starts anew.
 * It never waits for the documents: until they are known there is no arrow, and the sections open as usual.
 */
export function ProjectSectionMenu({ projectId }: ProjectSectionMenuProps) {
  const { data: documents } = useQuery(projectDocumentsQuery(projectId));
  const documentsRoot = `/projects/${projectId}/documents`;
  const documentsMenu = useSubmenu(documentsRoot, { quiet: ['new'] });
  const settingsRoot = `/projects/${projectId}/settings`;
  const settingsMenu = useSubmenu(settingsRoot);

  return (
    <SectionLayout.Nav aria-label="Project sections">
      {/* The router links set aria-current="page" on the page in the address */}
      <SectionLayout.NavItem
        href={`/projects/${projectId}/summary`}
        icon={<projectSections.summary.icon />}
        render={<RouterLink to="/projects/$projectId/summary" params={{ projectId }} />}
      >
        {projectSections.summary.text}
      </SectionLayout.NavItem>
      <SectionLayout.NavGroup
        label={projectSections.documents.text}
        href={documentsRoot}
        icon={<projectSections.documents.icon />}
        render={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} activeOptions={{ exact: true }} />}
        containsCurrent={documentsMenu.opened !== ''}
        // Also on the overview itself, where the address stays the same
        onClick={() => documentsMenu.setExpanded(true)}
        expanded={documentsMenu.expanded}
        onExpandedChange={documentsMenu.setExpanded}
        toggleLabel={documentsMenu.expanded ? 'Hide documents' : 'Show documents'}
      >
        {documents?.items.map(({ id, name, state }) => (
          <SectionLayout.NavSubItem
            key={id}
            href={`${documentsRoot}/${id}`}
            render={<RouterLink to="/projects/$projectId/documents/$documentId" params={{ projectId, documentId: id }} />}
            mark={state === 'outdated' ? { icon: <ArchiveX />, text: 'outdated' } : undefined}
          >
            {name}
          </SectionLayout.NavSubItem>
        ))}
      </SectionLayout.NavGroup>
      <SectionLayout.NavItem
        href={`/projects/${projectId}/boundaries`}
        icon={<projectSections.boundaries.icon />}
        render={<RouterLink to="/projects/$projectId/boundaries" params={{ projectId }} />}
      >
        {projectSections.boundaries.text}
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
        href={`/projects/${projectId}/risks`}
        icon={<projectSections.risks.icon />}
        render={<RouterLink to="/projects/$projectId/risks" params={{ projectId }} />}
      >
        {projectSections.risks.text}
      </SectionLayout.NavItem>
      <SectionLayout.NavItem
        href={`/projects/${projectId}/variants`}
        icon={<projectSections.variants.icon />}
        render={<RouterLink to="/projects/$projectId/variants" params={{ projectId }} />}
      >
        {projectSections.variants.text}
      </SectionLayout.NavItem>
      <SectionLayout.NavItem
        href={`/projects/${projectId}/export`}
        icon={<projectSections.export.icon />}
        render={<RouterLink to="/projects/$projectId/export" params={{ projectId }} />}
      >
        {projectSections.export.text}
      </SectionLayout.NavItem>
      <SectionLayout.NavGroup
        label={projectSections.settings.text}
        href={settingsRoot}
        icon={<projectSections.settings.icon />}
        render={<RouterLink to="/projects/$projectId/settings" params={{ projectId }} activeOptions={{ exact: true }} />}
        containsCurrent={settingsMenu.opened !== ''}
        onClick={() => settingsMenu.setExpanded(true)}
        expanded={settingsMenu.expanded}
        onExpandedChange={settingsMenu.setExpanded}
        toggleLabel={settingsMenu.expanded ? 'Hide settings pages' : 'Show settings pages'}
      >
        {Object.values(settingsPages).map(({ path, icon: Icon, text }) => (
          <SectionLayout.NavSubItem
            key={path}
            href={`${settingsRoot}/${path}`}
            icon={<Icon />}
            render={<RouterLink to={`/projects/$projectId/settings/${path}`} params={{ projectId }} />}
          >
            {text}
          </SectionLayout.NavSubItem>
        ))}
      </SectionLayout.NavGroup>
    </SectionLayout.Nav>
  );
}
