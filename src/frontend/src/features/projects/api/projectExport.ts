import { queryOptions } from '@tanstack/react-query';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import type { RiskLevel, RiskRating, RiskResponse } from '../risks/riskScales';
import type { EffortNumbers, FinalNumber, RiskCase, ShareStatus } from '../summary/projectSummary';
import type { SummaryTodo, SummaryTodoKind } from '../summary/todos';
import { projectKeys } from './projectKeys';
import type { BoundaryType, ProjectDocumentState } from './types';

type Schemas = components['schemas'];

/** Sums of estimates in man-hours. The export has no average */
export type ExportNumbers = Omit<EffortNumbers, 'average'>;

export interface ExportArea {
  id: string;
  name: string;
  /** In whole percent */
  target: number;
  leafCount: number;
  missingCount: number;
  /** `null` when nothing in the area is estimated */
  numbers: ExportNumbers | null;
  /** In percent; `null` when it cannot be calculated */
  actualShare: number | null;
  /** `null` when the area is not judged */
  status: ShareStatus | null;
}

export interface ExportWorkItem {
  id: string;
  areaId: string;
  parentWorkItemId: string | null;
  /** Counted from 1 */
  level: number;
  isBranch: boolean;
  name: string;
  description: string;
  leafCount: number;
  missingCount: number;
  /** The estimate, or the sums below a branch; `null` when nothing there is estimated */
  numbers: ExportNumbers | null;
}

export interface ExportRisk {
  id: string;
  text: string;
  description: string;
  rating: RiskRating | null;
  level: RiskLevel | null;
  /** In man-hours, if it happens */
  impact: number | null;
  /** A person entered the impact in man-hours, instead of leaving it to the rating */
  isImpactEntered: boolean;
  /** In man-hours, weighted by the likelihood */
  expected: number | null;
  response: RiskResponse | null;
  responseNote: string;
  workItemId: string | null;
  boundaryId: string | null;
}

export interface ExportBoundary {
  id: string;
  type: BoundaryType;
  text: string;
  description: string;
  sourceDocumentId: string | null;
}

export interface ExportDocument {
  id: string;
  name: string;
  state: ProjectDocumentState;
  /** Markdown */
  shortDescription: string;
  origin: string;
  lastChangedAt: string;
  /** Markdown; `null` when it was not asked for, and for an outdated document */
  content: string | null;
}

/** Everything an export of a project can contain, with the numbers of the server. They are exact and in man-hours, shares in percent */
export interface ProjectExport {
  /** ISO 8601, by the clock of the server */
  exportedAt: string;
  name: string;
  /** `null` for all work. Then everything is in here, and no module is left out */
  variant: { id: string; name: string } | null;
  /** In their order */
  leftOutModules: readonly { name: string; description: string }[];
  warranty: number;
  rangeConfidence: number;
  leafCount: number;
  missingCount: number;
  /** `null` when nothing is estimated */
  estimate: {
    final: { withoutWarranty: FinalNumber; withWarranty: FinalNumber };
    totals: { withoutWarranty: ExportNumbers; warranty: ExportNumbers; withWarranty: ExportNumbers };
  } | null;
  /** Empty when nothing is estimated or no risk counts */
  riskCases: readonly RiskCase[];
  shareTotal: number;
  sharesComplete: boolean;
  areas: readonly ExportArea[];
  /** In reading order */
  workItems: readonly ExportWorkItem[];
  /** The widest first */
  widestEstimates: readonly { workItemId: string; gap: number; shareOfProject: number }[];
  risks: readonly ExportRisk[];
  reserve: {
    /** `null` when no risk counts */
    effort: number | null;
    /** In percent of the estimate */
    share: number | null;
    countByLevel: Readonly<Record<RiskLevel, number>>;
    notRatedCount: number;
    /** Rated, but without an impact in man-hours, because nothing is estimated */
    withoutImpactCount: number;
  };
  /** The costliest first */
  costliestRisks: readonly { riskId: string; shareOfProject: number }[];
  todos: readonly SummaryTodo[];
  boundaries: readonly ExportBoundary[];
  /** Also outdated ones, because a boundary can come from one */
  documents: readonly ExportDocument[];
}

const shareStatuses: Readonly<Record<NonNullable<Schemas['ShareStatusModel']>, ShareStatus>> = {
  'on-target': 'onTarget',
  'bit-off': 'bitOff',
  'far-off': 'farOff',
};

const todoKinds: Readonly<Record<Schemas['SummaryTodoKindModel'], SummaryTodoKind>> = {
  'estimate-work-items': 'estimateWorkItems',
  'fill-areas': 'fillAreas',
  'rate-risks': 'rateRisks',
  'complete-shares': 'completeShares',
  'check-areas-far-off': 'checkAreasFarOff',
  'check-work-items': 'checkWorkItems',
  'respond-to-risks': 'respondToRisks',
  'add-risks': 'addRisks',
  'confirm-assumptions': 'confirmAssumptions',
  'check-outdated-sources': 'checkOutdatedSources',
  'add-exclusions': 'addExclusions',
  'describe-modules': 'describeModules',
};

const numberOrNull = (value: number | string | null): number | null => (value === null ? null : Number(value));

const toNumbers = ({ min, mostLikely, max, expected }: Schemas['EffortNumbersModel']): ExportNumbers => ({
  min: Number(min),
  mostLikely: Number(mostLikely),
  max: Number(max),
  expected: Number(expected),
});

