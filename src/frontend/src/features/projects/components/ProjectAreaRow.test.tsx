import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SortableList } from '@/components/ui/SortableList';
import { ApiError } from '@/lib/api/errors';
import type { ProjectArea } from '../api';
import { ProjectAreaRow, type ProjectAreaRowProps } from './ProjectAreaRow';

const design: ProjectArea = {
  id: 'design',
  name: 'Design',
  description: 'Architecture and user interface.',
  targetWorkloadShare: 10,
  position: 2,
  version: 'v1',
};

function Row(props: Partial<ProjectAreaRowProps>) {
  const all: ProjectAreaRowProps = {
    area: design,
    otherNames: ['Analysis'],
    onSave: vi.fn(async (values) => ({ ...design, ...values, version: 'v2' })),
    workItemCount: 0,
    onDelete: vi.fn(async () => {}),
    onDiscard: vi.fn(),
    onDirtyChange: vi.fn(),
    onShareChange: vi.fn(),
    onLoadLatest: vi.fn(async () => design),
    handle: null,
    ...props,
  };
  return (
    <SortableList.Root items={[{ id: 'row' }]} label="Areas" getItemLabel={() => 'row'} onMove={() => {}}>
      {(item, index) => (
        <SortableList.Item key={item.id} id={item.id} index={index}>
          <ProjectAreaRow {...all} handle={<SortableList.Handle />} />
        </SortableList.Item>
      )}
    </SortableList.Root>
  );
}

const nameBox = () => screen.getByRole('textbox', { name: /^Name of / });
const descriptionBox = () => screen.getByRole('textbox', { name: /^Description of / });
const shareBox = () => screen.getByRole('textbox', { name: /^Share/ });

