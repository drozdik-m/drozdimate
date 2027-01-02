import { formatNumber, formatPercent, withUnit } from '@/lib/numbers';
import type { ExportArea, ExportRisk, ExportWorkItem, ProjectExport } from '../api/projectExport';
import { textsOf as boundaryTextsOf } from '../boundaries/boundaryTypes';
import { expectedText } from '../estimation/effort';
import { matrixImpactText } from '../risks/riskEffort';
import { impactAxis, likelihoodAxis } from '../risks/riskMatrix';
import { impactOf, levelOf, likelihoodOf, riskLevelNames, riskResponses, type RiskRating } from '../risks/riskScales';
import { noReserveText } from '../risks/riskTexts';
import { effortIn, effortWithUnit, extraEffortIn, rangeWithUnit, sumIn, unitNames, type EffortUnit } from '../summary/effortUnit';
import { riskCaseNames, shareStatusNames } from '../summary/summaryNames';
import { textsOfTodo, todoGroups } from '../summary/todos';
import type { Entry, EntryFact, ExportBlock, ExportContent, ExportSection, ExportText, TableCell, TableRow, TreeItem } from './blocks';
import { emptyParts, factsOfExport } from './emptyParts';
import { exportParts, type ExportPartId } from './exportParts';
import { boundaryOrder, exportTexts, finalNumbersExplained, levelOrder, missingItemsText, missingLeavesText } from './exportTexts';

/** What the parts of one export are built from */
interface Source {
  answer: ProjectExport;
  unit: EffortUnit;
  /** Whether a detail is ticked together with its part */
  has: (detail: ExportPartId) => boolean;
}

/** What a part adds: its own blocks, and sections within it */
interface PartContent {
  /** Instead of the name of the part */
  title?: string;
  blocks: readonly ExportBlock[];
  sections?: readonly Omit<ExportSection, 'level'>[];
}

/**
 * The content of an export: the ticked parts that have something, in the order of FR-004 and in the chosen unit (017 FR-010).
 * It calculates nothing but the conversion to MD. A detail without its part is left out.
 */
export function buildExport(answer: ProjectExport, parts: ReadonlySet<ExportPartId>, unit: EffortUnit, note: string): ExportContent {
  const empty = emptyParts(factsOfExport(answer), parts);
  const isShown = (id: ExportPartId) => parts.has(id) && !empty.has(id);
  const source: Source = { answer, unit, has: isShown };
  const shown = exportParts.filter(({ id, detailOf }) => detailOf === undefined && isShown(id));

  // Said once, with the first total that it makes too low. The number for a client keeps silent about it, only Export warns the member
  const firstTotal =
    answer.missingCount > 0 ? shown.find(({ id }) => totals.has(id) && (id !== 'final-numbers' || isShown('warranty-split'))) : undefined;

  return {
    projectName: answer.name,
    variantName: answer.variant?.name,
    exportedAt: answer.exportedAt,
    unit,
    note: note.trim(),
    sections: shown.flatMap((part): ExportSection[] => {
      const { title = part.name, blocks, sections = [] } = builders[part.id as keyof typeof builders](source);
      const missing: ExportBlock[] =
        part === firstTotal ? [{ kind: 'paragraph', text: `${missingItemsText(answer.missingCount, answer.leafCount)}.` }] : [];
      return [
        { key: part.id, title, level: 2, blocks: [...blocks, ...missing] },
        ...sections.map((section) => ({ ...section, key: `${part.id}-${section.key}`, level: 3 as const })),
      ];
    }),
    outdatedCount: isShown('documents') ? answer.documents.filter(({ state }) => state === 'outdated').length : 0,
  };
}

const totals: ReadonlySet<ExportPartId> = new Set<ExportPartId>(['final-numbers', 'if-risks-happen', 'effort-by-area']);

const text = (value: ExportText): TableCell => ({ text: value });
const typed = (value: string): { typed: string } => ({ typed: value });
const percentText = (share: number) => withUnit(expectedText(share), '%');

/** Typed names one after the other, separated by commas */
const listOf = <T>(entries: readonly T[], partsOf: (entry: T) => readonly (string | { typed: string })[]) =>
  entries.flatMap((entry, index) => [...(index > 0 ? [', '] : []), ...partsOf(entry)]);

// ---- Numbers

