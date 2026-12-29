import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute } from '@tanstack/react-router';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { renderWithRouter } from '@/test/renderWithRouter';
import type { Warranty } from '../api';
import { warrantyMessage } from '../schemas';
import { WarrantyForm } from './WarrantyForm';

// An English browser reads the comma of "2,5" as a thousands separator. Without this, a Czech machine would hide it.
// Before all tests, because the field keeps the formatters it has created
beforeAll(() => {
  const { NumberFormat } = Intl;
  vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (locales, options) {
    return new NumberFormat(locales ?? 'en-US', options);
  });
});

afterAll(() => {
  vi.restoreAllMocks();
});

async function renderForm(warranty: Warranty = { percent: 20, version: 'v1' }) {
  const props = {
    onSave: vi.fn(async ({ percent }: Warranty): Promise<Warranty> => ({ percent, version: 'v2' })),
    onLoadLatest: vi.fn(async (): Promise<Warranty> => ({ percent: 45, version: 'v9' })),
    onDirtyChange: vi.fn(),
  };
  renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <WarrantyForm projectId="p1" warranty={warranty} {...props} /> }));
  await screen.findByRole('textbox');
  return props;
}

const field = () => screen.getByRole('textbox', { name: /^Warranty.*\(%\)$/ });
const useDefault = () => screen.getByRole('button', { name: 'Use default' });
const save = () => screen.getByRole('button', { name: 'Save warranty' });

async function retype(text: string) {
  await userEvent.clear(field());
  if (text) {
    await userEvent.type(field(), text);
  }
}

describe('WarrantyForm', () => {
  it('shows the stored warranty, with nothing to save', async () => {
    const { onDirtyChange } = await renderForm();

    expect(field()).toHaveValue('20');
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('says what the warranty is for and how it differs from risks', async () => {
    await renderForm();

    expect(
      screen.getByText(
        'Extra effort for fixing defects free of charge after delivery, as a percentage on top of the estimate. The default is 20 %.',
      ),
    ).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Risks section' });
    expect(link).toHaveAttribute('href', '/projects/p1/risks');
    expect(link.closest('p')).toHaveTextContent("What may go wrong during the project belongs in the project's Risks section, which has its own reserve.");
  });

  it('stores the warranty with the version it was edited from', async () => {
    const { onSave, onDirtyChange } = await renderForm();

    await retype('30');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(save());

    expect(await screen.findByText('Warranty saved')).toBeInTheDocument();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ percent: 30, version: 'v1' });
    expect(field()).toHaveValue('30');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    // The next save sends the version of the first
    await retype('0');
    await userEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ percent: 0, version: 'v2' }));
  });

  it('has no default to use while the field holds it', async () => {
    await renderForm();

    expect(useDefault()).toHaveAttribute('aria-disabled', 'true');
    await retype('30');
    expect(useDefault()).not.toHaveAttribute('aria-disabled', 'true');
    await retype('20');
    expect(useDefault()).toHaveAttribute('aria-disabled', 'true');
  });

  it('fills in the default, which is stored only with "Save"', async () => {
    const { onSave, onDirtyChange } = await renderForm({ percent: 30, version: 'v1' });

    await userEvent.click(useDefault());

    expect(field()).toHaveValue('20');
    expect(useDefault()).toHaveAttribute('aria-disabled', 'true');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(onSave).not.toHaveBeenCalled();

    await userEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenCalledExactlyOnceWith({ percent: 20, version: 'v1' }));
  });

  it.each(['', '101', '2,5'])('replaces "%s" by the default, and its error goes away', async (text) => {
    await renderForm();
    await retype(text);
    await userEvent.click(save());
    await screen.findByText(warrantyMessage);

    await userEvent.click(useDefault());

    expect(field()).toHaveValue('20');
    await waitFor(() => expect(screen.queryByText(warrantyMessage)).not.toBeInTheDocument());
    // The stored one is 20 too, so nothing is left to save
    expect(save()).toHaveAttribute('aria-disabled', 'true');
  });

  it.each([
    ['', ''],
    ['-1', '-1'],
    ['101', '101'],
    ['2,5', '2,5'],
    ['2.5', '2,5'],
  ])('refuses "%s" and keeps it in the field', async (text, shown) => {
    const { onSave } = await renderForm();

    await retype(text);
    await userEvent.click(save());

    expect(await screen.findByText(warrantyMessage)).toBeInTheDocument();
    expect(field()).toHaveAccessibleDescription(warrantyMessage);
    expect(field()).toHaveValue(shown);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps the typed value when someone else changed the warranty, until the latest one is loaded', async () => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(409, { code: 'ProjectWarrantyChanged' }));

    await retype('30');
    await userEvent.click(save());

    expect(
      await screen.findByText('Someone changed the warranty after you opened it, so your change was not saved. It is still in the form.'),
    ).toBeInTheDocument();
    expect(field()).toHaveValue('30');

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    expect(await screen.findByText('This replaces the number in this form with the warranty as saved now.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(field()).toHaveValue('45'));
    expect(screen.queryByText(/Someone changed the warranty/)).not.toBeInTheDocument();
    await retype('50');
    await userEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ percent: 50, version: 'v9' }));
  });

  it('keeps the typed value when the latest warranty cannot be loaded', async () => {
    const { onSave, onLoadLatest } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(409, { code: 'ProjectWarrantyChanged' }));
    onLoadLatest.mockRejectedValueOnce(new ApiError(500));

    await retype('30');
    await userEvent.click(save());
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest version' }));

    expect(await screen.findByText('The latest warranty could not be loaded. Try again.')).toBeInTheDocument();
    expect(field()).toHaveValue('30');
  });

  it('shows a refusal of the server at the field', async () => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(400, { errors: { Warranty: ['The server says no.'] } }));

    await retype('30');
    await userEvent.click(save());

    expect(await screen.findByText('The server says no.')).toBeInTheDocument();
    expect(field()).toHaveAccessibleDescription('The server says no.');
  });

  it.each([
    ['the server fails', new ApiError(500), 'The warranty could not be saved. Try again.'],
    ['the server cannot be reached', new TypeError('Failed to fetch'), 'The server could not be reached. Your changes are still here; try again.'],
  ])('keeps the typed value when %s', async (_, error, message) => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(error);

    await retype('30');
    await userEvent.click(save());

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(field()).toHaveValue('30');
    expect(save()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('cannot be saved again once the project is gone', async () => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(404));

    await retype('30');
    await userEvent.click(save());

    expect(await screen.findByText(/This project no longer exists/)).toBeInTheDocument();
    expect(field()).toHaveValue('30');
    expect(save()).toHaveAttribute('aria-disabled', 'true');
  });
});
