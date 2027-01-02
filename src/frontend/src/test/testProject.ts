import {
  toBoundaries,
  toModules,
  toProject,
  toProjectAreas,
  toRisks,
  toVariants,
  toWorkItems,
  type Boundary,
  type Project,
  type ProjectAreas,
  type ProjectDocuments,
  type Risk,
  type WorkItem,
} from '@/features/projects/api';
import { toProjectExport, type ProjectExport } from '@/features/projects/api/projectExport';
import { toProjectDocuments } from '@/features/projects/api/types';
import type { ModuleItem } from '@/features/projects/variants/moduleItem';
import type { VariantItem } from '@/features/projects/variants/variantItem';
import type { components } from '@/lib/api/schema';
import answers from './testProject.json';

type Schemas = components['schemas'];

/** What the server answers for the "Test Project" that administrators can add, saved from the running server, all of one project (015 research R-13) */
export const testProjectAnswers = answers as unknown as {
  project: Schemas['ProjectModel'];
  areas: Schemas['ProjectAreasModel'];
  workItems: Schemas['ProjectWorkItemsModel'];
  risks: Schemas['ProjectRisksModel'];
  boundaries: Schemas['ProjectBoundariesModel'];
  documents: Schemas['ProjectDocumentsModel'];
  modules: Schemas['ProjectModulesModel'];
  variants: Schemas['ProjectVariantsModel'];
  /** Of all work, with the contents of the current documents */
  export: Schemas['ProjectExportModel'];
  /** Of each variant in their order, without those contents */
  variantExports: Schemas['ProjectExportModel'][];
};

/** The answer for an export of all work, as the server gives it with and without the contents of the documents */
export const testProjectExportAnswer = (withDocuments: boolean): Schemas['ProjectExportModel'] => ({
  ...testProjectAnswers.export,
  ...(!withDocuments && { documents: testProjectAnswers.export.documents.map((document) => ({ ...document, content: null })) }),
});

/** The same as the sections read it */
export const testProject: {
  project: Project;
  areas: ProjectAreas;
  workItems: WorkItem[];
  risks: Risk[];
  boundaries: Boundary[];
  documents: ProjectDocuments;
  modules: ModuleItem[];
  variants: VariantItem[];
  export: ProjectExport;
  variantExports: ProjectExport[];
} = {
  project: toProject(testProjectAnswers.project),
  areas: toProjectAreas(testProjectAnswers.areas),
  workItems: toWorkItems(testProjectAnswers.workItems.items),
  risks: toRisks(testProjectAnswers.risks),
  boundaries: toBoundaries(testProjectAnswers.boundaries),
  documents: toProjectDocuments(testProjectAnswers.documents),
  modules: toModules(testProjectAnswers.modules),
  variants: toVariants(testProjectAnswers.variants),
  export: toProjectExport(testProjectAnswers.export),
  variantExports: testProjectAnswers.variantExports.map(toProjectExport),
};