function finalNumbers({ answer: { estimate, warranty, rangeConfidence }, unit, has }: Source): PartContent {
  if (!estimate) {
    return { blocks: [] };
  }
  const figureOf = (name: string, number: (typeof estimate.final)['withWarranty']) => ({
    name,
    number: effortIn(unit, number.expected),
    unit: unitNames[unit],
    range: `${rangeWithUnit(unit, number.expected, number)} at ${formatPercent(rangeConfidence)}`,
  });
  if (!has('warranty-split')) {
    return {
      blocks: [
        { kind: 'figures', figures: [figureOf(exportTexts.expectedEffort, estimate.final.withWarranty)] },
        { kind: 'paragraph', text: finalNumbersExplained(unit, rangeConfidence, 0) },
      ],
    };
  }
  return {
    title: 'Final numbers',
    blocks: [
      {
        kind: 'figures',
        figures: [figureOf('Without warranty', estimate.final.withoutWarranty), figureOf(exportTexts.withWarranty(warranty), estimate.final.withWarranty)],
      },
      { kind: 'paragraph', text: exportTexts.risksNotIncluded },
      { kind: 'paragraph', text: finalNumbersExplained(unit, rangeConfidence, warranty) },
    ],
  };
}

const risksHappen = ({ answer: { riskCases }, unit }: Source): PartContent => ({
  blocks: [
    {
      kind: 'table',
      label: 'If risks happen',
      columns: [{ name: 'Case' }, { name: 'Extra', isNumber: true }, { name: 'Without warranty', isNumber: true }, { name: 'With warranty', isNumber: true }],
      rows: riskCases.map(({ kind, extraEffort, withoutWarranty, withWarranty }) => ({
        key: kind,
        cells: [text(riskCaseNames[kind]), text(extraEffortIn(unit, extraEffort)), text(effortIn(unit, withoutWarranty)), text(effortIn(unit, withWarranty))],
      })),
    },
  ],
});

function effortByArea({ answer, unit, has }: Source): PartContent {
  const { areas, estimate, warranty, shareTotal, sharesComplete } = answer;
  if (!estimate) {
    return { blocks: [] };
  }
  const hasRanges = has('ranges-and-targets');
  // One scale for all bars, so they can be compared
  const scale = Math.max(...areas.flatMap(({ actualShare, target }) => (actualShare === null ? [] : [actualShare, target])));

  const rowOf = (
    row: Pick<TableRow, 'key' | 'kind'>,
    name: TableCell,
    numbers: typeof estimate.totals.warranty,
    share: readonly [share: TableCell, target: TableCell] = [text(''), text('')],
  ): TableRow => ({
    ...row,
    cells: [
      name,
      text(effortIn(unit, numbers.expected)),
      ...(hasRanges ? [...share, text(sumIn(unit, numbers.min)), text(sumIn(unit, numbers.mostLikely)), text(sumIn(unit, numbers.max))] : []),
    ],
  });
  const areaRow = (area: ExportArea): TableRow[] =>
    area.numbers
      ? [
          rowOf(
            { key: area.id },
            {
              text: typed(area.name),
              ...(hasRanges && area.missingCount > 0 && { note: missingLeavesText(area.missingCount, area.leafCount) }),
            },
            area.numbers,
            [shareCell(area, scale), text(formatPercent(area.target))],
          ),
        ]
      : [];

  const notEstimated = areas.filter(({ numbers, leafCount }) => numbers === null && leafCount > 0);
  const withoutWorkItems = areas.filter(({ leafCount }) => leafCount === 0);
  const nameOf = ({ name, target }: ExportArea) => [typed(name), ...(hasRanges ? [exportTexts.target(target)] : [])];

  return {
    blocks: [
      {
        kind: 'table',
        label: 'Effort by area',
        columns: [
          { name: 'Area' },
          { name: 'Expected', isNumber: true },
          ...(hasRanges ? ['Share', 'Target', 'Min', 'Most likely', 'Max'].map((name) => ({ name, isNumber: true })) : []),
        ],
        rows: [
          ...areas.flatMap(areaRow),
          rowOf(
            { key: 'without-warranty', kind: 'total' },
            text(exportTexts.totalWithoutWarranty),
            estimate.totals.withoutWarranty,
            estimate.totals.withoutWarranty.expected > 0 ? [text(formatPercent(100)), text(formatPercent(shareTotal))] : undefined,
          ),
          rowOf({ key: 'warranty', kind: 'light' }, text(exportTexts.warranty(warranty)), estimate.totals.warranty),
          rowOf({ key: 'with-warranty', kind: 'total' }, text(exportTexts.totalWithWarranty), estimate.totals.withWarranty),
        ],
      },
      ...(notEstimated.length > 0
        ? [{ kind: 'paragraph' as const, text: [exportTexts.areasNotEstimated, ...listOf(notEstimated, nameOf), '.'] }]
        : []),
      ...(hasRanges && withoutWorkItems.length > 0
        ? [{ kind: 'paragraph' as const, text: [exportTexts.areasWithoutWorkItems, ...listOf(withoutWorkItems, nameOf), '.'] }]
        : []),
      ...(hasRanges && !sharesComplete ? [{ kind: 'paragraph' as const, text: exportTexts.targetsIncomplete(shareTotal) }] : []),
    ],
  };
}

