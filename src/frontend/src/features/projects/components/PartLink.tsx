import { Link as RouterLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { Link } from '@/components/ui/Link';
import type { SummaryPart } from '../summary/todos';

export interface PartLinkProps {
  projectId: string;
  part: SummaryPart;
  children: ReactNode;
}

/** Leads to another part of the Summary, whose heading gets the focus */
export function PartLink({ projectId, part, children }: PartLinkProps) {
  return (
    <Link
      href={`/projects/${projectId}/summary#${part}`}
      // Pressed again, the address stays the same, so the page would not notice
      onClick={() => document.getElementById(part)?.focus()}
      render={<RouterLink to="/projects/$projectId/summary" params={{ projectId }} hash={part} />}
    >
      {children}
    </Link>
  );
}
