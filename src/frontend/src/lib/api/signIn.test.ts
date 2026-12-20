import { afterEach, describe, expect, it, vi } from 'vitest';
import { redirectToSignIn, setSignInNavigator } from './signIn';

describe('redirectToSignIn', () => {
  afterEach(() => setSignInNavigator(() => {}));

  it('navigates to the login address with the encoded return address', () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);

    redirectToSignIn('/admin?tab=users&q=a b');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2Fadmin%3Ftab%3Dusers%26q%3Da%20b');
  });

  it('navigates only once per page load', () => {
    const navigate = vi.fn();
    setSignInNavigator(navigate);

    redirectToSignIn('/a');
    redirectToSignIn('/b');

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/api/auth/login?returnUrl=%2Fa');
  });
});
