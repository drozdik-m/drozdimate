import { Link as RouterLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Link } from '@/components/ui/Link';
import { projectSections } from '../sections';

const paths = {
  areas: { path: 'areas', text: projectSections.areas.text },
  workItems: { path: 'work-items', text: projectSections.workItems.text },
  risks: { path: 'risks', text: projectSections.risks.text },
  boundaries: { path: 'boundaries', text: projectSections.boundaries.text },
  variants: { path: 'variants', text: projectSections.variants.text },
} as const;

export interface SectionLinkProps {
  projectId: string;
  to: keyof typeof paths;
  /** Leads to one entry of the section, such as `item-{id}`. Without it, the heading of the section gets the focus */
  hash?: string;
  /** The name of the section by default */
  children?: ReactNode;
  className?: string;
}

/** Leads from a number of the Summary to the section it comes from, or to one entry there (015 FR-020) */
export function SectionLink({ projectId, to, hash, children, className }: SectionLinkProps) {
  const { path, text } = paths[to];

  return (
    <Link
      className={className}
      href={`/projects/${projectId}/${path}${hash ? `#${hash}` : ''}`}
      render={<RouterLink to={`/projects/$projectId/${path}`} params={{ projectId }} hash={hash} state={hash ? undefined : { focusHeading: true }} />}
    >
      {children ?? text}
    </Link>
  );
}
