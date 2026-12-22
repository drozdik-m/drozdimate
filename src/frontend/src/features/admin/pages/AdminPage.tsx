import { Link as RouterLink, useNavigate } from '@tanstack/react-router';
import { BackLink } from '@/components/ui/BackLink';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { useToast } from '@/components/ui/Toast';
import { ForbiddenPage } from '@/features/errors';
import { isForbidden } from '@/lib/api/errors';
import { useAdminSummary } from '../api/useAdminSummary';
import { useSeedTestProject } from '../api/useSeedTestProject';
import { SeedCard } from '../components/SeedCard';
import styles from './AdminPage.module.scss';

/** The administration page: how many people have signed in, and the seeds */
export function AdminPage() {
  const summary = useAdminSummary();

  // The server decides; a role removed since sign-in shows here
  if (isForbidden(summary.error)) {
    return <ForbiddenPage />;
  }

  return (
    <section className={styles.Root} aria-labelledby="admin-heading">
      <BackLink href="/" render={<RouterLink to="/" />}>
        All projects
      </BackLink>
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
      <section className={styles.Seeds} aria-labelledby="seeds-heading">
        <h2 id="seeds-heading" className={styles.SectionHeading}>
          Seeds
        </h2>
        <SectionBoundary message="The seeds could not be shown.">
          <p>Seeds create sample data for testing. They only add data.</p>
          <div className={styles.SeedGrid}>
            <TestProjectSeed />
          </div>
        </SectionBoundary>
      </section>
    </section>
  );
}

function TestProjectSeed() {
  const seedTestProject = useSeedTestProject();
  const toast = useToast();
  const navigate = useNavigate();

  return (
    <SeedCard
      name="Test Project"
      description={
        'Creates a project called "Test project" with a description, areas and over 100 work items covering the situations the project pages handle. ' +
        'You become its only member. Each run creates another project.'
      }
      onSeed={async () => {
        const project = await seedTestProject.mutateAsync();
        toast.success({
          title: 'Test project created',
          timeout: 10_000,
          action: { label: 'Open project', onClick: () => void navigate({ to: '/projects/$projectId', params: { projectId: project.id } }) },
        });
      }}
    />
  );
}
