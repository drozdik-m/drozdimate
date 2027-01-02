import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { ThreePointEstimate, WorkItem } from '../api';
import type { EffortSums } from '../estimation/effort';
import type { EstimateField, EstimateTexts } from '../estimation/estimate';
import { EstimateCells } from './EstimateCells';

const estimate = (optimistic: number, mostLikely: number, pessimistic: number): ThreePointEstimate => ({ optimistic, mostLikely, pessimistic });
const texts = (optimistic: string, mostLikely: string, pessimistic: string): EstimateTexts => ({ optimistic, mostLikely, pessimistic });

const login: WorkItem = {
  id: 'login',
  areaId: 'area',
  parentWorkItemId: null,
  name: 'Login',
  description: '',
  version: 'v1',
  estimate: null,
  estimateVersion: 'e1',
  moduleId: null,
  moduleVersion: 'm1',
};

interface HarnessProps {
  item?: WorkItem;
  sums?: EffortSums;
  typed?: EstimateTexts;
  locked?: boolean;
}

/** Opens and closes the inputs as the page does, and shows the message as the row does */
function renderCells({ item = login, ...props }: HarnessProps = {}) {
  const spies = { onEstimateClose: vi.fn(), onEstimate: vi.fn(), onEstimateDraft: vi.fn(), onEstimateDrop: vi.fn() };

  function Harness({ current }: { current: WorkItem }) {
    const [openAt, setOpenAt] = useState<EstimateField>();
    const [message, setMessage] = useState<string>();
    return (
      <>
        <div role="table">
          <div role="row">
            <EstimateCells
              {...props}
              item={current}
              openAt={openAt}
              problemId="problem"
              onProblem={setMessage}
              actions={{
                ...spies,
                onEstimateOpen: (_, field) => setOpenAt(field),
                onEstimateClose: (id, toNext) => {
                  spies.onEstimateClose(id, toNext);
                  setOpenAt(undefined);
                },
              }}
            />
          </div>
        </div>
        <p id="problem">{message}</p>
        <button type="button">Elsewhere</button>
      </>
    );
  }

  const { rerender } = render(<Harness current={item} />);
  return { ...spies, show: (current: WorkItem) => rerender(<Harness current={current} />) };
}

// jsdom knows no container widths, so it shows the narrow list, which hides O, M and P while they are closed
const button = (name: string | RegExp) => screen.getByRole('button', { name, hidden: true });
const input = (name: string) => screen.getByRole('textbox', { name: `${name} of Login` });
const expected = () => document.querySelector('[data-estimate="expected"]');
const inputs = () => screen.queryAllByRole('textbox');

const estimated = { ...login, estimate: estimate(1, 2, 6) };

