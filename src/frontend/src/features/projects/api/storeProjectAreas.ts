import type { QueryClient } from '@tanstack/react-query';
import { projectKeys } from './projectKeys';
import type { ProjectAreas } from './types';

/**
 * Puts the list a change answered with into the cache.
 * A read still running may hold the list from before the change, so it is cancelled first; otherwise it would arrive later and undo the change on screen.
 */
export async function storeProjectAreas(queryClient: QueryClient, projectId: string, areas: ProjectAreas): Promise<void> {
  const queryKey = projectKeys.areas(projectId);
  await queryClient.cancelQueries({ queryKey });
  queryClient.setQueryData(queryKey, areas);
}
