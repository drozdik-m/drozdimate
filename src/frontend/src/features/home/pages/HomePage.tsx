import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ButtonLink } from '@/components/ui/Button';
import { LoadingState } from '@/components/ui/LoadingState';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { currentUserQuery, displayNameOf, hasRole } from '@/features/auth';
import styles from './HomePage.module.scss';

/** The protected hello page: who is signed in, and with which roles */
export function HomePage() {
  const { data: user } = useQuery(currentUserQuery);

  if (!user) {
    return <LoadingState label="Loading your account…" />;
  }

  return (
    <section className={styles.Root} aria-labelledby="home-heading">
      <h1 id="home-heading" className={styles.Heading}>
        Hello, {displayNameOf(user)}
      </h1>
      <SectionBoundary message="Your account details could not be shown.">
        <dl className={styles.Details}>
          <dt>E-mail</dt>
          <dd>{user.email}</dd>
          <dt>Roles</dt>
          <dd>
            {user.roles.length > 0 ? (
              <ul className={styles.Roles}>
                {user.roles.map((role) => (
                  <li key={role} className={styles.Role}>
                    {role}
                  </li>
                ))}
              </ul>
            ) : (
              'None'
            )}
          </dd>
        </dl>
      </SectionBoundary>
      {hasRole(user, 'admin') && (
        <div>
          <ButtonLink href="/admin" render={<Link to="/admin" />} variant="secondary">
            Administration
          </ButtonLink>
        </div>
      )}
    </section>
  );
}
