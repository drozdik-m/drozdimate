import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { Button, ButtonLink } from '@/components/ui/Button';

interface ServerErrorPageProps {
  /** The server's trace id, which the log holds too */
  referenceCode?: string;
  onRetry: () => void;
}

/**
 * Something failed that the person cannot fix. Shows no technical detail, only the reference code,
 * and makes no API call, so it works while the server is failing (FR-034).
 */
export function ServerErrorPage({ referenceCode, onRetry }: ServerErrorPageProps) {
  return (
    <ErrorPageLayout
      status="Error 500"
      heading="Something went wrong"
      referenceCode={referenceCode}
      actions={
        <>
          <Button onClick={onRetry}>Try again</Button>
          <ButtonLink href="/" variant="secondary">
            Go to home page
          </ButtonLink>
        </>
      }
    >
      <p>
        {referenceCode
          ? 'We could not finish that. Try again, and if it keeps failing, quote the reference code.'
          : 'We could not finish that. Try again, and if it keeps failing, ask an administrator.'}
      </p>
    </ErrorPageLayout>
  );
}
