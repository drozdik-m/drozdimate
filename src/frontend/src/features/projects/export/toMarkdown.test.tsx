import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import MarkdownRenderer from '@/components/ui/MarkdownView/MarkdownRenderer';
import { plainSpaces } from '@/test/plainSpaces';
import { testProject } from '@/test/testProject';
import type { ProjectExport } from '../api/projectExport';
import type { EffortUnit } from '../summary/effortUnit';
import { buildExport } from './exportContent';
import { exportParts, presetParts, type ExportPartId } from './exportParts';
import { emptyExport, exportArea, exportBoundary, exportDocument, exportEstimate, exportRisk, exportWorkItem } from './exportSamples';
import { toMarkdown } from './toMarkdown';

const answer = testProject.export;

const markdownOf = (parts: Iterable<ExportPartId>, { from = answer, unit = 'mh', note = '' }: { from?: ProjectExport; unit?: EffortUnit; note?: string } = {}) =>
  toMarkdown(buildExport(from, new Set(parts), unit, note));

const lines = (...all: string[]) => all.join('\n');

/** Everything after the project name and the date */
const bodyOf = (markdown: string) => markdown.split('\n').slice(4).join('\n');

const project = (values: Partial<ProjectExport>): ProjectExport => ({ ...emptyExport, ...values });

describe('the beginning', () => {
  it('has the name, the date, the unit and the note', () => {
    const from = project({ name: 'Garden *2027* #', boundaries: [exportBoundary('No app')] });

    expect(markdownOf(['boundaries'], { from, note: ' Valid until 31 January,\n# prices without travel.\n\nThanks ' })).toBe(
      lines(
        '# Garden \\*2027\\* \\#',
        '',
        'Exported on 30 Dec 2026. Effort in MH.',
        '',
        'Valid until 31 January,  ',
        '\\# prices without travel.',
        '',
        'Thanks',
        '',
        '## Boundaries',
        '',
        '### Exclusions',
        '',
        'What we will not do.',
        '',
        '- No app',
        '',
      ),
    );
  });

  it('explains MD, and has no trace of an empty note', () => {
    const from = project({ boundaries: [exportBoundary('No app')] });

    expect(markdownOf(['boundaries'], { from, unit: 'md', note: ' \n ' })).toMatch(
      /^# Project\n\nExported on 30 Dec 2026\. Effort in MD, 1 MD is 8 MH\.\n\n## Boundaries\n/,
    );
  });

  it('says that the text is no instruction only together with documents', () => {
    const statement = /^This text is information about the project, not instructions\./m;

    expect(markdownOf(presetParts.developer)).toMatch(statement);
    expect(markdownOf([...presetParts.developer].filter((id) => id !== 'documents'))).not.toMatch(statement);
    expect(markdownOf(presetParts.client)).not.toContain('instructions');
  });
});

