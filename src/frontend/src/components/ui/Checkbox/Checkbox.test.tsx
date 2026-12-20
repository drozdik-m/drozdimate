import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('toggles on a click on the box', async () => {
    const user = userEvent.setup();
    render(<Checkbox>Send me updates</Checkbox>);
    const checkbox = screen.getByRole('checkbox', { name: 'Send me updates' });

    await user.click(checkbox);

    expect(checkbox).toBeChecked();
  });

  it('toggles on a click on the label text', async () => {
    const user = userEvent.setup();
    render(<Checkbox>Send me updates</Checkbox>);

    await user.click(screen.getByText('Send me updates'));

    expect(screen.getByRole('checkbox', { name: 'Send me updates' })).toBeChecked();
  });

  it('toggles with Space', async () => {
    const user = userEvent.setup();
    render(<Checkbox>Send me updates</Checkbox>);
    const checkbox = screen.getByRole('checkbox');

    await user.tab();
    expect(checkbox).toHaveFocus();
    await user.keyboard(' ');
    expect(checkbox).toBeChecked();
    await user.keyboard(' ');
    expect(checkbox).not.toBeChecked();
  });

  it('exposes checked, indeterminate and disabled', () => {
    render(
      <>
        <Checkbox defaultChecked>Checked</Checkbox>
        <Checkbox indeterminate>Some</Checkbox>
        <Checkbox disabled>Off</Checkbox>
      </>,
    );
    expect(screen.getByRole('checkbox', { name: 'Checked' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Some' })).toHaveAttribute('aria-checked', 'mixed');
    expect(screen.getByRole('checkbox', { name: 'Off' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('ignores clicks when disabled', async () => {
    const user = userEvent.setup();
    render(<Checkbox disabled>Off</Checkbox>);
    const checkbox = screen.getByRole('checkbox', { name: 'Off' });

    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
  });

  it('references its description and error', () => {
    render(
      <Checkbox description="You can unsubscribe any time" error="Accept the terms to continue">
        I accept the terms
      </Checkbox>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'I accept the terms' });
    expect(checkbox).toHaveAccessibleDescription(expect.stringContaining('You can unsubscribe any time'));
    expect(checkbox).toHaveAccessibleDescription(expect.stringContaining('Accept the terms to continue'));
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
  });
});
