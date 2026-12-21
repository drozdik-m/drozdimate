/** Opens an address with a full-page navigation */
export type SignInNavigator = (url: string) => void;

const defaultNavigator: SignInNavigator = (url) => window.location.assign(url);

let navigate = defaultNavigator;
let started = false;

/**
 * Sends the browser to sign-in, then back to `returnUrl`.
 * Only the first call per page load navigates: many requests can fail with 401 at once.
 */
export function redirectToSignIn(returnUrl: string): void {
  if (started) {
    return;
  }

  started = true;
  navigate(`/api/auth/login?returnUrl=${encodeURIComponent(returnUrl)}`);
}

/** Whether this page is already on its way to sign-in; leave prompts stay quiet then (research R-13) */
export function isSigningIn(): boolean {
  return started;
}

/**
 * Replaces the navigation and forgets earlier calls, for tests.
 * Without an argument it restores the real navigation.
 */
export function setSignInNavigator(navigator: SignInNavigator = defaultNavigator): void {
  navigate = navigator;
  started = false;
}
