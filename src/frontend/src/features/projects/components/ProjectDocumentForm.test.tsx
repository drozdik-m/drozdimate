import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createRootRoute } from '@tanstack/react-router';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { renderWithRouter } from '@/test/renderWithRouter';
import { ProjectDocumentForm, type ProjectDocumentFormProps, type ProjectDocumentTexts } from './ProjectDocumentForm';

// The renderer loads lazily; loading it once up front keeps the tests inside findBy's timeout on a busy machine
beforeAll(async () => {
  await import('@/components/ui/MarkdownView/MarkdownRenderer');
});

const stored: ProjectDocumentTexts = {
  name: 'Requirements',
  shortDescription: 'Agreed.',
  origin: 'e-mail',
  content: 'The portal.',
  version: 'v1',
};

async function renderForm(props: Partial<ProjectDocumentFormProps> = {}) {
  const handlers = {
    onSave: vi.fn<ProjectDocumentFormProps['onSave']>(async (values) => ({ ...values, version: 'v2' })),
    onLoadLatest: vi.fn(async () => ({ ...stored, content: 'Written by someone else.', version: 'v9' })),
    onClose: vi.fn(),
    onDirtyChange: vi.fn(),
  };
  const all = { document: stored, otherNames: ['Glossary'], ...handlers, ...props };
  renderWithRouter(createRootRoute({ staticData: { breadcrumb: 'none' }, component: () => <ProjectDocumentForm {...all} /> }));
  await screen.findByRole('textbox', { name: 'Name' });
  return { user: userEvent.setup(), ...handlers };
}

const field = (name: string) => screen.getByRole('textbox', { name });
const save = () => screen.getByRole('button', { name: 'Save' });
const close = () => screen.getByRole('button', { name: 'Close' });

