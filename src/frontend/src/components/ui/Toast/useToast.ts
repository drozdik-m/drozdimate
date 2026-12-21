import { Toast as BaseToast } from '@base-ui/react/toast';
import { useMemo } from 'react';

type ToastTone = 'success' | 'error';

export interface ToastMessage {
  title: string;
  description?: string;
}

/** Shows short notices about finished actions, such as "Description saved" */
export function useToast() {
  const manager = BaseToast.useToastManager();

  return useMemo(() => {
    // Always polite (research R-17). Base UI's high priority hides the focusable toast from screen readers
    // and announces a copy instead, which axe rejects. Forms show errors that need attention inline.
    const show = (tone: ToastTone, { title, description }: ToastMessage) =>
      manager.add({ title, description, type: tone, priority: 'low' });

    return {
      success: (message: ToastMessage) => show('success', message),
      error: (message: ToastMessage) => show('error', message),
    };
  }, [manager]);
}
