import { Blocks, ChartColumn, Fence, FileOutput, Files, Layers, ListTree, Settings, ShieldAlert } from 'lucide-react';

/** Icon and label of each project section, shared by the section menu and the breadcrumbs */
export const projectSections = {
  summary: { icon: ChartColumn, text: 'Summary' },
  documents: { icon: Files, text: 'Documents' },
  boundaries: { icon: Fence, text: 'Boundaries' },
  areas: { icon: Layers, text: 'Areas' },
  workItems: { icon: ListTree, text: 'Work items' },
  risks: { icon: ShieldAlert, text: 'Risks' },
  variants: { icon: Blocks, text: 'Variants' },
  export: { icon: FileOutput, text: 'Export' },
  settings: { icon: Settings, text: 'Settings' },
} as const;
