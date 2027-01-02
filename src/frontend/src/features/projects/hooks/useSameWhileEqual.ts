import { useRef } from 'react';

/** The same object while its content stays, so a part of the page that gets it need not render again. Only for plain, small data */
export function useSameWhileEqual<T>(value: T): T {
  const last = useRef(value);
  if (last.current !== value && JSON.stringify(last.current) !== JSON.stringify(value)) {
    last.current = value;
  }
  return last.current;
}
