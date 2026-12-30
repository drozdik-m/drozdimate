import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { shown } from '@/test/specificationTexts';
import { summaryText, summaryTextNames, summaryTexts } from '@/test/summaryTexts';
import { defaultEstimation } from '../limits';
import { reserveNote } from '../risks/riskTexts';
import type { EffortUnit } from './effortUnit';
import {
  MatrixNote,
  ReservePoint,
  RiskRangeNote,
  StandoutRisksNote,
  StandoutWorkItemsNote,
  TableNote,
  TodoNote,
  WithoutWarrantyNote,
  WithWarrantyNote,
} from './notes';
import type { ProjectSummary } from './projectSummary';
import { testProjectSummary } from './summarySamples';

function renderNote(note: ReactNode) {
  cleanup();
  render(<div data-testid="note">{note}</div>, { wrapper: MemoryRouter });
  return screen.getByTestId('note');
}

const textOf = (note: ReactNode) => shown(renderNote(note));

// Every part of the Test Project is there
const summary = testProjectSummary as { [Part in keyof ProjectSummary]-?: NonNullable<ProjectSummary[Part]> };
const final = summary.estimate.final;
if (!final) {
  throw new Error('The Test Project has final numbers.');
}

const withoutWarranty = { projectId: 'p1', unit: 'mh', final: final.withoutWarranty, leafCount: 100, missingCount: 14, settings: defaultEstimation } as const;
const withWarranty = { projectId: 'p1', unit: 'mh', ...final, warranty: 20 } as const;
const reserveNoteIn = (unit: EffortUnit) =>
  reserveNote(
    'p1',
    <ReservePoint
      unit={unit}
      reserve={summary.reserve.effort ?? 0}
      projectEffort={final.withoutWarranty.expected}
      share={summary.reserve.share ?? 0}
    />,
  );

const notes: Record<string, ReactNode> = {
  'Final numbers/Without warranty': <WithoutWarrantyNote {...withoutWarranty} />,
  'Final numbers/With warranty': <WithWarrantyNote {...withWarranty} />,
  'Final numbers/Possible risk range': <RiskRangeNote projectId="p1" unit="mh" range={summary.riskRange} />,
  'To do before you send it': <TodoNote />,
  'Estimation/Min': <TableNote of="min" projectId="p1" warranty={20} />,
  'Estimation/Most likely': <TableNote of="mostLikely" projectId="p1" warranty={20} />,
  'Estimation/Max': <TableNote of="max" projectId="p1" warranty={20} />,
  'Estimation/Average': <TableNote of="average" projectId="p1" warranty={20} />,
  'Estimation/Expected': <TableNote of="expected" projectId="p1" warranty={20} />,
  'Estimation/Share': <TableNote of="share" projectId="p1" warranty={20} />,
  'Estimation/Warranty': <TableNote of="warranty" projectId="p1" warranty={20} />,
  'What could blow up/Work items': <StandoutWorkItemsNote unit="mh" standouts={summary.workItemsThatStandOut} />,
  'What could blow up/Risks': <StandoutRisksNote projectId="p1" unit="mh" standouts={summary.risksThatStandOut} />,
  'Risks/Matrix': <MatrixNote projectId="p1" notRatedCount={2} />,
};

