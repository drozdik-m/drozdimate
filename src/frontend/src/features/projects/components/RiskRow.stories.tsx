import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { riskImpacts, riskLikelihoods, riskResponses } from '../risks/riskScales';
import type { RowModule } from './ModuleChip';
import { demoRisk, demoRiskActions, longestRiskText } from './riskDemoData';
import { RiskDemo } from './RiskDemo';

const plain = demoRisk('plain', { text: 'The call centre may have no time for our tests in summer.' });
const full = demoRisk('full', {
  text: 'Because finance changes its bank in spring, the payment gateway may change too, which means writing the integration again.',
  description: 'Finance mentioned the new bank at the kick-off meeting.\n\nNobody has decided yet.',
  rating: { likelihood: 'possible', impact: 'moderate' },
  impactMh: 120,
  response: 'reduce',
  responseNote: 'We ask in every weekly meeting.',
  workItemId: 'gateway',
  boundaryId: 'same',
});
const high = demoRisk('high', {
  text: 'We may build against the description of billing only.',
  rating: { likelihood: 'likely', impact: 'major' },
  response: 'transfer',
  workItemId: 'billing',
});
const low = demoRisk('low', { text: 'The translations may arrive late.', rating: { likelihood: 'likely', impact: 'minor' }, response: 'accept' });
const risks = [plain, full, high, low];

const meta = {
  title: 'Projects/RiskRow',
  component: RiskDemo,
  decorators: [withRouter],
  args: { risks },
} satisfies Meta<typeof RiskDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const rowOf = (canvasElement: HTMLElement, id: string) => canvasElement.querySelector<HTMLElement>(`[data-text-row="${id}"]`) as HTMLElement;
const listOf = (canvasElement: HTMLElement) => canvasElement.querySelector('ul') as HTMLElement;

/** Every level, and the values under each other in columns */
export const List: Story = {
  play: async ({ canvasElement }) => {
    const lefts = risks.map(({ id }) => rowOf(canvasElement, id).querySelector('[data-part="level"]')?.getBoundingClientRect().left);
    await expect(new Set(lefts).size).toBe(1);
  },
};

export const OnlyText: Story = {
  args: { risks: [plain] },
  play: async ({ canvas, canvasElement }) => {
    await expect(canvas.getByText('Not rated')).toBeVisible();
    // As low as a boundary
    await expect(rowOf(canvasElement, 'plain').getBoundingClientRect().height).toBeLessThanOrEqual(36);
  },
};

export const EveryValue: Story = { args: { risks: [full] } };

/** Nothing in the project is estimated: the level is there, the effort only with an impact of its own */
export const EffortNotKnown: Story = { args: { expectedEffort: null } };

export const LongNumber: Story = {
  args: { risks: [demoRisk('huge', { text: 'The largest number.', rating: { likelihood: 'likely', impact: 'severe' } }), full], expectedEffort: 1_000_000 },
  play: async ({ canvasElement }) => {
    const effort = rowOf(canvasElement, 'huge').querySelector<HTMLElement>('[data-part="effort"]') as HTMLElement;
    await expect(effort.scrollWidth).toBeLessThanOrEqual(effort.clientWidth);
  },
};

/** The work items and boundaries are not loaded yet */
export const LinksWithUnknownNames: Story = {
  args: { risks: [{ ...full, workItemId: 'other', boundaryId: 'another' }] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'Linked work item' })).toBeVisible();
    await expect(canvas.getByRole('link', { name: 'Linked boundary' })).toBeVisible();
  },
};

export const DetailsOpen: Story = {
  args: { risks: [full, low] },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: /^Details of Because finance/ }));
    await expect(canvas.getByRole('button', { name: /^Possible, Moderate/ })).toHaveFocus();
  },
};

/** Only the text can be edited until the risk is stored */
export const Saving: Story = { args: { statuses: { plain: { isNew: true, isSaving: true }, full: { isSaving: true } } } };

export const NotSaved: Story = {
  args: {
    statuses: {
      plain: { textFailure: { reason: 'unknown', message: 'The server gave no clear answer.' } },
      full: { descriptionFailure: { reason: 'refused', message: 'The server refused the change.' } },
    },
  },
};

export const ChangedBySomeoneElse: Story = {
  args: { statuses: { full: { textFailure: { reason: 'changed', message: 'Someone changed this risk after you opened it, so your change was not saved.' } } } },
};

const missing = { reason: 'missing', message: 'This risk was deleted by someone else.' } as const;

/** Everything typed can still be read and copied */
export const DeletedBySomeoneElse: Story = {
  args: {
    statuses: {
      plain: { isGone: true, textFailure: missing },
      full: { isGone: true, descriptionFailure: missing, impactMhFailure: missing, responseNoteFailure: missing },
    },
  },
};

const long = [
  { ...full, id: 'long', text: longestRiskText },
  demoRisk('address', { text: `https://example.com/${'a-very-long-address-without-any-space'.repeat(8)}`, rating: { likelihood: 'rare', impact: 'severe' } }),
  demoRisk('short', { text: 'Short.' }),
];

/** Opening and closing the input keeps the height of the row, and nothing is wider than the list (SC-010) */
const expectReadable: Story['play'] = async ({ canvas, canvasElement, userEvent }) => {
  const list = listOf(canvasElement);
  await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  const row = rowOf(canvasElement, 'long');
  const text = within(row).getByRole('button', { name: `Edit ${longestRiskText}` });
  await expect(text.scrollHeight).toBeLessThanOrEqual(text.clientHeight);

  const { height } = row.getBoundingClientRect();
  await userEvent.click(text);
  const input = canvas.getByRole('textbox');
  await expect(input.scrollHeight).toBeLessThanOrEqual(input.clientHeight);
  await expect(row.getBoundingClientRect().height).toBeCloseTo(height, 0);
  await userEvent.keyboard('{Escape}');
  await expect(row.getBoundingClientRect().height).toBeCloseTo(height, 0);
};

