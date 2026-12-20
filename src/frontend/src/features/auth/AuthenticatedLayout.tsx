import { Outlet } from '@tanstack/react-router';
import { AppShell } from '@/components/layout/AppShell';
import { displayNameOf, hasRole, useCurrentUser } from './api/currentUser';
import { useSignOut } from './api/useSignOut';
import { NoAccessPage } from './pages/NoAccessPage';

/** The frame of every signed-in page, or the no-access page for someone without the `user` role */
export function AuthenticatedLayout() {
  const user = useCurrentUser();
  const { signOut, signingOut, signOutError } = useSignOut();

  // Without `user` no page is open to them, so the shell and its pages stay hidden
  if (!hasRole(user, 'user')) {
    return <NoAccessPage />;
  }

  return (
    <AppShell userName={displayNameOf(user)} onSignOut={signOut} signingOut={signingOut} signOutError={signOutError}>
      <Outlet />
    </AppShell>
  );
}
