import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { SelectField, type SelectFieldProps } from './SelectField';

const options = [
  { value: null, label: 'No source' },
  { value: 'brief', label: 'Project brief' },
  { value: 'old', label: 'Meeting notes', mark: 'Outdated' },
];

function renderField(props: Partial<SelectFieldProps<string>> = {}) {
  const onValueChange = vi.fn();
  function Demo() {
    const [value, setValue] = useState<string | null>(props.value ?? null);
    return (
      <>
        <SelectField
          label="Source"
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

const control = (name = 'Source') => screen.getByRole('combobox', { name });

describe('SelectField', () => {
  it('is named by its label and shows the chosen option', () => {
    renderField({ value: 'old', labelContext: 'Azure' });

    expect(control('Source of Azure')).toHaveTextContent('Meeting notes Outdated');
  });

  it('reports a choice by pointer, also the one for nothing', async () => {
    const { onValueChange } = renderField({ value: 'brief' });

    await userEvent.click(control());
    await userEvent.click(await screen.findByRole('option', { name: 'No source' }));

    expect(onValueChange.mock.calls).toEqual([[null]]);
    expect(control()).toHaveTextContent('No source');
  });

  it('is changed by keyboard, and focus returns to it', async () => {
    const { onValueChange } = renderField();

    await userEvent.tab();
    expect(control()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await screen.findByRole('listbox');
    await userEvent.keyboard('{ArrowDown}{Enter}');

    expect(onValueChange.mock.calls).toEqual([['brief']]);
    await waitFor(() => expect(control()).toHaveFocus());
  });

  it('shows the placeholder when nothing stands for no choice', () => {
    renderField({ options: options.slice(1), placeholder: 'Choose a document' });

    expect(control()).toHaveTextContent('Choose a document');
  });

  it('explains options in the open list only', async () => {
    renderField({ options: [{ value: 'avoid', label: 'Avoid', explanation: 'Change the plan so that it cannot happen.' }], value: 'avoid' });
    expect(control()).toHaveTextContent(/^Avoid$/);

    await userEvent.click(control());

    expect(await screen.findByRole('option')).toHaveAccessibleName('Avoid Change the plan so that it cannot happen.');
  });

  it('links the description and the error', () => {
    renderField({ description: 'Where it comes from.', error: 'The document no longer exists.' });

    expect(control()).toHaveAccessibleDescription(/Where it comes from\./);
    expect(control()).toHaveAccessibleDescription(/The document no longer exists\./);
    expect(control()).toHaveAttribute('aria-invalid', 'true');
  });

  it('cannot be opened while disabled', async () => {
    renderField({ disabled: true });

    await userEvent.click(control());

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });
});
