import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor, within } from 'storybook/test';
import { SortableList } from '@/components/ui/SortableList';
import { ApiError } from '@/lib/api/errors';
import type { ProjectArea } from '../api';
import { areaDescriptionMaxLength, areaNameMaxLength } from '../limits';
import { ProjectAreaRow, type ProjectAreaRowProps } from './ProjectAreaRow';

const design: ProjectArea = {
  id: 'design',
  name: 'Design',
  description: 'Solution architecture, technical design, user interface and user experience design.',
  targetWorkloadShare: 10,
  position: 2,
  version: 'v1',
};

type DemoProps = Omit<ProjectAreaRowProps, 'handle'>;

// A row needs a list around it for its handle, as on the page
function Demo(props: DemoProps) {
  const id = props.area?.id ?? props.draft?.id ?? 'row';
  return (
    <SortableList.Root items={[{ id }]} label="Areas" getItemLabel={() => props.area?.name ?? 'new area'} onMove={() => {}}>
      {(item, index) => (
        <SortableList.Item key={item.id} id={item.id} index={index} disabled={!props.area}>
          <ProjectAreaRow {...props} handle={<SortableList.Handle />} />
        </SortableList.Item>
      )}
    </SortableList.Root>
  );
}

const meta = {
  title: 'Projects/ProjectAreaRow',
  component: Demo,
  args: {
    area: design,
    otherNames: ['Analysis', 'Implementation'],
    onSave: fn(async (values) => ({ ...design, ...values, version: 'v2' })),
    workItemCount: 0,
    onDelete: fn(async () => {}),
    onDiscard: fn(),
    onDirtyChange: fn(),
    onShareChange: fn(),
    onLoadLatest: fn(async () => ({ ...design, name: 'Design and UX', version: 'v3' })),
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

const body = (element: HTMLElement) => within(element.ownerDocument.body);

export const Saved: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('button', { name: 'Save Design' })).toHaveAttribute('aria-disabled', 'true');
    await expect(canvas.queryByText('Unsaved changes')).not.toBeInTheDocument();
  },
};

export const Changed: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name of Design' }), ' and UX');
    await expect(canvas.getByText('Unsaved changes')).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Save Design' })).toBeEnabled();
  },
};

export const Saving: Story = {
  args: { onSave: fn(() => new Promise<never>(() => {})) },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name of Design' }), ' and UX');
    await userEvent.click(canvas.getByRole('button', { name: 'Save Design' }));
    await expect(canvas.getByRole('button', { name: 'Save Design' })).toHaveAttribute('aria-busy', 'true');
  },
};

export const FieldErrors: Story = {
  args: {
    onSave: fn(async () => {
      throw new ApiError(400, {
        code: 'InvalidObject',
        errors: {
          Name: ['An area name cannot be longer than 100 characters.'],
          TargetWorkloadShare: ['An area share must be a whole number from 0 to 100.'],
        },
      });
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name of Design' }), ' and UX');
    await userEvent.click(canvas.getByRole('button', { name: 'Save Design' }));
    await expect(await canvas.findByText('An area name cannot be longer than 100 characters.')).toBeVisible();
    await expect(canvas.getByRole('textbox', { name: 'Name of Design' })).toHaveAttribute('aria-invalid', 'true');
  },
};

export const NameTaken: Story = {
  play: async ({ canvas, userEvent }) => {
    const name = canvas.getByRole('textbox', { name: 'Name of Design' });
    await userEvent.clear(name);
    await userEvent.type(name, 'analysis');
    await userEvent.tab();
    await expect(await canvas.findByText('Another area of this project already has this name.')).toBeVisible();
  },
};

export const ConflictWithLoadLatest: Story = {
  args: {
    onSave: fn(async () => {
      throw new ApiError(409, { code: 'ProjectAreaChanged' });
    }),
  },
  play: async ({ args, canvas, canvasElement, userEvent }) => {
    await userEvent.type(canvas.getByRole('textbox', { name: 'Name of Design' }), ' and UX');
    await userEvent.click(canvas.getByRole('button', { name: 'Save Design' }));
    await userEvent.click(await canvas.findByRole('button', { name: 'Load latest version' }));

    const dialog = await body(canvasElement).findByRole('alertdialog', { name: 'Load the latest version?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Load latest version' }));

    await waitFor(() => expect(canvas.getByRole('textbox', { name: /^Name of Design/ })).toHaveValue('Design and UX'));
    await expect(args.onLoadLatest).toHaveBeenCalledTimes(1);
  },
};

export const Draft: Story = {
  args: { area: undefined, draft: { id: 'draft-1', values: { name: '', description: '', targetWorkloadShare: '0' } }, autoFocusName: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('textbox', { name: 'Name of new area' })).toHaveFocus();
    await expect(canvas.getByRole('button', { name: 'Discard new area' })).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Move new area' })).toHaveAttribute('aria-disabled', 'true');
    await expect(canvas.getByText('Unsaved changes')).toBeVisible();
  },
};

export const DeletedBySomeoneElse: Story = {
  args: {
    area: undefined,
    draft: { id: 'design', values: { name: 'Design and UX', description: design.description, targetWorkloadShare: '15' }, deletedElsewhere: true },
  },
};

export const MaximumLengthText: Story = {
  args: {
    area: {
      ...design,
      name: `Integration ${'n'.repeat(areaNameMaxLength - 12)}`,
      description: `${'A long description that wraps inside its field. '.repeat(20)}`.slice(0, areaDescriptionMaxLength),
    },
  },
};

export const NarrowContainer: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};

// User Story 4, scenario 3: the longest values on a phone stay inside the row, and every control can be reached
export const MobileMaximumLength: Story = {
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  args: {
    area: {
      ...design,
      name: 'n'.repeat(areaNameMaxLength),
      description: 'd'.repeat(areaDescriptionMaxLength),
    },
  },
  play: async ({ canvas, canvasElement }) => {
    const row = canvasElement.querySelector('form');
    await expect(row).not.toBeNull();
    await expect(row?.scrollWidth).toBeLessThanOrEqual(row?.clientWidth ?? 0);
    await expect(canvasElement.ownerDocument.documentElement.scrollWidth).toBeLessThanOrEqual(
      canvasElement.ownerDocument.documentElement.clientWidth,
    );

    const name = 'n'.repeat(areaNameMaxLength);
    const controls = [
      canvas.getByRole('button', { name: `Move ${name}` }),
      canvas.getByRole('textbox', { name: `Name of ${name}` }),
      canvas.getByRole('textbox', { name: `Share (%) of ${name}` }),
      canvas.getByRole('textbox', { name: `Description of ${name}` }),
      canvas.getByRole('button', { name: `Save ${name}` }),
      canvas.getByRole('button', { name: `Delete ${name}` }),
    ];
    const bounds = row?.getBoundingClientRect();
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(bounds?.left ?? 0);
      await expect(box.right).toBeLessThanOrEqual(bounds?.right ?? 0);
    }
  },
};
