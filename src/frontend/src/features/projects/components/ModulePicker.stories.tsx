import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, screen, waitFor, within } from 'storybook/test';
import { withRouter } from '@/storybook/withRouter';
import { moduleColors } from '../variants/moduleColors';
import { ModuleChip } from './ModuleChip';
import { ModulePicker, type ModuleOption, type ModulePickerProps, type ModuleTarget } from './ModulePicker';

const modules: ModuleOption[] = [
  { id: 'sign-in', name: 'Sign-in', color: 'violet' },
  { id: 'picture', name: 'Profile picture', color: 'indigo' },
  { id: 'sso', name: 'Single sign-on', color: 'blue' },
  { id: 'preklady', name: 'Překlady', color: 'cyan' },
];
const thirty = Array.from({ length: 30 }, (_, index): ModuleOption => ({ id: `${index}`, name: `Module ${index + 1}`, color: moduleColors[index % 10].value }));

interface DemoProps extends Pick<ModulePickerProps, 'modules' | 'onAssign' | 'onAdd'> {
  moduleId: string | null;
  from?: ModuleTarget['from'];
}

/** A chip that opens the choice, as a row of a list does */
function Demo({ moduleId: initial, from, modules: options, onAssign, onAdd }: DemoProps) {
  const [moduleId, setModuleId] = useState(initial);
  const [target, setTarget] = useState<ModuleTarget>();
  const module = options.find(({ id }) => id === moduleId);
  const entry = from ? 'Upload and crop' : 'Login page';

  return (
    <div style={{ '--module-chip-empty-opacity': 1 } as React.CSSProperties}>
      <ModuleChip entry={entry} module={module ? { ...module, from: from?.name } : null} onPress={(button) => setTarget({ entry, button, moduleId, from })} />
      <ModulePicker
        projectId="demo"
        target={target}
        modules={options}
        onAssign={(id) => {
          setModuleId(id);
          onAssign(id);
        }}
        onAdd={onAdd}
        onClose={() => setTarget(undefined)}
      />
    </div>
  );
}

const meta = {
  title: 'Projects/Variants/ModulePicker',
  component: Demo,
  decorators: [withRouter],
  args: { modules, moduleId: 'picture', onAssign: fn(), onAdd: fn(() => Promise.resolve(undefined)) },
} satisfies Meta<typeof Demo>;

export default meta;
type Story = StoryObj<typeof meta>;
type Play = Parameters<NonNullable<Story['play']>>[0];

const open = async ({ canvas, userEvent }: Play) => {
  const chip = canvas.getByRole('button', { name: /^Module of/ });
  await userEvent.click(chip);
  const popup = await screen.findByRole('dialog', { name: /^Module of/ });
  await waitFor(() => expect(popup).toBeVisible());
  return { chip, popup: within(popup) };
};

/** The stored module is marked. Another one is assigned with one press */
export const OwnModule: Story = {
  play: async (context) => {
    const { popup, chip } = await open(context);
    await expect(popup.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Sign-in', 'Profile picture', 'Single sign-on', 'Překlady', 'No module', 'New module…',
    ]);
    await expect(popup.getByRole('option', { name: 'Profile picture' })).toHaveAttribute('aria-selected', 'true');
    await context.userEvent.click(popup.getByRole('option', { name: 'Single sign-on' }));
    await expect(context.args.onAssign).toHaveBeenCalledExactlyOnceWith('sso');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await expect(chip).toHaveFocus();
  },
};

export const Open: Story = { play: async (context) => void (await open(context)) };

export const NoModule: Story = {
  args: { moduleId: null },
  play: async (context) => {
    const { popup } = await open(context);
    await expect(popup.getByRole('option', { name: 'No module' })).toHaveAttribute('aria-selected', 'true');
  },
};

/** The list scrolls, and "New module…" says why it is not possible */
export const ThirtyModules: Story = {
  args: { modules: thirty, moduleId: '12' },
  play: async (context) => {
    const { popup } = await open(context);
    await expect(popup.getByRole('option', { name: /New module/ })).toHaveAttribute('aria-disabled', 'true');
  },
};

/** Any part of the name, without accents. Enter takes the highlighted one */
export const Typing: Story = {
  play: async (context) => {
    const { popup } = await open(context);
    await context.userEvent.type(popup.getByRole('combobox'), 'prek');
    await expect(popup.getAllByRole('option').map((option) => option.textContent)).toEqual(['Překlady', 'New module…']);
    await context.userEvent.keyboard('{Enter}');
    await expect(context.args.onAssign).toHaveBeenCalledWith('preklady');
  },
};

/** The typed text becomes the name of a new module */
export const NothingMatches: Story = {
  play: async (context) => {
    const { popup, chip } = await open(context);
    await context.userEvent.type(popup.getByRole('combobox'), 'Online payments');
    await expect(popup.getAllByRole('option').map((option) => option.textContent)).toEqual(['New module “Online payments”…']);
    await context.userEvent.keyboard('{Enter}');
    await expect(await popup.findByRole('textbox')).toHaveValue('Online payments');
    await context.userEvent.click(popup.getByRole('button', { name: 'Add and assign' }));
    await expect(context.args.onAdd).toHaveBeenCalledExactlyOnceWith('Online payments');
    await waitFor(() => expect(chip).toHaveFocus());
  },
};

/** The input stays open with the reason, and nothing is assigned */
export const NewModuleNameTaken: Story = {
  play: async (context) => {
    const { popup } = await open(context);
    await context.userEvent.click(popup.getByRole('option', { name: 'New module…' }));
    await context.userEvent.type(await popup.findByRole('textbox'), 'sign-in{Enter}');
    await expect(popup.getByRole('alert')).toHaveTextContent('Another module of this project is already called “sign-in”.');
    await expect(context.args.onAdd).not.toHaveBeenCalled();
  },
};

/** A followed module is changed where it comes from */
export const FollowedModule: Story = {
  args: { from: { id: 'payment', name: 'Payment gateway' } },
  play: async (context) => {
    const { popup } = await open(context);
    await expect(popup.getByText('Comes from “Payment gateway”. Change it there.')).toBeVisible();
    await expect(popup.getByRole('link', { name: 'Show “Payment gateway”' })).toHaveAttribute('href', '/projects/demo/work-items#item-payment');
  },
};

/** Arrows move, Enter chooses, Escape closes, and the focus returns to the chip */
export const Keyboard: Story = {
  play: async (context) => {
    const { userEvent, canvas, args } = context;
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    const popup = within(await screen.findByRole('dialog', { name: /^Module of/ }));
    await waitFor(() => expect(popup.getByRole('combobox')).toHaveFocus());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByRole('button', { name: /^Module of/ })).toHaveFocus());
    await expect(args.onAssign).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus());
    await userEvent.keyboard('no mod{Enter}');
    await expect(args.onAssign).toHaveBeenCalledExactlyOnceWith(null);
  },
};

export const PhoneWidth: Story = { ...Open, globals: { viewport: { value: 'mobile1', isRotated: false } } };