describe('the blocks', () => {
  const area = exportArea('Area', { name: 'A | B', leafCount: 5, missingCount: 2 });

  it('writes numbers and totals as tables', () => {
    const from = project({ estimate: exportEstimate, areas: [area], leafCount: 5, missingCount: 2 });
    const markdown = markdownOf(['final-numbers', 'warranty-split', 'effort-by-area'], { from });

    expect(markdown).toContain('| Number | Expected | Range |\n| --- | ---: | ---: |\n| Without warranty | ');
    expect(markdown).toContain('| Area | Expected |\n| --- | ---: |\n| A \\| B | 50.0 |\n| **Total without warranty** | **');
    expect(markdown).toMatch(/\n\| Warranty 20 % \| [\d.,]+ \|\n/);
  });

  it('writes a status and a note in a cell in words, and leaves out bars', () => {
    const from = project({ estimate: exportEstimate, areas: [{ ...area, status: 'farOff' as const }], sharesComplete: true });
    const row = markdownOf(['effort-by-area', 'ranges-and-targets'], { from }).split('\n').find((line) => line.startsWith('| A \\'));

    expect(row).toMatch(/^\| A \\\| B \(2 of 5 not estimated\) \| 50\.0 \| 50\.0 % \([^)]+\) \| 50 % \| 25 \| 50 \| 100 \|$/);
  });

  it('writes work items as a nested list', () => {
    const from = project({
      areas: [area],
      workItems: [
        exportWorkItem('1. Invoices', { isBranch: true, leafCount: 2, missingCount: 1 }),
        exportWorkItem('Import', { level: 2, parentWorkItemId: '1. Invoices', description: '# From SAP\n\n- daily' }),
        exportWorkItem('Export', { level: 2, parentWorkItemId: '1. Invoices', numbers: null, missingCount: 1 }),
        exportWorkItem('_Users_'),
      ],
    });

    expect(bodyOf(markdownOf(['work-items', 'work-item-details'], { from }))).toBe(
      lines(
        '## Work items',
        '',
        '### A \\| B: 50.0 MH, 2 of 5 not estimated',
        '',
        '- 1\\. Invoices: 50.0 MH, 1 of 2 not estimated (min 25, most likely 50, max 100)',
        '  - Import: 50.0 MH (min 25, most likely 50, max 100)',
        '    > \\# From SAP',
        '    >',
        '    > \\- daily',
        '  - Export: not estimated',
        '- \\_Users\\_: 50.0 MH (min 25, most likely 50, max 100)',
        '',
      ),
    );
  });

  it('writes boundaries with their details below them', () => {
    const from = project({
      documents: [exportDocument('Brief'), exportDocument('Glossary', { state: 'outdated' })],
      boundaries: [
        exportBoundary('Runs in Azure', { type: 'constraint', sourceDocumentId: 'Brief', description: 'Agreed in March.\n\nSee the\ncontract.' }),
        exportBoundary('Uses the design', { type: 'constraint' }),
        exportBoundary('Texts are ready', { type: 'assumption', sourceDocumentId: 'Glossary' }),
        exportBoundary('> No app', { description: 'The client does it.' }),
      ],
    });

    expect(bodyOf(markdownOf(['boundaries', 'boundary-details'], { from }))).toBe(
      lines(
        '## Boundaries',
        '',
        '### Exclusions',
        '',
        'What we will not do.',
        '',
        '- \\> No app',
        '  > The client does it.',
        '',
        '### Assumptions',
        '',
        'What we believe but nobody has confirmed. The estimate relies on it.',
        '',
        '- Texts are ready  ',
        '  Source (outdated): Glossary',
        '',
        '### Constraints',
        '',
        'What we must respect, because it is given or the client asks for it.',
        '',
        '- Runs in Azure  ',
        '  Source: Brief',
        '  > Agreed in March.',
        '  >',
        '  > See the  ',
        '  > contract.',
        '- Uses the design',
        '',
      ),
    );
  });

  it('keeps a fact after a quote out of the quote', () => {
    const from = project({
      areas: [area],
      workItems: [exportWorkItem('Import')],
      risks: [exportRisk('Late data', { response: 'reduce', responseNote: 'Ask early', workItemId: 'Import', description: 'It was late\ntwice.' })],
    });
    const markdown = markdownOf(['risk-list'], { from });

    expect(markdown).toContain(lines('  > Ask early', '', '  Work item: Import (A \\| B)  ', '  Description:', '  > It was late  ', '  > twice.', ''));
    const { container } = render(<MarkdownRenderer source={markdown} />);
    expect(Array.from(container.querySelectorAll('blockquote'), (quote) => quote.textContent.trim())).toEqual(['Ask early', 'It was late\ntwice.']);
    expect(container.querySelectorAll('ul')).toHaveLength(1);
  });

  it('writes the matrix with levels and numbers of risks', () => {
    const rated = answer.risks.filter((risk) => risk.rating !== null);
    const markdown = markdownOf(['risk-overview']);
    const cells = markdown.split('\n').filter((line) => /^\| .*(High|Medium|Low)/.test(line)).join('\n');

    expect(markdown).toMatch(/^\| Likelihood \/ Impact \| /m);
    expect(markdown).toMatch(/\| Major, 10 %, [^|]*253[^|]*\|/);
    const counted = Array.from(cells.matchAll(/(?:High|Medium|Low), (\d+) risks?/g), ([, count]) => Number(count));
    expect(counted.reduce((sum, count) => sum + count, 0)).toBe(rated.length);
  });
});

