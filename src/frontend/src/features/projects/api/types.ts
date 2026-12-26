import type { components } from '@/lib/api/schema';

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

/** One project with its current `version`, the token saves of the name and the description send back */
export interface Project extends Omit<ProjectModel, 'estimation'> {
  estimation: EstimationSettings;
}

/**
 * The generated types also allow numbers as strings, because the server would read those.
 * This turns an answer into plain numbers once, at the API edge.
 */
export function toProject({ estimation, ...project }: ProjectModel): Project {
  return {
    ...project,
    estimation: {
      correlation: Number(estimation.correlation),
      spreadDivisor: Number(estimation.spreadDivisor),
      rangeConfidence: Number(estimation.rangeConfidence),
      version: estimation.version,
    },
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
  pessimistic: number;
  mostLikely: number;
}

/** Turns the numbers of an answer into plain ones */
export function toEstimate(model: components['schemas']['ThreePointEstimateModel'] | null): ThreePointEstimate | null {
  return model && { optimistic: Number(model.optimistic), pessimistic: Number(model.pessimistic), mostLikely: Number(model.mostLikely) };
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
}

/** Turns an answer into plain items once, at the API edge */
export function toWorkItems(models: readonly ProjectWorkItemModel[]): WorkItem[] {
  return [...models]
    .sort((a, b) => Number(a.position) - Number(b.position))
    .map(({ id, areaId, parentWorkItemId, name, description, version, estimate, estimateVersion }) => ({
      id,
      areaId,
      parentWorkItemId,
      name,
      description,
      version,
      estimate: toEstimate(estimate),
      estimateVersion,
    }));
}
