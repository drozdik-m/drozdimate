import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SessionEndedBanner } from './SessionEndedBanner';

describe('SessionEndedBanner', () => {
  it('offers sign-in in a new tab and continues afterwards', async () => {
    const onContinue = vi.fn();
    render(<SessionEndedBanner personName="Jana" onContinue={onContinue} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Your session has ended. Your changes are kept on this page. Sign in as Jana');
    const link = screen.getByRole('link', { name: /Sign in/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('href', '/api/auth/login?returnUrl=/');

    await userEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it('says who has to sign in when somebody else is signed in', () => {
    render(<SessionEndedBanner personName="Jana" anotherPerson onContinue={vi.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent('Someone else is signed in now.');
  });
});
