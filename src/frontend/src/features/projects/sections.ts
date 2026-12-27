import { Fence, Files, Layers, ListTree, Settings } from 'lucide-react';

/** Icon and label of each project section, shared by the section menu and the breadcrumbs */
export const projectSections = {
  documents: { icon: Files, text: 'Documents' },
  boundaries: { icon: Fence, text: 'Boundaries' },
  areas: { icon: Layers, text: 'Areas' },
  workItems: { icon: ListTree, text: 'Work items' },
  settings: { icon: Settings, text: 'Settings' },
} as const;
