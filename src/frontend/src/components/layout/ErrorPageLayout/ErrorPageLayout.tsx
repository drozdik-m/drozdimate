import { useId, type ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './ErrorPageLayout.module.scss';

export interface ErrorPageLayoutProps {
  /** A short label above the heading, such as "Error 404" */
  status: string;
  heading: string;
  /** The plain explanation; never technical detail */
  children: ReactNode;
  /** The server's reference code, shown so a person can quote it */
  referenceCode?: string;
  /** The ways forward, usually one or two buttons */
  actions?: ReactNode;
  /** A <main> landmark by default; turn off when the page sits inside a layout that has one */
  landmark?: boolean;
  /** Layout only, such as margin */
  className?: string;
}

/** The frame every error page shares: status, heading, explanation, reference code and actions */
export function ErrorPageLayout({
  status,
  heading,
  children,
  referenceCode,
  actions,
  landmark = true,
  className,
}: ErrorPageLayoutProps) {
  const headingId = useId();
  const Root = landmark ? 'main' : 'section';

  return (
    <Root className={cx(styles.Root, className)} aria-labelledby={headingId}>
      <div className={styles.Panel}>
        <p className={styles.Status}>{status}</p>
        <h1 id={headingId} className={styles.Heading}>
          {heading}
        </h1>
        <div className={styles.Text}>{children}</div>
        {referenceCode && (
          <p className={styles.Reference}>
            Reference: <code className={styles.Code}>{referenceCode}</code>
          </p>
        )}
        {actions && <div className={styles.Actions}>{actions}</div>}
      </div>
    </Root>
  );
}
