import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { RadioGroupField, type RadioGroupFieldProps } from './RadioGroupField';

const options = [
  { value: 50, label: '50 %' },
  { value: 80, label: '80 %' },
  { value: 90, label: '90 %' },
];

function renderField(props: Partial<RadioGroupFieldProps<number>> = {}) {
  const onValueChange = vi.fn();
  function Demo() {
    const [value, setValue] = useState<number | null>(props.value === undefined ? 80 : props.value);
    return (
      <>
        <RadioGroupField
          label="Range confidence"
          options={options}
          {...props}
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
        <button type="button">Elsewhere</button>
      </>
    );
  }
  render(<Demo />);
  return { onValueChange };
}

const radio = (name: string) => screen.getByRole('radio', { name });

describe('RadioGroupField', () => {
  it('is a group named by its label, with the value chosen', () => {
    renderField();

    expect(screen.getByRole('radiogroup', { name: 'Range confidence' })).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(radio('80 %')).toBeChecked();
    expect(radio('50 %')).not.toBeChecked();
  });

  it('reports a click on the label', async () => {
    const { onValueChange } = renderField({ value: null });
    expect(screen.queryByRole('radio', { checked: true })).not.toBeInTheDocument();

    await userEvent.click(screen.getByText('90 %'));

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(90);
    expect(radio('90 %')).toBeChecked();
  });

  it('is one stop for Tab, and the arrow keys choose', async () => {
    const { onValueChange } = renderField();

    await userEvent.tab();
    expect(radio('80 %')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(onValueChange).toHaveBeenLastCalledWith(90);

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });

  it('links the description and the error to the group', () => {
    renderField({ description: 'How sure you want to be.', error: 'Choose one.' });

    const group = screen.getByRole('radiogroup', { name: 'Range confidence' });
    expect(group).toHaveAccessibleDescription(/How sure you want to be\./);
    expect(group).toHaveAccessibleDescription(/Choose one\./);
    expect(group).toHaveAttribute('aria-invalid', 'true');
  });

  it('tells once when focus leaves the whole group', async () => {
    const onBlur = vi.fn();
    renderField({ onBlur });

    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    expect(onBlur).not.toHaveBeenCalled();
    await userEvent.tab();

    expect(onBlur).toHaveBeenCalledOnce();
  });

  it('cannot be changed while disabled', async () => {
    const { onValueChange } = renderField({ disabled: true });

    await userEvent.click(screen.getByText('90 %'));

    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio('80 %')).toHaveAttribute('aria-disabled', 'true');
  });
});
