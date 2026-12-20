import type { Meta, StoryObj } from '@storybook/react-vite';
import { BorderShadow } from './blocks/BorderShadow';
import { ColorPalette } from './blocks/ColorPalette';
import { LogoUsage } from './blocks/LogoUsage';
import { MotionScale } from './blocks/MotionScale';
import { RadiusScale } from './blocks/RadiusScale';
import { SemanticColors } from './blocks/SemanticColors';
import { SpacingScale } from './blocks/SpacingScale';
import { TypeScale } from './blocks/TypeScale';

// MDX docs pages are not run by the storybook Vitest project, so these stories put every block under the axe check
const meta = {
  title: 'Foundations/Blocks',
  tags: ['!autodocs'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const ColorPaletteBlock: Story = { name: 'ColorPalette', render: () => <ColorPalette /> };
export const SemanticColorsBlock: Story = { name: 'SemanticColors', render: () => <SemanticColors /> };
export const TypeScaleBlock: Story = { name: 'TypeScale', render: () => <TypeScale /> };
export const SpacingScaleBlock: Story = { name: 'SpacingScale', render: () => <SpacingScale /> };
export const BorderShadowBlock: Story = { name: 'BorderShadow', render: () => <BorderShadow /> };
export const RadiusScaleBlock: Story = { name: 'RadiusScale', render: () => <RadiusScale /> };
export const MotionScaleBlock: Story = { name: 'MotionScale', render: () => <MotionScale /> };
export const LogoUsageBlock: Story = { name: 'LogoUsage', render: () => <LogoUsage /> };
