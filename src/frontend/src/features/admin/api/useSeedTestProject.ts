import { useMutation, useQueryClient } from '@tanstack/react-query';
import { projectKeys, type Project, toProject } from '@/features/projects';
import { api } from '@/lib/api/client';
import { ApiError, isForbidden, isServerAnswer } from '@/lib/api/errors';
import { adminSummaryQuery } from './useAdminSummary';

/** `POST /api/admin/seeds/test-project`. The new project goes straight into the cache, so its page opens without a request */
export function useSeedTestProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (): Promise<Project> => {
      const { data, response } = await api.POST('/api/admin/seeds/test-project');
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProject(data);
    },
    onSuccess: async (project) => {
      queryClient.setQueryData(projectKeys.detail(project.id), project);
      await queryClient.invalidateQueries({ queryKey: projectKeys.list() });
    },
    onError: (error) => {
      if (isForbidden(error)) {
        // The administrator role is gone; the page finds out from its own query and shows "No permission"
        void queryClient.invalidateQueries({ queryKey: adminSummaryQuery.queryKey });
      } else if (!isServerAnswer(error)) {
        // The project may exist although no answer came
        void queryClient.invalidateQueries({ queryKey: projectKeys.list() });
      }
    },
  });
}
