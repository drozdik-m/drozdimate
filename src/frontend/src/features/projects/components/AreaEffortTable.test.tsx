import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { summarize, type AreaTable } from '../summary/projectSummary';
import { areasWith, exactly, sourcesOf, testProjectSummary, workItem } from '../summary/summarySamples';
import { AreaEffortTable, type AreaEffortTableProps } from './AreaEffortTable';

const loaded = (table: AreaTable | undefined) => ({ state: 'loaded' as const, ...(table as AreaTable) });
const testProject = loaded(testProjectSummary.table);

const renderTable = (props: Partial<AreaEffortTableProps> = {}) =>
  render(<AreaEffortTable projectId="p1" unit="mh" table={testProject} warranty={20} {...props} />, { wrapper: MemoryRouter });

// jsdom has no container queries, so the row of headings, which only a wide table shows, counts as hidden
const rowOf = (name: string | RegExp) => screen.getByRole('rowheader', { name }).parentElement as HTMLElement;
const cellsOf = (name: string | RegExp) =>
  within(rowOf(name))
    .getAllByRole('cell')
    .map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim());

describe('AreaEffortTable', () => {
  it('has a labelled number for every column, the share and the status in words', () => {
    renderTable();

    expect(cellsOf('Testing')).toEqual(['Min 256', 'Most likely 464', 'Max 984', 'Average 568.0', 'Expected 516.0', 'Share 20.4 % target 8 %Far off, 12.4 points over']);
    expect(cellsOf(/^Backend/)[5]).toBe('Share 19.4 % target 25 %A bit off, 5.6 points under');
    expect(rowOf(/^Backend/)).toHaveTextContent('2 of 22 not estimated');
    expect(cellsOf('Data migration')).toEqual(['Nothing estimated', 'Share target 4 %']);
    expect(cellsOf('Others')).toEqual(['No work items', 'Share target 0 %']);
  });

  it('leads to the area in Work items', () => {
    renderTable();
    const id = testProject.areas[7].id;

    expect(screen.getByRole('link', { name: 'Testing' })).toHaveAttribute('href', `/projects/p1/work-items#area-${id}`);
  });

  it('ends with the way to the final numbers', () => {
    renderTable();

    expect(cellsOf('Total without warranty')).toEqual(['Min 1346.25', 'Most likely 2240', 'Max 4868', 'Average 2818.1', 'Expected 2529.0', 'Share 100 % target 100 %']);
    expect(cellsOf(/^Warranty 20 %/)).toEqual(['Min 269.25', 'Most likely 448', 'Max 973.6', 'Average 563.6', 'Expected 505.8', '']);
    expect(cellsOf('Total with warranty')).toEqual(['Min 1615.5', 'Most likely 2688', 'Max 5841.6', 'Average 3381.7', 'Expected 3034.9', '']);
    expect(screen.getByText('14 of 100 work items are not estimated, so the shares can still shift.')).toBeInTheDocument();
  });

  it('names the unit in every heading', () => {
    renderTable({ unit: 'md' });

    expect(screen.getAllByRole('columnheader', { hidden: true }).map((heading) => heading.getAttribute('aria-label') ?? heading.textContent)).toEqual([
      'Area',
      'Min, in MD',
      'Most likely, in MD',
      'Max, in MD',
      'Average, in MD',
      'Expected, in MD',
      'Share',
    ]);
    expect(cellsOf('Testing')[4]).toBe('Expected 64.5');
  });

  it('gives all bars one scale, with the mark at the target', () => {
    const { container } = renderTable();
    const bars = Array.from(container.querySelectorAll<HTMLElement>('[style]'), ({ style }) =>
      ['--share', '--target'].map((name) => Math.round(parseFloat(style.getPropertyValue(name)))),
    );

    // The largest number is the target of the backend, 25 %. Areas without a share have no bar
    expect(bars).toHaveLength(9);
    expect(bars[3]).toEqual([77, 100]);
    expect(bars[6]).toEqual([82, 32]);
  });

  it('says why no area is judged', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(10, 80), workItems: [exactly(100)] })).table) });

    expect(screen.getByText(/^The areas are not compared with their targets, because the targets total 90 %\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change them in Areas' })).toHaveAttribute('href', '/projects/p1/areas');
    expect(cellsOf('Area 1')[5]).toBe('Share 100.0 % target 10 %');
  });

  it('has no last rows and no remark while nothing is estimated', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ workItems: [workItem('A', null)] })).table) });

    expect(screen.getAllByRole('rowheader').map((header) => header.textContent)).toEqual(['Area 1']);
    expect(screen.queryByText(/can still shift/)).not.toBeInTheDocument();
  });

  it('leads to Areas when there are none', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith() })).table) });

    expect(screen.getByText('No areas yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Areas' })).toBeInTheDocument();
  });

  it.each(['Min', 'Most likely', 'Max', 'Average', 'Expected', 'Share', 'the warranty'])('explains %s', async (name) => {
    renderTable();
    await userEvent.click(screen.getByRole('button', { name: `About ${name}`, hidden: true }));

    expect(await screen.findByRole('dialog', { name: `About ${name}` })).toBeInTheDocument();
  });

  it('explains all columns together where their headings are hidden', async () => {
    renderTable();
    await userEvent.click(screen.getByRole('button', { name: 'About the numbers of the table' }));
    const note = await screen.findByRole('dialog', { name: 'About the numbers of the table' });

    expect(within(note).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(['Min', 'Most likely', 'Max', 'Average', 'Expected', 'Share']);
  });

  it('tries again after a failure', async () => {
    const onRetry = vi.fn();
    renderTable({ table: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
