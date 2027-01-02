/**
 * The beginning of a text, for the names of controls and for messages. An entry can have 500 characters,
 * and a screen reader would read all of them for every button of its row.
 */
export function shortText(text: string, maxLength = 60): string {
  // Counted in whole characters, so an emoji is never cut in half
  const characters = Array.from(text);
  if (characters.length <= maxLength) {
    return text;
  }
  const start = characters.slice(0, maxLength).join('');
  const lastSpace = start.lastIndexOf(' ');
  // A text without a space near the end, such as an address, is cut anywhere
  return `${start.slice(0, lastSpace > maxLength / 2 ? lastSpace : undefined).trimEnd()}…`;
}

/** Names a part of an entry for screen readers, such as "the description of Data stays in the EU" */
export const partOf = (part: string, text: string) => `the ${part} of ${shortText(text)}`;

/** Names an entry in a message */
export const quote = (text: string) => `“${shortText(text)}”`;
