import { ForbiddenError } from '@/lib/api/errors';
import { hasRole, type CurrentUser, type Role } from './api/currentUser';

/**
 * Stops a route the person's roles do not allow. Throw it from `beforeLoad`; the error component shows `ForbiddenPage`.
 * The server enforces the same rule, so this only saves a round trip and a half-rendered page.
 */
export function requireRole(user: CurrentUser, role: Role): void {
  if (!hasRole(user, role)) {
    throw new ForbiddenError();
  }
}
