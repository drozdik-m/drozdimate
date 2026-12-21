import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button, ButtonLink } from '@/components/ui/Button';
import { SectionBoundary } from '@/components/ui/SectionBoundary';
import { currentUserQuery, hasRole } from '@/features/auth';
import { CreateProjectDialog, ProjectList } from '@/features/projects';
import styles from './HomePage.module.scss';

/** The projects home: the person's projects and a way to create one (research R-16) */
export function HomePage() {
  const { data: user } = useQuery(currentUserQuery);
  const [creating, setCreating] = useState(false);

  return (
    <section className={styles.Root} aria-labelledby="home-heading">
      <div className={styles.Header}>
        <h1 id="home-heading" className={styles.Heading}>
          Projects
        </h1>
        <div className={styles.Actions}>
          {user && hasRole(user, 'admin') && (
            <ButtonLink href="/admin" render={<Link to="/admin" />} variant="secondary">
              Administration
            </ButtonLink>
          )}
          <Button iconStart={<Plus />} onClick={() => setCreating(true)}>
            New project
          </Button>
        </div>
      </div>
      <SectionBoundary message="Your projects could not be shown.">
        <ProjectList onCreateProject={() => setCreating(true)} />
      </SectionBoundary>
      <CreateProjectDialog open={creating} onOpenChange={setCreating} />
    </section>
  );
}
