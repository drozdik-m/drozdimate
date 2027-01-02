import { describe, expect, it } from 'vitest';
import { plainSpaces } from '@/test/plainSpaces';
import { testProject } from '@/test/testProject';
import type { ProjectExport } from '../api/projectExport';
import type { EffortUnit } from '../summary/effortUnit';
import { summarize } from '../summary/projectSummary';
import { testProjectSources } from '../summary/summarySamples';
import { todosOf } from '../summary/todos';
import type { EntriesBlock, ExportBlock, ExportContent, ExportSection, ExportText, MatrixBlock, TableBlock, TreeBlock } from './blocks';
import { buildExport } from './exportContent';
import { allExportParts, exportParts, presetParts, type ExportPartId } from './exportParts';
import { emptyExport, exportArea, exportBoundary, exportDocument, exportEstimate, exportRisk, exportWorkItem } from './exportSamples';

const answer = testProject.export;

const build = (parts: readonly ExportPartId[], { from = answer, unit = 'mh', note = '' }: { from?: ProjectExport; unit?: EffortUnit; note?: string } = {}) =>
  buildExport(from, new Set(parts), unit, note);

const textOf = (text: ExportText): string =>
  plainSpaces(typeof text === 'string' ? text : 'typed' in text ? text.typed : text.map(textOf).join(''));

const sectionOf = (content: ExportContent, key: string): ExportSection => {
  const section = content.sections.find((candidate) => candidate.key === key);
  if (!section) {
    throw new Error(`No section ${key}`);
  }
  return section;
};

function blockOf<Kind extends ExportBlock['kind']>(content: ExportContent, key: string, kind: Kind, index = 0): Extract<ExportBlock, { kind: Kind }> {
  const blocks = sectionOf(content, key).blocks.filter((block): block is Extract<ExportBlock, { kind: Kind }> => block.kind === kind);
  return blocks[index];
}

const paragraphsOf = (content: ExportContent, key: string) =>
  sectionOf(content, key).blocks.flatMap((block) => (block.kind === 'paragraph' ? [textOf(block.text)] : []));

/** The cells of each row, with their badges and notes */
const rowsOf = ({ rows }: TableBlock) =>
  rows.map(({ cells }) => cells.map(({ text, badge, note }) => [textOf(text), badge?.text, note && `(${textOf(note)})`].filter(Boolean).join(' ')));

const columnsOf = ({ columns }: TableBlock) => columns.map(({ name }) => name);

describe('the beginning', () => {
  it('has the project, the moment, the unit and the note', () => {
    expect(build(['final-numbers'], { unit: 'md', note: '\n  Valid until 31 January,\n\nprices without travel. \n' })).toMatchObject({
      projectName: 'Test project',
      exportedAt: answer.exportedAt,
      unit: 'md',
      note: 'Valid until 31 January,\n\nprices without travel.',
    });
  });

  it('has no note when there are only spaces', () => {
    expect(build(['final-numbers'], { note: ' \n\t ' }).note).toBe('');
  });
});

describe('the sections', () => {
  it('stand in the order of FR-004, whatever was ticked first', () => {
    const content = build([...presetParts.developer].reverse());

    expect(content.sections.filter(({ level }) => level === 2).map(({ title }) => title)).toEqual([
      'Final numbers',
      'If risks happen',
      'Effort by area',
      'To do before you send it',
      'Work items',
      'Widest estimates',
      'Risk overview',
      'Risk list',
      'Boundaries',
      'Documents',
    ]);
  });

  it('leave out parts without content and details without their part', () => {
    expect(build([...presetParts.developer], { from: emptyExport }).sections).toEqual([]);
    expect(build(['ranges-and-targets', 'work-item-details', 'boundary-details']).sections).toEqual([]);
  });
});

describe('Final number', () => {
  it('is only the one with the warranty, which it does not name', () => {
    const content = build(['final-numbers']);

    expect(sectionOf(content, 'final-numbers').title).toBe('Final number');
    expect(blockOf(content, 'final-numbers', 'figures').figures.map((figure) => Object.values(figure).map((text: string) => plainSpaces(text)))).toEqual([
      ['Expected effort', '3,034.9', 'MH', '2,614 to 3,455 MH at 80 %'],
    ]);
    expect(paragraphsOf(content, 'final-numbers')).toEqual(['MH are man-hours. In 80 of 100 such projects, the real effort is within the range.']);
  });
});

