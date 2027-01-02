import { testProject } from '@/test/testProject';
import type { ExportArea, ExportBoundary, ExportDocument, ExportRisk, ExportWorkItem, ProjectExport } from '../api/projectExport';
import type { EffortUnit } from '../summary/effortUnit';
import type { ExportBlock, ExportSection } from './blocks';
import { buildExport } from './exportContent';
import { presetParts, type ExportPartId } from './exportParts';

// Projects for the tests and stories of the export. The numbers do not have to fit together, as they come from the server

const numbersOf = (expected: number) => ({ min: expected / 2, mostLikely: expected, max: expected * 2, expected });

export const exportArea = (id: string, values: Partial<ExportArea> = {}): ExportArea => ({
  id,
  name: id,
  target: 50,
  leafCount: 1,
  missingCount: 0,
  numbers: numbersOf(50),
  actualShare: 50,
  status: 'onTarget',
  ...values,
});

/** A leaf of the area "Area" */
export const exportWorkItem = (id: string, values: Partial<ExportWorkItem> = {}): ExportWorkItem => ({
  id,
  areaId: 'Area',
  parentWorkItemId: null,
  level: 1,
  isBranch: false,
  name: id,
  description: '',
  leafCount: 1,
  missingCount: 0,
  numbers: numbersOf(50),
  ...values,
});

/** Without a rating */
export const exportRisk = (id: string, values: Partial<ExportRisk> = {}): ExportRisk => ({
  id,
  text: id,
  description: '',
  rating: null,
  level: null,
  impact: null,
  isImpactEntered: false,
  expected: null,
  response: null,
  responseNote: '',
  workItemId: null,
  boundaryId: null,
  ...values,
});

export const exportBoundary = (id: string, values: Partial<ExportBoundary> = {}): ExportBoundary => ({
  id,
  type: 'exclusion',
  text: id,
  description: '',
  sourceDocumentId: null,
  ...values,
});

export const exportDocument = (id: string, values: Partial<ExportDocument> = {}): ExportDocument => ({
  id,
  name: id,
  state: 'current',
  shortDescription: '',
  origin: '',
  lastChangedAt: '2026-12-30T23:30:00+00:00',
  content: '',
  ...values,
});

/** A project without anything */
export const emptyExport: ProjectExport = {
  exportedAt: '2026-12-30T12:00:00+00:00',
  name: 'Project',
  variant: null,
  leftOutModules: [],
  warranty: 20,
  rangeConfidence: 80,
  leafCount: 0,
  missingCount: 0,
  estimate: null,
  riskCases: [],
  shareTotal: 0,
  sharesComplete: false,
  areas: [],
  workItems: [],
  widestEstimates: [],
  risks: [],
  reserve: { effort: null, share: null, countByLevel: { low: 0, medium: 0, high: 0 }, notRatedCount: 0, withoutImpactCount: 0 },
  costliestRisks: [],
  todos: [],
  boundaries: [],
  documents: [],
};

/** An estimate of 100 MH with a warranty of 20 % */
export const exportEstimate: NonNullable<ProjectExport['estimate']> = {
  final: { withoutWarranty: { expected: 100, low: 90, high: 110 }, withWarranty: { expected: 120, low: 108, high: 132 } },
  totals: { withoutWarranty: numbersOf(100), warranty: numbersOf(20), withWarranty: numbersOf(120) },
};

interface SectionOptions {
  /** Everything unless given */
  parts?: Iterable<ExportPartId>;
  from?: ProjectExport;
  unit?: EffortUnit;
}

/** One section of an export, of the Test Project unless given */
export function exportSection(key: string, { parts = presetParts.developer, from = testProject.export, unit = 'mh' }: SectionOptions = {}): ExportSection {
  const section = buildExport(from, new Set(parts), unit, '').sections.find((candidate) => candidate.key === key);
  if (!section) {
    throw new Error(`The export has no section ${key}.`);
  }
  return section;
}

/** The first block of a kind in such a section */
export function exportBlock<Kind extends ExportBlock['kind']>(kind: Kind, key: string, options?: SectionOptions): Extract<ExportBlock, { kind: Kind }> {
  const block = exportSection(key, options).blocks.find((candidate): candidate is Extract<ExportBlock, { kind: Kind }> => candidate.kind === kind);
  if (!block) {
    throw new Error(`The section ${key} has no ${kind}.`);
  }
  return block;
}
