import { splitLines } from '@/lib/lines';
import { plainNumber } from '@/lib/numbers';

// The marks around documents in the Markdown (009 FR-026). No line of the documents can be mistaken for one,
// so a document cannot end its own part early

/** Finds the first label for the marks that no line of the texts uses in the same way */
export function freeLabel(texts: readonly string[]): string {
  // All used labels are collected in one pass, so a text that imitates thousands of them costs no more than any other
  const used = new Set<string>();
  for (const line of texts.flatMap(splitLines)) {
    const label = imitatedMark.exec(line)?.[1];
    if (label) {
      used.add(label.toLowerCase());
    }
  }
  let index = 0;
  while (used.has(labelAt(index).toLowerCase())) {
    index++;
  }
  return labelAt(index);
}

function labelAt(index: number): string {
  if (index === 0) {
    return 'Document';
  }
  return index === 1 ? 'Project document' : `Project document (${plainNumber(index)})`;
}

/** A line that starts like a mark, after any spaces */
const imitatedMark = /^\s*# (Document|Project document(?: \([0-9]+\))?) \d/i;
