/** What is on the page, with normal spaces in place of those that keep a number and its unit on one line */
export const plainSpaces = (text: string | null | undefined): string => (text ?? '').replace(/\u00a0/g, ' ');
