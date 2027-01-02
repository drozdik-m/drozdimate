import type { components } from '@/lib/api/schema';
import type { RiskRating, RiskResponse } from '../risks/riskScales';
import type { ModuleItem } from '../variants/moduleItem';
import type { VariantItem } from '../variants/variantItem';

type ProjectModel = components['schemas']['ProjectModel'];

/** The numbers that decide how wide the ranges of a project are, with a `version` of their own */
export interface EstimationSettings {
  /** 0 to 1 */
  correlation: number;
  /** 1 to 6 */
  spreadDivisor: number;
  /** Percent, one of `rangeConfidences` */
  rangeConfidence: number;
  version: string;
}

/** The extra effort for fixing defects free of charge after delivery, with a `version` of its own */
export interface Warranty {
  /** Whole percent, 0 to 100 */
  percent: number;
  version: string;
}

/** One project with its current `version`, the token that saving the name sends back */
export interface Project extends Omit<ProjectModel, 'estimation' | 'warranty' | 'warrantyVersion'> {
  estimation: EstimationSettings;
  warranty: Warranty;
}

/**
 * The generated types also allow numbers as strings, because the server would read those.
 * This turns an answer into plain numbers once, at the API edge.
 */
export function toProject({ estimation, warranty, warrantyVersion, ...project }: ProjectModel): Project {
  return {
    ...project,
    estimation: {
      correlation: Number(estimation.correlation),
      spreadDivisor: Number(estimation.spreadDivisor),
      rangeConfidence: Number(estimation.rangeConfidence),
      version: estimation.version,
    },
    warranty: { percent: Number(warranty), version: warrantyVersion },
  };
}

/** A project in the home page list */
export type ProjectListItem = components['schemas']['ProjectListModel'];

type ProjectAreasModel = components['schemas']['ProjectAreasModel'];

/** One area of a project with its own `version`, which saves and deletes send back */
export interface ProjectArea {
  id: string;
  name: string;
  description: string;
  /** Whole percent */
  targetWorkloadShare: number;
  /** 1 to the number of areas */
  position: number;
  version: string;
}

/** All areas of a project in their order, with the list `version` that moves send back */
export interface ProjectAreas {
  version: string;
  shareTotal: number;
  sharesComplete: boolean;
  items: ProjectArea[];
}

/** Turns an answer into plain numbers once, at the API edge */
export function toProjectAreas(model: ProjectAreasModel): ProjectAreas {
  return {
    version: model.version,
    shareTotal: Number(model.shareTotal),
    sharesComplete: model.sharesComplete,
    items: model.items.map((item) => ({
      id: item.id,
      name: item.name,
      description: item.description,
      targetWorkloadShare: Number(item.targetWorkloadShare),
      position: Number(item.position),
      version: item.version,
    })),
  };
}

type ProjectWorkItemModel = components['schemas']['ProjectWorkItemModel'];

/** The copy of a deleted item and everything under it, which an undo sends back */
export type DeletedWorkItems = components['schemas']['DeletedWorkItemsModel'];

/** The three numbers of an estimate, in man-hours */
export interface ThreePointEstimate {
  optimistic: number;
  mostLikely: number;
  pessimistic: number;
}

/** Turns the numbers of an answer into plain ones */
export function toEstimate(model: components['schemas']['ThreePointEstimateModel'] | null): ThreePointEstimate | null {
  return model && { optimistic: Number(model.optimistic), mostLikely: Number(model.mostLikely), pessimistic: Number(model.pessimistic) };
}

/** One work item. A list of them holds siblings in their order, so there is no position */
export interface WorkItem {
  id: string;
  areaId: string;
  /** `null` on the top level of the area */
  parentWorkItemId: string | null;
  name: string;
  description: string;
  /** Changes with the name and the description, which send it back; a move keeps it */
  version: string;
  /** `null` when the item is not estimated. A branch keeps the estimate it had as a leaf, which does not count */
  estimate: ThreePointEstimate | null;
  /** Changes only with the estimate, which sends it back */
  estimateVersion: string;
  /** Its own module. One that follows a module of another entry has none */
  moduleId: string | null;
  /** Changes only with the own module, which sends it back */
  moduleVersion: string;
}

/** Turns an answer into plain items once, at the API edge */
export function toWorkItems(models: readonly ProjectWorkItemModel[]): WorkItem[] {
  return [...models]
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map(({ id, areaId, parentWorkItemId, name, description, version, estimate, estimateVersion, moduleId, moduleVersion }) => ({
      id,
      areaId,
      parentWorkItemId,
      name,
      description,
      version,
      estimate: toEstimate(estimate),
      estimateVersion,
      moduleId,
      moduleVersion,
    }));
}

export type BoundaryType = components['schemas']['ProjectBoundaryTypeModel'];

/** The copy of a deleted boundary, which an undo sends back */
export type DeletedBoundary = components['schemas']['DeletedProjectBoundaryModel'];

/** One boundary. A list of them holds each type in its order, so there is no position */
export interface Boundary {
  id: string;
  type: BoundaryType;
  text: string;
  /** Plain text; may be empty */
  description: string;
  /** The document it comes from */
  sourceDocumentId: string | null;
  /** Changes with the text, the description and the source, which send it back; a move keeps it */
  version: string;
  /** Its own module. One that follows a module of another entry has none */
  moduleId: string | null;
  /** Changes only with the own module, which sends it back */
  moduleVersion: string;
}

