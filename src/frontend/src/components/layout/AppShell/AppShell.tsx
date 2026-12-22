import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import styles from './AppShell.module.scss';

export interface AppShellProps {
  /** The signed-in person's name, or their e-mail when they have none */
  userName: string;
  onSignOut: () => void;
  /** True while sign-out is in progress */
  signingOut?: boolean;
  /** Shown under the button when sign-out failed */
  signOutError?: string;
  /** Shown on a line of its own above the page */
  breadcrumbs?: ReactNode;
  children: ReactNode;
}

/** The frame of every signed-in page: a header with the logo, the person and "Sign out", then the breadcrumbs and the content */
export function AppShell({ userName, onSignOut, signingOut = false, signOutError, breadcrumbs, children }: AppShellProps) {
  return (
    <div className={styles.Root}>
      <header className={styles.Header}>
        <Logo title="Drozdimate" size="sm" className={styles.Logo} />
        <div className={styles.Account}>
          <span className={styles.UserName}>{userName}</span>
          <Button variant="secondary" size="sm" iconStart={<LogOut />} loading={signingOut} onClick={onSignOut}>
            Sign out
          </Button>
          {signOutError && (
            <p role="alert" className={styles.Error}>
              {signOutError}
            </p>
          )}
        </div>
      </header>
      <main className={styles.Main}>
        <div className={styles.Breadcrumbs}>{breadcrumbs}</div>
        {children}
      </main>
    </div>
  );
}