describe('ProjectDocumentForm', () => {
  it('starts with the stored texts, focus in the name and nothing to save', async () => {
    const { onDirtyChange } = await renderForm();

    expect(field('Name')).toHaveValue('Requirements');
    expect(field('Name')).toHaveFocus();
    expect(field('Short description')).toHaveValue('Agreed.');
    expect(field('Origin')).toHaveValue('e-mail');
    expect(field('Content')).toHaveValue('The portal.');
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('stores all four texts with the version, stays open and keeps focus', async () => {
    const { user, onSave, onDirtyChange } = await renderForm();
    await user.type(field('Name'), ' v2 ');
    await user.type(field('Content'), '{Enter}');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);

    await user.click(save());

    expect(onSave).toHaveBeenCalledExactlyOnceWith(
      { name: 'Requirements v2', shortDescription: 'Agreed.', origin: 'e-mail', content: 'The portal.\n' },
      'v1',
    );
    await waitFor(() => expect(save()).toHaveAttribute('aria-disabled', 'true'));
    expect(save()).toHaveFocus();
    expect(field('Name')).toHaveValue('Requirements v2');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    await user.type(field('Content'), 'More');
    await user.click(save());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'The portal.\nMore' }), 'v2');
  });

  it('keeps what is typed while a save runs', async () => {
    let finish: () => void = () => {};
    const onSave = vi.fn<ProjectDocumentFormProps['onSave']>(
      (values) => new Promise((resolve) => (finish = () => resolve({ ...values, version: 'v2' }))),
    );
    const { user } = await renderForm({ onSave });
    await user.type(field('Content'), ' One.');
    await user.click(save());
    await user.type(field('Content'), ' Two.');

    await act(async () => finish());

    await waitFor(() => expect(save()).toBeEnabled());
    expect(field('Content')).toHaveValue('The portal. One. Two.');
    await user.click(save());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'The portal. One. Two.' }), 'v2');
  });

  it('adds with only a name and without a version', async () => {
    const { user, onSave } = await renderForm({ document: undefined });

    await user.type(field('Name'), 'Client brief');
    await user.click(save());

    expect(onSave).toHaveBeenCalledExactlyOnceWith({ name: 'Client brief', shortDescription: '', origin: '', content: '' }, undefined);
  });

  it('refuses an empty and a taken name and leads to the field', async () => {
    const { user, onSave } = await renderForm({ document: undefined });
    await user.click(field('Content'));

    await user.click(save());
    expect(await screen.findByText('A document name cannot be empty.')).toBeInTheDocument();
    expect(field('Name')).toHaveFocus();

    await user.type(field('Name'), ' GLOSSARY');
    expect(await screen.findByText('Another document of this project already has this name.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps a text above its limit and leads to its field, also from the preview', async () => {
    const text = 'd'.repeat(1_001);
    const { user, onSave } = await renderForm({ document: { ...stored, shortDescription: text } });
    await user.type(field('Name'), ' v2');
    const tabs = screen.getByRole('tablist', { name: 'Short description view' });
    await user.click(within(tabs).getByRole('tab', { name: 'Preview' }));

    await user.click(save());

    expect(await screen.findByText('A short description cannot be longer than 1,000 characters.')).toBeInTheDocument();
    expect(field('Short description')).toHaveValue(text);
    expect(field('Short description')).toHaveFocus();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('previews what is typed', async () => {
    const { user } = await renderForm();
    await user.type(field('Content'), ' **All** of it.');

    await user.click(within(screen.getByRole('tablist', { name: 'Content view' })).getByRole('tab', { name: 'Preview' }));

    expect((await screen.findByText('All')).tagName).toBe('STRONG');
  });

  it('shows a name the server refused at the field and leads to it', async () => {
    const taken = new ApiError(400, { code: 'ProjectDocumentNameTaken', errors: { Name: ['Another document has this name.'] } });
    const { user } = await renderForm({ onSave: vi.fn(() => Promise.reject(taken)) });
    await user.type(field('Name'), ' v2');

    await user.click(save());

    expect(await screen.findByText('Another document has this name.')).toBeInTheDocument();
    expect(field('Name')).toHaveFocus();
    expect(field('Name')).toHaveValue('Requirements v2');
  });

  it('keeps the texts when a save fails and stores them on another try', async () => {
    const onSave = vi.fn<ProjectDocumentFormProps['onSave']>(async (values) => ({ ...values, version: 'v2' }));
    onSave.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    const { user } = await renderForm({ onSave });
    await user.type(field('Content'), ' More.');

    await user.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent('The server could not be reached. Your changes are still here; try again.');
    expect(field('Content')).toHaveValue('The portal. More.');

    await user.click(save());
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('loads the latest version only after a confirmation', async () => {
    const onSave = vi.fn<ProjectDocumentFormProps['onSave']>(async (values) => ({ ...values, version: 'v10' }));
    onSave.mockRejectedValueOnce(new ApiError(409, { code: 'ProjectDocumentChanged' }));
    const { user } = await renderForm({ onSave });
    await user.type(field('Content'), ' Mine.');
    await user.click(save());

    const load = await screen.findByRole('button', { name: 'Load latest version' });
    expect(field('Content')).toHaveValue('The portal. Mine.');
    await user.click(load);
    const dialog = await screen.findByRole('alertdialog', { name: 'Load the latest version?' });
    await user.click(within(dialog).getByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Content' })).toHaveValue('Written by someone else.'));
    await user.type(field('Content'), ' Mine.');
    await user.click(save());
    expect(onSave).toHaveBeenLastCalledWith(expect.objectContaining({ content: 'Written by someone else. Mine.' }), 'v9');
  });

  it('closes at once without changes', async () => {
    const { user, onClose } = await renderForm();

    await user.click(close());

    expect(onClose).toHaveBeenCalledOnce();
  });

  it('asks before closing with unsaved changes', async () => {
    const { user, onClose } = await renderForm();
    await user.type(field('Content'), ' More.');

    await user.click(close());
    await user.click(await screen.findByRole('button', { name: 'Stay' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    expect(onClose).not.toHaveBeenCalled();
    expect(field('Content')).toHaveValue('The portal. More.');

    await user.click(close());
    await user.click(await screen.findByRole('button', { name: 'Leave without saving' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('offers to save the texts of a deleted document as a new one or to discard them', async () => {
    const { user, onSave, onClose, onDirtyChange } = await renderForm({ deletedElsewhere: true });
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    expect(screen.getByRole('alert')).toHaveTextContent('Someone deleted this document. Your texts are still in the form.');
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save as new document' }));
    expect(onSave).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ name: 'Requirements', content: 'The portal.' }), undefined);

    await user.click(screen.getByRole('button', { name: 'Discard' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('cannot be saved again once the project is gone', async () => {
    const { user } = await renderForm({ onSave: vi.fn(() => Promise.reject(new ApiError(404))) });
    await user.type(field('Content'), ' More.');

    await user.click(save());

    expect(await screen.findByRole('alert')).toHaveTextContent('This project no longer exists');
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(field('Content')).toHaveValue('The portal. More.');
  });
});
