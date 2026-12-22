// Equal to ProjectLimits in Drozdimate.Business.Api/Projects, which the server enforces.
// Lengths count UTF-16 code units (`string.length`), as the server and the database do.

/** The longest project name, after trimming */
export const nameMaxLength = 100;

/** The longest project description */
export const descriptionMaxLength = 50_000;

// Equal to ProjectAreaLimits in Drozdimate.Business.Api/Projects/Areas.

/** The longest area name, after trimming */
export const areaNameMaxLength = 100;

/** The longest area description */
export const areaDescriptionMaxLength = 1_000;

/** The smallest area share, in whole percent */
export const areaShareMin = 0;

/** The largest area share, in whole percent */
export const areaShareMax = 100;

/** The most areas a project can have */
export const maxAreas = 20;

// Equal to WorkItemLimits in Drozdimate.Business.Api/Projects/WorkItems.

/** The longest work item name, after trimming */
export const workItemNameMaxLength = 200;

/** The longest work item description */
export const workItemDescriptionMaxLength = 5_000;

/** The most work items a project can have, in all areas together */
export const maxWorkItems = 1_000;

/** The most levels of the work item tree; the top level counts as 1 */
export const maxWorkItemLevels = 8;
