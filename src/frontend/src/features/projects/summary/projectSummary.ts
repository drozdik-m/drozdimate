import type { Boundary, BoundaryType, Project, ProjectAreas, ProjectDocumentListItem, Risk, ThreePointEstimate, WorkItem } from '../api';
import { sourcesIn } from '../boundaries/boundarySources';
import { expectedEffort, type EffortRange, type EffortSums } from '../estimation/effort';
import { bitOffPoints, onTargetPoints, riskEffortPercent, workItemGapPercent } from '../limits';
import { effortOfRisk, reserveOf, type RiskReserve } from '../risks/riskEffort';
import type { IdOf } from '../risks/riskLinks';
import { levelOf, type RiskLevel, type RiskRating, type RiskResponse } from '../risks/riskScales';
import { contentOf } from '../variants/variantContent';
import { statusOf as workItemStatusOf, type WorkItemStatus } from '../workItems/pendingWorkItems';
import { expectedOf, totalWorkItems, type WorkItemTotal, type WorkItemTotals } from '../workItems/workItemTotals';
import { placedWorkItems } from '../workItems/workItemTree';

// The rules of FR-006 to FR-015, equal to SummaryCalculator in Drozdimate.Domain/Projects/Summary.
// They run here too, so the page includes changes that are still being stored. The tests of both sides have the same cases.
// All numbers are exact and in man-hours

/** How far a sum may miss a limit it should meet exactly, because the computer holds 0.1 + 0.2 as 0.30000000000000004 */
const tolerance = 0.000001;

const isAtLeast = (value: number, limit: number) => value >= limit - tolerance;

/** Sorts from the largest down. Values that differ less than the tolerance are equal and keep their order */
const largestFirst =
  <T>(valueOf: (entry: T) => number) =>
  (a: T, b: T) =>
    Math.round(valueOf(b) / tolerance) - Math.round(valueOf(a) / tolerance);

/** A row of the table by area */
export interface EffortNumbers {
  min: number;
  mostLikely: number;
  max: number;
  average: number;
  expected: number;
}

export interface FinalNumber extends EffortRange {
  expected: number;
}

export type ShareStatus = 'onTarget' | 'bitOff' | 'farOff';

export interface AreaSummary {
  id: string;
  name: string;
  /** In whole percent */
  target: number;
  leafCount: number;
  missingCount: number;
  /** `null` when nothing in the area is estimated */
  numbers: EffortNumbers | null;
  /** In percent; `null` when it cannot be calculated */
  actualShare: number | null;
  /** `null` when the area is not judged (FR-009) */
  status: ShareStatus | null;
  /** From the target, in points with one decimal; positive means over */
  difference: number | null;
}

/** What the whole project adds up to */
export interface EstimateSummary {
  leafCount: number;
  missingCount: number;
  /** `null` when nothing is estimated */
  final: { withoutWarranty: FinalNumber; withWarranty: FinalNumber } | null;
}

/** The table by area */
export interface AreaTable {
  areas: readonly AreaSummary[];
  shareTotal: number;
  leafCount: number;
  missingCount: number;
  /** The last three rows; `null` when nothing is estimated */
  totals: { withoutWarranty: EffortNumbers; warranty: EffortNumbers; withWarranty: EffortNumbers } | null;
}

export interface RiskCase {
  kind: 'noneHappens' | 'onAverage' | 'allHappen';
  extraEffort: number;
  withoutWarranty: number;
  withWarranty: number;
}

export interface RiskRangeSummary {
  /** Empty when no risk counts */
  cases: readonly RiskCase[];
  riskCount: number;
  notRatedCount: number;
}

/** What entries that stand out have in common */
interface Standout {
  /** Tells the entries of a list apart */
  key: string;
  /** Leads to the entry; `undefined` while it is not stored */
  id: string | undefined;
  expected: number;
  /** In percent of the expected effort of the project: the gap of a work item, the expected extra effort of a risk */
  shareOfProject: number;
}

export interface StandoutWorkItem extends Standout {
  name: string;
  /** Such as "Integrations › Billing system" */
  place: string;
  /** The optimistic and the pessimistic number, for the bar */
  min: number;
  max: number;
  /** Between them */
  gap: number;
}

export interface StandoutRisk extends Standout {
  text: string;
  rating: RiskRating;
  impact: number;
}

export interface Standouts<T extends Standout> {
  /** All of them, the most important first */
  entries: readonly T[];
  /** How many could be checked: estimated work items, or rated risks */
  checkedCount: number;
  /** From this effort on, an entry can stand out. `null` while the project has no expected effort, so nothing can */
  limit: number | null;
}

