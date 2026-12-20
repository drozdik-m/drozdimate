import { useMutation } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { navigateTo } from '@/lib/navigateTo';

/** Shown when sign-out fails; errors are never swallowed */
export const signOutFailedMessage = 'Sign-out failed. Try again.';

/**
 * Ends the Drozdimate session, then sends the browser to the identity provider to end that session too.
 */
export function useSignOut() {
  const mutation = useMutation({
    mutationFn: async () => {
      const { data, response } = await api.POST('/api/auth/logout');
      if (!data) {
        throw new ApiError(response.status);
      }
      return data;
    },
    onSuccess: ({ signOutUrl }) => navigateTo(signOutUrl),
  });

  return {
    signOut: () => mutation.mutate(),
    // Stays true after success, while the browser leaves the page
    signingOut: mutation.isPending || mutation.isSuccess,
    signOutError: mutation.isError ? signOutFailedMessage : undefined,
  };
}
