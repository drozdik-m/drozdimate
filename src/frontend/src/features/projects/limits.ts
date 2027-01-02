// Equal to ProjectLimits in Drozdimate.Business.Api/Projects, which the server enforces.
// Lengths count UTF-16 code units (`string.length`), as the server and the database do.

/** The longest project name, after trimming */
export const nameMaxLength = 100;

/** The smallest warranty, in whole percent */
export const warrantyMin = 0;

/** The largest warranty, in whole percent */
export const warrantyMax = 100;

/** The warranty of a new project, in whole percent */
export const defaultWarranty = 20;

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

// Equal to ProjectDocumentLimits in Drozdimate.Business.Api/Projects/Documents.

/** The longest document name, after trimming */
export const documentNameMaxLength = 100;

/** The longest short description of a document */
export const documentShortDescriptionMaxLength = 1_000;

/** The longest origin of a document, after trimming */
export const documentOriginMaxLength = 1_000;

/** The longest content of a document */
export const documentContentMaxLength = 200_000;

/** The most documents a project can have */
export const maxDocuments = 50;

// Equal to ProjectBoundaryLimits in Drozdimate.Business.Api/Projects/Boundaries.

/** The longest text of a boundary, after trimming */
export const boundaryTextMaxLength = 500;

/** The longest description of a boundary */
export const boundaryDescriptionMaxLength = 5_000;

/** The most boundaries a project can have, in all groups together */
export const maxBoundaries = 500;

// Equal to ProjectRiskLimits in Drozdimate.Business.Api/Projects/Risks.

/** The longest text of a risk, after trimming */
export const riskTextMaxLength = 500;

/** The longest description of a risk */
export const riskDescriptionMaxLength = 5_000;

/** The longest note about the response to a risk */
export const riskResponseNoteMaxLength = 5_000;

/** The largest known impact of a risk, in man-hours */
export const riskImpactMhMax = 10_000;

/** The most decimal places of a known impact */
export const riskImpactMhMaxDecimals = 2;

/** The most risks a project can have */
export const maxRisks = 500;

// Equal to WorkItemLimits in Drozdimate.Business.Api/Projects/WorkItems.

/** The longest work item name, after trimming */
export const workItemNameMaxLength = 200;

/** The longest work item description */
export const workItemDescriptionMaxLength = 5_000;

/** The most work items a project can have, in all areas together */
export const maxWorkItems = 1_000;

/** The most levels of the work item tree; the top level counts as 1 */
export const maxWorkItemLevels = 8;

// Equal to ProjectModuleLimits in Drozdimate.Business.Api/Projects/Variants.

/** The longest name of a module, after trimming */
export const moduleNameMaxLength = 60;

/** The longest description of a module */
export const moduleDescriptionMaxLength = 1_000;

/** The most modules a project can have */
export const maxModules = 30;

// Equal to ProjectVariantLimits in Drozdimate.Business.Api/Projects/Variants.

/** The longest name of a variant, after trimming */
export const variantNameMaxLength = 60;

/** The most variants a project can have */
export const maxVariants = 10;

// Equal to EstimationLimits in Drozdimate.Business.Api/Projects/Estimation.

/** The smallest number of an estimate, in man-hours */
export const effortMin = 0;

/** The largest number of an estimate, in man-hours */
export const effortMax = 1_000;

/** The most decimal places of a number of an estimate */
export const effortMaxDecimals = 2;

/** The smallest correlation between items */
export const correlationMin = 0;

/** The largest correlation between items */
export const correlationMax = 1;

/** The most decimal places of the correlation */
export const correlationMaxDecimals = 2;

/** The smallest spread divisor */
export const spreadDivisorMin = 1;

/** The largest spread divisor */
export const spreadDivisorMax = 6;

/** The most decimal places of the spread divisor */
export const spreadDivisorMaxDecimals = 1;

/** The range confidences to choose from, in percent */
export const rangeConfidences = [50, 80, 90, 95] as const;

/** The estimation settings of a new project */
export const defaultEstimation = { correlation: 0.2, spreadDivisor: 6, rangeConfidence: 80 } as const;

// Equal to SummaryLimits in Drozdimate.Domain/Projects/Summary.

/** Up to this many percentage points from its target, an area is on target */
export const onTargetPoints = 3;

/** Up to this many percentage points from its target, an area is a bit off; above it, far off */
export const bitOffPoints = 10;

/** From this gap on, in percent of the project's expected effort, an estimate can move the whole project */
export const workItemGapPercent = 3;

/** From this expected extra effort on, in percent of the project's expected effort, a risk stands out */
export const riskEffortPercent = 1;

// Only in the browser, because the note of an export is not stored.

/** The longest note at the beginning of an export */
export const exportNoteMaxLength = 1_000;
