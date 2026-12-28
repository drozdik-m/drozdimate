import { useRef, useState } from 'react';

type Actions<T> = { [Name in keyof T]: (...args: never[]) => unknown };

/** One object for every render that always calls the latest functions, so a change renders only the rows it concerns (005 research R-11) */
export function useStableActions<T extends Actions<T>>(handlers: T): T {
  const latest = useRef(handlers);
  latest.current = handlers;
  const [actions] = useState(
    () =>
      Object.fromEntries(
        (Object.keys(handlers) as (keyof T & string)[]).map((name) => [name, (...args: never[]) => latest.current[name](...args)]),
      ) as T,
  );
  return actions;
}
