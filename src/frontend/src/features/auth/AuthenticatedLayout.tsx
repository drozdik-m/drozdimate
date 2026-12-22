import { Outlet } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { displayNameOf, hasRole, useCurrentUser } from './api/currentUser';
import { useSignOut } from './api/useSignOut';
import { NoAccessPage } from './pages/NoAccessPage';

export interface AuthenticatedLayoutProps {
  /** Shown above every page; passed in because the routes that define it are not known here */
  breadcrumbs?: ReactNode;
}

/** The frame of every signed-in page, or the no-access page for someone without the `user` role */
export function AuthenticatedLayout({ breadcrumbs }: AuthenticatedLayoutProps) {
  const user = useCurrentUser();
  const { signOut, signingOut, signOutError } = useSignOut();

  // Without `user` no page is open to them, so the shell and its pages stay hidden
  if (!hasRole(user, 'user')) {
    return <NoAccessPage />;
  }

  return (
    <AppShell userName={displayNameOf(user)} onSignOut={signOut} signingOut={signingOut} signOutError={signOutError} breadcrumbs={breadcrumbs}>
      <Outlet />
    </AppShell>
  );
}
