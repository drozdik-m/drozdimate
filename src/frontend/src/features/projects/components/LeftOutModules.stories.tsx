import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, screen, waitFor } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { testProject } from '@/test/testProject';
import { BoundaryDemo } from './BoundaryDemo';
import { LeftOutModules } from './LeftOutModules';
import { rowModuleOf } from './moduleDemoData';
import { choicesOf, demoModuleItems, thirtyModuleItems } from './variantDemoData';
import { VariantSwitch } from './VariantSwitch';

const { modules, variants } = testProject;
const leftOutBy = (moduleIds: readonly string[]) => modules.filter(({ id }) => !moduleIds.includes(id));

const meta = {
  title: 'Projects/Variants/LeftOutModules',
  component: LeftOutModules,
  decorators: [withRouter],
  args: { projectId: 'demo', variantName: variants[0].name, modules: leftOutBy(variants[0].moduleIds) },
} satisfies Meta<typeof LeftOutModules>;

export default meta;
type Story = StoryObj<typeof meta>;

// The documents of the demo are others, so its rows show no source
const boundaries = testProject.boundaries.map((boundary) => ({ ...boundary, sourceDocumentId: null }));
const options = modules.map(({ id, text, color }) => ({ id, name: text, color }));
const rowModules = Object.fromEntries(
  boundaries.flatMap(({ id, moduleId }) => {
    const module = rowModuleOf(options, moduleId);
    return module ? [[id, module]] : [];
  }),
);

/** The list in its place on the page Boundaries, which follows the switch */
function BoundariesPage({ width, touch }: { width?: 'phone'; touch?: boolean }) {
  const [chosenId, setChosenId] = useState<string | null>(variants[0].id);
  const variant = variants.find(({ id }) => id === chosenId);
  const leftOut = variant ? leftOutBy(variant.moduleIds) : [];
  const leftOutIds = new Set<string | null>(leftOut.map(({ id }) => id));

  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)', maxInlineSize: width && '20.5rem' }}>
      <VariantSwitch
        choices={{
          state: 'loaded',
          ...choicesOf(variants, modules),
          chosenId,
          moduleNames: modules.filter(({ id }) => variant?.moduleIds.includes(id)).map(({ text }) => text),
        }}
        onChoose={setChosenId}
        effect="The modules it leaves out are listed below the exclusions."
      />
      <BoundaryDemo
        boundaries={boundaries}
        modules={rowModules}
        outside={boundaries.filter(({ moduleId }) => leftOutIds.has(moduleId)).map(({ id }) => id)}
        variantName={variant?.name}
        width={width}
        touch={touch}
      />
      {variant && leftOut.length > 0 && <LeftOutModules projectId="demo" variantName={variant.name} modules={leftOut} />}
    </div>
  );
}

/** Choose another variant to see both the list and the rows above follow. With "All work" or "Complete portal" there is no list */
export const OnThePage: Story = {
  render: () => <BoundariesPage />,
  play: async ({ canvas, userEvent }) => {
    const list = canvas.getByRole('region', { name: 'Not in Basic portal' });
    await expect(list.querySelectorAll('li')).toHaveLength(7);
    await expect(list.querySelector('button, input, textarea')).toBeNull();

    const choose = async (name: string) => {
      await userEvent.click(canvas.getByRole('combobox', { name: 'Variant' }));
      await userEvent.click(await screen.findByRole('option', { name }));
      await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    };
    await choose('All work');
    await expect(canvas.queryByRole('region', { name: /^Not in/ })).not.toBeInTheDocument();
    await expect(canvas.queryByText(/Not in/)).not.toBeInTheDocument();
    await choose('Basic portal');
    await expect(canvas.getByRole('region', { name: 'Not in Basic portal' })).toBeVisible();
  },
};
export const OnThePagePhone: Story = { render: () => <BoundariesPage width="phone" touch /> };

export const SevenModules: Story = {};
export const OneWithoutDescription: Story = { args: { variantName: 'Standard portal', modules: [demoModuleItems[2]] } };
export const LongTexts: Story = {
  args: {
    variantName: 'Portal for households, companies and their accountants, 2027',
    modules: [
      { ...demoModuleItems[0], text: 'x'.repeat(60), description: 'Taking, uploading and storing a photo of the meter. '.repeat(20).slice(0, 1000) },
      { ...demoModuleItems[1], description: 'First line\nSecond line' },
    ],
  },
};
export const Thirty: Story = { args: { modules: thirtyModuleItems } };
export const PhoneWidth: Story = { args: LongTexts.args, globals: { viewport: { value: 'mobile1', isRotated: false } } };
