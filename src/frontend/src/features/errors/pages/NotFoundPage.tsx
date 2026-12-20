import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { ButtonLink } from '@/components/ui/Button';

/** No page matches the address */
export function NotFoundPage() {
  return (
    <ErrorPageLayout status="Error 404" heading="Page not found" actions={<ButtonLink href="/">Go to home page</ButtonLink>}>
      <p>The address does not match any page.</p>
    </ErrorPageLayout>
  );
}
