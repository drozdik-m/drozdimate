import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SegmentedControl } from './SegmentedControl';

const options = [
  { value: 'mh', label: 'MH', description: 'man-hours' },
  { value: 'md', label: 'MD', description: 'man-days' },
] as const;

function renderControl({ disabled = false } = {}) {
  const onValueChange = vi.fn();
  function Demo() {
    const [value, setValue] = useState<'mh' | 'md'>('mh');
    return (
      <SegmentedControl
        label="Unit of effort"
        options={options}
        value={value}
        disabled={disabled}
        onValueChange={(next) => {
          onValueChange(next);
          setValue(next);
        }}
      />
    );
  }
  render(<Demo />);
  return onValueChange;
}

const option = (name: string) => screen.getByRole('radio', { name });

describe('SegmentedControl', () => {
  it('is a named group of choices whose names say the short and the full text', () => {
    renderControl();

    expect(screen.getByRole('radiogroup', { name: 'Unit of effort' })).toBeInTheDocument();
    expect(option('MH (man-hours)')).toBeChecked();
    expect(option('MD (man-days)')).not.toBeChecked();
  });

  it('chooses with a click, once', async () => {
    const onValueChange = renderControl();
    await userEvent.click(option('MD (man-days)'));
    await userEvent.click(option('MD (man-days)'));

    expect(option('MD (man-days)')).toBeChecked();
    expect(onValueChange.mock.calls).toEqual([['md']]);
  });

  it('is one stop of the Tab key, and the arrow keys choose', async () => {
    renderControl();
    await userEvent.tab();
    expect(option('MH (man-hours)')).toHaveFocus();

    await userEvent.keyboard('{ArrowRight}');
    expect(option('MD (man-days)')).toHaveFocus();
    expect(option('MD (man-days)')).toBeChecked();
  });

  it('changes nothing while it is disabled', async () => {
    const onValueChange = renderControl({ disabled: true });
    await userEvent.click(option('MD (man-days)'));

    expect(onValueChange).not.toHaveBeenCalled();
  });
});
