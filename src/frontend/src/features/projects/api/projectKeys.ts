/** Query keys of the projects feature; `all` covers every project query */
export const projectKeys = {
  all: ['projects'] as const,
  list: () => [...projectKeys.all, 'list'] as const,
  detail: (id: string) => [...projectKeys.all, 'detail', id] as const,
  /** Under the project's key, so removing or invalidating a project covers its areas */
  areas: (id: string) => [...projectKeys.detail(id), 'areas'] as const,
  /** Every work item of the project, in all its areas */
  workItems: (id: string) => [...projectKeys.detail(id), 'work-items'] as const,
  /** Every boundary of the project, of all types */
  boundaries: (id: string) => [...projectKeys.detail(id), 'boundaries'] as const,
  risks: (id: string) => [...projectKeys.detail(id), 'risks'] as const,
  /** The document list and every single document */
  documents: (id: string) => [...projectKeys.detail(id), 'documents'] as const,
  /** All documents of the project without their contents. Beside the single ones, so a saved text does not load the list again */
  documentList: (id: string) => [...projectKeys.documents(id), 'list'] as const,
  /** One document with its content */
  document: (id: string, documentId: string) => [...projectKeys.documents(id), 'detail', documentId] as const,
  /** What an export can contain, with or without the contents of the documents */
  export: (id: string, withDocuments: boolean) => [...projectKeys.detail(id), 'export', withDocuments] as const,
};
