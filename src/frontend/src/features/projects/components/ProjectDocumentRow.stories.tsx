import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SortableList } from '@/components/ui/SortableList';
import { documentNameMaxLength, documentShortDescriptionMaxLength } from '../limits';
import { ProjectDocumentRow, type ProjectDocumentRowProps } from './ProjectDocumentRow';

// A row needs a list around it for its handle, as on the page
function Demo(props: Omit<ProjectDocumentRowProps, 'handle'>) {
  return (
    <SortableList.Root items={[{ id: 'row' }, { id: 'next' }]} label="Documents" getItemLabel={() => props.name} onMove={() => {}}>
      {(item, index) => (
        <SortableList.Item key={item.id} id={item.id} index={index}>
          {item.id === 'row' ? (
            <ProjectDocumentRow {...props} handle={<SortableList.Handle />} />
          ) : (
            <ProjectDocumentRow {...props} name="Glossary" shortDescription="" outdated={false} handle={<SortableList.Handle />} />
          )}
        </SortableList.Item>
      )}
    </SortableList.Root>
  );
}

const meta = {
  title: 'Projects/ProjectDocumentRow',
  component: Demo,
  args: {
    name: 'Requirements v2',
    shortDescription: 'Agreed with customer care on the workshop in Brno.',
    outdated: false,
    lastChange: { at: '2026-12-27T13:05:00Z', by: 'Jana Example' },
    href: '#document',
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Complete: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Requirements v2' })).toHaveAttribute('href', '#document');
    await expect(await canvas.findByText(/Agreed with customer care/, {}, { timeout: 5000 })).toBeVisible();
  },
};

export const NameOnly: Story = { args: { shortDescription: '' } };

export const Outdated: Story = {
  args: { name: 'Requirements v1', outdated: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByText('Outdated')).toBeVisible();
  },
};

const longName = `Requirements for ${'n'.repeat(documentNameMaxLength - 17)}`;

export const LongName: Story = { args: { name: longName, outdated: true } };

export const FormattedShortDescription: Story = {
  args: {
    shortDescription: 'Agreed with **customer care**. Covers:\n\n- contracts and *invoices*\n- [meter readings](https://example.com/meters)',
  },
};

export const LongShortDescription: Story = {
  args: { shortDescription: 'The whole short description is shown, however long it is. '.repeat(20).slice(0, documentShortDescriptionMaxLength) },
};

/** The first row was picked up with the keyboard */
export const Dragging: Story = {
  play: async ({ canvas, userEvent }) => {
    canvas.getAllByRole('button', { name: /^Move/ })[0]?.focus();
    await userEvent.keyboard(' ');
    await expect(canvas.getAllByRole('listitem')[0]).toHaveAttribute('data-drag-source', 'true');
  },
};

export const Mobile: Story = {
  args: { name: longName, outdated: true, shortDescription: `Unbroken: ${'d'.repeat(200)}` },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
