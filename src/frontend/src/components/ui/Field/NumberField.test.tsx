import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { NumberField, type NumberFieldProps } from './NumberField';

function Controlled({ value: initial = null, onValueChange, ...props }: NumberFieldProps) {
  const [value, setValue] = useState<number | null>(initial);
  return (
    <NumberField
      {...props}
      value={value}
      onValueChange={(next, details) => {
        setValue(next);
        onValueChange?.(next, details);
      }}
    />
  );
}

describe('NumberField', () => {
  it('is an input named by its label and unit', () => {
    render(<Controlled label="Share" suffix="%" value={15} />);

    expect(screen.getByRole('textbox', { name: 'Share (%)' })).toHaveValue('15');
    expect(screen.getByText('%')).toHaveAttribute('aria-hidden', 'true');
  });

  it('links the error to the input so screen readers announce it', () => {
    render(<Controlled label="Share" value={101} error="An area share must be a whole number from 0 to 100." />);

    const input = screen.getByRole('textbox', { name: 'Share' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('An area share must be a whole number from 0 to 100.');
  });

  it('steps by one with the arrow keys and by ten with Shift', async () => {
    const user = userEvent.setup();
    render(<Controlled label="Share" value={15} min={0} max={100} />);
    const input = screen.getByRole('textbox', { name: 'Share' });

    await user.click(input);
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue('16');
    await user.keyboard('{ArrowDown}{ArrowDown}');
    expect(input).toHaveValue('14');
    await user.keyboard('{Shift>}{ArrowUp}{/Shift}');
    expect(input).toHaveValue('24');
  });

  it('steps with the buttons and stops at the bounds', async () => {
    const user = userEvent.setup();
    render(<Controlled label="Share" value={99} min={0} max={100} />);
    const input = screen.getByRole('textbox', { name: 'Share' });

    await user.click(screen.getByRole('button', { name: 'Increase Share' }));
    await user.click(screen.getByRole('button', { name: 'Increase Share' }));

    expect(input).toHaveValue('100');
  });

  it('keeps a typed value outside the bounds, so the form can say what is wrong', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled label="Share" value={null} min={0} max={100} onValueChange={onValueChange} />);
    const input = screen.getByRole('textbox', { name: 'Share' });

    await user.type(input, '101');
    await user.tab();

    expect(input).toHaveValue('101');
    expect(onValueChange).toHaveBeenLastCalledWith(101, expect.anything());
  });

  it('reports an empty field as null, not 0', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(<Controlled label="Share" value={15} onValueChange={onValueChange} />);

    await user.clear(screen.getByRole('textbox', { name: 'Share' }));

    expect(onValueChange).toHaveBeenLastCalledWith(null, expect.anything());
  });
});
