import { Link as RouterLink } from '@tanstack/react-router';
import { Link } from '@/components/ui/Link';
import styles from './ProjectGoneNotice.module.scss';

/** Says that the project was deleted, or that the person was removed from it, while its page is open */
export function ProjectGoneNotice() {
  return (
    <div role="alert" className={styles.Root}>
      <p>This project no longer exists, or you are no longer a member. Nothing more can be saved here.</p>
      <Link href="/" render={<RouterLink to="/" />}>
        Go to your projects
      </Link>
    </div>
  );
}
