const maxLength = 60;

/**
 * The beginning of a text, for the names of controls and for messages. A boundary can have 500 characters,
 * and a screen reader would read all of them for every button of its row.
 */
export function shortText(text: string): string {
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
