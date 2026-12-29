import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { projectQuery } from '../api';
import { DeleteProjectArea } from '../components/DeleteProjectArea';
import { RenameProjectForm } from '../components/RenameProjectForm';
import { SettingsPageLayout } from '../components/SettingsPageLayout';
import { settingsPages } from '../settingsPages';
import styles from './GeneralSettingsPage.module.scss';

export interface GeneralSettingsPageProps {
  projectId: string;
}

/** The name of a project, then the danger area */
export function GeneralSettingsPage({ projectId }: GeneralSettingsPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const [isDirty, setIsDirty] = useState(false);

  return (
    <SettingsPageLayout page={settingsPages.general} hasUnsavedChanges={isDirty}>
      <RenameProjectForm key={project.id} project={project} onDirtyChange={setIsDirty} />
      <div className={styles.Danger}>
        <DeleteProjectArea project={project} />
      </div>
    </SettingsPageLayout>
  );
}
