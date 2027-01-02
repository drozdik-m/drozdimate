import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ModuleChip, type RowModule } from './ModuleChip';

describe('ModuleChip', () => {
  it.each<[string, RowModule | null, string, string]>([
    ['its own module', { name: 'Sign-in', color: 'violet' }, 'Module of Login page: Sign-in', 'Sign-in'],
    ['a followed one and where it comes from', { name: 'Accounts', color: 'blue', from: 'User accounts' }, 'Module of Login page: Accounts, from User accounts', 'Accounts'],
    ['no module', null, 'Module of Login page: none', 'Module'],
  ])('tells %s', async (_, module, name, text) => {
    const onPress = vi.fn();
    render(<ModuleChip entry="Login page" module={module} onPress={onPress} />);
    const button = screen.getByRole('button', { name });
    expect(button).toHaveTextContent(text);

    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onPress).toHaveBeenCalledExactlyOnceWith(button);
  });
});
