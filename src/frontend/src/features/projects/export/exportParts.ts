/** The parts of an export. They also stand in the address of the report */
export type ExportPartId =
  | 'final-numbers'
  | 'warranty-split'
  | 'if-risks-happen'
  | 'effort-by-area'
  | 'ranges-and-targets'
  | 'to-do'
  | 'work-items'
  | 'work-item-details'
  | 'widest-estimates'
  | 'risk-overview'
  | 'risk-list'
  | 'boundaries'
  | 'boundary-details'
  | 'left-out-modules'
  | 'documents';

export interface ExportPart {
  id: ExportPartId;
  name: string;
  description: string;
  /** The part that this one adds something to. It can be ticked only together with it */
  detailOf?: ExportPartId;
  /** Usually not for a client. Only a hint beside the name (FR-004) */
  isInternal?: boolean;
  /** The preset Client ticks it */
  isForClient?: boolean;
}

export interface ExportGroup {
  name: string;
  parts: readonly ExportPart[];
}

/** All parts in the order of an export (017 FR-004) */
export const exportGroups: readonly ExportGroup[] = [
  {
    name: 'Numbers',
    parts: [
      {
        id: 'final-numbers',
        name: 'Final number',
        description: 'The expected effort with its range. The warranty is included, but not mentioned.',
        isForClient: true,
      },
      {
        id: 'warranty-split',
        name: 'Warranty split',
        description: 'Shows the effort without and with the warranty, and says that risks are not included and how much is not estimated.',
        detailOf: 'final-numbers',
        isInternal: true,
      },
      { id: 'if-risks-happen', name: 'If risks happen', description: 'The effort if no risk happens, on average, and if every risk happens.', isInternal: true },
      { id: 'effort-by-area', name: 'Effort by area', description: 'The expected effort of each area, with the warranty and the totals.', isInternal: true },
      {
        id: 'ranges-and-targets',
        name: 'Ranges and targets',
        description: 'Adds the min, most likely and max effort, and the share of each area with its target.',
        detailOf: 'effort-by-area',
        isInternal: true,
      },
      { id: 'to-do', name: 'To do before you send it', description: 'What is missing in the estimate or worth a check.', isInternal: true },
    ],
  },
  {
    name: 'Work',
    parts: [
      { id: 'work-items', name: 'Work items', description: 'All work items in their areas, each with its expected effort.' },
      {
        id: 'work-item-details',
        name: 'Descriptions and ranges',
        description: 'Adds the descriptions, and the min, most likely and max effort.',
        detailOf: 'work-items',
        isInternal: true,
      },
      { id: 'widest-estimates', name: 'Widest estimates', description: 'The work items that could move the total the most.', isInternal: true },
    ],
  },
  {
    name: 'Risks',
    parts: [
      {
        id: 'risk-overview',
        name: 'Risk overview',
        description: 'The matrix, the risk reserve and the risks that cost the most on average.',
        isInternal: true,
      },
      { id: 'risk-list', name: 'Risk list', description: 'Every risk with its description, rating, extra effort and response.', isInternal: true },
    ],
  },
  {
    name: 'Background',
    parts: [
      { id: 'boundaries', name: 'Boundaries', description: 'What the price does not include, what it assumes and what it must respect.', isForClient: true },
      {
        id: 'boundary-details',
        name: 'Descriptions and sources',
        description: 'Adds the description of each boundary and the document it comes from.',
        detailOf: 'boundaries',
      },
      { id: 'documents', name: 'Documents', description: 'The full text of all documents that are not outdated.' },
    ],
  },
];

export const exportParts: readonly ExportPart[] = exportGroups.flatMap(({ parts }) => parts);

/** The parts to choose from in a project with a variant. Boundaries has one more detail there (018 FR-028) */
export const exportGroupsWithVariants: readonly ExportGroup[] = exportGroups.map((group) => ({
  ...group,
  parts: group.parts.flatMap((part): ExportPart[] =>
    part.id === 'boundary-details'
      ? [
          part,
          {
            id: 'left-out-modules',
            name: 'Modules not included',
            description: 'Adds the modules that this variant leaves out to the exclusions, with their descriptions.',
            detailOf: 'boundaries',
            isForClient: true,
          },
        ]
      : [part],
  ),
}));

/** Every part there is, whether it is offered or not */
export const allExportParts: readonly ExportPart[] = exportGroupsWithVariants.flatMap(({ parts }) => parts);

/** A choice of parts that people send often */
export type ExportPresetId = 'developer' | 'client';

/** They also tick the detail that only a project with a variant offers */
export const presetParts: Readonly<Record<ExportPresetId, ReadonlySet<ExportPartId>>> = {
  developer: new Set(allExportParts.map(({ id }) => id)),
  client: new Set(allExportParts.filter(({ isForClient }) => isForClient).map(({ id }) => id)),
};

/** The parts of an address, such as "final-numbers,boundaries". Unknown ones and details without their part are left out */
export function partsFromText(text: string): Set<ExportPartId> {
  const named = new Set(text.split(','));
  return new Set(allExportParts.filter(({ id, detailOf }) => named.has(id) && (detailOf === undefined || named.has(detailOf))).map(({ id }) => id));
}

/** The same the other way round, always in the order of the export */
export const partsToText = (parts: ReadonlySet<ExportPartId>): string =>
  allExportParts
    .map(({ id }) => id)
    .filter((id) => parts.has(id))
    .join(',');
