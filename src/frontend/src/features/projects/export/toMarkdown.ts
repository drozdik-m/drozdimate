import { formatNumber } from '@/lib/numbers';
import { levelOf, riskLevelNames } from '../risks/riskScales';
import type {
  DocumentContent,
  DocumentsBlock,
  EntriesBlock,
  Entry,
  ExportBlock,
  ExportContent,
  ExportText,
  FiguresBlock,
  MatrixBlock,
  TableBlock,
  TableCell,
  TreeBlock,
  TreeItem,
} from './blocks';
import { freeLabel } from './documentMarks';
import { exportDayText, exportTexts, lastChangeDay, unitText } from './exportTexts';
import { lineBreak, markdownHeading, markdownLine, markdownLines } from './markdownText';

/** Writes an export as GitHub Markdown (017 contracts/markdown.md). Colors are words here, and bars are left out */
export function toMarkdown({ projectName, variantName, exportedAt, unit, note, sections }: ExportContent): string {
  const documents = sections.flatMap(({ blocks }) => blocks.filter((block): block is DocumentsBlock => block.kind === 'documents')).flatMap((block) => block.documents);
  const label = freeLabel(documents.flatMap(({ name, shortDescription, origin, content }) => [name, shortDescription, origin, content]));

  const paragraphs = [
    `# ${markdownHeading(projectName)}`,
    variantName === undefined ? '' : exportTexts.variant(markdownLine(variantName)),
    `${exportTexts.exportedOn(exportDayText(exportedAt))}. ${plain(unitText(unit))}.`,
    markdownLines(note).join('\n'),
    documents.length > 0 ? exportTexts.aboutDocuments(label) : '',
    ...sections.flatMap(({ level, title, titleNote, blocks }) => [
      `${'#'.repeat(level)} ${titleNote ? `${inline(title)}: ${plain(titleNote)}` : inline(title, markdownHeading)}`,
      ...blocks.map((block) => blockText(block, label)),
    ]),
  ];
  return `${paragraphs.filter(Boolean).join('\n\n')}\n`;
}

function blockText(block: ExportBlock, label: string): string {
  switch (block.kind) {
    case 'paragraph':
      return inline(block.text);
    case 'figures':
      return figures(block);
    case 'table':
      return table(block);
    case 'tree':
      return tree(block);
    case 'entries':
      return entries(block);
    case 'matrix':
      return matrix(block);
    case 'documents':
      return documentTexts(block, label);
  }
}

/** The app keeps a number and its unit on one line. In a plain text, such a space only gets in the way of a search */
const plain = (text: string) => text.replace(/\u00a0/g, ' ').replace(/\n/g, `${lineBreak}\n`);

const inline = (text: ExportText, typedText = markdownLine): string => {
  if (typeof text === 'string') {
    return plain(text);
  }
  return 'typed' in text ? typedText(text.typed) : text.map((part) => inline(part, typedText)).join('');
};

// ---- Tables

const tableRow = (cells: readonly string[]) => `| ${cells.join(' | ')} |`;

const tableText = (columns: readonly { name: string; isNumber?: boolean }[], rows: readonly (readonly string[])[]) =>
  [tableRow(columns.map(({ name }) => name)), tableRow(columns.map(({ isNumber }) => (isNumber ? '---:' : '---'))), ...rows.map(tableRow)].join('\n');

const figures = ({ figures: all }: FiguresBlock) =>
  tableText(
    [{ name: exportTexts.number }, { name: exportTexts.expected, isNumber: true }, { name: exportTexts.range, isNumber: true }],
    all.map(({ name, number, unit, range }) => [name, `${number} ${unit}`, range].map(plain)),
  );

const table = ({ columns, rows }: TableBlock) =>
  tableText(
    columns,
    rows.map(({ kind, cells }) => cells.map((cell) => (kind === 'total' && cellText(cell) ? `**${cellText(cell)}**` : cellText(cell)))),
  );

