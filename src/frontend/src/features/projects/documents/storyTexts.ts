import { plainNumber } from '@/lib/numbers';
/** Repeated in long texts of stories: headings, paragraphs, lists, a table and code, as in documents of clients */
const section = (index: number) => `## Section ${plainNumber(index)}

The portal shows **contracts, invoices and meter readings** of a customer. Every change is confirmed by e-mail, and
[the workshop notes](https://example.com/notes) say who approved it.

- A customer signs in with an e-mail address and a password.
- A customer with *several* contracts chooses one first.

| Role | May read | May change |
| --- | --- | --- |
| Customer | Own contracts | Contact details |
| Agent | All contracts | Everything but invoices |

\`\`\`
GET /contracts/{number}/invoices?year=2026
\`\`\`

`;

/** Mixed Markdown of exactly this length */
export function longMarkdown(length: number): string {
  let text = '# Customer portal\n\n';
  for (let index = 1; text.length < length; index++) {
    text += section(index);
  }
  return text.slice(0, length);
}
