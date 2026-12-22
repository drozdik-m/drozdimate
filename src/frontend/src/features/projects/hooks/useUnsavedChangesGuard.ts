import { useBlocker } from '@tanstack/react-router';
import { isSigningIn } from '@/lib/api/signIn';

/**
 * Holds in-app navigation away from unsaved changes until the person decides (research R-13).
 * Section links, the home link and back or forward wait for `proceed` or `reset`; closing or reloading the
 * tab gets the browser's own prompt. The sign-in after an expired session leaves without asking.
 *
 * With `settle`, changes that store themselves get a moment to finish first: it resolves with whether leaving loses
 * nothing, and the person is asked only when it does not.
 */
export function useUnsavedChangesGuard(isDirty: boolean, settle?: (from: string, to: string) => Promise<boolean>) {
  return useBlocker({
    shouldBlockFn: async ({ current, next }) => {
      // A change of the search string alone keeps the person on the same form
      if (current.pathname === next.pathname) {
        return false;
      }
      return settle ? !(await settle(current.pathname, next.pathname)) : isDirty;
    },
    enableBeforeUnload: () => isDirty && !isSigningIn(),
    withResolver: true,
  });
}