describe('the notes of the Summary', () => {
  it.each(Object.entries(notes))('say what the specification says for the Test Project: %s', (name, note) => {
    const expected = summaryText(name);

    expect(expected.length).toBeGreaterThan(0);
    expect(textOf(note)).toEqual(expected);
  });

  it('cover every text of the specification', () => {
    expect([...Object.keys(notes), 'Risks/Risk reserve'].sort()).toEqual([...summaryTextNames].sort());
  });

  it('add the percentage to the note about the risk reserve', () => {
    const [point] = summaryText('Risks/Risk reserve');

    expect(textOf(reserveNoteIn('mh'))).toContain(point);
    expect(textOf(reserveNoteIn('md'))).toContain('- Here it is 50.6 ÷ 316.1 = 16.0 % of the expected effort.');
  });

  it('follow the unit', () => {
    expect(textOf(<WithoutWarrantyNote {...withoutWarranty} unit="md" />)).toEqual(
      expect.arrayContaining([
        '`Sum of the expected efforts of all estimated work items = 316.1 MD`',
        '- The range 272 to 360 MD should hold the real effort in 80 of 100 such projects.',
      ]),
    );
    expect(textOf(<WithWarrantyNote {...withWarranty} unit="md" />)).toContain('`316.1 × (1 + 20 %) = 379.4 MD`');
    expect(textOf(<RiskRangeNote projectId="p1" unit="md" range={summary.riskRange} />)).toContain(
      '- **On average**: the risk reserve, `sum of (likelihood × impact) = 50.6 MD`.',
    );
    expect(renderNote(<StandoutWorkItemsNote unit="md" standouts={summary.workItemsThatStandOut} />)).toHaveTextContent('expected effort: 9.5 MD here.');
    expect(renderNote(<StandoutRisksNote projectId="p1" unit="md" standouts={summary.risksThatStandOut} />)).toHaveTextContent('expected effort: 3.2 MD here.');
  });

  it('are in the singular beside a 1', () => {
    expect(textOf(<WithoutWarrantyNote {...withoutWarranty} missingCount={1} />)).toContain(
      '- 1 of 100 work items has no estimate. It is missing from this number.',
    );
    expect(textOf(<RiskRangeNote projectId="p1" unit="mh" range={{ ...summary.riskRange, notRatedCount: 1 }} />)).toContain(
      '- 1 of 11 risks is not rated and does not count.',
    );
    expect(textOf(<MatrixNote projectId="p1" notRatedCount={1} />)).toContain('- 1 risk is not rated, so it has no dot.');
    const { workItemsThatStandOut, risksThatStandOut } = summary;
    expect(
      renderNote(<StandoutWorkItemsNote unit="mh" standouts={{ ...workItemsThatStandOut, entries: workItemsThatStandOut.entries.slice(0, 1) }} />),
    ).toHaveTextContent('1 of 86 estimated work items stands out.');
    expect(
      renderNote(<StandoutRisksNote projectId="p1" unit="mh" standouts={{ ...risksThatStandOut, entries: [], checkedCount: 1 }} />),
    ).toHaveTextContent('0 of 1 rated risk stand out.');
  });

  it('leave out points that do not apply', () => {
    expect(renderNote(<WithoutWarrantyNote {...withoutWarranty} missingCount={0} />)).not.toHaveTextContent('no estimate');
    expect(renderNote(<RiskRangeNote projectId="p1" unit="mh" range={{ ...summary.riskRange, notRatedCount: 0 }} />)).not.toHaveTextContent('not rated');
    expect(renderNote(<MatrixNote projectId="p1" notRatedCount={0} />)).not.toHaveTextContent('not rated');
  });

  it('keep their explanation without numbers that are not known', () => {
    expect(textOf(<RiskRangeNote projectId="p1" unit="mh" />)).toEqual(
      summaryText('Final numbers/Possible risk range')
        .filter((line) => !line.includes('not rated'))
        .map((line) => line.replace(/ = [\d.]+ MH/, '')),
    );

    const unknown = 'Nothing can stand out until the project has an expected effort.';
    expect(summaryTexts).toContain(`> ${unknown}`);
    const withoutNumbers = (name: string) =>
      summaryText(name).map((line) => line.replace(/: \*\*[\d.]+ MH\*\* here/, '').replace(/^\d+ of \d+ .+? stand out\./, unknown));
    for (const standouts of [undefined, { entries: [], checkedCount: 3, limit: null }]) {
      expect(textOf(<StandoutWorkItemsNote unit="mh" standouts={standouts} />)).toEqual(withoutNumbers('What could blow up/Work items'));
      expect(textOf(<StandoutRisksNote projectId="p1" unit="mh" standouts={standouts} />)).toEqual(withoutNumbers('What could blow up/Risks'));
    }
  });

  it('lead to the settings and the section they name', () => {
    const link = (name: string) => within(screen.getByTestId('note')).getByRole('link', { name });

    renderNote(<WithoutWarrantyNote {...withoutWarranty} />);
    expect(link('Estimation settings')).toHaveAttribute('href', '/projects/p1/settings/estimation');
    expect(link('How it is calculated')).toHaveAttribute('href', '/projects/p1/settings/estimation#calculation');
    renderNote(<WithWarrantyNote {...withWarranty} />);
    expect(link('Warranty settings')).toHaveAttribute('href', '/projects/p1/settings/warranty');
    renderNote(<TableNote of="share" projectId="p1" warranty={20} />);
    expect(link('Areas')).toHaveAttribute('href', '/projects/p1/areas');
  });
});
