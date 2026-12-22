import { FileText, Layers, ListTree, Settings } from 'lucide-react';

/** Icon and label of each project section, shared by the section menu and the breadcrumbs */
export const projectSections = {
  description: { icon: FileText, text: 'Description' },
  areas: { icon: Layers, text: 'Areas' },
  workItems: { icon: ListTree, text: 'Work items' },
  settings: { icon: Settings, text: 'Settings' },
} as const;
