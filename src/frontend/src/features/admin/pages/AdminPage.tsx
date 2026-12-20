import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { ForbiddenPage } from '@/features/errors';
import { isForbidden } from '@/lib/api/errors';
import { useAdminSummary } from '../api/useAdminSummary';
import styles from './AdminPage.module.scss';

/** The administration placeholder: how many people have signed in */
export function AdminPage() {
  const summary = useAdminSummary();

  // The server decides; a role removed since sign-in shows here
  if (isForbidden(summary.error)) {
    return <ForbiddenPage />;
  }

  return (
    <section className={styles.Root} aria-labelledby="admin-heading">
      <h1 id="admin-heading" className={styles.Heading}>
        Administration
      </h1>
      <SectionBoundary message="The figures could not be shown." onRetry={() => void summary.refetch()}>
        {summary.isPending && <LoadingState label="Loading the figures…" />}
        {summary.isError && <InlineError onRetry={() => void summary.refetch()} retrying={summary.isFetching} reload />}
        {summary.data && (
          <p className={styles.Figure}>
            <span className={styles.Count}>{summary.data.userCount}</span>{' '}
            {summary.data.userCount === 1 ? 'person has' : 'people have'} signed in so far.
          </p>
        )}
      </SectionBoundary>
    </section>
  );
}