function shareCell({ actualShare, target, status }: ExportArea, scale: number): TableCell {
  if (actualShare === null) {
    return text('');
  }
  const isOff = status !== null && status !== 'onTarget';
  return {
    text: percentText(actualShare),
    ...(isOff && { badge: shareStatusNames[status] }),
    bar: { from: 0, to: (actualShare / scale) * 100, mark: (target / scale) * 100, ...(isOff && { tone: shareStatusNames[status].tone }) },
  };
}

const todos = ({ answer }: Source): PartContent => ({
  blocks: [],
  sections: todoGroups.flatMap(({ title, kinds }) => {
    const inGroup = answer.todos.filter(({ kind }) => kinds.includes(kind));
    return inGroup.length === 0
      ? []
      : [
          {
            key: title,
            title,
            blocks: [
              {
                kind: 'table' as const,
                label: title,
                columns: [{ name: 'Finding' }, { name: 'Advice' }],
                rows: inGroup.map((todo) => {
                  const { number, finding, advice } = textsOfTodo(todo);
                  return { key: todo.kind, cells: [text(`${number} ${finding}`), text(advice)] };
                }),
              },
            ],
          },
        ];
  }),
});

// ---- Work

/** What is not estimated in a branch or an area, or that nothing is estimated at all */
function missingIn({ isBranch, missingCount, leafCount }: Pick<ExportWorkItem, 'isBranch' | 'missingCount' | 'leafCount'>): string | undefined {
  if (missingCount === 0) {
    return undefined;
  }
  return isBranch ? missingLeavesText(missingCount, leafCount) : exportTexts.notEstimated;
}

function workItems({ answer, unit, has }: Source): PartContent {
  const hasDetails = has('work-item-details');
  const treeItemOf = ({ id, level, name, isBranch, leafCount, missingCount, numbers, description }: ExportWorkItem): TreeItem => ({
    key: id,
    level,
    name,
    isBranch,
    effort: numbers ? effortWithUnit(unit, numbers.expected) : undefined,
    missing: missingIn({ isBranch, missingCount, leafCount }),
    ...(hasDetails && {
      range: numbers
        ? `min ${sumIn(unit, numbers.min)}, most likely ${sumIn(unit, numbers.mostLikely)}, max ${sumIn(unit, numbers.max)}`
        : undefined,
      description: description || undefined,
    }),
  });

  return {
    blocks: [],
    sections: answer.areas.flatMap(({ id, name, leafCount, missingCount, numbers }) => {
      const items = answer.workItems.filter(({ areaId }) => areaId === id);
      const missing = missingIn({ isBranch: numbers !== null, missingCount, leafCount });
      return items.length === 0
        ? []
        : [
            {
              key: id,
              title: typed(name),
              titleNote: [numbers && effortWithUnit(unit, numbers.expected), missing].filter(Boolean).join(', '),
              blocks: [{ kind: 'tree' as const, items: items.map(treeItemOf) }],
            },
          ];
    }),
  };
}

/** Finds where a work item stands, such as "Integrations › Billing system" */
function placesIn({ areas, workItems: items }: ProjectExport): (item: ExportWorkItem) => string {
  const areaNames = new Map(areas.map(({ id, name }) => [id, name]));
  const byId = new Map(items.map((item) => [item.id, item]));
  return ({ areaId, parentWorkItemId }) => {
    const path: string[] = [];
    for (let parent = byId.get(parentWorkItemId ?? ''); parent; parent = byId.get(parent.parentWorkItemId ?? '')) {
      path.unshift(parent.name);
    }
    return [areaNames.get(areaId), ...path].join(' › ');
  };
}

