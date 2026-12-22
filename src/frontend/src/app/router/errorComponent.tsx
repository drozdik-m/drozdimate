import { useQueryErrorResetBoundary } from '@tanstack/react-query';
import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';
import { Suspense } from 'react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { useCurrentUser } from '@/features/auth';
import { ForbiddenPage, NotFoundPage, ServerErrorPage, ServiceUnavailablePage } from '@/features/errors';
import { ApiError, isForbidden, isServiceUnavailable } from '@/lib/api/errors';

/** Loads the failed route's data again, without reloading the page */
function useRetry() {
  const router = useRouter();
  const queryErrorReset = useQueryErrorResetBoundary();

  return () => {
    queryErrorReset.reset();
    void router.invalidate();
  };
}

/** Maps a route error to the page that explains it (contracts/frontend.md "Routes") */
export function AppErrorComponent({ error }: ErrorComponentProps) {
  const retry = useRetry();

  if (isForbidden(error)) {
    return <ForbiddenPage />;
  }

  if (isServiceUnavailable(error)) {
    return <ServiceUnavailablePage onRetry={retry} />;
  }

  return <ServerErrorPage referenceCode={error instanceof ApiError ? error.referenceCode : undefined} onRetry={retry} />;
}

/**
 * A project section that failed to load: the error takes the section's place, and the rest of the project stays usable.
 * What concerns more than the section goes on to the page for the whole application.
 */
export function SectionErrorComponent({ error }: ErrorComponentProps) {
  const retry = useRetry();

  if (isForbidden(error) || isServiceUnavailable(error)) {
    throw error;
  }

  // Trying again would not bring the project back; the breadcrumbs lead home
  if (error instanceof ApiError && error.status === 404) {
    return <InlineError message="This project no longer exists, or you are no longer a member." />;
  }

  const referenceCode = error instanceof ApiError ? error.referenceCode : undefined;
  return (
    <InlineError
      message={`This section could not be loaded.${referenceCode ? ` Reference: ${referenceCode}` : ''}`}
      onRetry={retry}
    />
  );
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
