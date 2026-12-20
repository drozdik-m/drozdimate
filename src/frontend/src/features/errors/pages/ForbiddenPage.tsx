import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { ButtonLink } from '@/components/ui/Button';

/** The person is signed in, but their roles do not allow this page */
export function ForbiddenPage() {
  return (
    <ErrorPageLayout status="Error 403" heading="No permission" actions={<ButtonLink href="/">Go to home page</ButtonLink>}>
      <p>Your account is not allowed to open this page.</p>
    </ErrorPageLayout>
  );
}
