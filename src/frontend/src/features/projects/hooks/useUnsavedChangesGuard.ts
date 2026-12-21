import { useBlocker } from '@tanstack/react-router';
import { isSigningIn } from '@/lib/api/signIn';

/**
 * Holds in-app navigation away from unsaved changes until the person decides (research R-13).
 * Section links, the home link and back or forward wait for `proceed` or `reset`; closing or reloading the
 * tab gets the browser's own prompt. The sign-in after an expired session leaves without asking.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  return useBlocker({
    // A change of the search string alone keeps the person on the same form
    shouldBlockFn: ({ current, next }) => isDirty && current.pathname !== next.pathname,
    enableBeforeUnload: () => isDirty && !isSigningIn(),
    withResolver: true,
  });
}
