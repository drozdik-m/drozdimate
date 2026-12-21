import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { TextAreaField, type TextAreaFieldProps } from './TextAreaField';

function Controlled(props: Omit<TextAreaFieldProps, 'value' | 'onValueChange'> & { initial?: string }) {
  const { initial = '', ...rest } = props;
  const [value, setValue] = useState(initial);
  return <TextAreaField {...rest} value={value} onValueChange={(next) => setValue(String(next))} />;
}

describe('TextAreaField', () => {
  it('is a multi-line textbox named by its label', () => {
    render(<Controlled label="Description" />);

    const box = screen.getByRole('textbox', { name: 'Description' });
    expect(box.tagName).toBe('TEXTAREA');
  });

  it('keeps line breaks and spaces as typed', async () => {
    const user = userEvent.setup();
    render(<Controlled label="Description" />);
    const box = screen.getByRole('textbox', { name: 'Description' });

    await user.type(box, '# Plan{Enter}{Enter}  - beds ');

    expect(box).toHaveValue('# Plan\n\n  - beds ');
  });

  it('shows the length against the limit and links it to the box', () => {
    render(<Controlled label="Description" maxLength={50_000} initial={'d'.repeat(12_345)} />);

    expect(screen.getByText('12,345 / 50,000 characters')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAccessibleDescription(
      expect.stringContaining('12,345 / 50,000 characters'),
    );
  });

  it('says how far over the limit the text is and marks the box invalid', () => {
    render(<Controlled label="Description" maxLength={10} initial={'d'.repeat(12)} />);

    expect(screen.getByText(/12 \/ 10 characters/)).toHaveTextContent('12 / 10 characters (2 over the limit)');
    expect(screen.getByRole('textbox', { name: 'Description' })).toHaveAttribute('aria-invalid', 'true');
  });

  it('tells screen readers once when the text nears and passes the limit', async () => {
    const user = userEvent.setup();
    render(<Controlled label="Description" maxLength={10} initial="12345678" />);
    const box = screen.getByRole('textbox', { name: 'Description' });

    expect(screen.queryByText('The text is close to the length limit.')).not.toBeInTheDocument();

    await user.type(box, '9');
    expect(screen.getByText('The text is close to the length limit.')).toBeInTheDocument();

    await user.type(box, '01');
    expect(screen.getByText('The text is over the length limit.')).toBeInTheDocument();
  });

  it('shows and references an error', () => {
    render(<Controlled label="Description" error="Saving failed." />);

    const box = screen.getByRole('textbox', { name: 'Description' });
    expect(box).toHaveAttribute('aria-invalid', 'true');
    expect(box).toHaveAccessibleDescription(expect.stringContaining('Saving failed.'));
  });

  it('ignores typing when disabled', async () => {
    const user = userEvent.setup();
    render(<Controlled label="Description" disabled />);
    const box = screen.getByRole('textbox', { name: 'Description' });

    await user.type(box, 'text');

    expect(box).toHaveValue('');
  });
});