describe('Final numbers with the warranty split', () => {
  it('has both numbers of FR-029 with their ranges', () => {
    const { figures } = blockOf(build(['final-numbers', 'warranty-split']), 'final-numbers', 'figures');

    expect(figures.map((figure) => Object.values(figure).map((text: string) => plainSpaces(text)))).toEqual([
      ['Without warranty', '2,529.0', 'MH', '2,179 to 2,879 MH at 80 %'],
      ['With warranty of 20 %', '3,034.9', 'MH', '2,614 to 3,455 MH at 80 %'],
    ]);
  });

  it('is converted to MD', () => {
    const { figures } = blockOf(build(['final-numbers', 'warranty-split'], { unit: 'md' }), 'final-numbers', 'figures');

    expect(figures.map(({ number, unit }) => `${number} ${unit}`)).toEqual(['316.1 MD', '379.4 MD']);
  });

  it('explains the unit, the range and the warranty', () => {
    expect(paragraphsOf(build(['final-numbers', 'warranty-split']), 'final-numbers')).toEqual([
      'Risks are not included.',
      'MH are man-hours. In 80 of 100 such projects, the real effort is within the range.\nThe warranty is for fixing defects free of charge after delivery.',
      '14 of 100 work items are not estimated.',
    ]);
    expect(paragraphsOf(build(['final-numbers', 'warranty-split'], { unit: 'md' }), 'final-numbers')[1]).toMatch(/^MD are man-days\. /);
  });

  it('does not explain a warranty of 0 %', () => {
    const content = build(['final-numbers', 'warranty-split'], { from: { ...answer, warranty: 0 } });

    expect(blockOf(content, 'final-numbers', 'figures').figures[1].name).toMatch(/^With warranty of 0\s%$/);
    expect(paragraphsOf(content, 'final-numbers')[1]).not.toContain('defects');
  });
});

describe('the sentence about missing estimates', () => {
  const sentences = (content: ExportContent) =>
    content.sections.flatMap(({ key }) => paragraphsOf(content, key).filter((text) => /work items? (is|are) not estimated\.$/.test(text)).map(() => key));

  it.each<[ExportPartId[], string[]]>([
    [['final-numbers', 'warranty-split', 'if-risks-happen', 'effort-by-area'], ['final-numbers']],
    // Without the split, the number says nothing about what is missing in it
    [['final-numbers', 'if-risks-happen', 'effort-by-area'], ['if-risks-happen']],
    [['final-numbers', 'boundaries'], []],
    [['if-risks-happen', 'effort-by-area'], ['if-risks-happen']],
    [['effort-by-area', 'ranges-and-targets'], ['effort-by-area']],
    [['work-items', 'widest-estimates'], []],
  ])('stands once in %j', (parts, expected) => {
    expect(sentences(build(parts))).toEqual(expected);
  });

  it('goes to the first part that has content', () => {
    expect(sentences(build(['if-risks-happen', 'effort-by-area'], { from: { ...answer, riskCases: [] } }))).toEqual(['effort-by-area']);
  });

  it('is left out when everything is estimated, and says one correctly', () => {
    expect(sentences(build(['final-numbers', 'warranty-split'], { from: { ...answer, missingCount: 0 } }))).toEqual([]);
    expect(paragraphsOf(build(['final-numbers', 'warranty-split'], { from: { ...answer, missingCount: 1 } }), 'final-numbers')).toContain('1 of 100 work items is not estimated.');
  });
});

describe('If risks happen', () => {
  it('has the three cases of the Summary', () => {
    const table = blockOf(build(['if-risks-happen']), 'if-risks-happen', 'table');

    expect(columnsOf(table)).toEqual(['Case', 'Extra', 'Without warranty', 'With warranty']);
    expect(rowsOf(table)).toEqual([
      ['No risk', '0.0', '2,529.0', '3,034.9'],
      ['On average', '+404.6', '2,933.6', '3,439.4'],
      ['Every risk', '+1,460.4', '3,989.4', '4,495.2'],
    ]);
  });
});

