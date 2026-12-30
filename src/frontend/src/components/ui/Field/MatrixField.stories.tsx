import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, waitFor, within } from 'storybook/test';
import { InfoTrigger, Popover } from '../Popover';
import { MatrixField, type MatrixFieldProps, type MatrixValue } from './MatrixField';
import styles from './MatrixField.stories.module.scss';
import { MatrixTable, type MatrixAxis, type MatrixCell } from './MatrixTable';

type Chance = 'often' | 'sometimes' | 'seldom' | 'never';
type Damage = 'small' | 'noticeable' | 'large' | 'huge';

interface DemoProps extends Omit<MatrixFieldProps<Chance, Damage>, 'onValueChange'> {
  width?: 'phone' | 'panel' | 'desktop';
}

// The stories own the value, as a queue of changes does
function Demo({ value: initial, width = 'desktop', ...args }: DemoProps) {
  const [value, setValue] = useState<MatrixValue<Chance, Damage> | null>(initial);
  return (
    <div className={styles[width]}>
      <MatrixField {...args} value={value} onValueChange={setValue} />
    </div>
  );
}

const rows: MatrixAxis<Chance> = {
  title: 'Likelihood',
  description: 'during this project',
  headings: [
    { value: 'often', name: 'Likely', detail: '70 %', explanation: 'We would be surprised if it did not happen.' },
    { value: 'sometimes', name: 'Possible', detail: '40 %', explanation: 'Almost as likely as not.' },
    { value: 'seldom', name: 'Unlikely', detail: '20 %', explanation: 'One in five projects like this one.' },
    { value: 'never', name: 'Rare', detail: '5 %', explanation: 'It has happened somewhere, but we do not expect it.' },
  ],
};

const columns: MatrixAxis<Damage> = {
  title: 'Impact',
  description: 'extra effort if it happens',
  headings: [
    { value: 'small', name: 'Minor', detail: '1 %', explanation: 'Lost in the noise. Nobody would change the plan.' },
    { value: 'noticeable', name: 'Moderate', detail: '3 %', explanation: 'Noticeable. Some work has to be moved.' },
    { value: 'large', name: 'Major', detail: '10 %', explanation: 'The plan or the budget has to be agreed again.' },
    { value: 'huge', name: 'Severe', detail: '25 %', explanation: 'The project itself is in question.' },
  ],
};

const low: MatrixCell = { tone: 'low', label: 'Low' };
const medium: MatrixCell = { tone: 'medium', label: 'Medium' };
const high: MatrixCell = { tone: 'high', label: 'High' };
const cells: Record<Chance, Record<Damage, MatrixCell>> = {
  often: { small: low, noticeable: medium, large: high, huge: high },
  sometimes: { small: low, noticeable: medium, large: high, huge: high },
  seldom: { small: low, noticeable: low, large: medium, huge: high },
  never: { small: low, noticeable: low, large: low, huge: medium },
};

const notes = ['about 25 MH', 'about 76 MH', 'about 253 MH', 'about 10,632 MH'];
const withNotes: MatrixAxis<Damage> = { ...columns, headings: columns.headings.map((heading, index) => ({ ...heading, note: notes[index] })) };

const meta = {
  title: 'Components/MatrixField',
  component: Demo,
  args: {
    label: 'Rating',
    rows,
    columns: withNotes,
    cellOf: (row, column) => cells[row][column],
    value: { row: 'sometimes', column: 'large' },
    removeLabel: 'Remove rating',
  },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Nothing is wider than its place, no word is broken, and every cell can be tapped (FR-011) */
const expectReadable: Story['play'] = async ({ canvas, canvasElement }) => {
  const table = canvas.getByRole('table');
  await expect(table.scrollWidth).toBeLessThanOrEqual((table.parentElement as HTMLElement).clientWidth);
  for (const cell of canvasElement.querySelectorAll('[data-cell]')) {
    const { width, height } = cell.getBoundingClientRect();
    await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth);
    // A row is as high as its heading, and the button fills it up to the line of the cell
    const { height: cellHeight } = (cell.parentElement as HTMLElement).getBoundingClientRect();
    await expect(cellHeight - height).toBeLessThanOrEqual(4);
  }
  const context = canvasElement.ownerDocument.createElement('canvas').getContext('2d') as CanvasRenderingContext2D;
  for (const heading of canvas.getAllByRole('columnheader').concat(canvas.getAllByRole('rowheader'))) {
    const { fontSize, fontFamily, paddingInlineStart, paddingInlineEnd } = getComputedStyle(heading);
    context.font = `bold ${fontSize} ${fontFamily}`;
    const room = heading.clientWidth - parseFloat(paddingInlineStart) - parseFloat(paddingInlineEnd);
    for (const word of (heading.innerText ?? '').split(/\s+/)) {
      await expect(context.measureText(word).width, `"${word}" is broken`).toBeLessThanOrEqual(room);
    }
  }
};

