import type { ProjectAreas, ProjectDocumentListItem, WorkItem } from '../api';
import type { ProjectExport } from '../api/projectExport';
import type { ProjectSummary } from '../summary/projectSummary';
import { todosOf } from '../summary/todos';
import { allExportParts, type ExportPartId } from './exportParts';

/** What decides whether a part has content. `undefined` while it is not known */
export interface PartFacts {
  isEstimated: boolean | undefined;
  hasRiskRange: boolean | undefined;
  hasTodos: boolean | undefined;
  hasWorkItems: boolean | undefined;
  hasWorkItemDetails: boolean | undefined;
  hasWidestEstimates: boolean | undefined;
  hasRisks: boolean | undefined;
  hasBoundaries: boolean | undefined;
  hasBoundaryDetails: boolean | undefined;
  /** The chosen variant leaves out a module */
  hasLeftOutModules: boolean | undefined;
  hasCurrentDocuments: boolean | undefined;
}

/** The parts that are known to have no content (017 FR-008). Boundaries has some already when its ticked detail adds modules (018 FR-030) */
export function emptyParts(facts: PartFacts, ticks: ReadonlySet<ExportPartId>): ReadonlySet<ExportPartId> {
  const addsModules = ticks.has('left-out-modules') && facts.hasLeftOutModules !== false;
  const hasContent: Readonly<Record<Exclude<ExportPartId, 'to-do'>, boolean | undefined>> = {
    'final-numbers': facts.isEstimated,
    'warranty-split': facts.isEstimated,
    'if-risks-happen': facts.isEstimated === false ? false : facts.hasRiskRange,
    'effort-by-area': facts.isEstimated,
    'ranges-and-targets': facts.isEstimated,
    'work-items': facts.hasWorkItems,
    'work-item-details': facts.hasWorkItemDetails,
    'widest-estimates': facts.hasWidestEstimates,
    'risk-overview': facts.hasRisks,
    'risk-list': facts.hasRisks,
    boundaries: facts.hasBoundaries || (addsModules ? facts.hasLeftOutModules : facts.hasBoundaries),
    'boundary-details': facts.hasBoundaryDetails,
    'left-out-modules': facts.hasLeftOutModules,
    documents: facts.hasCurrentDocuments,
  };
  // A new project has to-dos such as "0 risks are written down", but nothing to export (R-13)
  const isProjectEmpty = Object.values(hasContent).every((has) => has === false);
  const isEmpty = (id: ExportPartId) => (id === 'to-do' ? isProjectEmpty || facts.hasTodos === false : hasContent[id] === false);
  return new Set(allExportParts.map(({ id }) => id).filter(isEmpty));
}

/** The lists on screen, with the changes on their way, and of them what the chosen variant contains. One that is not known is missing */
export interface ScreenLists {
  summary: ProjectSummary;
  areas: ProjectAreas | undefined;
  /** Without rows that are gone, as for the boundaries */
  workItems?: readonly WorkItem[];
  boundaries?: readonly { description: string; sourceDocumentId: string | null }[];
  /** How many modules the chosen variant does not contain */
  leftOutCount?: number;
  documents: readonly ProjectDocumentListItem[] | undefined;
  /** Whether everything is there that the to-dos check */
  isEverythingLoaded: boolean;
}

export function factsOfScreen({ summary, areas, workItems, boundaries, leftOutCount, documents, isEverythingLoaded }: ScreenLists): PartFacts {
  const { estimate, riskRange, risks, workItemsThatStandOut } = summary;
  const hasTodos = todosOf(summary, areas).length > 0;
  return {
    isEstimated: estimate && estimate.final !== null,
    hasRiskRange: riskRange && riskRange.cases.length > 0,
    hasTodos: hasTodos || (isEverythingLoaded ? false : undefined),
    hasWorkItems: workItems && workItems.length > 0,
    hasWorkItemDetails: workItems?.some(({ description, estimate: numbers }) => description !== '' || numbers !== null),
    hasWidestEstimates: workItemsThatStandOut && workItemsThatStandOut.entries.length > 0,
    hasRisks: risks && risks.rated.length + risks.notRatedCount > 0,
    hasBoundaries: boundaries && boundaries.length > 0,
    hasBoundaryDetails: boundaries?.some(({ description, sourceDocumentId }) => description !== '' || sourceDocumentId !== null),
    hasLeftOutModules: leftOutCount === undefined ? undefined : leftOutCount > 0,
    hasCurrentDocuments: documents?.some(({ state }) => state === 'current'),
  };
}

export const factsOfExport = (answer: ProjectExport): PartFacts => ({
  isEstimated: answer.estimate !== null,
  hasRiskRange: answer.riskCases.length > 0,
  hasTodos: answer.todos.length > 0,
  hasWorkItems: answer.workItems.length > 0,
  hasWorkItemDetails: answer.workItems.some(({ description, numbers }) => description !== '' || numbers !== null),
  hasWidestEstimates: answer.widestEstimates.length > 0,
  hasRisks: answer.risks.length > 0,
  hasBoundaries: answer.boundaries.length > 0,
  hasBoundaryDetails: answer.boundaries.some(({ description, sourceDocumentId }) => description !== '' || sourceDocumentId !== null),
  hasLeftOutModules: answer.leftOutModules.length > 0,
  hasCurrentDocuments: answer.documents.some(({ state }) => state === 'current'),
});