function cellText({ text, badge, note }: TableCell): string {
  const main = inline(text);
  return [main, badge && (main ? `(${badge.text})` : badge.text), note !== undefined && `(${inline(note)})`].filter(Boolean).join(' ');
}

const matrix = ({ rows, columns, countOf }: MatrixBlock) => {
  const nameOf = ({ name, detail, note }: { name: string; detail: string; note?: string }) => plain([name, detail, note].filter(Boolean).join(', '));
  return tableText(
    [{ name: `${rows.title} / ${columns.title}` }, ...columns.headings.map((heading) => ({ name: nameOf(heading) }))],
    rows.headings.map((row) => [
      nameOf(row),
      ...columns.headings.map((column) => {
        const count = countOf(row.value, column.value);
        const level = riskLevelNames[levelOf({ likelihood: row.value, impact: column.value })];
        return count > 0 ? `${level}, ${exportTexts.risks(count)}` : level;
      }),
    ]),
  );
};

// ---- Lists

/** Typed text below an entry. Its first line cannot be taken for a line of the entry */
const quoted = (typed: string) => markdownLines(typed).map((line) => (line ? `> ${line}` : '>'));

/** One entry of a list, with everything below its first line indented to belong to it */
function listItem(lines: readonly string[], level = 1): string {
  const indent = '  '.repeat(level - 1);
  const isQuote = (line: string | undefined) => line?.startsWith('>') ?? false;
  return lines
    .flatMap((line, index) => {
      const start = index === 0 ? `${indent}- ` : `${indent}  `;
      if (isQuote(line)) {
        return [start + line];
      }
      // Without an empty line, the text would continue the quote above it
      const gap = isQuote(lines[index - 1]) ? [''] : [];
      const next = lines[index + 1];
      return [...gap, start + line + (next !== undefined && !isQuote(next) ? lineBreak : '')];
    })
    .join('\n');
}

const tree = ({ items }: TreeBlock) => items.map((item) => listItem([treeLine(item), ...quoted(item.description ?? '')], item.level)).join('\n');

function treeLine({ name, effort, missing, range }: TreeItem): string {
  const numbers = plain([effort, missing].filter(Boolean).join(', '));
  return `${markdownLine(name)}: ${numbers}${range ? ` (${plain(range)})` : ''}`;
}

const entries = ({ entries: all }: EntriesBlock) => all.map((entry) => listItem(entryLines(entry))).join('\n');

const entryLines = ({ title, facts, quote = '' }: Entry): string[] => [
  markdownLine(title),
  ...facts.flatMap((fact) => [`${fact.name}:${fact.value === undefined ? '' : ` ${inline(fact.value)}`}`, ...quoted(fact.quote ?? '')]),
  ...quoted(quote),
];

// ---- Documents

const documentTexts = ({ documents }: DocumentsBlock, label: string) =>
  [
    documents.map(({ name }, index) => `${formatNumber(index + 1)}. ${markdownLine(name)}`).join('\n'),
    ...documents.map((document, index) => {
      const mark = `# ${label} ${formatNumber(index + 1)} of ${formatNumber(documents.length)}`;
      return [`${mark} begins: ${markdownHeading(document.name)}`, documentText(document), `${mark} ends`].join('\n\n');
    }),
  ].join('\n\n');

/** The texts of a document stay as they are, because they are Markdown themselves (009 FR-026) */
const documentText = ({ lastChangedAt, origin, shortDescription, content }: DocumentContent) =>
  [
    [exportTexts.lastChanged(lastChangeDay(lastChangedAt)), ...(origin ? [exportTexts.origin + markdownLine(origin)] : [])].join('\n'),
    ...(shortDescription ? [exportTexts.shortDescription, shortDescription] : []),
    ...(content ? [exportTexts.content, content] : [exportTexts.noContent]),
  ].join('\n\n');