export const Phone: Story = { args: { width: 'phone' }, globals: { viewport: { value: 'mobile1', isRotated: false } }, play: expectReadable };

/** The space inside the details of a row on a phone of 360 points */
export const PhonePanel: Story = { args: { width: 'panel' }, globals: { viewport: { value: 'mobile1', isRotated: false } }, play: expectReadable };

export const PhoneExplanation: Story = {
  ...Phone,
  play: async ({ canvas, canvasElement, userEvent }) => {
    const button = canvas.getByRole('button', { name: 'Explain Likelihood' });
    await expect(button.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    await userEvent.click(button);
    const dialog = await within(canvasElement.ownerDocument.body).findByRole('dialog', { name: 'Likelihood explained' });
    await waitFor(() => expect(dialog).toBeVisible());
    await expect(dialog).toHaveTextContent('Possible, 40 %Almost as likely as not.');
  },
};

export const Picked: Story = { play: expectReadable };

export const NothingPicked: Story = { args: { value: null } };

/** Without numbers in MH, because nothing is estimated */
export const WithoutNotes: Story = {
  args: { columns, description: 'The impact is a share of the project’s expected effort. Estimate some work items to see it in MH.' },
};

/** Arrow keys move the focus only. Enter picks */
export const Keyboard: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Possible, Major, about 253 MH: High' })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{End}');
    const target = canvas.getByRole('button', { name: 'Rare, Severe, about 10,632 MH: Medium' });
    await expect(target).toHaveFocus();
    await expect(target).toHaveAttribute('aria-pressed', 'false');
    await userEvent.keyboard('{Enter}');
    await expect(target).toHaveAttribute('aria-pressed', 'true');
  },
};

export const Disabled: Story = { args: { disabled: true } };

const long = 'It has happened in several projects of this kind, and every time somebody said afterwards that it could have been seen much earlier.';

export const LongExplanations: Story = {
  args: {
    rows: { ...rows, headings: rows.headings.map((heading) => ({ ...heading, explanation: long })) },
    columns: { ...withNotes, headings: withNotes.headings.map((heading) => ({ ...heading, explanation: long })) },
  },
  play: expectReadable,
};

export const ForReading: Story = {
  render: ({ width = 'desktop', label, rows: rowAxis, columns: columnAxis, cellOf }) => (
    <div className={styles[width]}>
      <MatrixTable label={label} rows={rowAxis} columns={columnAxis} cellOf={cellOf} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button', { name: /High$/ })).not.toBeInTheDocument();
    await expect(canvas.getAllByRole('cell', { name: 'High' })).toHaveLength(5);
  },
};

/** One icon for a note about the whole matrix. Cells with nothing in them are paler */
export const WithOneInfo: Story = {
  render: ({ width = 'desktop', label, rows: rowAxis, columns: columnAxis, cellOf }) => (
    <div className={styles[width]}>
      <MatrixTable
        label={label}
        rows={rowAxis}
        columns={columnAxis}
        cellOf={(row, column) => ({ ...cellOf(row, column), isPale: column !== 'large' })}
        info={
          <Popover label="About the matrix" trigger={<InfoTrigger label="About the matrix" />}>
            Explains everything.
          </Popover>
        }
      />
    </div>
  ),
};

/** For paper, where nothing can be pressed */
export const WithoutInfo: Story = {
  render: ({ width = 'desktop', label, rows: rowAxis, columns: columnAxis, cellOf }) => (
    <div className={styles[width]}>
      <MatrixTable label={label} rows={rowAxis} columns={columnAxis} cellOf={cellOf} info={null} />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole('button')).not.toBeInTheDocument();
  },
};

export const WithOneInfoOnAPhone: Story = { ...WithOneInfo, args: { width: 'phone' }, globals: { viewport: { value: 'mobile1', isRotated: false } } };