describe('ProjectAreaRow', () => {
  it('names its fields and actions after the area', () => {
    render(<Row />);

    expect(screen.getByRole('textbox', { name: 'Name of Design' })).toHaveValue('Design');
    expect(screen.getByRole('textbox', { name: 'Description of Design' })).toHaveValue('Architecture and user interface.');
    expect(screen.getByRole('textbox', { name: 'Share (%) of Design' })).toHaveValue('10');
    expect(screen.getByRole('button', { name: 'Save Design' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete Design' })).toBeInTheDocument();
  });

  it('keeps Save disabled until a value changes, and reports the change', async () => {
    const user = userEvent.setup();
    const onDirtyChange = vi.fn();
    render(<Row onDirtyChange={onDirtyChange} />);
    const save = screen.getByRole('button', { name: 'Save Design' });
    expect(save).toHaveAttribute('aria-disabled', 'true');
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    await user.type(nameBox(), ' and UX');

    expect(save).toBeEnabled();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
  });

  it('saves the trimmed values with the version, resets to the response and keeps focus on Save', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => ({ ...design, name: 'Design and UX', targetWorkloadShare: 15, version: 'v2' }));
    render(<Row onSave={onSave} />);

    await user.type(nameBox(), ' and UX ');
    await user.clear(shareBox());
    await user.type(shareBox(), '15');
    const save = screen.getByRole('button', { name: 'Save Design' });
    await user.click(save);

    expect(onSave).toHaveBeenCalledExactlyOnceWith(
      { name: 'Design and UX', description: 'Architecture and user interface.', targetWorkloadShare: 15 },
      'v1',
    );
    const saved = await screen.findByRole('button', { name: 'Save Design and UX' });
    await waitFor(() => expect(saved).toHaveAttribute('aria-disabled', 'true'));
    expect(saved).toHaveFocus();
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
  });

  it('saves with Enter in the name field', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => design);
    render(<Row onSave={onSave} />);

    await user.type(nameBox(), 's{Enter}');

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
  });

  it('adds a line with Enter in the description instead of saving', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => design);
    render(<Row onSave={onSave} />);

    await user.type(descriptionBox(), '{Enter}More');

    expect(descriptionBox()).toHaveValue('Architecture and user interface.\nMore');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('puts server messages on their fields and links them to the inputs', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => {
      throw new ApiError(400, {
        code: 'ProjectAreaNameTaken',
        errors: { Name: ['Another area of this project is already called "Delivery".'], TargetWorkloadShare: ['An area share must be a whole number from 0 to 100.'] },
      });
    });
    render(<Row onSave={onSave} />);

    await user.type(nameBox(), 'x');
    await user.click(screen.getByRole('button', { name: 'Save Design' }));

    await waitFor(() => expect(nameBox()).toHaveAttribute('aria-invalid', 'true'));
    expect(nameBox()).toHaveAccessibleDescription('Another area of this project is already called "Delivery".');
    expect(shareBox()).toHaveAttribute('aria-invalid', 'true');
    expect(shareBox()).toHaveAccessibleDescription('An area share must be a whole number from 0 to 100.');
    expect(nameBox()).toHaveValue('Designx');
  });

  it('shows a conflict in the row and keeps the typed values', async () => {
    const user = userEvent.setup();
    render(<Row onSave={vi.fn(async () => Promise.reject(new ApiError(409, { code: 'ProjectAreaChanged' })))} />);

    await user.type(nameBox(), ' and UX');
    await user.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Someone changed this area after you opened it');
    expect(screen.getByRole('button', { name: 'Load latest version' })).toBeInTheDocument();
    expect(nameBox()).toHaveValue('Design and UX');
  });

  it('takes a newer version from a refetch while unchanged, but never over typed values', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<Row />);

    rerender(<Row area={{ ...design, name: 'Design (UX)', version: 'v2' }} />);
    await waitFor(() => expect(nameBox()).toHaveValue('Design (UX)'));

    await user.type(nameBox(), '!');
    rerender(<Row area={{ ...design, name: 'Design again', version: 'v3' }} />);

    expect(nameBox()).toHaveValue('Design (UX)!');
  });

  it('shows Discard for a draft, enables Save and reports it as unsaved', async () => {
    const user = userEvent.setup();
    const onDiscard = vi.fn();
    const onDirtyChange = vi.fn();
    render(
      <Row
        area={undefined}
        draft={{ id: 'draft-1', values: { name: '', description: '', targetWorkloadShare: '100' } }}
        onDiscard={onDiscard}
        onDirtyChange={onDirtyChange}
      />,
    );

    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save new area' })).toBeEnabled();
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    await user.click(screen.getByRole('button', { name: 'Discard new area' }));

    expect(onDiscard).toHaveBeenCalledTimes(1);
  });

  it('saves a draft without a version', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => ({ ...design, id: 'new', name: 'Testing', version: 'v1' }));
    render(<Row area={undefined} draft={{ id: 'draft-1', values: { name: '', description: '', targetWorkloadShare: '0' } }} onSave={onSave} />);

    await user.type(nameBox(), 'Testing{Enter}');

    await waitFor(() => expect(onSave).toHaveBeenCalledExactlyOnceWith({ name: 'Testing', description: '', targetWorkloadShare: 0 }, undefined));
  });

  it.each(['2,5', '1,000', '20.0'])('refuses the share "%s" and keeps it in the field', async (text) => {
    const user = userEvent.setup();
    const onSave = vi.fn(async () => design);
    const onShareChange = vi.fn();
    render(<Row onSave={onSave} onShareChange={onShareChange} />);

    await user.clear(shareBox());
    await user.type(shareBox(), text);
    await user.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText('An area share must be a whole number from 0 to 100.')).toBeInTheDocument();
    expect(shareBox()).toHaveValue(text);
    expect(onSave).not.toHaveBeenCalled();
    expect(onShareChange).toHaveBeenLastCalledWith(null);
  });

  it('takes "10 " for the stored 10', async () => {
    const user = userEvent.setup();
    const onDirtyChange = vi.fn();
    const onShareChange = vi.fn();
    render(<Row onDirtyChange={onDirtyChange} onShareChange={onShareChange} />);

    await user.type(shareBox(), ' ');

    expect(screen.getByRole('button', { name: 'Save Design' })).toHaveAttribute('aria-disabled', 'true');
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
    expect(onShareChange).toHaveBeenLastCalledWith(10);
  });

  it('refuses an empty share instead of saving 0', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    render(<Row onSave={onSave} />);

    await user.clear(shareBox());
    await user.click(screen.getByRole('button', { name: 'Save Design' }));

    expect(await screen.findByText('Enter a share from 0 to 100.')).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('notes an area deleted by someone else', () => {
    render(
      <Row
        area={undefined}
        draft={{ id: 'design', values: { name: 'Design', description: '', targetWorkloadShare: '10' }, deletedElsewhere: true }}
      />,
    );

    expect(screen.getByText(/This area was deleted by someone else/)).toBeInTheDocument();
  });
});
