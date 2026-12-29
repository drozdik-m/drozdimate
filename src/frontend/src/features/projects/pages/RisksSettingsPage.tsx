import { RisksExplained } from '../components/RisksExplained';
import { SettingsPageLayout } from '../components/SettingsPageLayout';
import { settingsPages } from '../settingsPages';
import { expectedEffortOf, useProjectEffort } from '../workItems/useProjectEffort';

export interface RisksSettingsPageProps {
  projectId: string;
}

/** How risks are rated, for reading only */
export function RisksSettingsPage({ projectId }: RisksSettingsPageProps) {
  const projectEffort = useProjectEffort(projectId);

  return (
    <SettingsPageLayout page={settingsPages.risks}>
      <RisksExplained projectId={projectId} expectedEffort={expectedEffortOf(projectEffort)} />
    </SettingsPageLayout>
  );
}
