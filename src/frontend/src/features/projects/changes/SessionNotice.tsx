import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { displayNameOf, useCurrentUser } from '@/features/auth';
import { checkSession, getSessionStatus, isSessionHeld, subscribeToSession } from '@/lib/api/sessionHold';
import { projectKeys } from '../api';
import { SessionEndedBanner } from '../components/SessionEndedBanner';

/**
 * Shows that the session has ended while the page is kept, finds out when the same person is back, and has the data of the project
 * loaded again then (005 research R-18). Once per project.
 */
export function SessionNotice() {
  const queryClient = useQueryClient();
  const user = useCurrentUser();
  const status = useSyncExternalStore(subscribeToSession, getSessionStatus);
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);

  // Back from the tab where they signed in, or where someone else did
  useEffect(() => {
    const check = () => {
      if (isSessionHeld()) {
        // Without an answer nothing changes; "Continue" asks again
        checkSession().catch(() => undefined);
      }
    };
    window.addEventListener('focus', check);
    return () => window.removeEventListener('focus', check);
  }, []);

  // Requests failed while the session had ended
  const previousStatus = useRef(status);
  useEffect(() => {
    if (previousStatus.current !== 'active' && status === 'active') {
      void queryClient.invalidateQueries({ queryKey: projectKeys.all });
    }
    previousStatus.current = status;
  }, [queryClient, status]);

  // Without a hold, sign-in has started already
  if (status === 'active' || !isSessionHeld()) {
    return null;
  }

  const proceed = async () => {
    setChecking(true);
    setFailed(false);
    try {
      await checkSession();
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <SessionEndedBanner
      personName={displayNameOf(user)}
      anotherPerson={status === 'anotherPerson'}
      checking={checking}
      failed={failed}
      onContinue={() => void proceed()}
    />
  );
}
