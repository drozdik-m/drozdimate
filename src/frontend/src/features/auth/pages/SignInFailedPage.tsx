import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { Button, ButtonLink } from '@/components/ui/Button';
import { useSignOut } from '../api/useSignOut';
import { signInFailureTexts, type SignInFailureReason } from '../signInFailure';
import styles from './SignInFailedPage.module.scss';

interface SignInFailedPageProps {
  reason: SignInFailureReason;
}

/**
 * Explains a failed sign-in. It never calls the API, so it works without a session and while the server is down (FR-034).
 */
export function SignInFailedPage({ reason }: SignInFailedPageProps) {
  const { signOut, signingOut, signOutError } = useSignOut();

  return (
    <ErrorPageLayout
      status="Sign-in"
      heading="Sign-in failed"
      actions={
        <>
          <ButtonLink href="/api/auth/login?returnUrl=%2F">Try again</ButtonLink>
          <Button variant="secondary" loading={signingOut} onClick={signOut}>
            Sign out
          </Button>
        </>
      }
    >
      <p>{signInFailureTexts[reason]}</p>
      {signOutError && (
        <p role="alert" className={styles.Error}>
          {signOutError}
        </p>
      )}
    </ErrorPageLayout>
  );
}
