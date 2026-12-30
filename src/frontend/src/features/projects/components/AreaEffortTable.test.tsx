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

const headings = () =>
  screen.getAllByRole('columnheader', { hidden: true }).map((heading) => heading.getAttribute('aria-label') ?? heading.textContent);
const withoutEffort = () => screen.queryByText(/without effort:/)?.parentElement?.textContent.replace(/\s+/g, ' ');

describe('AreaEffortTable', () => {
  it('has the expected effort first, then the share, and a badge only for an area that is off its target', () => {
    renderTable();

    expect(cellsOf('Testing')).toEqual(['Expected 516.0', 'Share / target 20.4 / 8 %Far off', 'Min 256', 'Most likely 464', 'Max 984']);
    expect(cellsOf(/^Backend/)[1]).toBe('Share / target 19.4 / 25 %A bit off');
    expect(rowOf(/^Backend/)).toHaveTextContent('2 of 22 not estimated');
    // Screen readers hear what the bar shows
    expect(cellsOf('Analysis')[1]).toBe('Share / target 8.3 / 10 %, On target');
    expect(within(rowOf('Analysis')).getByText(/On target/)).toHaveClass(/SrOnly/);
  });

  it('colors the bar only of an area that is off its target', () => {
    renderTable();
    const barOf = (name: string | RegExp) => rowOf(name).querySelector('[style]');

    expect(barOf('Analysis')).not.toHaveClass(/medium|high|low/);
    expect(barOf(/^Backend/)).toHaveClass(/medium/);
    expect(barOf('Testing')).toHaveClass(/high/);
  });

  it('leads to the area in Work items', () => {
    renderTable();
    const id = testProject.areas[7].id;

    expect(screen.getByRole('link', { name: 'Testing' })).toHaveAttribute('href', `/projects/p1/work-items#area-${id}`);
  });

  it('names the areas without effort in one line below, instead of rows', () => {
    renderTable();

    expect(screen.queryByRole('rowheader', { name: 'Data migration' })).not.toBeInTheDocument();
    expect(withoutEffort()).toBe(
      '3 areas without effort: Data migration (target 4 %), Documentation, training and handover to customer care (target 3 %), Others (target 0 %)',
    );
    const area = testProject.areas.find(({ name }) => name === 'Others');
    expect(screen.getByRole('link', { name: 'Others' })).toHaveAttribute('href', `/projects/p1/work-items#area-${area?.id}`);
  });

  it('has the singular for one area without effort, and no line when every area has some', () => {
    const items = [exactly(60), exactly(40, { areaId: 'area-2' })];
    const { unmount } = renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(50, 40, 10), workItems: items })).table) });
    expect(withoutEffort()).toBe('1 area without effort: Area 3 (target 10 %)');
    unmount();

    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(60, 40), workItems: items })).table) });
    expect(withoutEffort()).toBeUndefined();
  });

  it('keeps the row of an area that is estimated with 0', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(100), workItems: [exactly(0)] })).table) });

    expect(cellsOf('Area 1')).toEqual(['Expected 0.0', 'Share / target target 100 %', 'Min 0', 'Most likely 0', 'Max 0']);
    expect(withoutEffort()).toBeUndefined();
  });

  it('ends with the way to the final numbers', () => {
    renderTable();

    expect(cellsOf('Total without warranty')).toEqual(['Expected 2,529.0', 'Share / target 100 / 100 %', 'Min 1,346.25', 'Most likely 2,240', 'Max 4,868']);
    expect(cellsOf(/^Warranty 20\s%/)).toEqual(['Expected 505.8', '', 'Min 269.25', 'Most likely 448', 'Max 973.6']);
    expect(cellsOf('Total with warranty')).toEqual(['Expected 3,034.9', '', 'Min 1,615.5', 'Most likely 2,688', 'Max 5,841.6']);
    // The note about the share says it
    expect(screen.queryByText(/can still shift/)).not.toBeInTheDocument();
  });

  it('names the unit in every heading', () => {
    renderTable({ unit: 'md' });

    expect(headings()).toEqual(['Area', 'Expected MD', 'Share / target', 'Min MD', 'Most likely MD', 'Max MD']);
    expect(cellsOf('Testing')[0]).toBe('Expected 64.5');
  });

  it('shows the average only when asked, as the last column', async () => {
    renderTable();
    const button = screen.getByRole('button', { name: 'Show average' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'About Average', hidden: true })).not.toBeInTheDocument();

    await userEvent.click(button);
    expect(headings()[6]).toBe('Average MH');
    expect(cellsOf('Testing')[5]).toBe('Average 568.0');
    expect(cellsOf('Total without warranty')[5]).toBe('Average 2,818.1');
    expect(screen.getByRole('button', { name: 'Hide average' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Hide average' })).toHaveAttribute('aria-expanded', 'true');

    await userEvent.click(screen.getByRole('button', { name: 'Hide average' }));
    expect(headings()).toHaveLength(6);
    expect(cellsOf('Testing')).toHaveLength(5);
  });

  it('gives all bars one scale, with the mark at the target', () => {
    const { container } = renderTable();
    const bars = Array.from(container.querySelectorAll<HTMLElement>('[style]'), ({ style }) =>
      ['--share', '--target'].map((name) => Math.round(parseFloat(style.getPropertyValue(name)))),
    );

    // The largest number is the target of the backend, 25 %
    expect(bars).toHaveLength(9);
    expect(bars[3]).toEqual([77, 100]);
    expect(bars[6]).toEqual([82, 32]);
  });

  it('says why no area is judged', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(10, 80), workItems: [exactly(100)] })).table) });

    expect(screen.getByText(/^The areas are not compared with their targets, because the targets total 90\s%\./)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Change them in Areas' })).toHaveAttribute('href', '/projects/p1/areas');
    expect(cellsOf('Area 1')[1]).toBe('Share / target 100.0 / 10 %');
  });

  it('has no table and no button while nothing is estimated, and names all areas', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith(60, 40), workItems: [workItem('A', null)] })).table) });

    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(withoutEffort()).toBe('2 areas without effort: Area 1 (target 60 %), Area 2 (target 40 %)');
  });

  it('leads to Areas when there are none', () => {
    renderTable({ table: loaded(summarize(sourcesOf({ areas: areasWith() })).table) });

    expect(screen.getByText('No areas yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Areas' })).toBeInTheDocument();
  });

  it.each(['Min', 'Most likely', 'Max', 'Average', 'Expected', 'Share', 'the warranty'])('explains %s', async (name) => {
    renderTable();
    await userEvent.click(screen.getByRole('button', { name: 'Show average' }));
    await userEvent.click(screen.getByRole('button', { name: `About ${name}`, hidden: true }));

    expect(await screen.findByRole('dialog', { name: `About ${name}` })).toBeInTheDocument();
  });

  it('explains all columns together where their headings are hidden, the average only while it is shown', async () => {
    renderTable();
    const topics = async () => {
      await userEvent.click(screen.getByRole('button', { name: 'About the numbers of the table' }));
      const note = await screen.findByRole('dialog', { name: 'About the numbers of the table' });
      const names = within(note).getAllByRole('heading').map((heading) => heading.textContent);
      await userEvent.keyboard('{Escape}');
      return names;
    };

    expect(await topics()).toEqual(['Expected', 'Share', 'Min', 'Most likely', 'Max']);
    await userEvent.click(screen.getByRole('button', { name: 'Show average' }));
    expect(await topics()).toEqual(['Expected', 'Share', 'Min', 'Most likely', 'Max', 'Average']);
  });

  it('tries again after a failure', async () => {
    const onRetry = vi.fn();
    renderTable({ table: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));

    expect(onRetry).toHaveBeenCalledOnce();
  });
});