/** 328 points wide, a phone of 360 points without the page's edges */
export const LongestTextPhone: Story = { args: { risks: long, width: 'phone', touch: true }, play: expectReadable };
export const LongestTextTablet: Story = { args: { risks: long, width: 'tablet' }, play: expectReadable };
export const LongestTextDesktop: Story = { args: { risks: long, width: 'desktop' }, play: expectReadable };
export const TabletTouch: Story = { args: { width: 'tablet', touch: true } };

/** One menu holds every action */
export const Phone: Story = {
  args: { width: 'phone', touch: true },
  play: async ({ canvas, canvasElement, userEvent }) => {
    const button = canvas.getByRole('button', { name: /^Actions for The translations/ });
    const { width, height } = button.getBoundingClientRect();
    await expect(Math.min(width, height)).toBeGreaterThanOrEqual(44);
    await userEvent.click(button);
    const menu = await within(canvasElement.ownerDocument.body).findByRole('menu');
    await waitFor(() => expect(menu).toBeVisible());
    await expect(within(menu).getAllByRole('menuitem').map((item) => item.textContent)).toEqual(['Details', 'Duplicate', 'Delete']);
    await userEvent.click(within(menu).getByRole('menuitem', { name: 'Details' }));
    await waitFor(() => expect(canvas.getByRole('button', { name: /^Likely, Minor/ })).toBeVisible());
    const list = listOf(canvasElement);
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  },
};

const modules = {
  full: { name: 'Sign-in', color: 'violet' },
  high: { name: 'Online payments by card, bank transfer and wallet', color: 'teal', from: 'Billing system' },
} satisfies Record<string, RowModule>;

const chipOf = (canvasElement: HTMLElement, id: string) => rowOf(canvasElement, id).querySelector<HTMLElement>('[data-part="module"]') as HTMLElement;

/** A column for the module after the text. "+ Module" shows in the row with the pointer or the focus (018 FR-020) */
export const Modules: Story = {
  args: { modules, width: 'desktop' },
  play: async ({ canvasElement }) => {
    const list = listOf(canvasElement);
    await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
    const [own, other] = ['full', 'high'].map((id) => chipOf(canvasElement, id).getBoundingClientRect());
    await expect(own.left).toBe(other.left);
    const none = chipOf(canvasElement, 'plain');
    await expect(getComputedStyle(none).opacity).toBe('0');
    within(rowOf(canvasElement, 'plain')).getByRole('button', { name: /^Delete/ }).focus();
    await waitFor(() => expect(getComputedStyle(none).opacity).toBe('1'));
  },
};

/** The chip stands below the text, and a row without a module gives it no room. Its menu has the same action */
const expectModuleBelow: Story['play'] = async ({ canvasElement, userEvent }) => {
  const list = listOf(canvasElement);
  await expect(list.scrollWidth).toBeLessThanOrEqual(list.clientWidth);
  const text = rowOf(canvasElement, 'full').querySelector<HTMLElement>('[data-part="text"]');
  await expect(chipOf(canvasElement, 'full').getBoundingClientRect().top).toBeGreaterThanOrEqual((text as HTMLElement).getBoundingClientRect().bottom - 1);
  await expect(chipOf(canvasElement, 'plain')).not.toBeVisible();

  const menuButton = within(rowOf(canvasElement, 'plain')).getByRole('button', { name: /^Actions for/ });
  await userEvent.click(menuButton);
  await userEvent.click(await within(canvasElement.ownerDocument.body).findByRole('menuitem', { name: 'Module' }));
  await expect(demoRiskActions.onModule).toHaveBeenCalledWith('plain', menuButton);
};

export const ModulesPhone: Story = { args: { modules, width: 'phone' }, play: expectModuleBelow };
export const ModulesPhoneTouch: Story = { args: { modules, width: 'phone', touch: true }, play: expectModuleBelow };
/** Touch has the menu and the second line at every width */
export const ModulesTabletTouch: Story = { args: { modules, width: 'tablet', touch: true }, play: expectModuleBelow };

// As SC-009 asks: 500 risks, every tenth text with 500 characters, every second risk with all values
const fiveHundred = Array.from({ length: 500 }, (_, index) => {
  const isDetailed = index % 2 === 0;
  // The tenth ones are odd and even in turn, so long texts come with and without values
  const text = (index + Math.floor(index / 10)) % 10 === 0 ? longestRiskText : `Risk ${index}: billing may refuse readings, which means sending them again.`;
  return demoRisk(`r${index}`, {
    text,
    ...(isDetailed && {
      description: longestRiskText,
      rating: { likelihood: riskLikelihoods[(index / 2) % 4].value, impact: riskImpacts[Math.floor(index / 8) % 4].value },
      impactMh: index % 4 === 0 ? 120 : null,
      response: riskResponses[(index / 2) % 4].value,
      responseNote: 'We ask in every weekly meeting.',
      workItemId: 'gateway',
      boundaryId: 'same',
    }),
  });
});

/** The only story with 500 rows. It is measured against SC-009; its accessibility is that of the other stories */
export const FiveHundredRows: Story = {
  args: { risks: fiveHundred },
  parameters: { a11y: { test: 'off' } },
  tags: ['!autodocs'],
  // Only counts: finding elements by role among so many takes longer than what is measured
  play: async ({ canvasElement }) => {
    await expect(canvasElement.querySelectorAll('[data-text-row]')).toHaveLength(500);
    await expect(fiveHundred.filter(({ text }) => text.length === 500)).toHaveLength(50);
  },
};