/** One dot of the matrix, and one entry in the list of its cell */
export interface RatedRisk {
  key: string;
  /** Leads to the risk; `undefined` while it is not stored */
  id: string | undefined;
  text: string;
  rating: RiskRating;
  /** The expected extra effort; `null` when it is not known */
  expected: number | null;
  response: RiskResponse | null;
}

export interface RiskOverview {
  rated: readonly RatedRisk[];
  notRatedCount: number;
  countByLevel: Readonly<Record<RiskLevel, number>>;
  /** `null` when nothing is estimated, `undefined` when it is not known */
  projectEffort: number | null | undefined;
}

export interface ReserveSummary extends RiskReserve {
  /** In percent of the expected effort; `null` when it cannot be calculated */
  share: number | null;
  projectEffort: number | null;
}

export interface SummaryBoundary {
  key: string;
  /** Leads to the boundary; `undefined` while it is not stored */
  id: string | undefined;
  type: BoundaryType;
  text: string;
  hasOutdatedSource: boolean;
}

const numbersFrom = ({ optimistic, mostLikely, pessimistic }: ThreePointEstimate): EffortNumbers => ({
  min: optimistic,
  mostLikely,
  max: pessimistic,
  average: (optimistic + mostLikely + pessimistic) / 3,
  expected: expectedEffort({ optimistic, mostLikely, pessimistic }),
});

const numbersOf = (sums: EffortSums): EffortNumbers | null => (expectedOf(sums) === null ? null : numbersFrom(sums));

const times = ({ min, mostLikely, max, average, expected }: EffortNumbers, factor: number): EffortNumbers => ({
  min: min * factor,
  mostLikely: mostLikely * factor,
  max: max * factor,
  average: average * factor,
  expected: expected * factor,
});

/** The final numbers (FR-010) */
export function estimateOf({ leafCount, missingCount, expected, range }: WorkItemTotal, warranty: number): EstimateSummary {
  const growth = 1 + warranty / 100;
  return {
    leafCount,
    missingCount,
    final: range
      ? {
          withoutWarranty: { expected, ...range },
          withWarranty: { expected: expected * growth, low: range.low * growth, high: range.high * growth },
        }
      : null,
  };
}

/** Judges a share as it is shown: in whole tenths, so the status always agrees with the numbers a person reads (FR-008) */
function judge(share: number, target: number): Pick<AreaSummary, 'status' | 'difference'> {
  // The small addition repairs numbers such as 13.05, which the computer may hold as 13.049999999999999
  const tenths = Math.floor(share * 10 + 0.5 + 1e-9) - target * 10;
  const off = Math.abs(tenths);
  return {
    status: off <= onTargetPoints * 10 ? 'onTarget' : off <= bitOffPoints * 10 ? 'bitOff' : 'farOff',
    difference: tenths / 10,
  };
}

/** The table by area (FR-006 to FR-009) */
export function tableOf({ items, shareTotal, sharesComplete }: ProjectAreas, totals: WorkItemTotals, warranty: number): AreaTable {
  const projectEffort = expectedOf(totals.project);
  const areas = items.map(({ id, name, targetWorkloadShare: target }): AreaSummary => {
    const sums = totals.areas.get(id);
    const numbers = sums ? numbersOf(sums) : null;
    const actualShare = numbers && projectEffort ? (numbers.expected / projectEffort) * 100 : null;
    return {
      id,
      name,
      target,
      leafCount: sums?.leafCount ?? 0,
      missingCount: sums?.missingCount ?? 0,
      numbers,
      actualShare,
      ...(actualShare !== null && sharesComplete ? judge(actualShare, target) : { status: null, difference: null }),
    };
  });

  const withoutWarranty = numbersOf(totals.project);
  return {
    areas,
    shareTotal,
    leafCount: totals.project.leafCount,
    missingCount: totals.project.missingCount,
    totals: withoutWarranty && {
      withoutWarranty,
      warranty: times(withoutWarranty, warranty / 100),
      withWarranty: times(withoutWarranty, 1 + warranty / 100),
    },
  };
}

/** What risks can add (FR-011). The warranty is a percentage of the estimate, so it is the same in every case */
export function riskRangeOf(risks: readonly Risk[], { final }: EstimateSummary): RiskRangeSummary {
  const projectEffort = final?.withoutWarranty.expected ?? null;
  const { effort: reserve, riskCount, notRatedCount } = reserveOf(risks, projectEffort);
  if (!final || reserve === null) {
    return { cases: [], riskCount, notRatedCount };
  }

  const allImpacts = risks.reduce((sum, risk) => sum + (risk.rating ? (effortOfRisk(risk, projectEffort).impact ?? 0) : 0), 0);
  const caseOf = (kind: RiskCase['kind'], extraEffort: number): RiskCase => ({
    kind,
    extraEffort,
    withoutWarranty: final.withoutWarranty.expected + extraEffort,
    withWarranty: final.withWarranty.expected + extraEffort,
  });
  return { cases: [caseOf('noneHappens', 0), caseOf('onAverage', reserve), caseOf('allHappen', allImpacts)], riskCount, notRatedCount };
}

