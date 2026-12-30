import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute } from '@tanstack/react-router';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { renderWithRouter } from '@/test/renderWithRouter';
import type { EstimationSettings } from '../api';
import { defaultEstimation } from '../limits';
import { correlationMessage, spreadDivisorMessage } from '../schemas';
import { EstimationSettingsForm } from './EstimationSettingsForm';

const defaults: EstimationSettings = { ...defaultEstimation, version: 'v1' };

async function renderForm(settings = defaults) {
  const props = {
    onSave: vi.fn(async (changed: EstimationSettings) => ({ ...changed, version: 'v2' })),
    onLoadLatest: vi.fn(async (): Promise<EstimationSettings> => ({ correlation: 0.3, spreadDivisor: 3.3, rangeConfidence: 50, version: 'v9' })),
    onDirtyChange: vi.fn(),
  };
  renderWithRouter(
    createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <EstimationSettingsForm settings={settings} {...props} /> }),
  );
  await screen.findByRole('textbox', { name: 'Spread divisor' });
  return props;
}

const correlation = () => screen.getByRole('textbox', { name: 'Correlation between items' });
const divisor = () => screen.getByRole('textbox', { name: 'Spread divisor' });
const save = () => screen.getByRole('button', { name: 'Save estimation settings' });
const useDefaults = () => screen.getByRole('button', { name: 'Use defaults' });

async function retype(field: HTMLElement, text: string) {
  await userEvent.clear(field);
  if (text) {
    await userEvent.type(field, text);
  }
}

describe('EstimationSettingsForm', () => {
  it('shows the stored settings, with nothing to save or to reset', async () => {
    const { onDirtyChange } = await renderForm();

    expect(correlation()).toHaveValue('0.2');
    expect(divisor()).toHaveValue('6');
    expect(screen.getByRole('radio', { name: /^80\s%$/ })).toBeChecked();
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(useDefaults()).toHaveAttribute('aria-disabled', 'true');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('describes each field, with its guidance and sources beside it', async () => {
    await renderForm();

    expect(correlation()).toHaveAccessibleDescription(/How much your items tend to overrun together/);
    expect(divisor()).toHaveAccessibleDescription(/How much you trust your optimistic and pessimistic numbers/);
    expect(correlation()).not.toHaveAccessibleDescription(/common rule of thumb/);
    expect(screen.getByRole('heading', { level: 3, name: 'How to choose for Spread divisor' })).toBeInTheDocument();
    for (const link of [/^Christian Smart/, /^Original of Christian Smart/]) {
      expect(screen.getByRole('link', { name: link })).toHaveAttribute('target', '_blank');
    }
  });

  it('stores typed numbers with a comma or a point, with the version they were edited from', async () => {
    const { onSave, onDirtyChange } = await renderForm();

    await retype(correlation(), '0,4');
    await retype(divisor(), '2.6');
    await userEvent.click(screen.getByRole('radio', { name: /^95\s%$/ }));
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(save());

    expect(await screen.findByText('Estimation settings saved')).toBeInTheDocument();
    expect(onSave).toHaveBeenCalledExactlyOnceWith({ correlation: 0.4, spreadDivisor: 2.6, rangeConfidence: 95, version: 'v1' });
    expect(correlation()).toHaveValue('0.4');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    // The next save sends the version of the first
    await userEvent.click(screen.getByRole('radio', { name: /^50\s%$/ }));
    await userEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ rangeConfidence: 50, version: 'v2' })));
  });

  it.each(['', '1.01', '-1', '0.255', '20 %', '0,2,5'])('refuses the correlation "%s"', async (text) => {
    const { onSave } = await renderForm();

    await retype(correlation(), text);
    await userEvent.click(save());

    expect(await screen.findByText(correlationMessage)).toBeInTheDocument();
    expect(correlation()).toHaveValue(text);
    expect(onSave).not.toHaveBeenCalled();
  });

  it.each(['', '0.9', '6.1', '2.65'])('refuses the spread divisor "%s"', async (text) => {
    const { onSave } = await renderForm();

    await retype(divisor(), text);
    await userEvent.click(save());

    expect(await screen.findByText(spreadDivisorMessage)).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('fills in the defaults without storing them', async () => {
    const { onSave } = await renderForm({ correlation: 0.5, spreadDivisor: 2, rangeConfidence: 95, version: 'v1' });

    await userEvent.click(useDefaults());

    expect(correlation()).toHaveValue('0.2');
    expect(divisor()).toHaveValue('6');
    expect(screen.getByRole('radio', { name: /^80\s%$/ })).toBeChecked();
    expect(onSave).not.toHaveBeenCalled();
    expect(save()).not.toHaveAttribute('aria-disabled', 'true');
  });

  it('keeps typed values when someone else changed the settings, until the latest ones are loaded', async () => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(409, { code: 'EstimationSettingsChanged' }));

    await retype(correlation(), '0.4');
    await userEvent.click(save());

    expect(await screen.findByText(/Someone changed these settings after you opened them/)).toBeInTheDocument();
    expect(correlation()).toHaveValue('0.4');

    await userEvent.click(screen.getByRole('button', { name: 'Load latest version' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(correlation()).toHaveValue('0.3'));
    expect(screen.queryByText(/Someone changed these settings/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: /^90\s%$/ }));
    await userEvent.click(save());
    await waitFor(() => expect(onSave).toHaveBeenLastCalledWith({ correlation: 0.3, spreadDivisor: 3.3, rangeConfidence: 90, version: 'v9' }));
  });

  it('shows a refusal of the server at its field', async () => {
    const { onSave } = await renderForm();
    onSave.mockRejectedValueOnce(new ApiError(400, { errors: { SpreadDivisor: ['The server says no.'] } }));

    await retype(divisor(), '3');
    await userEvent.click(save());

    expect(await screen.findByText('The server says no.')).toBeInTheDocument();
    expect(divisor()).toHaveAccessibleDescription(/The server says no\./);
  });
});
