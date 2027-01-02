import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn } from 'storybook/test';
import { changeTick, choosePreset, firstChoice } from '../export/exportChoice';
import { exportGroups, exportGroupsWithVariants, exportParts } from '../export/exportParts';
import { ExportParts } from './ExportParts';

const developer = choosePreset(firstChoice, 'developer');

const meta = {
  title: 'Projects/Export/ExportParts',
  component: ExportParts,
  args: { groups: exportGroups, choice: firstChoice, emptyParts: new Set(), onPresetChange: fn(), onTickChange: fn() },
  render: function Render({ choice: initial, onPresetChange, onTickChange, ...args }) {
    const [choice, setChoice] = useState(initial);
    return (
      <ExportParts
        {...args}
        choice={choice}
        onPresetChange={(preset) => {
          setChoice(choosePreset(choice, preset));
          onPresetChange(preset);
        }}
        onTickChange={(id, isTicked) => {
          setChoice(changeTick(choice, id, isTicked));
          onTickChange(id, isTicked);
        }}
      />
    );
  },
} satisfies Meta<typeof ExportParts>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Details of parts that are not ticked cannot be ticked */
export const Client: Story = {};
export const Developer: Story = { args: { choice: developer } };
export const Custom: Story = { args: { choice: changeTick(developer, 'work-item-details', false) } };
export const EmptyParts: Story = { args: { choice: developer, emptyParts: new Set(['if-risks-happen', 'widest-estimates', 'boundary-details', 'documents']) } };
export const EverythingEmpty: Story = { args: { emptyParts: new Set(exportParts.map(({ id }) => id)) } };

/** Only a project with a variant has the detail "Modules not included" */
export const WithVariants: Story = {
  args: { groups: exportGroupsWithVariants, choice: { preset: 'client', ticks: new Set(['final-numbers', 'boundaries', 'left-out-modules']) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox', { name: 'Modules not included' })).toHaveAccessibleDescription(/^Detail of Boundaries\. Adds the modules/);
  },
};
export const WithVariantsNothingLeftOut: Story = { args: { ...WithVariants.args, emptyParts: new Set(['left-out-modules']) } };
export const WithVariantsWithoutBoundaries: Story = { args: { groups: exportGroupsWithVariants, choice: { preset: 'custom', ticks: new Set(['final-numbers']) } } };

export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('radio', { name: 'Client' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect(canvas.getByRole('radio', { name: 'Developer' })).toBeChecked();
    await userEvent.tab();
    await userEvent.keyboard(' ');
    await expect(canvas.getByRole('checkbox', { name: 'Final number' })).not.toBeChecked();
    await expect(canvas.getByRole('radio', { name: 'Custom' })).toBeChecked();
  },
};

export const PhoneWidth: Story = {
  args: { choice: developer },
  globals: { viewport: { value: 'mobile1', isRotated: false } },
};