function widestEstimates({ answer, unit }: Source): PartContent {
  const placeOf = placesIn(answer);
  const byId = new Map(answer.workItems.map((item) => [item.id, item]));
  const entries = answer.widestEstimates.flatMap(({ workItemId, gap, shareOfProject }) => {
    const item = byId.get(workItemId);
    return item?.numbers ? [{ item, numbers: item.numbers, gap, shareOfProject }] : [];
  });
  const scale = Math.max(...entries.map(({ numbers }) => numbers.max));

  return {
    blocks: [
      {
        kind: 'table',
        label: 'Widest estimates',
        columns: [
          { name: 'Work item' },
          ...['Min', 'Max', 'Expected', 'Gap', 'Of the project'].map((name) => ({ name, isNumber: true })),
        ],
        rows: entries.map(({ item, numbers: { min, max, expected }, gap, shareOfProject }) => ({
          key: item.id,
          cells: [
            {
              text: typed(item.name),
              note: typed(placeOf(item)),
              bar: { from: (min / scale) * 100, to: (max / scale) * 100, mark: (expected / scale) * 100 },
            },
            text(sumIn(unit, min)),
            text(sumIn(unit, max)),
            text(effortIn(unit, expected)),
            text(sumIn(unit, gap)),
            text(percentText(shareOfProject)),
          ],
        })),
      },
    ],
  };
}

// ---- Risks

const stepText = ({ name, percent }: { name: string; percent: number }) => `${name}, ${formatPercent(percent)}`;

const ratingCell = (rating: RiskRating): TableCell => ({
  text: `${likelihoodOf(rating.likelihood).name} × ${impactOf(rating.impact).name}`,
  badge: { tone: levelOf(rating), text: riskLevelNames[levelOf(rating)] },
});

function riskOverview({ answer, unit }: Source): PartContent {
  const { risks, reserve, estimate, costliestRisks } = answer;
  const counts = new Map<string, number>();
  for (const { rating } of risks) {
    if (rating) {
      const cell = `${rating.likelihood} ${rating.impact}`;
      counts.set(cell, (counts.get(cell) ?? 0) + 1);
    }
  }
  const byId = new Map(risks.map((risk) => [risk.id, risk]));
  const costliest = costliestRisks.flatMap(({ riskId, shareOfProject }): TableRow[] => {
    const { text: name, rating, impact, expected } = byId.get(riskId) ?? {};
    return name === undefined || !rating || typeof impact !== 'number' || typeof expected !== 'number'
      ? []
      : [
          {
            key: riskId,
            cells: [
              text(typed(name)),
              ratingCell(rating),
              text(effortIn(unit, impact)),
              text(effortIn(unit, expected)),
              text(percentText(shareOfProject)),
            ],
          },
        ];
  });

  return {
    blocks: [
      {
        kind: 'matrix',
        label: 'Risks by likelihood and impact',
        rows: likelihoodAxis,
        columns: impactAxis(estimate?.final.withoutWarranty.expected ?? null, (effort) => matrixImpactText(effort, unit)),
        countOf: (likelihood, impact) => counts.get(`${likelihood} ${impact}`) ?? 0,
      },
      {
        kind: 'paragraph',
        text: [
          reserve.effort === null
            ? noReserveText(reserve.withoutImpactCount)
            : exportTexts.reserve(effortWithUnit(unit, reserve.effort), reserve.share === null ? null : percentText(reserve.share)),
          ...(reserve.effort !== null && reserve.withoutImpactCount > 0 ? [` ${exportTexts.risksWithoutImpact(reserve.withoutImpactCount)}`] : []),
        ],
      },
      {
        kind: 'table',
        label: 'Risks by level',
        columns: [{ name: 'Level' }, { name: 'Risks', isNumber: true }],
        rows: [
          ...levelOrder.map((level) => ({
            key: level,
            cells: [{ text: '', badge: { tone: level, text: riskLevelNames[level] } }, text(formatNumber(reserve.countByLevel[level]))],
          })),
          ...(reserve.notRatedCount > 0 ? [{ key: 'not-rated', cells: [text(exportTexts.notRated), text(formatNumber(reserve.notRatedCount))] }] : []),
        ],
      },
    ],
    sections:
      costliest.length === 0
        ? []
        : [
            {
              key: 'costliest',
              title: 'Costliest on average',
              blocks: [
                {
                  kind: 'table',
                  label: 'Costliest on average',
                  columns: [
                    { name: 'Risk' },
                    { name: 'Rating' },
                    ...['If it happens', 'On average', 'Of the project'].map((name) => ({ name, isNumber: true })),
                  ],
                  rows: costliest,
                },
              ],
            },
          ],
  };
}

