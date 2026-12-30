import type { UseQueryResult } from '@tanstack/react-query';

/** Something that needs data of the server, for a part of a page that shows its own state while the others stay */
export type Loadable<T extends object> =
  | { state: 'loading' }
  | { state: 'failed'; onRetry: () => void; retrying: boolean }
  | ({ state: 'loaded' } & T);

/** Loaded as soon as there is a value, also while a refresh fails. Else the state of the reads it needs; another try repeats those that failed */
export function loadableOf<T extends object>(value: T | undefined, queries: readonly UseQueryResult[]): Loadable<T> {
  if (value) {
    return { state: 'loaded', ...value };
  }
  const failed = queries.filter((query) => query.isError);
  return failed.length > 0
    ? { state: 'failed', onRetry: () => failed.forEach((query) => void query.refetch()), retrying: failed.some((query) => query.isFetching) }
    : { state: 'loading' };
}
