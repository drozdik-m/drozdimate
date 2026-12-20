import { queryOptions, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';

/** `GET /api/admin/summary`, for people with the `admin` role */
export const adminSummaryQuery = queryOptions({
  queryKey: ['admin', 'summary'] as const,
  queryFn: async ({ signal }) => {
    const { data, response } = await api.GET('/api/admin/summary', { signal });
    if (!data) {
      throw new ApiError(response.status);
    }
    return data;
  },
});

export function useAdminSummary() {
  return useQuery(adminSummaryQuery);
}
