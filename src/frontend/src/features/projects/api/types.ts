import type { components } from '@/lib/api/schema';

/** One project with its current `version`, the token every save sends back */
export type Project = components['schemas']['ProjectModel'];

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

/**
 * The server sends whole numbers, but the generated types also allow strings, because the server would
 * read numbers written as strings. This turns an answer into plain numbers once, at the API edge.
 */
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
