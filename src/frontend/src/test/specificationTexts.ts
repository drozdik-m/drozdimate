// Compares texts on the page with those quoted in a specification

const startsBlock = (line: string) => /^(?:- |\||→|\*\*|`)/.test(line);

/** The quoted text as one line for each paragraph, list item, table row and link */
export function quoted(from: readonly string[]): string[] {
  const result: string[] = [];
  let continues = false;
  for (const line of from.filter((text) => text.startsWith('>')).map((text) => text.slice(1).trim())) {
    if (line === '' || /^\|-/.test(line)) {
      continues = false;
    } else if (continues && !startsBlock(line)) {
      result.push(`${result.pop()} ${line}`);
    } else {
      result.push(line);
      continues = true;
    }
  }
  // Braces mark what the project fills in
  return result.map((text) => text.replace(/[{}]/g, ''));
}

const inline = (node: Node): string => {
  const text = node instanceof Element ? Array.from(node.childNodes, inline).join('') : (node.textContent ?? '').replace(/\u00a0/g, ' ');
  const tag = node instanceof Element ? node.tagName : '';
  return tag === 'STRONG' ? `**${text}**` : tag === 'CODE' ? `\`${text}\`` : tag === 'A' ? `→ ${text}` : text;
};

/** What is on the page, written as in the specification */
export function shown(root: Element): string[] {
  return Array.from(root.querySelectorAll('h4, p, li, tr'), (element) => {
    switch (element.tagName) {
      case 'H4':
        return `**${element.textContent}**`;
      case 'LI':
        return `- ${inline(element)}`;
      case 'TR':
        return `| ${Array.from(element.children, inline).join(' | ')} |`;
      default:
        return inline(element);
    }
  });
}