describe('EstimateCells of a leaf', () => {
  it('shows that nothing is entered, without a 0', () => {
    renderCells();

    for (const name of ['Optimistic', 'Most likely', 'Pessimistic']) {
      expect(button(`${name} of Login: empty`)).toHaveTextContent(/^$/);
    }
    expect(expected()).toHaveTextContent('not estimated');
    expect(expected()).not.toHaveTextContent('0');
  });

  it('shows the numbers as entered, and the expected effort with one decimal', () => {
    renderCells({ item: estimated });

    expect(button('Optimistic of Login: 1 man-hour')).toHaveTextContent('1');
    expect(button('Most likely of Login: 2 man-hours')).toHaveTextContent('2');
    expect(button('Pessimistic of Login: 6 man-hours')).toHaveTextContent('6');
    expect(expected()).toHaveTextContent('2.5');
  });

  it('counts 0, 0 and 0 as an estimate', () => {
    renderCells({ item: { ...login, estimate: estimate(0, 0, 0) } });

    expect(button('Optimistic of Login: 0 man-hours')).toBeInTheDocument();
    expect(expected()).toHaveTextContent('0.0');
  });

  it('opens all three on the chosen number, with its text selected', async () => {
    renderCells({ item: estimated });

    await userEvent.click(button(/^Most likely/));

    expect(inputs()).toHaveLength(3);
    expect(input('Most likely')).toHaveFocus();
    expect(input('Most likely')).toHaveAttribute('inputmode', 'decimal');
    await userEvent.keyboard('3');
    expect(input('Most likely')).toHaveValue('3');
  });

  it('starts with the optimistic number while nothing is estimated', async () => {
    renderCells();

    await userEvent.click(button(/^Most likely/));

    expect(input('Optimistic')).toHaveFocus();
  });

  it('calculates while typing, stores nothing between the numbers, and stores them on Enter', async () => {
    const { onEstimate, onEstimateClose, onEstimateDraft } = renderCells();
    await userEvent.click(button(/^Optimistic/));

    await userEvent.keyboard('1{Tab}2{Tab}');
    expect(input('Pessimistic')).toHaveFocus();
    expect(expected()).toHaveTextContent('not estimated');
    expect(onEstimateDraft).toHaveBeenLastCalledWith(login, texts('1', '2', ''), 'e1');
    await userEvent.keyboard('6');
    expect(expected()).toHaveTextContent('2.5');
    expect(onEstimate).not.toHaveBeenCalled();

    await userEvent.keyboard('{Enter}');
    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('1', '2', '6'), 'e1');
    expect(onEstimateClose).toHaveBeenCalledExactlyOnceWith('login', true);
    expect(onEstimateDraft).toHaveBeenLastCalledWith(login, undefined, 'e1');
  });

  it('stores when focus leaves the three numbers', async () => {
    const { onEstimate, onEstimateClose } = renderCells({ item: estimated });
    await userEvent.click(button(/^Pessimistic/));
    await userEvent.keyboard('8');

    await userEvent.click(button('Elsewhere'));

    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('1', '2', '8'), 'e1');
    expect(onEstimateClose).toHaveBeenCalledExactlyOnceWith('login', false);
    expect(button('Elsewhere')).toHaveFocus();
  });

  it.each([
    ['nothing changed', estimated, '{Enter}'],
    ['the same number is typed differently', estimated, '1,0{Enter}'],
    ['nothing was entered', login, '{Enter}'],
  ])('leads on without storing when %s', async (_, item, keys) => {
    const { onEstimate, onEstimateClose } = renderCells({ item });
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard(keys);

    expect(onEstimate).not.toHaveBeenCalled();
    expect(onEstimateClose).toHaveBeenCalledExactlyOnceWith('login', true);
  });

  it('removes the estimate when all three are emptied', async () => {
    const { onEstimate } = renderCells({ item: estimated });
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('{Backspace}{Tab}{Backspace}{Tab}{Backspace}{Enter}');

    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('', '', ''), 'e1');
  });

  it('gets the old numbers back with Escape, and the focus with them', async () => {
    const { onEstimate, onEstimateDraft } = renderCells({ item: estimated });
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('{Tab}9{Escape}');

    expect(onEstimate).not.toHaveBeenCalled();
    expect(onEstimateDraft).toHaveBeenLastCalledWith(estimated, undefined, 'e1');
    // In a narrow list, E opened the numbers; the stories check the wide one
    expect(button('Estimate Login: expected 2.5 man-hours')).toHaveFocus();
    expect(expected()).toHaveTextContent('2.5');
  });

  it.each([
    ['1{Tab}2', 'Pessimistic', 'Enter the pessimistic effort too.'],
    ['1{Tab}{Tab}6', 'Most likely', 'Enter the most likely effort too.'],
    ['{Tab}2', 'Optimistic', 'Enter the optimistic and pessimistic effort too.'],
    ['5{Tab}3{Tab}8', 'Most likely', 'The most likely effort must be between 5 and 8.'],
    ['8{Tab}6{Tab}5', 'Pessimistic', 'The pessimistic effort cannot be below the optimistic one.'],
    ['1{Tab}3{Tab}1001', 'Pessimistic', 'An effort must be from 0 to 1,000 man-hours.'],
    ['1{Tab}2.125{Tab}6', 'Most likely', 'An effort can have at most 2 decimal places.'],
    ['1h{Tab}2{Tab}6', 'Optimistic', 'Enter the optimistic effort as a plain number, such as 2 or 0.5.'],
  ])('keeps "%s" open and leads to the number the message is about', async (keys, field, message) => {
    const { onEstimate, onEstimateClose } = renderCells();
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard(`${keys}{Enter}`);

    expect(input(field)).toHaveFocus();
    expect(input(field)).toBeInvalid();
    expect(input(field)).toHaveAccessibleDescription(message);
    expect(expected()).toHaveTextContent('not estimated');
    expect(onEstimate).not.toHaveBeenCalled();
    expect(onEstimateClose).not.toHaveBeenCalled();
  });

  it('stays open with its message when focus leaves, and stores once the numbers are right', async () => {
    const { onEstimate } = renderCells();
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('1{Tab}2');
    await userEvent.click(button('Elsewhere'));

    expect(button('Elsewhere')).toHaveFocus();
    expect(input('Most likely')).toHaveValue('2');
    expect(screen.getByText('Enter the pessimistic effort too.')).toBeInTheDocument();

    await userEvent.type(input('Pessimistic'), '6');
    expect(screen.queryByText('Enter the pessimistic effort too.')).not.toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('1', '2', '6'), 'e1');
  });

  it('keeps typed numbers and their version when the list is refreshed', async () => {
    const { onEstimate, show } = renderCells({ item: estimated });
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('2');

    act(() => show({ ...estimated, estimate: estimate(3, 3, 30), estimateVersion: 'e2' }));
    expect(input('Optimistic')).toHaveValue('2');
    expect(input('Pessimistic')).toHaveValue('6');
    await userEvent.keyboard('{Enter}');

    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('2', '2', '6'), 'e1');
  });

  it('shows numbers that failed to store, with their own expected effort, and edits them further', async () => {
    const { onEstimate, onEstimateDrop } = renderCells({ item: estimated, typed: texts('2', '4', '9') });

    expect(button('Optimistic of Login: 2 man-hours')).toHaveAttribute('data-invalid', 'true');
    expect(expected()).toHaveTextContent('4.5');

    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('3{Enter}');
    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('3', '4', '9'), 'e1');
    expect(onEstimateDrop).not.toHaveBeenCalled();
  });

  it('drops the failed numbers when the stored ones are typed again', async () => {
    const { onEstimate, onEstimateDrop } = renderCells({ item: estimated, typed: texts('2', '2', '6') });
    await userEvent.click(button(/^Optimistic/));
    await userEvent.keyboard('1{Enter}');

    expect(onEstimate).not.toHaveBeenCalled();
    expect(onEstimateDrop).toHaveBeenCalledExactlyOnceWith('login');
  });

  it('cannot be opened before the item is stored', () => {
    renderCells({ locked: true });

    expect(button(/^Optimistic/)).toBeDisabled();
  });

  it('stores with "Done" and drops with "Cancel"', async () => {
    const { onEstimate, onEstimateClose } = renderCells({ item: estimated });
    // Shown in a narrow list, where E is the button that opens the numbers
    const open = () => button('Estimate Login: expected 2.5 man-hours');
    await userEvent.click(open());
    await userEvent.keyboard('2');
    await userEvent.click(button('Cancel the estimate of Login'));
    expect(onEstimate).not.toHaveBeenCalled();
    expect(inputs()).toHaveLength(0);

    await userEvent.click(open());
    await userEvent.keyboard('2');
    await userEvent.click(button('Done with the estimate of Login'));
    expect(onEstimate).toHaveBeenCalledExactlyOnceWith('login', texts('2', '2', '6'), 'e1');
    // Not the next leaf: "Done" does what leaving does
    expect(onEstimateClose).toHaveBeenLastCalledWith('login', false);
  });
});

