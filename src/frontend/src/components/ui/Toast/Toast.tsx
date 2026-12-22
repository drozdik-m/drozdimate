import { Toast as BaseToast } from '@base-ui/react/toast';
import { CircleAlert, CircleCheck, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { cx } from '@/lib/cx';
import styles from './Toast.module.scss';

/** How long a toast stays when nobody hovers or focuses it */
const defaultTimeout = 5000;

export interface ToastProviderProps {
  children: ReactNode;
  /** Milliseconds before a toast closes by itself; 0 keeps it until closed */
  timeout?: number;
}

/** Holds the toasts of the whole app; render ToastViewport once inside it */
export function ToastProvider({ children, timeout = defaultTimeout }: ToastProviderProps) {
  return (
    <BaseToast.Provider timeout={timeout} limit={3}>
      {children}
    </BaseToast.Provider>
  );
}

/**
 * Shows the toasts in the bottom corner. Base UI announces them politely in a live region.
 * Hover or focus pauses the timer.
 */
export function ToastViewport() {
  const { toasts } = BaseToast.useToastManager();

  return (
    <BaseToast.Portal>
      <BaseToast.Viewport className={styles.Viewport}>
        {toasts.map((toast) => (
          <BaseToast.Root key={toast.id} toast={toast} className={cx(styles.Root, toast.type === 'error' && styles.error)}>
            <span className={styles.Icon} aria-hidden="true">
              {toast.type === 'error' ? <CircleAlert /> : <CircleCheck />}
            </span>
            <BaseToast.Content className={styles.Content}>
              <BaseToast.Title className={styles.Title} />
              <BaseToast.Description className={styles.Description} />
            </BaseToast.Content>
            {toast.actionProps && <BaseToast.Action className={styles.Action} aria-hidden={false} />}
            {/* Base UI hides the buttons from screen readers until the viewport is hovered or focused,
                yet Tab still reaches it (axe aria-hidden-focus); it stays exposed here */}
            <BaseToast.Close className={styles.Close} aria-label="Close notification" aria-hidden={false}>
              <X aria-hidden="true" />
            </BaseToast.Close>
          </BaseToast.Root>
        ))}
      </BaseToast.Viewport>
    </BaseToast.Portal>
  );
}
