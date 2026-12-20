import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Field } from './Field';
import { Input } from './Input';
import { TextField } from './TextField';

describe('TextField', () => {
  it('is a textbox named by its label, and clicking the label focuses it', async () => {
    const user = userEvent.setup();
    render(<TextField label="Email" />);
    const input = screen.getByRole('textbox', { name: 'Email' });

    await user.click(screen.getByText('Email'));

    expect(input).toHaveFocus();
  });

  it('references its description', () => {
    render(<TextField label="Email" description="We never share it" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(input).toHaveAccessibleDescription(expect.stringContaining('We never share it'));
  });

  it('shows and references the error when invalid', () => {
    render(<TextField label="Email" error="Enter a valid email address" />);
    const input = screen.getByRole('textbox', { name: 'Email' });
    expect(screen.getByText('Enter a valid email address')).toBeVisible();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(expect.stringContaining('Enter a valid email address'));
  });

  it('is not editable when disabled', async () => {
    const user = userEvent.setup();
    render(<TextField label="Email" disabled />);
    const input = screen.getByRole('textbox', { name: 'Email' });

    await user.type(input, 'abc');

    expect(input).toBeDisabled();
    expect(input).toHaveValue('');
  });

  it('marks a required field natively and hides the asterisk from screen readers', () => {
    render(<TextField label="Email" required />);
    expect(screen.getByRole('textbox', { name: 'Email' })).toBeRequired();
    expect(screen.getByText('*')).toHaveAttribute('aria-hidden', 'true');
  });

  it('accepts typing', async () => {
    const user = userEvent.setup();
    render(<TextField label="Name" />);
    const input = screen.getByRole('textbox', { name: 'Name' });

    await user.type(input, 'Žofie');

    expect(input).toHaveValue('Žofie');
  });
});

describe('Field compound parts', () => {
  it('associates label, control, description and error', () => {
    render(
      <Field.Root invalid>
        <Field.Label required>Username</Field.Label>
        <Field.Control required />
        <Field.Description>Letters and numbers only</Field.Description>
        <Field.Error match>That name is taken</Field.Error>
      </Field.Root>,
    );
    const input = screen.getByRole('textbox', { name: 'Username' });
    expect(input).toHaveAccessibleDescription(expect.stringContaining('Letters and numbers only'));
    expect(input).toHaveAccessibleDescription(expect.stringContaining('That name is taken'));
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
});

describe('Input', () => {
  it('is found by its aria-label', () => {
    render(<Input aria-label="Search" />);
    expect(screen.getByRole('textbox', { name: 'Search' })).toBeInTheDocument();
  });
});
