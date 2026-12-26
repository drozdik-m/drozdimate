import { screen, within } from '@testing-library/react';
import { createRootRoute } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';
import specification from '../../../../../../specs/008-pert-estimates/settings-texts.md?raw';
import { defaultEstimation } from '../limits';
import { estimateFields, estimateLabels } from './estimate';
import { ColumnNote, TotalNote } from './notes';
import {
  calculationText,
  calculationTitle,
  furtherReadingSources,
  furtherReadingText,
  furtherReadingTitle,
  introductionText,
  settingTexts,
  type EstimationSettingName,
} from './settingsTexts';
import { sources, type Source, type SourceReference } from './sources';

const lines = specification.split(/\r?\n/);

/** The lines after `start` up to the first one that `isEnd` */
function linesAfter(start: string, isEnd: (line: string) => boolean, from: readonly string[] = lines): string[] {
  const index = from.indexOf(start);
  if (index < 0) {
    throw new Error(`settings-texts.md has no line "${start}".`);
  }
  const rest = from.slice(index + 1);
  const end = rest.findIndex(isEnd);
  return end < 0 ? rest : rest.slice(0, end);
}

const section = (title: string) => linesAfter(`## ${title}`, (line) => line.startsWith('## '));
/** The part of a section below a line such as "**Example**" */
const part = (title: string, name: string) => linesAfter(`**${name}**`, (line) => /^\*\*/.test(line), section(title));
/** A note, whose heading can go on after its name */
const note = (name: string) => {
  const inSection = section('Notes in Work items');
  const heading = inSection.find((line) => line.startsWith(`**${name}**`));
  return linesAfter(heading ?? `**${name}**`, (line) => /^\*\*/.test(line), inSection);
};

const startsBlock = (line: string) => /^(?:- |\||→|\*\*|`)/.test(line);

/** The quoted text as one line for each paragraph, list item, table row and link */
function quoted(from: readonly string[]): string[] {
  const result: string[] = [];
  let continues = false;
  for (const line of from.filter((text) => text.startsWith('>')).map((text) => text.slice(1).trim())) {
    if (line === '' || /^\|-/.test(line)) {
      continues = false;
    } else if (continues && !startsBlock(line)) {
      result.push(`${result.pop()} ${line}`);
    } else {
      result.push(line);
      continues = true;
    }
  }
  // Braces mark what the project fills in
  return result.map((text) => text.replace(/[{}]/g, ''));
}

const inline = (node: Node): string => {
  const text = node instanceof Element ? Array.from(node.childNodes, inline).join('') : (node.textContent ?? '').replace(/\u00a0/g, ' ');
  const tag = node instanceof Element ? node.tagName : '';
  return tag === 'STRONG' ? `**${text}**` : tag === 'CODE' ? `\`${text}\`` : tag === 'A' ? `→ ${text}` : text;
};

/** What is on the page, written as in the specification */
function shown(root: Element): string[] {
  return Array.from(root.querySelectorAll('h4, p, li, tr'), (element) => {
    switch (element.tagName) {
      case 'H4':
        return `**${element.textContent}**`;
      case 'LI':
        return `- ${inline(element)}`;
      case 'TR':
        return `| ${Array.from(element.children, inline).join(' | ')} |`;
      default:
        return inline(element);
    }
  });
}

async function renderText(content: ReactNode) {
  renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <div data-testid="text">{content}</div> }));
  return screen.findByTestId('text');
}

/** The numbers and pages of the line "**Sources**: S1, S2 (page 158)" */
function sourcesOf(title: string): SourceReference[] {
  const line = section(title).find((text) => text.startsWith('**Sources**: ')) ?? '';
  return Array.from(line.matchAll(/(S\d)(?: \(page (\d+)\))?/g), ([, id, page]) => ({
    // The pattern matches the keys of `sources`; an unknown number gives `undefined` and fails the comparison
    source: sources[id as keyof typeof sources],
    ...(page && { page: Number(page) }),
  }));
}

describe('the texts about estimation', () => {
  it('have the introduction of the specification', async () => {
    expect(shown(await renderText(introductionText))).toEqual(quoted(section('Introduction')));
  });

  const names: [EstimationSettingName, string][] = [
    ['correlation', 'Correlation between items'],
    ['spreadDivisor', 'Spread divisor'],
    ['rangeConfidence', 'Range confidence'],
  ];

  it.each(names)('have the texts of the setting %s', async (name, title) => {
    const { label, description, guidance, example, sources: references } = settingTexts[name];
    expect(label).toBe(title);

    const root = await renderText(
      <>
        <div>{description}</div>
        <div>{guidance}</div>
        <div>{example}</div>
      </>,
    );
    const [descriptionBox, guidanceBox, exampleBox] = root.children;
    expect(shown(descriptionBox)).toEqual(quoted(part(title, 'Description')));
    expect(shown(guidanceBox)).toEqual(quoted(part(title, 'How to choose')));
    expect(shown(exampleBox)).toEqual(quoted(part(title, 'Example')));
    expect(references).toEqual(sourcesOf(title));
    expect(references.length).toBeGreaterThan(0);
  });

  it('explain the calculation and name the book', async () => {
    const root = await renderText(
      <>
        <div>{calculationText}</div>
        <div>{furtherReadingText}</div>
      </>,
    );
    expect(shown(root.children[0])).toEqual(quoted(section(calculationTitle)));
    expect(shown(root.children[1])).toEqual(quoted(section(furtherReadingTitle)));
    expect(furtherReadingSources).toEqual(sourcesOf(furtherReadingTitle));
  });

  it('have the title, the address and the copy of every source', () => {
    const rows = section('Sources')
      .filter((line) => /^\| S\d/.test(line))
      .map((line) => line.split('|').map((cell) => cell.trim()))
      .map(([, id, title, address, copy]) => [id, { title, address, copy: copy.startsWith('none') ? undefined : copy }]);

    expect(rows).toHaveLength(5);
    const shownSources = Object.entries<Source>(sources).map(([id, { title, address, copy }]) => [
      id,
      { title, address, copy: copy?.address.split('/').pop() },
    ]);
    expect(Object.fromEntries(shownSources)).toEqual(Object.fromEntries(rows));
  });
});

describe('the notes in Work items', () => {
  const settingsAddress = '/projects/p1/settings';

  it.each([...estimateFields, 'expected' as const])('explain the column %s', async (column) => {
    const root = await renderText(<ColumnNote column={column} projectId="p1" />);

    expect(shown(root)).toEqual(quoted(note(column === 'expected' ? 'Expected' : estimateLabels[column])));
    expect(within(root).queryAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(
      column === 'expected' ? [`${settingsAddress}#calculation`] : [],
    );
  });

  it.each(['area', 'project'] as const)('explain the total of the %s', async (of) => {
    const root = await renderText(<TotalNote of={of} projectId="p1" settings={defaultEstimation} />);

    expect(shown(root)).toEqual(quoted(note(`Total of ${of === 'area' ? 'an area' : 'the project'}`)));
    expect(within(root).getByRole('link', { name: 'Estimation settings' })).toHaveAttribute('href', `${settingsAddress}#estimation`);
    expect(within(root).getByRole('link', { name: 'How it is calculated' })).toHaveAttribute('href', `${settingsAddress}#calculation`);
  });

  it('name the settings in use', async () => {
    const root = await renderText(
      <TotalNote of="area" projectId="p1" settings={{ correlation: 0.35, spreadDivisor: 2.6, rangeConfidence: 95 }} />,
    );
    expect(root).toHaveTextContent('In use: confidence 95 %, correlation 0.35, spread divisor 2.6');
  });
});