const toFinalNumber = ({ expected, low, high }: Schemas['FinalNumberModel']): FinalNumber => ({
  expected: Number(expected),
  low: Number(low),
  high: Number(high),
});

const toRiskCase = (kind: RiskCase['kind'], { extraEffort, withoutWarranty, withWarranty }: Schemas['RiskCaseModel']): RiskCase => ({
  kind,
  extraEffort: Number(extraEffort),
  withoutWarranty: Number(withoutWarranty),
  withWarranty: Number(withWarranty),
});

/** Leaves without an estimate. The server counts those that have one */
const missingIn = ({ leafCount, estimatedLeafCount }: { leafCount: number | string; estimatedLeafCount: number | string }) =>
  Number(leafCount) - Number(estimatedLeafCount);

/** Turns an answer into plain numbers and the names of the Summary once, at the API edge */
export function toProjectExport(model: Schemas['ProjectExportModel']): ProjectExport {
  const { estimate, riskRange, riskTotals } = model;
  return {
    exportedAt: model.exportedAt,
    name: model.name,
    variant: model.variant,
    leftOutModules: model.leftOutModules,
    warranty: Number(model.warranty),
    rangeConfidence: Number(model.rangeConfidence),
    leafCount: Number(model.leafCount),
    missingCount: missingIn(model),
    estimate: estimate && {
      final: { withoutWarranty: toFinalNumber(estimate.finalWithoutWarranty), withWarranty: toFinalNumber(estimate.finalWithWarranty) },
      totals: {
        withoutWarranty: toNumbers(estimate.withoutWarranty),
        warranty: toNumbers(estimate.warranty),
        withWarranty: toNumbers(estimate.withWarranty),
      },
    },
    riskCases: riskRange
      ? [toRiskCase('noneHappens', riskRange.noneHappens), toRiskCase('onAverage', riskRange.onAverage), toRiskCase('allHappen', riskRange.allHappen)]
      : [],
    shareTotal: Number(model.areaShareTotal),
    sharesComplete: model.hasCompleteAreaShares,
    areas: model.areas.map((area) => ({
      id: area.id,
      name: area.name,
      target: Number(area.targetShare),
      leafCount: Number(area.leafCount),
      missingCount: missingIn(area),
      numbers: area.numbers && toNumbers(area.numbers),
      actualShare: numberOrNull(area.actualShare),
      status: area.status && shareStatuses[area.status],
    })),
    workItems: model.workItems.map((item) => ({
      id: item.id,
      areaId: item.areaId,
      parentWorkItemId: item.parentWorkItemId,
      level: Number(item.level),
      isBranch: item.isBranch,
      name: item.name,
      description: item.description,
      leafCount: Number(item.leafCount),
      missingCount: missingIn(item),
      numbers: item.numbers && toNumbers(item.numbers),
    })),
    widestEstimates: model.widestEstimates.map(({ workItemId, gap, shareOfProject }) => ({
      workItemId,
      gap: Number(gap),
      shareOfProject: Number(shareOfProject),
    })),
    risks: model.risks.map((risk) => ({ ...risk, impact: numberOrNull(risk.impact), expected: numberOrNull(risk.expected) })),
    reserve: {
      effort: numberOrNull(riskTotals.reserve),
      share: numberOrNull(riskTotals.reserveShare),
      countByLevel: { low: Number(riskTotals.lowCount), medium: Number(riskTotals.mediumCount), high: Number(riskTotals.highCount) },
      notRatedCount: Number(riskTotals.notRatedCount),
      withoutImpactCount: Number(riskTotals.withoutImpactCount),
    },
    costliestRisks: model.costliestRisks.map(({ riskId, shareOfProject }) => ({ riskId, shareOfProject: Number(shareOfProject) })),
    todos: model.todos.map(({ kind, count, outOf }) => ({
      kind: todoKinds[kind],
      count: Number(count),
      // One text tells "there are no areas" from "their targets total 0 %"
      ...(kind === 'complete-shares' ? { outOf: model.areas.length } : outOf !== null && { outOf: Number(outOf) }),
    })),
    boundaries: model.boundaries,
    documents: model.documents,
  };
}

/**
 * `GET /api/projects/{id}/export`: everything an export of a variant can contain, or of all work for `null`, at one moment. The contents of documents can be large, so they come only on request.
 * A report must not change while someone reads or prints it, so nothing loads the answer again by itself. It is forgotten with the page
 * that shows it, so every export starts with what is stored then (017 R-09).
 */
export const projectExportQuery = (projectId: string, variantId: string | null, withDocuments: boolean) =>
  queryOptions({
    queryKey: projectKeys.export(projectId, variantId, withDocuments),
    queryFn: async ({ signal }): Promise<ProjectExport> => {
      const { data, response } = await api.GET('/api/projects/{id}/export', {
        params: { path: { id: projectId }, query: { documents: withDocuments, ...(variantId !== null && { variantId }) } },
        signal,
      });
      if (!data) {
        throw new ApiError(response.status);
      }
      return toProjectExport(data);
    },
    staleTime: 'static',
    gcTime: 0,
    // Offline, it fails at once like the export it belongs to, instead of waiting for the connection without a word
    networkMode: 'always',
  });
