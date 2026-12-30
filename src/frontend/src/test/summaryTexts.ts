import specification from '../../../../specs/015-project-summary/summary-texts.md?raw';
import { quoted } from './specificationTexts';

/** The approved texts behind the (i) icons of the Summary */
export const summaryTexts = specification;

const lines = specification.split(/\r?\n/);

/** The names of all texts in the file, such as "Estimation/Min". A section with one text has its own name only */
export const summaryTextNames = (() => {
  const names: string[] = [];
  let section = '';
  for (const line of lines) {
    if (line.startsWith('## ')) {
      section = line.slice(3);
      names.push(section);
    } else if (/^\*\*.+\*\*$/.test(line)) {
      names.push(`${section}/${line.replace(/\*/g, '')}`);
    }
  }
  return names.filter((name) => !names.some((other) => other.startsWith(`${name}/`)));
})();

/** The text of that name, as `shown` writes what is on the page. Its numbers are those of the Test Project */
export function summaryText(name: string): string[] {
  const [section, text] = name.split('/');
  const sectionStart = lines.indexOf(`## ${section}`);
  const start = text ? lines.indexOf(`**${text}**`, sectionStart) : sectionStart;
  const rest = lines.slice(start + 1);
  const quote = rest.slice(rest.findIndex((line) => line.startsWith('>')));
  const end = quote.findIndex((line) => !line.startsWith('>'));
  return quoted(end < 0 ? quote : quote.slice(0, end));
}
