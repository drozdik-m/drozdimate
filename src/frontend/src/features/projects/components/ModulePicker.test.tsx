import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute } from '@tanstack/react-router';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithRouter } from '@/test/renderWithRouter';
import { ModulePicker, type ModuleOption, type ModulePickerProps, type ModuleTarget } from './ModulePicker';

const modules: ModuleOption[] = [
  { id: 'sign-in', name: 'Sign-in', color: 'violet' },
  { id: 'picture', name: 'Profile picture', color: 'indigo' },
];

async function openPicker({ moduleId = null, from, ...props }: Partial<Omit<ModulePickerProps, 'target'>> & Partial<ModuleTarget> = {}) {
  const calls = { onAssign: vi.fn(), onAdd: vi.fn<(name: string) => Promise<string | undefined>>().mockResolvedValue(undefined) };
  function Harness() {
    const [target, setTarget] = useState<ModuleTarget>();
    return (
      <>
        <button type="button" onClick={(event) => setTarget({ entry: 'Login page', button: event.currentTarget, moduleId, from })}>
          Open
        </button>
        <ModulePicker projectId="p1" modules={modules} {...calls} {...props} target={target} onClose={() => setTarget(undefined)} />
      </>
    );
  }
  renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: Harness }));
  await userEvent.click(await screen.findByRole('button', { name: 'Open' }));
  return { ...calls, popup: within(await screen.findByRole('dialog', { name: 'Module of Login page' })) };
}

const expectClosed = () => waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

describe('ModulePicker', () => {
  it('assigns another module, or none', async () => {
    const { popup, onAssign } = await openPicker({ moduleId: 'sign-in' });
    await userEvent.click(popup.getByRole('option', { name: 'No module' }));

    expect(onAssign.mock.calls).toEqual([[null]]);
    await expectClosed();
  });

  it('closes without a change when the marked module is pressed', async () => {
    const { popup, onAssign } = await openPicker({ moduleId: 'sign-in' });
    await userEvent.click(popup.getByRole('option', { name: 'Sign-in' }));

    await expectClosed();
    expect(onAssign).not.toHaveBeenCalled();
  });

  it('keeps the name of a new module that the server refuses, with the reason', async () => {
    const onAdd = vi.fn().mockResolvedValueOnce('Another module of this project is already called “Ｐayments”.').mockResolvedValue(undefined);
    const { popup } = await openPicker({ onAdd });
    await userEvent.type(popup.getByRole('combobox'), 'Payments{Enter}');
    await userEvent.click(await popup.findByRole('button', { name: 'Add and assign' }));

    expect(await popup.findByRole('alert')).toHaveTextContent('already called');
    expect(popup.getByRole('textbox')).toHaveValue('Payments');

    await userEvent.type(popup.getByRole('textbox'), ' online{Enter}');
    expect(onAdd).toHaveBeenLastCalledWith('Payments online');
    await expectClosed();
  });

  it('explains a followed module instead of offering a choice', async () => {
    const { popup } = await openPicker({ moduleId: 'sign-in', from: { id: 'i1', name: 'Payment gateway' } });

    expect(popup.getByText('Comes from “Payment gateway”. Change it there.')).toBeInTheDocument();
    expect(popup.queryByRole('option')).not.toBeInTheDocument();
  });
});
