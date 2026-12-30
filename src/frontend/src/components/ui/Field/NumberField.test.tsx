import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NumberField, type NumberFieldProps } from './NumberField';

function Controlled({ value: initial = '', onValueChange, ...props }: Partial<NumberFieldProps>) {
  const [value, setValue] = useState(initial);
  return (
    <NumberField
      label="Share"
      {...props}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        onValueChange?.(next);
      }}
    />
  );
}

const input = () => screen.getByRole('textbox', { name: 'Share' });
const increase = () => screen.getByRole('button', { name: 'Increase Share' });
const decrease = () => screen.getByRole('button', { name: 'Decrease Share' });

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('NumberField', () => {
  it('is an input named by its label and unit', () => {
    render(<Controlled suffix="%" value="15" />);

    expect(screen.getByRole('textbox', { name: 'Share (%)' })).toHaveValue('15');
    expect(screen.getByText('%')).toHaveAttribute('aria-hidden', 'true');
  });

  it('names its input and buttons after the row it belongs to', () => {
    render(<Controlled suffix="%" value="15" labelContext="Design" />);

    expect(screen.getByRole('textbox', { name: 'Share (%) of Design' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Increase Share of Design' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Decrease Share of Design' })).toBeInTheDocument();
  });

  it('links the error to the input so screen readers announce it', () => {
    render(<Controlled value="101" error="An area share must be a whole number from 0 to 100." />);

    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(input()).toHaveAccessibleDescription('An area share must be a whole number from 0 to 100.');
  });

  // The language of the browser decided before how a comma is read
  describe.each(['en-US', 'cs-CZ'])('in a browser set to %s', (language) => {
    it.each(['101', '2,5', '2.5', '1,000', '1 000', '12a', '-1', ' 20 ', ''])('passes "%s" on as it was typed, and keeps it when it is left', async (text) => {
      vi.spyOn(navigator, 'language', 'get').mockReturnValue(language);
      const { NumberFormat } = Intl;
      vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (locales, options) {
        return new NumberFormat(locales ?? language, options);
      });
      const onValueChange = vi.fn();
      render(<Controlled value="15" min={0} max={100} onValueChange={onValueChange} />);

      await userEvent.clear(input());
      if (text) {
        await userEvent.type(input(), text);
      }
      await userEvent.tab();

      expect(input()).toHaveValue(text);
      expect(onValueChange).toHaveBeenLastCalledWith(text);
    });
  });

  it('takes a pasted text as it is', async () => {
    render(<Controlled value="" />);

    await userEvent.click(input());
    await userEvent.paste('1,000');

    expect(input()).toHaveValue('1,000');
  });

  it('steps by one with the arrow keys and by ten with Shift', async () => {
    render(<Controlled value="15" min={0} max={100} />);

    await userEvent.click(input());
    await userEvent.keyboard('{ArrowUp}');
    expect(input()).toHaveValue('16');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(input()).toHaveValue('14');
    await userEvent.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(input()).toHaveValue('24');
  });

  it('jumps to the bounds with Home and End', async () => {
    render(<Controlled value="15" min={0} max={100} />);

    await userEvent.click(input());
    await userEvent.keyboard('{End}');
    expect(input()).toHaveValue('100');
    await userEvent.keyboard('{Home}');
    expect(input()).toHaveValue('0');
  });

  it('steps with the buttons, focuses the input and stops at the bounds', async () => {
    render(<Controlled value="99" min={0} max={100} />);

    await userEvent.click(increase());
    expect(input()).toHaveFocus();
    expect(input()).toHaveValue('100');
    expect(increase()).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(increase());
    expect(input()).toHaveValue('100');

    await userEvent.click(decrease());
    expect(input()).toHaveValue('99');
    expect(increase()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps stepping while a button is held, and stops when it is released', () => {
    vi.useFakeTimers();
    render(<Controlled value="15" min={0} max={100} />);

    fireEvent.pointerDown(increase(), { button: 0, pointerType: 'mouse' });
    expect(input()).toHaveFocus();
    // One step at a time, as each needs the number of the last one on the page
    for (let time = 0; time < 1000; time += 50) {
      act(() => vi.advanceTimersByTime(50));
    }
    const reached = Number(screen.getByRole<HTMLInputElement>('textbox').value);
    expect(reached).toBeGreaterThan(20);

    fireEvent.pointerUp(window);
    fireEvent.click(increase());
    act(() => vi.advanceTimersByTime(1000));
    expect(input()).toHaveValue(String(reached));
  });

  it('goes back into the bounds with a step', async () => {
    render(<Controlled value="150" min={0} max={100} />);

    await userEvent.click(decrease());
    expect(input()).toHaveValue('100');
  });

  it.each(['', '2,5', '1,000', '12a'])('does not step from "%s", which is no whole number', async (text) => {
    const onValueChange = vi.fn();
    render(<Controlled value={text} min={0} max={100} onValueChange={onValueChange} />);

    await userEvent.click(increase());
    await userEvent.click(decrease());
    await userEvent.keyboard('{ArrowUp}{ArrowDown}');

    expect(input()).toHaveValue(text);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('steps from a number with spaces around it', async () => {
    render(<Controlled value=" 20 " />);

    await userEvent.click(increase());
    expect(input()).toHaveValue('21');
  });

  it('has one stop for the Tab key, and none while it is disabled', async () => {
    const { rerender } = render(<Controlled value="15" />);
    await userEvent.tab();
    expect(input()).toHaveFocus();
    await userEvent.tab();
    expect(document.body).toHaveFocus();

    rerender(<Controlled value="15" disabled />);
    expect(input()).toBeDisabled();
    await userEvent.click(increase());
    expect(input()).toHaveValue('15');
  });

  it('lets a form handle keys and blur', async () => {
    const onBlur = vi.fn();
    const onKeyDown = vi.fn();
    render(<Controlled value="15" onBlur={onBlur} onKeyDown={onKeyDown} />);

    await userEvent.click(input());
    await userEvent.keyboard('{Enter}');
    await userEvent.tab();
    expect(onKeyDown).toHaveBeenCalled();
    expect(onBlur).toHaveBeenCalledOnce();
  });
});
