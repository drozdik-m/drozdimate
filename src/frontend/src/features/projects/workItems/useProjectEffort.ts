import { useSuspenseQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { projectQuery, type EstimationSettings } from '../api';
import { loadableOf, type Loadable } from '../api/loadable';
import { presentRows } from '../changes/presentRows';
import type { ChosenVariant } from '../variants/useChosenVariant';
import { contentOf } from '../variants/variantContent';
import { useWorkItemsView } from './useWorkItemsView';
import { expectedOf, totalWorkItems, type WorkItemTotal } from './workItemTotals';

/** What the work items of a project add up to, which other sections calculate with (012 research R-15) */
export type ProjectEffort = Loadable<{ total: WorkItemTotal; settings: EstimationSettings }>;

/** The effort of a variant or of all work, with the changes on their way. The section does not wait for it */
export function useProjectEffort(projectId: string, { variant, queries }: ChosenVariant): ProjectEffort {
  // The project is loaded before any of its sections
  const {
    data: { estimation },
  } = useSuspenseQuery(projectQuery(projectId));
  const { query, view } = useWorkItemsView(projectId);
  const total = useMemo(
    () =>
      view && variant !== undefined
        ? totalWorkItems(contentOf(variant?.moduleIds, { workItems: presentRows(view), risks: [], boundaries: [] }).workItems, estimation).project
        : undefined,
    [view, estimation, variant],
  );

  return loadableOf(total && { total, settings: estimation }, [...queries, query]);
}

/** The expected effort in man-hours: `null` when nothing is estimated, `undefined` while it is not known */
export function expectedEffortOf(effort: ProjectEffort): number | null | undefined {
  return effort.state === 'loaded' ? expectedOf(effort.total) : undefined;
}