describe('EstimateCells of a branch', () => {
  const sums: EffortSums = { leafCount: 2, missingCount: 0, optimistic: 3, mostLikely: 5, pessimistic: 11, expected: 34 / 6 };
  const cellTexts = () => screen.getAllByRole('cell', { hidden: true }).map((cell) => cell.textContent);

  it('shows sums and no input', async () => {
    renderCells({ sums });

    expect(cellTexts()).toEqual(['Sum 3', 'Sum 5', 'Sum 11', 'Sum 5.7']);
    await userEvent.click(screen.getByText('11'));
    expect(inputs()).toHaveLength(0);
    // Nothing to say, so nothing to open
    expect(screen.queryByRole('button', { name: /Login/ })).not.toBeInTheDocument();
  });

  it('has a sign for missing estimates', async () => {
    renderCells({ sums: { ...sums, leafCount: 7, missingCount: 2, expected: 45.3 } });

    await userEvent.click(button('Expected of Login: sum 45.3 man-hours, 2 of 7 not estimated'));

    const note = await screen.findByRole('dialog', { name: 'About the expected effort of Login' });
    expect(within(note).getByText('2 of 7 not estimated.')).toBeInTheDocument();
  });

  it('has another sign for a kept estimate', async () => {
    renderCells({ item: { ...login, estimate: estimate(32, 48, 112) }, sums });

    const sign = button('Expected of Login: sum 5.7 man-hours, has an own estimate');
    expect(sign).toHaveAttribute('data-kept');
    expect(sign).not.toHaveAttribute('data-missing');
    await userEvent.click(sign);

    expect(await screen.findByRole('dialog')).toHaveTextContent(
      'Own estimate 32 / 48 / 112 (optimistic / most likely / pessimistic). It counts again once this item has no children.',
    );
  });

  it('says both in one note', async () => {
    renderCells({ item: { ...login, estimate: estimate(1, 1.5, 2) }, sums: { ...sums, leafCount: 3, missingCount: 1 } });

    const sign = button('Expected of Login: sum 5.7 man-hours, 1 of 3 not estimated, has an own estimate');
    expect(sign).toHaveAttribute('data-kept');
    expect(sign).toHaveAttribute('data-missing');
    await userEvent.click(sign);

    expect(await screen.findByRole('dialog')).toHaveTextContent(/1 of 3 not estimated\.\s+Own estimate 1 \/ 1\.5 \/ 2/);
  });

  it('says that nothing is estimated instead of 0', () => {
    renderCells({ sums: { leafCount: 2, missingCount: 2, optimistic: 0, mostLikely: 0, pessimistic: 0, expected: 0 } });

    expect(cellTexts().slice(0, 3)).toEqual(['–nothing estimated', '–nothing estimated', '–nothing estimated']);
    expect(button('Expected of Login: nothing estimated')).toHaveTextContent('–');
  });

  it('shows large sums without decimals', () => {
    renderCells({ sums: { ...sums, optimistic: 9999.75, mostLikely: 1_000_000, pessimistic: 10_000.4, expected: 10_000.4 } });

    expect(cellTexts()).toEqual(['Sum 9,999.75', 'Sum 1,000,000', 'Sum 10,000', 'Sum 10,000']);
  });
});
