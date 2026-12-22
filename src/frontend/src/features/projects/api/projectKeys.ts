/** Query keys of the projects feature; `all` covers every project query */
export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
  detail: (id: string) => [...projectKeys.all, 'detail', id] as const,
  /** Under the project's key, so removing or invalidating a project covers its areas */
  areas: (id: string) => [...projectKeys.detail(id), 'areas'] as const,
  /** Every work item of the project, in all its areas */
  workItems: (id: string) => [...projectKeys.detail(id), 'work-items'] as const,
};