function riskList({ answer, unit }: Source): PartContent {
  const placeOf = placesIn(answer);
  const itemsById = new Map(answer.workItems.map((item) => [item.id, item]));
  const boundariesById = new Map(answer.boundaries.map((boundary) => [boundary.id, boundary]));

  const factsOf = ({ rating, level, impact, isImpactEntered, expected, response, responseNote, workItemId, boundaryId, description }: ExportRisk): EntryFact[] => {
    const item = itemsById.get(workItemId ?? '');
    const boundary = boundariesById.get(boundaryId ?? '');
    return [
      ...(rating && level
        ? [
            { name: 'Level', value: riskLevelNames[level], tone: level },
            { name: 'Likelihood', value: stepText(likelihoodOf(rating.likelihood)) },
            { name: 'Impact', value: stepText(impactOf(rating.impact)) },
          ]
        : [{ name: 'Level', value: exportTexts.notRated }]),
      ...(impact !== null ? [{ name: 'If it happens', value: `${effortWithUnit(unit, impact)}${isImpactEntered ? exportTexts.enteredImpact : ''}` }] : []),
      ...(expected !== null ? [{ name: 'On average', value: effortWithUnit(unit, expected) }] : []),
      { name: 'Response', value: riskResponses.find(({ value }) => value === response)?.name ?? exportTexts.noResponse, quote: responseNote || undefined },
      ...(item ? [{ name: 'Work item', value: [typed(item.name), ' (', typed(placeOf(item)), ')'] }] : []),
      ...(boundary ? [{ name: 'Boundary', value: typed(boundary.text) }] : []),
      ...(description ? [{ name: 'Description', quote: description }] : []),
    ];
  };
  return { blocks: [{ kind: 'entries', entries: answer.risks.map((risk): Entry => ({ key: risk.id, title: risk.text, facts: factsOf(risk) })) }] };
}

// ---- Background

function boundaries({ answer, has }: Source): PartContent {
  const hasDetails = has('boundary-details');
  const documentsById = new Map(answer.documents.map((document) => [document.id, document]));
  // What a variant leaves out is not done either (018 FR-029). A project has each name once
  const leftOut = (has('left-out-modules') ? answer.leftOutModules : []).map(({ name, description }): Entry => ({
    key: `module-${name}`,
    title: name,
    facts: [],
    quote: description || undefined,
  }));

  return {
    blocks: [],
    sections: boundaryOrder.flatMap((type) => {
      const { heading, explanation } = boundaryTextsOf(type);
      const inGroup = answer.boundaries.filter((boundary) => boundary.type === type);
      const ownEntries = inGroup.map(({ id, text: title, description, sourceDocumentId }): Entry => {
        const source = documentsById.get(sourceDocumentId ?? '');
        return {
          key: id,
          title,
          // The mark stands before the name, because a document could be named like it
          facts: hasDetails && source ? [{ name: source.state === 'outdated' ? 'Source (outdated)' : 'Source', value: typed(source.name) }] : [],
          quote: hasDetails && description ? description : undefined,
        };
      });
      const entries = type === 'exclusion' ? [...ownEntries, ...leftOut] : ownEntries;
      return entries.length === 0
        ? []
        : [
            {
              key: type,
              title: heading,
              blocks: [
                { kind: 'paragraph' as const, text: explanation },
                { kind: 'entries' as const, entries },
              ],
            },
          ];
    }),
  };
}

const documents = ({ answer }: Source): PartContent => ({
  blocks: [
    {
      kind: 'documents',
      documents: answer.documents
        .filter(({ state }) => state === 'current')
        .map(({ id, name, shortDescription, origin, lastChangedAt, content }) => ({ key: id, name, shortDescription, origin, lastChangedAt, content: content ?? '' })),
    },
  ],
});

/** Every part except the details, which change the part they belong to */
const builders = {
  'final-numbers': finalNumbers,
  'if-risks-happen': risksHappen,
  'effort-by-area': effortByArea,
  'to-do': todos,
  'work-items': workItems,
  'widest-estimates': widestEstimates,
  'risk-overview': riskOverview,
  'risk-list': riskList,
  boundaries,
  documents,
} satisfies Partial<Record<ExportPartId, (source: Source) => PartContent>>;
