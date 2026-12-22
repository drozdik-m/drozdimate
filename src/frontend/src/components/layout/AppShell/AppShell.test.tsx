import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('shows the person, the sign-out button and the content in the main landmark', () => {
    render(
      <AppShell userName="Jana" onSignOut={() => {}}>
        <p>Content</p>
      </AppShell>,
    );

    expect(screen.getByRole('banner')).toHaveTextContent('Jana');
    expect(screen.getByRole('img', { name: 'Drozdimate' })).toBeInTheDocument();
    expect(screen.getByRole('main')).toHaveTextContent('Content');
  });

  it('calls onSignOut when the button is pressed', async () => {
    const onSignOut = vi.fn();
    render(
      <AppShell userName="Jana" onSignOut={onSignOut}>
        <p>Content</p>
      </AppShell>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(onSignOut).toHaveBeenCalledOnce();
  });

  it('marks the button busy while signing out', () => {
    render(
      <AppShell userName="Jana" onSignOut={() => {}} signingOut>
        <p>Content</p>
      </AppShell>,
    );

    expect(screen.getByRole('button', { name: 'Sign out' })).toHaveAttribute('aria-busy', 'true');
  });

  it('announces a sign-out failure', () => {
    render(
      <AppShell userName="Jana" onSignOut={() => {}} signOutError="Sign-out failed. Try again.">
        <p>Content</p>
      </AppShell>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Sign-out failed. Try again.');
  });

  it('shows the breadcrumbs above the page, inside the main landmark', () => {
    render(
      <AppShell userName="Jana" onSignOut={() => {}} breadcrumbs={<nav aria-label="Breadcrumbs">Projects</nav>}>
        <h1>Page</h1>
      </AppShell>,
    );

    const breadcrumbs = within(screen.getByRole('main')).getByRole('navigation', { name: 'Breadcrumbs' });
    expect(breadcrumbs.compareDocumentPosition(screen.getByRole('heading'))).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});