describe('Effort by area', () => {
  it('has the expected effort of every estimated area and the totals of FR-029', () => {
    const content = build(['effort-by-area']);
    const table = blockOf(content, 'effort-by-area', 'table');

    expect(columnsOf(table)).toEqual(['Area', 'Expected']);
    // Nine of twelve areas, and the totals
    expect(rowsOf(table)).toHaveLength(12);
    expect(rowsOf(table)[0]).toEqual(['Analysis', '209.3']);
    expect(rowsOf(table).slice(-3)).toEqual([
      ['Total without warranty', '2,529.0'],
      ['Warranty 20 %', '505.8'],
      ['Total with warranty', '3,034.9'],
    ]);
    expect(table.rows.map(({ kind }) => kind).slice(-3)).toEqual(['total', 'light', 'total']);
    expect(paragraphsOf(content, 'effort-by-area')).toEqual([
      'Not estimated: Data migration, Documentation, training and handover to customer care.',
      '14 of 100 work items are not estimated.',
    ]);
  });

  it('shows no share, target or range without its detail', () => {
    const all = JSON.stringify(build(['effort-by-area']));

    expect(all).not.toMatch(/bar|badge|target|Share|Min|\d not estimated/);
  });

  it('adds ranges, shares and targets', () => {
    const content = build(['effort-by-area', 'ranges-and-targets']);
    const table = blockOf(content, 'effort-by-area', 'table');

    expect(columnsOf(table)).toEqual(['Area', 'Expected', 'Share', 'Target', 'Min', 'Most likely', 'Max']);
    expect(rowsOf(table)[0]).toEqual(['Analysis', '209.3', '8.3 %', '10 %', '112', '188', '392']);
    expect(rowsOf(table)[1][0]).toBe('UX and UI design (2 of 9 not estimated)');
    expect(rowsOf(table).slice(-3)).toEqual([
      ['Total without warranty', '2,529.0', '100 %', '100 %', '1,346.25', '2,240', '4,868'],
      ['Warranty 20 %', '505.8', '', '', '269.25', '448', '973.6'],
      ['Total with warranty', '3,034.9', '', '', '1,615.5', '2,688', '5,841.6'],
    ]);
    expect(table.rows.flatMap(({ cells }) => cells.flatMap(({ badge }) => (badge ? [badge.text] : [])))).toEqual(expect.arrayContaining(['A bit off', 'Far off']));
  });

  it('names areas without work items, and why no area is judged', () => {
    const from: ProjectExport = {
      ...emptyExport,
      estimate: exportEstimate,
      areas: [
        exportArea('A', { status: null, target: 60 }),
        exportArea('B', { leafCount: 0, numbers: null, actualShare: null, status: null, target: 25 }),
        exportArea('C', { leafCount: 0, numbers: null, actualShare: null, status: null, target: 5 }),
      ],
      shareTotal: 90,
    };

    expect(paragraphsOf(build(['effort-by-area', 'ranges-and-targets'], { from }), 'effort-by-area')).toEqual([
      'Without work items: B (target 25 %), C (target 5 %).',
      'The areas are not compared with their targets, because the targets total 90 %.',
    ]);
    expect(paragraphsOf(build(['effort-by-area'], { from }), 'effort-by-area')).toEqual([]);
  });

  it('draws all bars on one scale', () => {
    const from: ProjectExport = {
      ...emptyExport,
      estimate: exportEstimate,
      areas: [exportArea('A', { actualShare: 80, target: 50, status: 'farOff' }), exportArea('B', { actualShare: 20, target: 50, status: 'onTarget' })],
    };
    const { rows } = blockOf(build(['effort-by-area', 'ranges-and-targets'], { from }), 'effort-by-area', 'table');

    expect(rows.slice(0, 2).map(({ cells }) => cells[2].bar)).toEqual([
      { from: 0, to: 100, mark: 62.5, tone: 'high' },
      { from: 0, to: 25, mark: 62.5 },
    ]);
  });

  it('works for a project of 0 MH', () => {
    const zero = { min: 0, mostLikely: 0, max: 0, expected: 0 };
    const from: ProjectExport = {
      ...emptyExport,
      estimate: { ...exportEstimate, totals: { withoutWarranty: zero, warranty: zero, withWarranty: zero } },
      areas: [exportArea('A', { numbers: zero, actualShare: null, status: null })],
    };

    expect(rowsOf(blockOf(build(['effort-by-area', 'ranges-and-targets'], { from }), 'effort-by-area', 'table'))[1]).toEqual(['Total without warranty', '0.0', '', '', '0', '0', '0']);
  });
});

