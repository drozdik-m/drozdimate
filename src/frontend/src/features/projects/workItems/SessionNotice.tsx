import { useEffect, useState, useSyncExternalStore } from 'react';
import { displayNameOf, useCurrentUser } from '@/features/auth';
import { checkSession, getSessionStatus, isSessionHeld, subscribeToSession } from '@/lib/api/sessionHold';
import { SessionEndedBanner } from '../components/SessionEndedBanner';

/** Shows that the session has ended while the page is kept, and finds out when the same person is back (research R-18) */
export function SessionNotice() {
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
