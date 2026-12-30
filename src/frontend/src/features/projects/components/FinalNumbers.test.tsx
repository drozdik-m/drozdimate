import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from '@/test/MemoryRouter';
import { plainSpaces } from '@/test/plainSpaces';
import { defaultEstimation } from '../limits';
import { testProjectSummary } from '../summary/summarySamples';
import { FinalNumbers, type FinalNumbersProps } from './FinalNumbers';

const testProject = { state: 'loaded', leafCount: 0, missingCount: 0, final: null, ...testProjectSummary.estimate } as const;
const nothing = { state: 'loaded', leafCount: 0, missingCount: 0, final: null } as const;

const renderNumbers = (props: Partial<FinalNumbersProps> = {}) =>
  render(<FinalNumbers projectId="p1" unit="mh" estimate={testProject} settings={defaultEstimation} warranty={20} {...props} />, { wrapper: MemoryRouter });

/** The whole sentence, with its link */
const warning = () => screen.queryByText(/not estimated, see/)?.textContent;
const texts = () => screen.getAllByRole('definition').map((element) => plainSpaces(element.textContent));

describe('FinalNumbers', () => {
  it('shows both numbers with their ranges, and says on the page what they leave out', () => {
    renderNumbers();

    expect(screen.getAllByRole('term').map((term) => plainSpaces(term.textContent))).toEqual(['Without warranty', 'With warranty of 20 %']);
    expect(texts()).toEqual(['2,529.0 MH', '2,179 to 2,879 MH at 80 %', '3,034.9 MH', '2,614 to 3,455 MH at 80 %']);
    expect(screen.getByText('Risks are not included.')).toBeInTheDocument();
    expect(warning()).toBe('14 of 100 work items are not estimated, see to-do');
  });

  it('follows the unit', () => {
    renderNumbers({ unit: 'md' });

    expect(texts()).toEqual(['316.1 MD', '272 to 360 MD at 80 %', '379.4 MD', '327 to 432 MD at 80 %']);
  });

  it('has no remark when everything is estimated, and the singular for one item', () => {
    const { rerender } = renderNumbers({ estimate: { ...testProject, missingCount: 0 } });
    expect(warning()).toBeUndefined();

    rerender(<FinalNumbers projectId="p1" unit="mh" estimate={{ ...testProject, missingCount: 1 }} settings={defaultEstimation} warranty={20} />);
    expect(warning()).toBe('1 of 100 work items is not estimated, see to-do');
  });

  it('leads from the warning to the to-dos and focuses them, each time', async () => {
    render(
      <h3 id="to-do" tabIndex={-1}>
        To do
      </h3>,
    );
    renderNumbers();
    const link = screen.getByRole('link', { name: 'to-do' });
    expect(link).toHaveAttribute('href', '/projects/p1/summary#to-do');

    for (let press = 0; press < 2; press++) {
      await userEvent.click(link);
      expect(screen.getByRole('heading', { name: 'To do' })).toHaveFocus();
    }
  });

  it('has room for something beside the numbers, unless there are none', () => {
    const aside = <p>Beside</p>;
    const { rerender } = renderNumbers({ aside });
    expect(screen.getByText('Beside')).toBeInTheDocument();

    const others = { projectId: 'p1', unit: 'mh', settings: defaultEstimation, warranty: 20, aside } as const;
    rerender(<FinalNumbers {...others} estimate={{ state: 'loading' }} />);
    expect(screen.getByText('Beside')).toBeInTheDocument();

    rerender(<FinalNumbers {...others} estimate={nothing} />);
    expect(screen.queryByText('Beside')).not.toBeInTheDocument();
  });

  it.each([
    ['About the number without warranty', 'The expected effort of the project'],
    ['About the number with warranty of 20 %', 'The effort without warranty, plus 20 %'],
  ])('explains itself: %s', async (name, text) => {
    renderNumbers();
    await userEvent.click(screen.getByRole('button', { name }));

    expect(await screen.findByRole('dialog', { name })).toHaveTextContent(text);
  });

  it.each([
    [{ estimate: nothing, hasAreas: false }, 'Nothing to add up yet. Set up the areas of the project first.', 'Go to Areas', 'areas'],
    [{ estimate: nothing, hasAreas: true }, 'Nothing to add up yet. Add work items and estimate them.', 'Go to Work items', 'work-items'],
    [{ estimate: nothing }, 'Nothing to add up yet. Add work items and estimate them.', 'Go to Work items', 'work-items'],
    [
      { estimate: { ...nothing, leafCount: 2, missingCount: 2 } },
      'Nothing is estimated yet. Estimate the work items to see the final numbers.',
      'Go to Work items',
      'work-items',
    ],
  ])('leads to the next step instead of showing 0: case %#', (props, text, link, path) => {
    renderNumbers(props);

    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: link })).toHaveAttribute('href', `/projects/p1/${path}`);
    expect(screen.queryByRole('term')).not.toBeInTheDocument();
  });

  it('says that it loads or failed, and tries again', async () => {
    const onRetry = vi.fn();
    renderNumbers({ estimate: { state: 'loading' } });
    expect(screen.getByRole('status')).toHaveTextContent('Calculating the final numbers…');

    renderNumbers({ estimate: { state: 'failed', onRetry, retrying: false } });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
