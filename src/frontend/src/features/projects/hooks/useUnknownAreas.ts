import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { projectKeys, type ProjectArea, type WorkItem } from '../api';

/**
 * Loads areas and work items again when an item names an area that is not in the list: someone else added or deleted one,
 * and the two lists were loaded at different moments.
 */
export function useUnknownAreas(projectId: string, storedItems: readonly WorkItem[] | undefined, areas: readonly ProjectArea[] | undefined) {
  const queryClient = useQueryClient();
  const isAreaUnknown = storedItems !== undefined && areas !== undefined && storedItems.some(({ areaId }) => !areas.some(({ id }) => id === areaId));

  useEffect(() => {
    if (isAreaUnknown) {
      void queryClient.invalidateQueries({ queryKey: projectKeys.areas(projectId) });
      void queryClient.invalidateQueries({ queryKey: projectKeys.workItems(projectId) });
    }
  }, [isAreaUnknown, queryClient, projectId]);
}
