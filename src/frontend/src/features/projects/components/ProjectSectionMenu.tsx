import { useQuery } from '@tanstack/react-query';
import { Link as RouterLink, useLocation } from '@tanstack/react-router';
import { ArchiveX } from 'lucide-react';
import { useState } from 'react';
import { SectionLayout } from '@/components/layout/SectionLayout';
import { projectDocumentsQuery } from '../api';
import { projectSections } from '../sections';

export interface ProjectSectionMenuProps {
  projectId: string;
}

/**
 * The sections of a project, with its documents below "Documents" (research R-10). Key it by project, so another project starts anew.
 * It never waits for the documents: until they are known there is no arrow, and the sections open as usual.
 */
export function ProjectSectionMenu({ projectId }: ProjectSectionMenuProps) {
  const { data: documents } = useQuery(projectDocumentsQuery(projectId));
  const pathname = useLocation({ select: (location) => location.pathname });
  const root = `/projects/${projectId}/documents`;
  const isInside = pathname === root || pathname.startsWith(`${root}/`);
  /** What is open below the overview: a document's id, "new", or nothing */
  const opened = isInside ? pathname.slice(root.length + 1) : '';

  const [expanded, setExpanded] = useState(isInside);
  const [previous, setPrevious] = useState({ pathname, isInside });
  // Entering the section or opening a document unfolds the entries. Everything else leaves them as the person chose
  if (previous.pathname !== pathname) {
    setPrevious({ pathname, isInside });
    if (isInside && (!previous.isInside || (opened !== '' && opened !== 'new'))) {
      setExpanded(true);
    }
  }

  return (
    <SectionLayout.Nav aria-label="Project sections">
      {/* The router links set aria-current="page" on the page in the address */}
      <SectionLayout.NavGroup
        label={projectSections.documents.text}
        href={root}
        icon={<projectSections.documents.icon />}
        render={<RouterLink to="/projects/$projectId/documents" params={{ projectId }} activeOptions={{ exact: true }} />}
        containsCurrent={opened !== ''}
        // Also on the overview itself, where the address stays the same
        onClick={() => setExpanded(true)}
        expanded={expanded}
        onExpandedChange={setExpanded}
        toggleLabel={expanded ? 'Hide documents' : 'Show documents'}
      >
        {documents?.items.map(({ id, name, state }) => (
          <SectionLayout.NavSubItem
            key={id}
            href={`${root}/${id}`}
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
        href={`/projects/${projectId}/settings`}
        icon={<projectSections.settings.icon />}
        render={<RouterLink to="/projects/$projectId/settings" params={{ projectId }} />}
      >
        {projectSections.settings.text}
      </SectionLayout.NavItem>
    </SectionLayout.Nav>
  );
}
