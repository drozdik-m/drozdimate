import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { Button } from '@/components/ui/Button';
import { useSignOut } from '../api/useSignOut';
import styles from './SignInFailedPage.module.scss';

/** Signed in, but without the `user` role: nothing of Drozdimate is open to them (FR-011) */
export function NoAccessPage() {
  const { signOut, signingOut, signOutError } = useSignOut();

  return (
    <ErrorPageLayout
      status="No access"
      heading="No access"
      actions={
        <Button variant="secondary" loading={signingOut} onClick={signOut}>
          Sign out
        </Button>
      }
    >
      <p>Your account is not allowed to use Drozdimate. Ask an administrator for access.</p>
      {signOutError && (
        <p role="alert" className={styles.Error}>
          {signOutError}
        </p>
      )}
    </ErrorPageLayout>
  );
}
