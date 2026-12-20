import { ErrorPageLayout } from '@/components/layout/ErrorPageLayout';
import { Button } from '@/components/ui/Button';

interface ServiceUnavailablePageProps {
  onRetry: () => void;
}

/** The server or the network is down; trying again later is all the person can do */
export function ServiceUnavailablePage({ onRetry }: ServiceUnavailablePageProps) {
  return (
    <ErrorPageLayout status="Error 503" heading="Service unavailable" actions={<Button onClick={onRetry}>Try again</Button>}>
      <p>Drozdimate is temporarily unavailable. Try again in a moment.</p>
    </ErrorPageLayout>
  );
}
