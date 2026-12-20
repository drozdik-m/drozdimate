import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { redirectToSignIn } from '@/lib/api/signIn';

/** The signed-in person: e-mail and name from their record, roles from this session */
export type CurrentUser = components['schemas']['CurrentUserModel'];

/** The roles the identity provider grants */
export type Role = 'user' | 'admin';

// Never settles: the browser is leaving for sign-in
const untilNavigation = () => new Promise<never>(() => {});

/**
 * `GET /api/auth/me`. A 401 starts sign-in in the API client. A 404 means the record is gone,
 * and signing in again recreates it, so it starts sign-in too (research R-18).
 */
export const currentUserQuery = queryOptions({
  queryKey: ['auth', 'me'] as const,
  queryFn: async ({ signal }): Promise<CurrentUser> => {
    try {
      const { data, response } = await api.GET('/api/auth/me', { signal });
      if (!data) {
        throw new ApiError(response.status);
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        redirectToSignIn(window.location.pathname + window.location.search);
        return untilNavigation();
      }
      throw error;
    }
  },
  // Roles change at the next sign-in, so the answer stays good for the whole page load
  staleTime: Infinity,
});

/** The signed-in person; only inside the `_authenticated` layout, which loads them first */
export function useCurrentUser(): CurrentUser {
  return useSuspenseQuery(currentUserQuery).data;
}

/** Whether the person holds `role` in this session */
export function hasRole(user: CurrentUser, role: Role): boolean {
  return user.roles.includes(role);
}

/** The name to greet the person by: their display name, or their e-mail when they have none */
export function displayNameOf(user: CurrentUser): string {
  return user.displayName ?? user.email;
}
