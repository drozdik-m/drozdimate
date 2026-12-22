import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { SeedCard } from './SeedCard';

const description = 'Creates a sample project.';
const failed = 'The seed failed and nothing was created. Try again.';
const unknown = 'The server did not answer, so the project may exist already. Check your projects before you try again.';

function setup(onSeed: () => Promise<void> = () => Promise.resolve()) {
  const seed = vi.fn(onSeed);
  render(<SeedCard name="Test Project" description={description} onSeed={seed} />);
  return { user: userEvent.setup(), seed };
}

const cardButton = () => screen.getByRole('button', { name: 'Seed Test Project' });

async function openDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(cardButton());
  return within(await screen.findByRole('alertdialog', { name: 'Seed Test Project?' }));
}

const expectClosedWithFocusBack = async () => {
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
  await waitFor(() => expect(cardButton()).toHaveFocus());
};

describe('SeedCard', () => {
  it('has a heading, a description and a button named after the seed', () => {
    setup();

    expect(screen.getByRole('heading', { level: 3, name: 'Test Project' })).toBeInTheDocument();
    expect(screen.getByText(description)).toBeInTheDocument();
    expect(cardButton()).toBeInTheDocument();
  });

  it('asks before anything runs', async () => {
    const { user, seed } = setup();

    const dialog = await openDialog(user);

    expect(dialog.getByText(description)).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(dialog.getByRole('button', { name: 'Seed' })).toBeInTheDocument();
    expect(seed).not.toHaveBeenCalled();
  });

  it.each([
    ['Cancel', (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Cancel' }))],
    ['Escape', (user: ReturnType<typeof userEvent.setup>) => user.keyboard('{Escape}')],
  ])('runs nothing after %s and returns the focus', async (_, close) => {
    const { user, seed } = setup();
    await openDialog(user);

    await close(user);

    await expectClosedWithFocusBack();
    expect(seed).not.toHaveBeenCalled();
  });

  it('cannot be started again or left while it runs, says that it runs, and then closes', async () => {
    let finish = () => {};
    const { user, seed } = setup(() => new Promise<void>((resolve) => (finish = resolve)));
    const dialog = await openDialog(user);
    expect(dialog.getByRole('status')).toBeEmptyDOMElement();

    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    await user.keyboard('{Escape}');

    expect(seed).toHaveBeenCalledTimes(1);
    expect(dialog.getByRole('button', { name: 'Seed' })).toHaveAttribute('aria-busy', 'true');
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(dialog.getByRole('status')).toHaveTextContent('Seeding Test Project…');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();

    finish();

    await expectClosedWithFocusBack();
  });

  it.each([
    ['an error the server explains', new ApiError(500, { title: 'Error' }), failed],
    ['an error page without problem details', new ApiError(500), unknown],
    ['a gateway error', new ApiError(502), unknown],
    ['a network failure', new TypeError('Failed to fetch'), unknown],
  ])('stays open after %s and says what is known', async (_, error, message) => {
    const { user } = setup(() => Promise.reject(error));
    const dialog = await openDialog(user);

    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    expect(await dialog.findByRole('alert')).toHaveTextContent(message);
    expect(dialog.getByRole('button', { name: 'Cancel' })).toBeEnabled();
    expect(dialog.getByRole('status')).toBeEmptyDOMElement();
  });

  it('shows no old error when it opens again', async () => {
    const { user } = setup(() => Promise.reject(new ApiError(500, { title: 'Error' })));
    const dialog = await openDialog(user);
    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    await dialog.findByRole('alert');
    await user.click(dialog.getByRole('button', { name: 'Cancel' }));
    await expectClosedWithFocusBack();

    const reopened = await openDialog(user);

    expect(reopened.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('succeeds on another try', async () => {
    let calls = 0;
    const { user, seed } = setup(() => (++calls === 1 ? Promise.reject(new ApiError(500, { title: 'Error' })) : Promise.resolve()));
    const dialog = await openDialog(user);
    await user.click(dialog.getByRole('button', { name: 'Seed' }));
    await dialog.findByRole('alert');

    await user.click(dialog.getByRole('button', { name: 'Seed' }));

    await expectClosedWithFocusBack();
    expect(seed).toHaveBeenCalledTimes(2);
  });
});
