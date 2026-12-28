import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ComboboxField, type ComboboxFieldProps, type ComboboxOption } from './ComboboxField';

const options: ComboboxOption[] = [
  { value: 'gateway', label: 'Payment gateway', context: 'Integrations' },
  { value: 'refunds', label: 'Refunds', context: 'Integrations › Payment gateway' },
  { value: 'overview', label: 'Přehled plateb', context: 'Frontend' },
];

function renderField(props: Partial<ComboboxFieldProps> = {}) {
  const onValueChange = vi.fn();
  function Demo(current: Partial<ComboboxFieldProps>) {
    const [value, setValue] = useState<string | null>(props.value ?? null);
    return (
      <>
        <ComboboxField
          label="Work item"
          options={options}
          unknownLabel="Linked work item"
          removeLabel="Remove link"
          {...props}
          {...current}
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
  const { rerender } = render(<Demo />);
  return { onValueChange, update: (next: Partial<ComboboxFieldProps>) => rerender(<Demo {...next} />) };
}

const input = () => screen.getByRole<HTMLInputElement>('combobox');
const names = async () => (await screen.findAllByRole('option')).map((option) => option.textContent);
// While the list is open, the rest of the page is hidden from screen readers
const leave = () => userEvent.click(screen.getByText('Elsewhere'));

describe('ComboboxField', () => {
  it('is named by its label and shows the choice', () => {
    renderField({ value: 'refunds', labelContext: 'Payments fail' });

    expect(screen.getByRole('combobox', { name: 'Work item of Payments fail' })).toHaveValue('Refunds');
  });

  it.each([
    ['GATE', ['Payment gateway Integrations']],
    ['prehled', ['Přehled plateb Frontend']],
    ['und', ['Refunds Integrations › Payment gateway']],
  ])('finds options by any part of the name: %s', async (text, expected) => {
    renderField();
    await userEvent.type(input(), text);

    expect(await names()).toEqual(expected);
  });

  it('chooses by keyboard, with the second line as part of what is read', async () => {
    const { onValueChange } = renderField();
    await userEvent.type(input(), 'refu');
    expect(await screen.findByRole('option', { name: 'Refunds Integrations › Payment gateway' })).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');

    expect(onValueChange.mock.calls).toEqual([['refunds']]);
    expect(input()).toHaveValue('Refunds');
  });

  it('chooses by pointer, and shows all options while the text is that of the choice', async () => {
    const { onValueChange } = renderField({ value: 'refunds' });
    await userEvent.click(input());
    expect(await names()).toHaveLength(3);
    await userEvent.click(screen.getByRole('option', { name: /^Payment gateway/ }));

    expect(onValueChange.mock.calls).toEqual([['gateway']]);
  });

  it.each(['xyz', '{Backspace}'])('returns to the choice when it is left with other text: %s', async (keys) => {
    const { onValueChange } = renderField({ value: 'refunds' });
    await userEvent.click(input());
    await userEvent.keyboard(keys);
    await leave();

    await waitFor(() => expect(input()).toHaveValue('Refunds'));
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('is empty again when nothing was chosen', async () => {
    renderField();
    await userEvent.type(input(), 'Refu');
    await leave();

    await waitFor(() => expect(input()).toHaveValue(''));
  });

  it('removes the choice by a button, and focus goes to the input', async () => {
    const { onValueChange } = renderField({ value: 'refunds' });
    await userEvent.click(screen.getByRole('button', { name: 'Remove link' }));

    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(input()).toHaveValue('');
    expect(input()).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Remove link' })).not.toBeInTheDocument();
  });

  it('tells the number of results, and that there are none', async () => {
    renderField();
    await userEvent.type(input(), 'p');
    await waitFor(() => expect(screen.getByText('2 results')).toBeInTheDocument());
    await userEvent.type(input(), 'ay');
    await waitFor(() => expect(screen.getByText('1 result')).toBeInTheDocument());
    await userEvent.type(input(), 'x');
    await waitFor(() => expect(screen.getByText('Nothing matches.')).toBeInTheDocument());
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
  });

  it('shows 50 options at most and asks to type more', async () => {
    renderField({ options: Array.from({ length: 60 }, (_, index) => ({ value: String(index), label: `Item ${index}` })) });
    await userEvent.click(input());

    expect(await names()).toHaveLength(50);
    expect(screen.getByText(/^50 of 60 shown\. Type more to narrow the list\./)).toBeInTheDocument();
  });

  it('shows the headings of groups that have a result', async () => {
    renderField({
      options: [
        { value: '1', label: 'Hosting in the EU', group: 'Constraints' },
        { value: '2', label: 'No mobile app', group: 'Exclusions' },
      ],
    });
    await userEvent.type(input(), 'mobile');

    expect(await names()).toEqual(['No mobile app']);
    expect(screen.getByRole('group', { name: 'Exclusions' })).toBeInTheDocument();
    expect(screen.queryByText('Constraints')).not.toBeInTheDocument();
  });

  it('shows words for a choice whose name is unknown, until it is known', () => {
    const { update } = renderField({ value: 'refunds', options: [] });
    expect(input()).toHaveValue('Linked work item');

    update({ options });
    expect(input()).toHaveValue('Refunds');
  });

  it('links the description and the error', () => {
    renderField({ description: 'What it would hit.', error: 'It no longer exists.' });

    expect(input()).toHaveAccessibleDescription(/What it would hit\..*It no longer exists\./);
    expect(input()).toHaveAttribute('aria-invalid', 'true');
  });

  it('cannot be changed while disabled', async () => {
    renderField({ value: 'refunds', disabled: true });
    await userEvent.click(input());

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove link' })).not.toBeInTheDocument();
  });
});
