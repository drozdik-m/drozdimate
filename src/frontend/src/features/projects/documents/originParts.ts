/** A piece of an origin: plain text, or a web address to link */
export interface OriginPart {
  kind: 'text' | 'address';
  text: string;
}

const addresses = /https?:\/\/[^\s<>"]+/giu;

/** Marks that end a sentence or close a quotation or a bracket around an address, rather than belong to it */
const closingMarks = /[.,;:!?'"’”»…)\]}]$/u;

const opening: Readonly<Record<string, string>> = { ')': '(', ']': '[', '}': '{' };

const count = (text: string, character: string) => text.split(character).length - 1;

/** Leaves closing marks behind, except a bracket the address itself opens, as in "/wiki/Water_(utility)" */
function withoutClosingMarks(address: string): string {
  let end = address;
  while (closingMarks.test(end)) {
    const mark = end.slice(-1);
    const opener = opening[mark];
    if (opener !== undefined && count(end, opener) >= count(end, mark)) {
      break;
    }
    end = end.slice(0, -1);
  }
  return end;
}

/**
 * Splits an origin into text and web addresses. Only addresses that start with http:// or https:// count,
 * so a `javascript:` address stays text.
 */
export function originParts(origin: string): OriginPart[] {
  const parts: OriginPart[] = [];
  let position = 0;

  for (const match of origin.matchAll(addresses)) {
    const address = withoutClosingMarks(match[0]);
    if (!URL.canParse(address)) {
      continue;
    }
    if (match.index > position) {
      parts.push({ kind: 'text', text: origin.slice(position, match.index) });
    }
    parts.push({ kind: 'address', text: address });
    position = match.index + address.length;
  }

  if (position < origin.length) {
    parts.push({ kind: 'text', text: origin.slice(position) });
  }
  return parts;
}
