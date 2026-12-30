import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, waitFor } from 'storybook/test';
import { loadMarkdownRenderer } from '@/components/ui/MarkdownView';
import { exportBlock } from '../export/exportSamples';
import { ReportDocuments } from './ReportDocuments';

const meta = {
  title: 'Projects/Report/ReportDocuments',
  component: ReportDocuments,
  loaders: [loadMarkdownRenderer],
  // The documents of the Test Project begin at different levels and have tables without a name, as people write them
  parameters: { a11y: { config: { rules: [{ id: 'heading-order', enabled: false }, { id: 'landmark-unique', enabled: false }] } } },
  args: { documents: exportBlock('documents', 'documents').documents, onShown: fn() },
} satisfies Meta<typeof ReportDocuments>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Added one after the other. On paper, each begins a new page */
export const Several: Story = {
  play: async ({ args, canvas }) => {
    await waitFor(() => expect(args.onShown).toHaveBeenLastCalledWith(args.documents.length), { timeout: 5000 });
    await expect(canvas.getAllByRole('article')).toHaveLength(args.documents.length);
  },
};

const document = { key: 'one', name: 'Interface of the billing system', shortDescription: 'What we send and **what we get back**.', origin: 'https://example.com/billing, version 3', lastChangedAt: '2026-12-01T10:00:00+00:00' };

const wide = `# Readings

| ${Array.from({ length: 12 }, (_, index) => `Column ${index + 1}`).join(' | ')} |
| ${'--- | '.repeat(12)}
| ${Array.from({ length: 12 }, (_, index) => `VALUE_${index + 1}_OF_THE_READING`).join(' | ')} |

\`\`\`json
{ "meterNumber": "1234567890", "reading": 12345.678, "readAt": "2026-12-30T12:00:00Z", "source": "customer-portal", "correctionOf": null }
\`\`\`

## Rules

1. Send a reading once.
2. Wait for the answer.
`;

/** Code wraps. The table scrolls inside itself on the screen, and gets narrow columns on paper */
export const WideTableAndCode: Story = { args: { documents: [{ ...document, content: wide }] } };
export const EmptyContent: Story = { args: { documents: [{ ...document, shortDescription: '', origin: '', content: '' }] } };

export const PhoneWidth: Story = {
  args: WideTableAndCode.args,
  globals: { viewport: { value: 'mobile1', isRotated: false } },
  play: async ({ canvasElement }) => {
    const page = canvasElement.ownerDocument.documentElement;
    await expect(page.scrollWidth).toBeLessThanOrEqual(page.clientWidth);
  },
};
