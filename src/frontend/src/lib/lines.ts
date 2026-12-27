const lineBreak = /\r\n|[\n\r\v\f\u0085\u2028\u2029]/;

/** The lines of a text, after any kind of line break, as the server counts them */
export const splitLines = (text: string): string[] => text.split(lineBreak);

/** A text on one line: every line break becomes a space */
export const joinLines = (text: string): string => splitLines(text).join(' ');