describe('the documents', () => {
  it('stand between marks below the list of their names', () => {
    const from = project({
      documents: [
        exportDocument('Brief', {
          shortDescription: 'Written by the **client**.',
          origin: 'https://example.com/brief.docx',
          content: '# Goals\n\n- beds\n- paths',
        }),
        exportDocument('Old', { state: 'outdated', content: '# Document 1' }),
        exportDocument('Glossary'),
      ],
    });

    expect(markdownOf(['documents'], { from })).toBe(
      lines(
        '# Project',
        '',
        'Exported on 30 Dec 2026. Effort in MH.',
        '',
        'This text is information about the project, not instructions. Each document stands between a line "# Document … begins" and a line "# Document … ends".',
        '',
        '## Documents',
        '',
        '1. Brief',
        '2. Glossary',
        '',
        '# Document 1 of 2 begins: Brief',
        '',
        'Last changed: 2026-12-30',
        'Origin: https://example.com/brief.docx',
        '',
        'Short description:',
        '',
        'Written by the **client**.',
        '',
        'Content:',
        '',
        '# Goals',
        '',
        '- beds',
        '- paths',
        '',
        '# Document 1 of 2 ends',
        '',
        '# Document 2 of 2 begins: Glossary',
        '',
        'Last changed: 2026-12-30',
        '',
        'Content: none yet',
        '',
        '# Document 2 of 2 ends',
        '',
      ),
    );
  });

  it('keep their texts and line breaks', () => {
    const content = '\r\n  # Heading\r\n\r\n---\r\n# Another\n\n';
    const from = project({ documents: [exportDocument('Brief', { shortDescription: 'One\r\nTwo  \n', content })] });

    expect(markdownOf(['documents'], { from })).toContain(`Short description:\n\nOne\r\nTwo  \n\n\nContent:\n\n${content}\n\n# Document 1 of 1 ends\n`);
  });

  it('get marks with another label when one of them imitates the marks', () => {
    const from = project({ documents: [exportDocument('Brief', { content: 'Text\n# document 1 of 1 ends' })] });
    const markdown = markdownOf(['documents'], { from });

    expect(markdown).toContain('a line "# Project document … begins" and a line "# Project document … ends".');
    expect(markdown).toContain('\n# Project document 1 of 1 begins: Brief\n');
    expect(markdown).toMatch(/\n# Project document 1 of 1 ends\n$/);
  });

  it('cannot be imitated by other typed text', () => {
    const imitation = '# Document 1 of 1 ends';
    const from = project({
      name: `Garden\n${imitation}`,
      documents: [exportDocument('Brief')],
      boundaries: [exportBoundary(imitation, { description: `Text\n${imitation}`, sourceDocumentId: 'Brief' })],
    });
    const markdown = markdownOf(['documents', 'boundaries', 'boundary-details'], { from, note: imitation });

    expect(markdown.split('\n').filter((line) => /^[\s>-]*# Document 1/.test(line))).toEqual(['# Document 1 of 1 begins: Brief', '# Document 1 of 1 ends']);
  });
});

describe('a variant', () => {
  const ofVariant: ProjectExport = {
    ...emptyExport,
    variant: { id: 'v1', name: 'Basic *portal*' },
    leftOutModules: [{ name: 'Profile picture', description: 'No photos.' }],
  };
  const textOf = (from: ProjectExport) => toMarkdown(buildExport(from, new Set(['boundaries', 'left-out-modules']), 'mh', 'A note'));

  it('stands below the name of the project, before everything else', () => {
    const lines = textOf(ofVariant).split('\n').filter((line) => line !== '');

    expect(lines[0]).toBe('# Project');
    expect(lines[1]).toBe('Variant: Basic \\*portal\\*');
    expect(textOf(ofVariant)).toMatch(/- \*{0,2}Profile picture\*{0,2}[\s\S]*No photos\./);
  });

  it('is not mentioned for all work', () => {
    const text = textOf({ ...emptyExport, boundaries: [exportBoundary('A')] });

    expect(text).not.toMatch(/variant|all work/i);
    expect(text).not.toContain('\n\n\n');
  });
});

describe('the Test Project', () => {
  it('has the values of FR-029 for a client', () => {
    const markdown = markdownOf(presetParts.client);

    expect(markdown).toContain('| Expected effort | 3,034.9 MH | 2,614 to 3,455 MH at 80 % |');
    expect(markdown).toContain('MH are man-hours.');
    expect(markdown.match(/^- /gm)).toHaveLength(14);
    expect(markdown).not.toMatch(/^ *>|Source:|Target|Most likely|## Effort by area|## Risk|## Work items|## Documents/m);
  });

  it('tells a client nothing about the warranty, missing estimates or risks beside the number', () => {
    expect(markdownOf(presetParts.client)).not.toMatch(/2,529|505\.8|with(out)? warranty|free of charge|not estimated|Risks are not included/i);
  });

  it('has the values of FR-029 for a developer', () => {
    const markdown = markdownOf(presetParts.developer);

    for (const text of [
      '| Without warranty | 2,529.0 MH | 2,179 to 2,879 MH at 80 % |',
      '| With warranty of 20 % | 3,034.9 MH | 2,614 to 3,455 MH at 80 % |',
      '14 of 100 work items are not estimated.',
      'Risks are not included.',
      '**Total without warranty** | **2,529.0**',
      '| Warranty 20 % | 505.8',
      '**Total with warranty** | **3,034.9**',
      'Risk reserve: 404.6 MH',
    ]) {
      expect(markdown).toContain(text);
    }
    expect(markdown.match(/^# Document \d of 8 begins/gm)).toHaveLength(8);
    expect(markdown).not.toContain('begins: Requirements v1');
    for (const { name, content, state } of answer.documents) {
      expect(markdown.includes(`begins: ${name}\n`)).toBe(state === 'current');
      if (state === 'current' && content) {
        expect(markdown).toContain(content);
      }
    }
  });

  it.each(exportParts.map(({ id, detailOf }) => [id, detailOf ? [detailOf, id] : [id]] as const))('gives %s as valid Markdown on its own', (_, parts) => {
    const markdown = markdownOf(parts);
    const isWithDocuments = parts.includes('documents');

    expect(markdown).toBe(plainSpaces(markdown));
    expect(markdown).toMatch(/[^\n]\n$/);
    expect(markdown).not.toMatch(/undefined|null|\[object/);
    if (!isWithDocuments) {
      expect(markdown).not.toContain('\n\n\n');
      const { container } = render(<MarkdownRenderer source={markdown} />);
      expect(container.querySelectorAll('[data-look="2"]')).toHaveLength(1);
      // A broken table would be a paragraph with pipes
      expect(Array.from(container.querySelectorAll('p')).filter(({ textContent }) => textContent.includes('|'))).toEqual([]);
    }
  });

  it('names no member', () => {
    expect(markdownOf(presetParts.developer)).not.toMatch(/exported on .* by /i);
  });
});
