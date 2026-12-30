/** Picks the word that goes with a number */
export const wordFor = (count: number, one: string, many: string): string => (count === 1 ? one : many);
