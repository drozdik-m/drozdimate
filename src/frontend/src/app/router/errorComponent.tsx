import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { Suspense } from 'react';
import { LoadingState } from '@/components/ui/LoadingState';
import { useCurrentUser } from '@/features/auth';
import { ForbiddenPage, NotFoundPage, ServerErrorPage, ServiceUnavailablePage } from '@/features/errors';
import { ApiError, isForbidden, isServiceUnavailable } from '@/lib/api/errors';

/** Maps a route error to the page that explains it (contracts/frontend.md "Routes") */
export function AppErrorComponent({ error }: ErrorComponentProps) {
  const router = useRouter();
  const queryErrorReset = useQueryErrorResetBoundary();

  // Loads the route's data again, without reloading the page
  const retry = () => {
    queryErrorReset.reset();
    void router.invalidate();
  };

  if (isForbidden(error)) {
    return <ForbiddenPage />;
  }

  if (isServiceUnavailable(error)) {
    return <ServiceUnavailablePage onRetry={retry} />;
  }

  return <ServerErrorPage referenceCode={error instanceof ApiError ? error.referenceCode : undefined} onRetry={retry} />;
}

/**
 * No route matches. Reading the person first means an anonymous visitor goes to sign-in
 * rather than learning which addresses exist.
 */
export function AppNotFoundComponent() {
  return (
    <Suspense fallback={<LoadingState label="Signing you in…" />}>
      <NotFoundForSignedIn />
    </Suspense>
  );
}

function NotFoundForSignedIn() {
  useCurrentUser();
  return <NotFoundPage />;
}