const limitOf = (projectEffort: number | null, percent: number) => (projectEffort ? (projectEffort * percent) / 100 : null);

/** Work items whose estimate is wide for the project and for themselves (FR-013) */
export function workItemsThatStandOut(
  items: readonly WorkItem[],
  areas: readonly { id: string; name: string }[],
  projectEffort: number | null,
  idOf: IdOf,
  statuses: ReadonlyMap<string, WorkItemStatus> = new Map(),
): Standouts<StandoutWorkItem> {
  const isPresent = (item: WorkItem) => !workItemStatusOf(statuses, item.id).isGone;
  const branchIds = new Set(items.filter(isPresent).map(({ parentWorkItemId }) => parentWorkItemId));
  const estimated = placedWorkItems(items, areas).flatMap(({ item, place }) =>
    item.estimate && isPresent(item) && !branchIds.has(item.id) ? [{ item, place, estimate: item.estimate }] : [],
  );
  const measured = !projectEffort
    ? []
    : estimated.map(({ item, place, estimate }): StandoutWorkItem => {
        const gap = estimate.pessimistic - estimate.optimistic;
        return {
          key: item.id,
          id: idOf(item.id),
          name: item.name,
          place,
          min: estimate.optimistic,
          max: estimate.pessimistic,
          gap,
          expected: expectedEffort(estimate),
          shareOfProject: (gap / projectEffort) * 100,
        };
      });

  return {
    entries: measured
      .filter(({ gap, expected, shareOfProject }) => isAtLeast(shareOfProject, workItemGapPercent) && isAtLeast(gap, expected))
      .sort(largestFirst(({ gap }) => gap)),
    checkedCount: estimated.length,
    limit: limitOf(projectEffort, workItemGapPercent),
  };
}

/** Risks that cost the most on average (FR-014) */
export function risksThatStandOut(risks: readonly Risk[], projectEffort: number | null, idOf: IdOf): Standouts<StandoutRisk> {
  const measured = risks.flatMap((risk): StandoutRisk[] => {
    const { impact, expected } = effortOfRisk(risk, projectEffort);
    return !projectEffort || !risk.rating || impact === null || expected === null
      ? []
      : [{ key: risk.id, id: idOf(risk.id), text: risk.text, rating: risk.rating, impact, expected, shareOfProject: (expected / projectEffort) * 100 }];
  });

  return {
    entries: measured.filter(({ shareOfProject }) => isAtLeast(shareOfProject, riskEffortPercent)).sort(largestFirst(({ expected }) => expected)),
    checkedCount: risks.filter(({ rating }) => rating !== null).length,
    limit: limitOf(projectEffort, riskEffortPercent),
  };
}

/** The risks for the matrix, and their number by level (FR-017) */
export function riskOverviewOf(risks: readonly Risk[], projectEffort: number | null | undefined, idOf: IdOf): RiskOverview {
  const rated = risks.flatMap((risk): RatedRisk[] =>
    risk.rating
      ? [
          {
            key: risk.id,
            id: idOf(risk.id),
            text: risk.text,
            rating: risk.rating,
            expected: effortOfRisk(risk, projectEffort).expected,
            response: risk.response,
          },
        ]
      : [],
  );
  const countOf = (level: RiskLevel) => rated.filter(({ rating }) => levelOf(rating) === level).length;
  return {
    rated,
    notRatedCount: risks.length - rated.length,
    countByLevel: { low: countOf('low'), medium: countOf('medium'), high: countOf('high') },
    projectEffort,
  };
}

/** The risk reserve with its percentage of the expected effort (FR-017) */
export function reserveSummaryOf(risks: readonly Risk[], projectEffort: number | null): ReserveSummary {
  const reserve = reserveOf(risks, projectEffort);
  return { ...reserve, share: reserve.effort !== null && projectEffort ? (reserve.effort / projectEffort) * 100 : null, projectEffort };
}

/** The boundaries as the page lists them. Without the documents, no source is marked as outdated */
export function boundariesOf(boundaries: readonly Boundary[], documents: readonly ProjectDocumentListItem[] | undefined, idOf: IdOf): SummaryBoundary[] {
  const sourceOf = sourcesIn(documents);
  return boundaries.map(({ id, type, text, sourceDocumentId }) => ({
    key: id,
    id: idOf(id),
    type,
    text,
    hasOutdatedSource: sourceOf(sourceDocumentId)?.outdated ?? false,
  }));
}

