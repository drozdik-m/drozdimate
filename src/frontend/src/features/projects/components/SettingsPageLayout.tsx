import { useId, type ReactNode } from 'react';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import type { SettingsPage } from '../settingsPages';
import styles from './SettingsPageLayout.module.scss';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

export interface SettingsPageLayoutProps {
  page: SettingsPage;
  /** Leaving the page asks first */
  hasUnsavedChanges?: boolean;
  children: ReactNode;
}

/** One page of Settings: its heading, its content and the question about unsaved changes (014 research R-08) */
export function SettingsPageLayout({ page, hasUnsavedChanges = false, children }: SettingsPageLayoutProps) {
  const headingId = useId();
  const headingRef = useFocusHeading();
  const blocker = useUnsavedChangesGuard(hasUnsavedChanges);

  return (
    <section className={styles.Root} aria-labelledby={headingId}>
      <h2 ref={headingRef} id={headingId} className={styles.Heading} tabIndex={-1}>
        {page.text}
      </h2>
      {children}
      <UnsavedChangesDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
    </section>
  );
}
