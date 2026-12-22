import { Button, ButtonLink } from '@/components/ui/Button';
import styles from './SessionEndedBanner.module.scss';

export interface SessionEndedBannerProps {
  /** Who has to sign in again */
  personName: string;
  /** Somebody else is signed in now */
  anotherPerson?: boolean;
  /** It is being found out who is signed in */
  checking?: boolean;
  /** Finding out failed */
  failed?: boolean;
  onContinue: () => void;
}

/** Says that nothing is sent until the same person has signed in again, in a new tab, so this page and its text stay (FR-039) */
export function SessionEndedBanner({ personName, anotherPerson = false, checking = false, failed = false, onContinue }: SessionEndedBannerProps) {
  return (
    <section className={styles.Root} aria-label="Session ended">
      <div role="alert" className={styles.Text}>
        {anotherPerson ? (
          <p>
            <strong>Someone else is signed in now.</strong> Your changes are kept on this page. Sign in as {personName} to store them.
          </p>
        ) : (
          <p>
            <strong>Your session has ended.</strong> Your changes are kept on this page. Sign in as {personName} in a new tab, then continue here.
          </p>
        )}
        {failed && <p>The server could not be reached. Try again.</p>}
      </div>
      <div className={styles.Actions}>
        <ButtonLink href="/api/auth/login?returnUrl=/" external size="sm">
          Sign in
        </ButtonLink>
        <Button variant="secondary" size="sm" loading={checking} onClick={onContinue}>
          Continue
        </Button>
      </div>
    </section>
  );
}