/** The lists as they are on screen, each with all entries of the project. One that is not loaded is `undefined` */
export interface SummarySources {
  /** Whose entries count, `null` for all work. Without it, nothing can be calculated */
  variant: { moduleIds: readonly string[] } | null | undefined;
  project: Pick<Project, 'estimation' | 'warranty'>;
  areas: ProjectAreas | undefined;
  workItems: { items: readonly WorkItem[]; statuses: ReadonlyMap<string, WorkItemStatus>; idOf: IdOf } | undefined;
  /** Without rows that are gone, as for the boundaries. A risk names its work item by the key it has in `workItems` */
  risks: { items: readonly Risk[]; idOf: IdOf } | undefined;
  boundaries: { items: readonly Boundary[]; idOf: IdOf } | undefined;
  documents: readonly ProjectDocumentListItem[] | undefined;
  modules: readonly { description: string }[] | undefined;
}

/** What the project lacks as a whole, whatever variant is chosen (018 FR-034). Anything that is not known is left out */
export interface ProjectGaps {
  /** Areas with a target but without a work item */
  unusedAreaCount?: number;
  hasNoRisks: boolean;
  hasNoExclusions: boolean;
  /** Modules without a description */
  undescribedModuleCount?: number;
}

/** The parts of the page. Each is `undefined` while a list it needs is missing */
export interface ProjectSummary {
  estimate: EstimateSummary | undefined;
  riskRange: RiskRangeSummary | undefined;
  table: AreaTable | undefined;
  workItemsThatStandOut: Standouts<StandoutWorkItem> | undefined;
  risksThatStandOut: Standouts<StandoutRisk> | undefined;
  risks: RiskOverview | undefined;
  reserve: ReserveSummary | undefined;
  boundaries: SummaryBoundary[] | undefined;
  gaps: ProjectGaps;
}

/** The entries that count. What a risk follows is not known without the work items, so then a variant has no risks either */
function countedOf({ variant, workItems, risks, boundaries }: SummarySources): Partial<Pick<SummarySources, 'workItems' | 'risks' | 'boundaries'>> {
  if (!variant) {
    return variant === null ? { workItems, risks, boundaries } : {};
  }
  const content = contentOf(variant.moduleIds, {
    workItems: workItems?.items.filter(({ id }) => !workItemStatusOf(workItems.statuses, id).isGone) ?? [],
    risks: risks?.items ?? [],
    boundaries: boundaries?.items ?? [],
  });
  return {
    workItems: workItems && { ...workItems, items: content.workItems },
    risks: workItems && risks && { ...risks, items: content.risks },
    boundaries: boundaries && { ...boundaries, items: content.boundaries },
  };
}

function gapsOf({ areas, workItems, risks, boundaries, modules }: SummarySources): ProjectGaps {
  const usedAreaIds = workItems && new Set(workItems.items.filter(({ id }) => !workItemStatusOf(workItems.statuses, id).isGone).map(({ areaId }) => areaId));
  return {
    unusedAreaCount: areas && usedAreaIds && areas.items.filter(({ id, targetWorkloadShare }) => targetWorkloadShare > 0 && !usedAreaIds.has(id)).length,
    hasNoRisks: risks?.items.length === 0,
    hasNoExclusions: boundaries?.items.every(({ type }) => type !== 'exclusion') ?? false,
    undescribedModuleCount: modules?.filter(({ description }) => description === '').length,
  };
}

/** Every number comes from the entries of the variant. Only the gaps look at the whole project */
export function summarize(sources: SummarySources): ProjectSummary {
  const { project, areas, documents } = sources;
  const { workItems, risks, boundaries } = countedOf(sources);
  const warranty = project.warranty.percent;
  const totals = workItems && totalWorkItems(workItems.items, project.estimation, workItems.statuses);
  const projectEffort = totals && expectedOf(totals.project);
  const estimate = totals && estimateOf(totals.project, warranty);

  return {
    estimate,
    riskRange: risks && estimate && riskRangeOf(risks.items, estimate),
    table: areas && totals && tableOf(areas, totals, warranty),
    workItemsThatStandOut:
      areas && workItems && projectEffort !== undefined
        ? workItemsThatStandOut(workItems.items, areas.items, projectEffort, workItems.idOf, workItems.statuses)
        : undefined,
    risksThatStandOut: risks && projectEffort !== undefined ? risksThatStandOut(risks.items, projectEffort, risks.idOf) : undefined,
    risks: risks && riskOverviewOf(risks.items, projectEffort, risks.idOf),
    reserve: risks && projectEffort !== undefined ? reserveSummaryOf(risks.items, projectEffort) : undefined,
    boundaries: boundaries && boundariesOf(boundaries.items, documents, boundaries.idOf),
    gaps: gapsOf(sources),
  };
}
