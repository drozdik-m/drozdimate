import type { MatrixAxis } from '@/components/ui/Field';
import type { RiskImpact, RiskLevel, RiskLikelihood } from '../risks/riskScales';
import type { EffortUnit } from '../summary/effortUnit';

// The content of an export, made of a few kinds of blocks with finished texts.
// The report and the Markdown each draw these blocks and know nothing about parts, so both always have the same content (017 R-04)

/** What a person typed. The Markdown protects it, so it reads as it was typed */
export interface TypedText {
  typed: string;
}

/** The words of the app, something typed, or both one after the other */
export type ExportText = string | TypedText | readonly (string | TypedText)[];

/** A color. What it says always stands beside it in words */
export type Tone = RiskLevel;

export interface ParagraphBlock {
  kind: 'paragraph';
  /** Words of the app can have several lines */
  text: ExportText;
}

export interface Figure {
  name: string;
  number: string;
  unit: string;
  /** Such as "2,179 to 2,879 MH at 80 %" */
  range: string;
}

export interface FiguresBlock {
  kind: 'figures';
  figures: readonly Figure[];
}

/** A bar below the text of a cell, all numbers in percent of its length. The numbers it shows stand in the same row */
export interface TableBar {
  from: number;
  to: number;
  mark: number;
  tone?: Tone;
}

export interface TableCell {
  text: ExportText;
  /** A smaller line below the text */
  note?: ExportText;
  /** A word with a color, after the text */
  badge?: { tone?: Tone; text: string };
  bar?: TableBar;
}

export interface TableRow {
  key: string;
  /** A total stands out as a whole row; a light row matters less than its neighbors */
  kind?: 'total' | 'light';
  /** One for each column. The first one names the row */
  cells: readonly TableCell[];
}

export interface TableBlock {
  kind: 'table';
  /** Names the table for screen readers */
  label: string;
  columns: readonly { name: string; isNumber?: boolean }[];
  rows: readonly TableRow[];
}

export interface TreeItem {
  key: string;
  /** Counted from 1 */
  level: number;
  name: string;
  isBranch: boolean;
  /** With its unit; missing when nothing is estimated */
  effort?: string;
  /** Such as "not estimated" or "2 of 5 not estimated" */
  missing?: string;
  /** Such as "min 20, most likely 36, max 80" */
  range?: string;
  description?: string;
}

export interface TreeBlock {
  kind: 'tree';
  items: readonly TreeItem[];
}

export interface EntryFact {
  name: string;
  value?: ExportText;
  tone?: Tone;
  /** Typed text that can have several lines */
  quote?: string;
}

export interface Entry {
  key: string;
  title: string;
  facts: readonly EntryFact[];
  /** Its description, typed text that can have several lines */
  quote?: string;
}

export interface EntriesBlock {
  kind: 'entries';
  entries: readonly Entry[];
}

export interface MatrixBlock {
  kind: 'matrix';
  label: string;
  rows: MatrixAxis<RiskLikelihood>;
  columns: MatrixAxis<RiskImpact>;
  countOf: (likelihood: RiskLikelihood, impact: RiskImpact) => number;
}

export interface DocumentContent {
  key: string;
  name: string;
  /** Markdown */
  shortDescription: string;
  origin: string;
  /** ISO 8601 */
  lastChangedAt: string;
  /** Markdown */
  content: string;
}

export interface DocumentsBlock {
  kind: 'documents';
  documents: readonly DocumentContent[];
}

export type ExportBlock = ParagraphBlock | FiguresBlock | TableBlock | TreeBlock | EntriesBlock | MatrixBlock | DocumentsBlock;

export interface ExportSection {
  key: string;
  title: ExportText;
  /** Beside the title, such as the effort of an area */
  titleNote?: string;
  /** 2 for a part, 3 for a section within one */
  level: 2 | 3;
  blocks: readonly ExportBlock[];
}

export interface ExportContent {
  projectName: string;
  /** Missing for all work, and then nothing mentions variants */
  variantName?: string;
  /** ISO 8601 */
  exportedAt: string;
  unit: EffortUnit;
  /** Without spaces and empty lines at both ends; empty when there is none */
  note: string;
  /** Empty when no ticked part has content */
  sections: readonly ExportSection[];
  /** How many documents were left out because they are outdated. 0 without the part Documents */
  outdatedCount: number;
}
