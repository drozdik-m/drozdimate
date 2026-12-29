import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { projectQuery, useUpdateWarranty } from '../api';
import { SettingsPageLayout } from '../components/SettingsPageLayout';
import { WarrantyForm } from '../components/WarrantyForm';
import { settingsPages } from '../settingsPages';

export interface WarrantySettingsPageProps {
  projectId: string;
}

/** The warranty of a project */
export function WarrantySettingsPage({ projectId }: WarrantySettingsPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const queryClient = useQueryClient();
  const updateWarranty = useUpdateWarranty(projectId);
  const [isDirty, setIsDirty] = useState(false);

  return (
    <SettingsPageLayout page={settingsPages.warranty} hasUnsavedChanges={isDirty}>
      <WarrantyForm
        key={project.id}
        projectId={project.id}
        warranty={project.warranty}
        onSave={async (warranty) => (await updateWarranty.mutateAsync(warranty)).warranty}
        onLoadLatest={async () => (await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 })).warranty}
        onDirtyChange={setIsDirty}
      />
    </SettingsPageLayout>
  );
}
