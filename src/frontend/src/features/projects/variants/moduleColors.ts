/** The colors of modules in the order in which new modules get them, with the names that the choice shows. Equal to `ModuleColor` in the domain */
export const moduleColors = [
  { value: 'violet', name: 'Violet' },
  { value: 'indigo', name: 'Indigo' },
  { value: 'blue', name: 'Blue' },
  { value: 'cyan', name: 'Cyan' },
  { value: 'teal', name: 'Teal' },
  { value: 'olive', name: 'Olive' },
  { value: 'orange', name: 'Orange' },
  { value: 'brown', name: 'Brown' },
  { value: 'pink', name: 'Pink' },
  { value: 'gray', name: 'Gray' },
] as const;

export type ModuleColor = (typeof moduleColors)[number]['value'];
