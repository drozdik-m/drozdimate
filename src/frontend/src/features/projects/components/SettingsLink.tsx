import { Link as RouterLink } from '@tanstack/react-router';
import { Link } from '@/components/ui/Link';

/** The pages of Settings that explain or set numbers, and the calculation on one of them */
const targets = {
  estimation: { path: 'estimation', hash: undefined, text: 'Estimation settings' },
  calculation: { path: 'estimation', hash: 'calculation', text: 'How it is calculated' },
  risks: { path: 'risks', hash: undefined, text: 'How risks are rated' },
  warranty: { path: 'warranty', hash: undefined, text: 'Warranty settings' },
} as const;

export interface SettingsLinkProps {
  projectId: string;
  to: keyof typeof targets;
  className?: string;
}

/** Leads from a number to the setting or the explanation behind it */
export function SettingsLink({ projectId, to, className }: SettingsLinkProps) {
  const { path, hash, text } = targets[to];

  return (
    <Link
      className={className}
      href={`/projects/${projectId}/settings/${path}${hash ? `#${hash}` : ''}`}
      render={
        <RouterLink
          to={`/projects/$projectId/settings/${path}`}
          params={{ projectId }}
          hash={hash}
          // An address with a part of the page scrolls to that part instead
          state={hash ? undefined : { focusHeading: true }}
        />
      }
    >
      {text}
    </Link>
  );
}