/** Turns one answer into a plain boundary */
export function toBoundary({
  id,
  type,
  text,
  description,
  sourceDocumentId,
  version,
  moduleId,
  moduleVersion,
}: components['schemas']['ProjectBoundaryModel']): Boundary {
  return { id, type, text, description, sourceDocumentId, version, moduleId, moduleVersion };
}

/** Turns an answer into plain boundaries once, at the API edge */
export function toBoundaries({ items }: components['schemas']['ProjectBoundariesModel']): Boundary[] {
  return [...items].sort((a, b) => Number(a.position) - Number(b.position)).map(toBoundary);
}

/** The copy of a deleted risk, which an undo sends back */
export type DeletedRisk = components['schemas']['DeletedProjectRiskModel'];

/** One risk. A list of them is in its order, so there is no position */
export interface Risk {
  id: string;
  text: string;
  /** Plain text; may be empty */
  description: string;
  /** `null` when it is not rated */
  rating: RiskRating | null;
  /** The known impact in man-hours, which counts instead of the share of the rating */
  impactMh: number | null;
  response: RiskResponse | null;
  /** Plain text about the response; may be empty, and can exist without one */
  responseNote: string;
  workItemId: string | null;
  boundaryId: string | null;
  /** Changes with every value, which sends it back; a move keeps it, and so does a link that leaves with its entry */
  version: string;
  /** Its own module. One that follows a module of another entry has none */
  moduleId: string | null;
  /** Changes only with the own module, which sends it back */
  moduleVersion: string;
}

/** What a risk says, with plain numbers */
export function toRiskContent({
  text,
  description,
  rating,
  impactMh,
  response,
  responseNote,
  workItemId,
  boundaryId,
  moduleId,
}: DeletedRisk | components['schemas']['ProjectRiskModel']): Omit<Risk, 'id' | 'version' | 'moduleVersion'> {
  return { text, description, rating, impactMh: impactMh === null ? null : Number(impactMh), response, responseNote, workItemId, boundaryId, moduleId };
}

/** Turns one answer into a plain risk */
export const toRisk = (model: components['schemas']['ProjectRiskModel']): Risk => ({
  id: model.id,
  ...toRiskContent(model),
  version: model.version,
  moduleVersion: model.moduleVersion,
});

/** Turns an answer into plain risks once, at the API edge */
export function toRisks({ items }: components['schemas']['ProjectRisksModel']): Risk[] {
  return [...items].sort((a, b) => Number(a.position) - Number(b.position)).map(toRisk);
}

/** Turns one answer into a plain module. Its name is the text of the entry, as in the other lists (018 research R-10) */
export const toModule = ({ id, name, color, description, version }: components['schemas']['ProjectModuleModel']): ModuleItem => ({
  id,
  text: name,
  color,
  description,
  version,
});

/** Turns an answer into plain modules once, at the API edge */
export function toModules({ items }: components['schemas']['ProjectModulesModel']): ModuleItem[] {
  return [...items].sort((a, b) => Number(a.position) - Number(b.position)).map(toModule);
}

/** Turns one answer into a plain variant */
export const toVariant = ({ id, name, moduleIds, version }: components['schemas']['ProjectVariantModel']): VariantItem => ({ id, name, moduleIds, version });

/** Turns an answer into plain variants once, at the API edge */
export function toVariants({ items }: components['schemas']['ProjectVariantsModel']): VariantItem[] {
  return [...items].sort((a, b) => Number(a.position) - Number(b.position)).map(toVariant);
}

/** An own module that was set or removed, with the one before, which an undo sends back */
export type WorkItemModuleChange = components['schemas']['WorkItemModuleChangeModel'];

type ProjectDocumentListModel = components['schemas']['ProjectDocumentListModel'];

export type ProjectDocumentState = components['schemas']['ProjectDocumentStateModel'];

/** One document in the list of a project, without its content */
export interface ProjectDocumentListItem {
  id: string;
  name: string;
  /** Markdown; may be empty */
  shortDescription: string;
  /** Where the document came from; may be empty */
  origin: string;
  state: ProjectDocumentState;
  /** 1 to the number of documents */
  position: number;
  /** When and by whom the texts or the state were changed last; a move does not count */
  lastChangedAt: string;
  lastChangedBy: string;
  /** Changes with the texts only; saves and deletes send it back */
  version: string;
}

export interface ProjectDocument extends ProjectDocumentListItem {
  /** Markdown; may be empty */
  content: string;
}

/** All documents of a project in their order, with the list `version` that moves send back */
export interface ProjectDocuments {
  /** `undefined` after an add, whose answer does not tell it, until the list is read again */
  version: string | undefined;
  items: ProjectDocumentListItem[];
}

/** Turns an answer into plain numbers once, at the API edge */
export function toProjectDocumentItem(model: ProjectDocumentListModel): ProjectDocumentListItem {
  return { ...model, position: Number(model.position) };
}

/** Turns an answer into plain numbers once, at the API edge */
export function toProjectDocument(model: components['schemas']['ProjectDocumentModel']): ProjectDocument {
  return { ...model, position: Number(model.position) };
}

/** Turns an answer into plain numbers once, at the API edge */
export function toProjectDocuments(model: components['schemas']['ProjectDocumentsModel']): ProjectDocuments {
  return { version: model.version, items: model.items.map(toProjectDocumentItem) };
}