describe('To do before you send it', () => {
  it('has the texts of the Summary in its two groups', () => {
    const content = build(['to-do']);
    const groups = content.sections.filter(({ level }) => level === 3);

    expect(groups.map(({ title }) => title)).toEqual(['Numbers are incomplete', 'Worth a check']);
    expect(groups.map(({ key }) => rowsOf(blockOf(content, key, 'table')).map(([finding]) => finding))).toEqual([
      ['14 of 100 work items have no estimate.', '2 of 11 risks are not rated.'],
      ['1 area is far off its target.', '9 work items could blow up.', '5 assumptions are not confirmed.', '1 boundary comes from an outdated document.', '1 module has no description.'],
    ]);
  });
});

describe('Work items', () => {
  const treesOf = (content: ExportContent) =>
    content.sections.filter(({ key }) => key.startsWith('work-items-')).map((section) => ({ section, tree: section.blocks[0] as TreeBlock }));

  it('has every item of the Test Project below its area', () => {
    const trees = treesOf(build(['work-items']));

    expect(trees.map(({ section }) => `${textOf(section.title)}: ${plainSpaces(section.titleNote)}`)).toEqual(
      answer.areas.filter(({ id }) => answer.workItems.some(({ areaId }) => areaId === id)).map(({ name }) => expect.stringContaining(`${name}: `) as string),
    );
    expect(plainSpaces(trees[0].section.titleNote)).toBe('209.3 MH');
    expect(plainSpaces(trees[1].section.titleNote)).toBe('222.0 MH, 2 of 9 not estimated');
    expect(trees.flatMap(({ tree }) => tree.items.map(({ key }) => key))).toHaveLength(answer.workItems.length);
  });

  const deep = Array.from({ length: 8 }, (_, index) =>
    exportWorkItem(`L${index + 1}`, { level: index + 1, isBranch: index < 7, parentWorkItemId: index === 0 ? null : `L${index}`, description: 'Text' }),
  );
  const from: ProjectExport = {
    ...emptyExport,
    estimate: exportEstimate,
    areas: [exportArea('Area', { leafCount: 3, missingCount: 2 }), exportArea('Not estimated', { numbers: null, missingCount: 1 }), exportArea('Without items')],
    workItems: [
      ...deep,
      exportWorkItem('Branch', { isBranch: true, leafCount: 5, missingCount: 2 }),
      exportWorkItem('Empty branch', { isBranch: true, leafCount: 5, missingCount: 5, numbers: null }),
      exportWorkItem('Leaf', { missingCount: 1, numbers: null }),
      exportWorkItem('Other', { areaId: 'Not estimated', missingCount: 1, numbers: null }),
    ],
  };

  it('keeps 8 levels and says what is not estimated', () => {
    const [area, other, ...more] = treesOf(build(['work-items'], { from }));

    expect(more).toEqual([]);
    expect(plainSpaces(area.section.titleNote)).toBe('50.0 MH, 2 of 3 not estimated');
    expect(other.section.titleNote).toBe('not estimated');
    expect(area.tree.items.slice(0, 8).map(({ level }) => level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(area.tree.items.slice(8).map(({ name, effort, missing }) => [name, effort && plainSpaces(effort), missing])).toEqual([
      ['Branch', '50.0 MH', '2 of 5 not estimated'],
      ['Empty branch', undefined, '5 of 5 not estimated'],
      ['Leaf', undefined, 'not estimated'],
    ]);
  });

  it('adds descriptions and ranges only with its detail', () => {
    const [plain] = treesOf(build(['work-items'], { from }));
    const [detailed] = treesOf(build(['work-items', 'work-item-details'], { from }));

    expect(plain.tree.items[0]).not.toHaveProperty('range');
    expect(plain.tree.items[0]).not.toHaveProperty('description');
    expect(detailed.tree.items[0]).toMatchObject({ range: 'min 25, most likely 50, max 100', description: 'Text' });
    expect(detailed.tree.items[detailed.tree.items.length - 1].range).toBeUndefined();
  });
});

describe('Widest estimates', () => {
  it('has all entries with their place', () => {
    const table = blockOf(build(['widest-estimates']), 'widest-estimates', 'table');

    expect(columnsOf(table)).toEqual(['Work item', 'Min', 'Max', 'Expected', 'Gap', 'Of the project']);
    expect(table.rows).toHaveLength(9);
    expect(rowsOf(table)[0]).toEqual(['Bug fixing (Testing)', '80', '360', '180.0', '280', '11.1 %']);
    expect(rowsOf(table).map(([name]) => name)).toContainEqual(expect.stringMatching(/ \(Integrations › .+\)$/));
  });
});

describe('Risk overview', () => {
  it('has the matrix with the effort of each impact', () => {
    const { countOf, columns, rows } = blockOf(build(['risk-overview']), 'risk-overview', 'matrix') satisfies MatrixBlock;
    const counts = rows.headings.flatMap((row) => columns.headings.map((column) => countOf(row.value, column.value)));

    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(9);
    expect(columns.headings.map(({ note }) => plainSpaces(note))).toEqual(['25 MH', '76 MH', '253 MH', '632 MH']);
  });

  it('has no efforts in the matrix while nothing is estimated', () => {
    const from = { ...emptyExport, risks: [exportRisk('R')], reserve: { ...emptyExport.reserve, notRatedCount: 1 } };
    const content = build(['risk-overview'], { from });

    expect(blockOf(content, 'risk-overview', 'matrix').columns.headings.every(({ note }) => note === undefined)).toBe(true);
    expect(paragraphsOf(content, 'risk-overview')[0]).not.toContain('Risk reserve');
  });

  it('has the reserve, all levels and those that are not rated', () => {
    const content = build(['risk-overview']);

    expect(paragraphsOf(content, 'risk-overview')).toEqual(['Risk reserve: 404.6 MH, 16.0 % of the estimate.']);
    expect(rowsOf(blockOf(content, 'risk-overview', 'table'))).toEqual([
      ['High', '3'],
      ['Medium', '2'],
      ['Low', '4'],
      ['Not rated', '2'],
    ]);
  });

  it('says how many risks the reserve does not have', () => {
    const from = { ...answer, reserve: { ...answer.reserve, withoutImpactCount: 2, share: null } };

    expect(paragraphsOf(build(['risk-overview'], { from }), 'risk-overview')).toEqual([
      'Risk reserve: 404.6 MH. 2 without an impact, because nothing is estimated.',
    ]);
  });

  it('has all costliest risks', () => {
    const table = blockOf(build(['risk-overview']), 'risk-overview-costliest', 'table');

    expect(columnsOf(table)).toEqual(['Risk', 'Rating', 'If it happens', 'On average', 'Of the project']);
    expect(table.rows).toHaveLength(4);
    expect(rowsOf(table)[2].slice(1)).toEqual(['Possible × Moderate Medium', '120.0', '48.0', '1.9 %']);
  });
});

describe('Risk list', () => {
  const entriesOf = (content: ExportContent) => (blockOf(content, 'risk-list', 'entries') satisfies EntriesBlock).entries;
  const factsOf = (content: ExportContent, index: number) =>
    entriesOf(content)[index].facts.map(({ name, value, quote }) => [name, value && textOf(value), quote].filter(Boolean).join(': '));

  it('has all risks in their order with everything about them', () => {
    const content = build(['risk-list']);

    expect(entriesOf(content).map(({ title }) => title)).toEqual(answer.risks.map(({ text }) => text));
    expect(factsOf(content, 0)).toEqual(['Level: Not rated', 'Response: No response']);
    expect(factsOf(content, 1)).toEqual([
      'Level: Medium',
      expect.stringMatching(/^Likelihood: Possible, \d+ %$/),
      expect.stringMatching(/^Impact: Moderate, \d+ %$/),
      'If it happens: 120.0 MH (entered, not from the matrix)',
      'On average: 48.0 MH',
      'Response: Reduce: Keep everything that knows the provider in one place, and build payments last.',
      expect.stringMatching(/^Work item: .+ \(Integrations.*\)$/),
      expect.stringMatching(/^Boundary: .+/),
      expect.stringMatching(/^Description: Finance mentioned/),
    ]);
  });

  it('has a note without a response, and no effort while nothing is estimated', () => {
    const risk = exportRisk('R', { rating: { likelihood: 'possible', impact: 'major' }, level: 'high', responseNote: 'Ask again' });

    expect(factsOf(build(['risk-list'], { from: { ...emptyExport, risks: [risk] } }), 0)).toEqual([
      'Level: High',
      expect.stringMatching(/^Likelihood/),
      expect.stringMatching(/^Impact/),
      'Response: No response: Ask again',
    ]);
  });
});

describe('Boundaries', () => {
  const groupsOf = (content: ExportContent) =>
    content.sections.filter(({ key }) => key.startsWith('boundaries-')).map((section) => ({ title: section.title, entries: (section.blocks[1] as EntriesBlock).entries }));

  it('starts with the exclusions and has their explanations', () => {
    const content = build(['boundaries']);

    expect(groupsOf(content).map(({ title, entries }) => [title, entries.length])).toEqual([
      ['Exclusions', 4],
      ['Assumptions', 5],
      ['Constraints', 5],
    ]);
    expect(paragraphsOf(content, 'boundaries-exclusion')).toEqual([expect.stringMatching(/\.$/)]);
    expect(groupsOf(content).flatMap(({ entries }) => entries).every(({ facts, quote }) => facts.length === 0 && quote === undefined)).toBe(true);
  });

  it('adds descriptions and sources, and marks an outdated one', () => {
    const from: ProjectExport = {
      ...emptyExport,
      boundaries: [
        exportBoundary('A', { sourceDocumentId: 'New', description: 'Two\nlines' }),
        exportBoundary('B', { sourceDocumentId: 'Old' }),
        exportBoundary('C'),
      ],
      documents: [exportDocument('New'), exportDocument('Old', { state: 'outdated', content: null })],
    };
    const [{ entries }] = groupsOf(build(['boundaries', 'boundary-details'], { from }));

    expect(entries).toEqual([
      { key: 'A', title: 'A', facts: [{ name: 'Source', value: { typed: 'New' } }], quote: 'Two\nlines' },
      { key: 'B', title: 'B', facts: [{ name: 'Source (outdated)', value: { typed: 'Old' } }], quote: undefined },
      { key: 'C', title: 'C', facts: [], quote: undefined },
    ]);
  });
});

describe('a variant (018 FR-027 to FR-030)', () => {
  const ofVariant: ProjectExport = {
    ...emptyExport,
    variant: { id: 'v1', name: 'Basic portal' },
    leftOutModules: [
      { name: 'Profile picture', description: 'Users cannot upload a photo.\nInitials are shown instead.' },
      { name: 'Single sign-on', description: '' },
    ],
    boundaries: [exportBoundary('No support at night'), exportBoundary('The client has a server', { type: 'assumption' })],
  };
  const exclusionsOf = (content: ExportContent) => groupsOf(content).find(({ title }) => title === 'Exclusions')?.entries;
  const groupsOf = (content: ExportContent) =>
    content.sections.filter(({ key }) => key.startsWith('boundaries-')).map((section) => ({ title: section.title, entries: (section.blocks[1] as EntriesBlock).entries }));

  it('is named only when there is one', () => {
    expect(build(['boundaries'], { from: ofVariant }).variantName).toBe('Basic portal');
    expect(build(['boundaries']).variantName).toBeUndefined();
  });

  it('puts what it leaves out after the exclusions, in the order of the modules', () => {
    const exclusions = exclusionsOf(build(['boundaries', 'left-out-modules'], { from: ofVariant }));

    expect(exclusions?.map(({ title, quote, facts }) => ({ title, quote, facts }))).toEqual([
      { title: 'No support at night', quote: undefined, facts: [] },
      { title: 'Profile picture', quote: 'Users cannot upload a photo.\nInitials are shown instead.', facts: [] },
      { title: 'Single sign-on', quote: undefined, facts: [] },
    ]);
  });

  it('leaves that out without its tick', () => {
    expect(exclusionsOf(build(['boundaries'], { from: ofVariant }))?.map(({ title }) => title)).toEqual(['No support at night']);
  });

  it('has exclusions also when only modules are left out', () => {
    const content = build(['boundaries', 'left-out-modules'], { from: { ...ofVariant, boundaries: [] } });

    expect(groupsOf(content).map(({ title, entries }) => [title, entries.length])).toEqual([['Exclusions', 2]]);
    expect(build(['boundaries'], { from: { ...ofVariant, boundaries: [] } }).sections).toEqual([]);
  });
});

describe('Documents', () => {
  it('has the current ones in their order and counts the others', () => {
    const content = build(['documents']);
    const { documents } = blockOf(content, 'documents', 'documents');

    expect(documents).toHaveLength(8);
    expect(documents.map(({ name }) => name)).not.toContain('Requirements v1');
    expect(content.outdatedCount).toBe(1);
  });

  it('counts none as left out while the part is not ticked', () => {
    expect(build(['final-numbers']).outdatedCount).toBe(0);
  });
});

/** One text of its own for everything that a part shows */
const marked: ProjectExport = {
  ...emptyExport,
  variant: { id: 'v1', name: 'Variant' },
  leftOutModules: [{ name: 'Module left out', description: 'Description of a module' }],
  leafCount: 4,
  estimate: exportEstimate,
  riskCases: [{ kind: 'noneHappens', extraEffort: 0, withoutWarranty: 7771, withWarranty: 7772 }],
  shareTotal: 60,
  areas: [exportArea('Area', { target: 60, missingCount: 1 }), exportArea('Area without items', { leafCount: 0, numbers: null, target: 0 })],
  workItems: [
    exportWorkItem('Item of the tree', { description: 'Description of an item', numbers: { min: 6661, mostLikely: 6662, max: 6663, expected: 6664 } }),
    exportWorkItem('Item with a gap'),
  ],
  widestEstimates: [{ workItemId: 'Item with a gap', gap: 5551, shareOfProject: 20 }],
  risks: [
    exportRisk('Risk of the list', { description: 'Description of a risk', responseNote: 'Note of a risk' }),
    exportRisk('Costly risk', { rating: { likelihood: 'likely', impact: 'major' }, level: 'high', impact: 4441, expected: 4442 }),
  ],
  reserve: { effort: 3331, share: 30, countByLevel: { low: 0, medium: 0, high: 1 }, notRatedCount: 1, withoutImpactCount: 0 },
  costliestRisks: [{ riskId: 'Costly risk', shareOfProject: 44.4 }],
  todos: [{ kind: 'addExclusions', count: 0 }],
  boundaries: [exportBoundary('Text of a boundary', { description: 'Description of a boundary', sourceDocumentId: 'Current document' })],
  documents: [
    exportDocument('Current document', { shortDescription: 'Short description', origin: 'Origin', content: 'Content' }),
    exportDocument('Outdated document', { state: 'outdated', content: null }),
  ],
};

const wordsOf: Readonly<Record<ExportPartId, string[]>> = {
  'final-numbers': ['Final number', 'man-hours', '132'],
  'warranty-split': ['Final numbers', 'Risks are not included', 'free of charge', 'With warranty of'],
  'if-risks-happen': ['If risks happen', '7,771.0', '7,772.0', 'No risk'],
  'effort-by-area': ['Effort by area', 'Total with warranty'],
  'ranges-and-targets': ['Most likely', 'Area without items', '(target ', 'targets total'],
  'to-do': ['To do before you send it', 'Worth a check'],
  'work-items': ['Work items', 'Item of the tree', '6,664.0'],
  'work-item-details': ['Description of an item', '6,661', '6,662', '6,663'],
  'widest-estimates': ['Widest estimates', '5,551'],
  'risk-overview': ['Risk overview', '3,331.0', 'Costliest on average', '44.4'],
  'risk-list': ['Risk list', 'Risk of the list', 'Description of a risk', 'Note of a risk'],
  boundaries: ['Exclusions', 'Text of a boundary'],
  'boundary-details': ['Description of a boundary', '"Source"'],
  'left-out-modules': ['Module left out', 'Description of a module'],
  documents: ['"Documents"', 'Short description', '"Origin"', '"Content"'],
};

describe('a part that is not ticked (SC-003)', () => {
  const developer = [...presetParts.developer];
  const dump = (parts: readonly ExportPartId[]) => plainSpaces(JSON.stringify(build(parts, { from: marked }), (name, value: unknown) => (name === 'key' ? undefined : value)));

  it.each(allExportParts.map(({ id }) => id))('leaves nothing of %s in the export', (id) => {
    const withoutPart = developer.filter((other) => other !== id && allExportParts.find((part) => part.id === other)?.detailOf !== id);

    for (const word of wordsOf[id]) {
      expect(dump(developer)).toContain(word);
      expect(dump(withoutPart)).not.toContain(word);
    }
  });

  it('changes no other part', () => {
    const all = build(developer, { from: marked }).sections;
    for (const { id, detailOf } of exportParts.filter((part) => part.detailOf === undefined)) {
      const others = build(developer.filter((other) => other !== id), { from: marked }).sections;

      expect(detailOf).toBeUndefined();
      expect(JSON.stringify(others)).toBe(JSON.stringify(all.filter(({ key }) => key !== id && !key.startsWith(`${id}-`))));
    }
  });
});

describe.each([
  ['all work', testProject.export, null],
  ...testProject.variants.map((variant, index) => [variant.name, testProject.variantExports[index], variant] as const),
] as const)('the numbers of the server for %s (SC-004)', (_, answer, variant) => {
  const summary = summarize({ ...testProjectSources, variant });

  it('equal those of the Summary', () => {
    const { estimate, table, riskRange, reserve, workItemsThatStandOut, risksThatStandOut } = summary;
    const close = (value: number) => expect.closeTo(value, 6) as number;
    const numbers = (value: { min: number; mostLikely: number; max: number; expected: number }) => ({
      min: close(value.min),
      mostLikely: close(value.mostLikely),
      max: close(value.max),
      expected: close(value.expected),
    });
    const final = (value: { expected: number; low: number; high: number }) => ({ expected: close(value.expected), low: close(value.low), high: close(value.high) });

    expect(answer).toMatchObject({ leafCount: estimate?.leafCount, missingCount: estimate?.missingCount });
    expect(answer.estimate?.final).toEqual({
      withoutWarranty: final(estimate!.final!.withoutWarranty),
      withWarranty: final(estimate!.final!.withWarranty),
    });
    expect(answer.estimate?.totals).toEqual({
      withoutWarranty: numbers(table!.totals!.withoutWarranty),
      warranty: numbers(table!.totals!.warranty),
      withWarranty: numbers(table!.totals!.withWarranty),
    });
    expect(answer.areas).toEqual(
      table!.areas.map((area) => ({
        id: area.id,
        name: area.name,
        target: area.target,
        leafCount: area.leafCount,
        missingCount: area.missingCount,
        numbers: area.numbers && numbers(area.numbers),
        actualShare: area.actualShare === null ? null : close(area.actualShare),
        status: area.status,
      })),
    );
    expect(answer.riskCases).toEqual(
      riskRange!.cases.map(({ kind, extraEffort, withoutWarranty, withWarranty }) => ({
        kind,
        extraEffort: close(extraEffort),
        withoutWarranty: close(withoutWarranty),
        withWarranty: close(withWarranty),
      })),
    );
    expect(answer.reserve).toMatchObject({ effort: close(reserve!.effort!), share: close(reserve!.share!) });
    expect(answer.widestEstimates.map(({ workItemId, gap }) => [workItemId, gap])).toEqual(
      workItemsThatStandOut!.entries.map(({ id, gap }) => [id, close(gap)]),
    );
    expect(answer.costliestRisks.map(({ riskId }) => riskId)).toEqual(risksThatStandOut!.entries.map(({ id }) => id));
  });

  it('have the same entries as the Summary', () => {
    // Each list has an order of its own for the types
    expect(new Set(answer.boundaries.map(({ id }) => id))).toEqual(new Set(summary.boundaries?.map(({ id }) => id)));
    expect(answer.leftOutModules.map(({ name }) => name)).toEqual(
      variant === null ? [] : testProject.modules.filter(({ id }) => !variant.moduleIds.includes(id)).map(({ text }) => text),
    );
  });

  it('give the same to-dos', () => {
    expect(answer.todos).toEqual(todosOf(summary, testProject.areas));
  });
});
