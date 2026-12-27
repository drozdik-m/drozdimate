import { useEffect } from 'react';
import { useCurrentUser } from '@/features/auth';
import { holdSession } from '@/lib/api/sessionHold';

/** While something could be lost, the page stays when the session ends, and nothing is sent until the same person has signed in again */
export function useHoldSession(needed: boolean): void {
  const { id } = useCurrentUser();
  useEffect(() => (needed ? holdSession(id) : undefined), [needed, id]);
}
