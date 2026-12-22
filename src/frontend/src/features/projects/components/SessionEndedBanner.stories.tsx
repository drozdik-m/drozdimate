import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SessionEndedBanner } from './SessionEndedBanner';

const meta = {
  title: 'Projects/SessionEndedBanner',
  component: SessionEndedBanner,
  args: { personName: 'Jana Nováková', onContinue: fn() },
} satisfies Meta<typeof SessionEndedBanner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Ended: Story = {};
export const Checking: Story = { args: { checking: true } };
export const AnotherPerson: Story = { args: { anotherPerson: true } };
export const CheckFailed: Story = { args: { failed: true } };
