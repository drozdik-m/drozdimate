import { Toast as BaseToast } from '@base-ui/react/toast';
import { useMemo } from 'react';

type ToastTone = 'success' | 'error';

export interface ToastMessage {
  title: string;
  description?: string;
  /** One action, such as "Undo"; the toast closes with it. Offer it elsewhere too, since the toast goes away */
  action?: { label: string; onClick: () => void };
  /** Milliseconds before it closes by itself, instead of the default */
  timeout?: number;
}

/** Shows short notices about finished actions, such as "Description saved". Each returns its id, with which `close` takes it back */
export function useToast() {
  const manager = BaseToast.useToastManager();

  return useMemo(() => {
    // Always polite (research R-17). Base UI's high priority hides the focusable toast from screen readers
    // and announces a copy instead, which axe rejects. Forms show errors that need attention inline.
    const show = (tone: ToastTone, { title, description, action, timeout }: ToastMessage) => {
      const id: string = manager.add({
        title,
        description,
        type: tone,
        priority: 'low',
        timeout,
        actionProps: action && {
          children: action.label,
          onClick: () => {
            manager.close(id);
            action.onClick();
          },
        },
      });
      return id;
    };

    return {
      success: (message: ToastMessage) => show('success', message),
      error: (message: ToastMessage) => show('error', message),
      /** Closes a notice that no longer applies. One that is gone already stays gone */
      close: (id: string) => manager.close(id),
    };
  }, [manager]);
}
