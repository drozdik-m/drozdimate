import { useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectQuery, type EstimationSettings } from '../api';
import { useWorkItemsView } from './useWorkItemsView';
import { totalWorkItems, type WorkItemTotal } from './workItemTotals';

/** What the work items of a project add up to, which other sections calculate with (012 research R-15) */
export type ProjectEffort =
  | { state: 'loading' }
  | { state: 'failed'; onRetry: () => void; retrying: boolean }
  | { state: 'loaded'; total: WorkItemTotal; settings: EstimationSettings };

/** The effort of the project with the changes on their way. The section does not wait for it */
export function useProjectEffort(projectId: string): ProjectEffort {
  // The project is loaded before any of its sections
  const {
    data: { estimation },
  } = useSuspenseQuery(projectQuery(projectId));
  const { query, view } = useWorkItemsView(projectId);
  const total = useMemo(() => view && totalWorkItems(view.items, estimation, view.statuses).project, [view, estimation]);

  if (total) {
    return { state: 'loaded', total, settings: estimation };
  }
  return query.isError ? { state: 'failed', onRetry: () => void query.refetch(), retrying: query.isFetching } : { state: 'loading' };
}

/** The expected effort in man-hours: `null` when nothing is estimated, `undefined` while it is not known */
export function expectedEffortOf(effort: ProjectEffort): number | null | undefined {
  if (effort.state !== 'loaded') {
    return undefined;
  }
  const { expected, leafCount, missingCount } = effort.total;
  return missingCount === leafCount ? null : expected;
}
