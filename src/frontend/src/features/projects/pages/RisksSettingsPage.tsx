import { Prose } from '@/components/ui/Prose';
import { RisksExplained } from '../components/RisksExplained';
import { SettingsPageLayout } from '../components/SettingsPageLayout';
import { settingsPages } from '../settingsPages';
import { allWork } from '../variants/useChosenVariant';
import { useVariantsView } from '../variants/useVariantsView';
import { expectedEffortOf, useProjectEffort } from '../workItems/useProjectEffort';

export interface RisksSettingsPageProps {
  projectId: string;
}

/** How risks are rated, for reading only */
export function RisksSettingsPage({ projectId }: RisksSettingsPageProps) {
  const projectEffort = useProjectEffort(projectId, allWork);
  const { view: variants } = useVariantsView(projectId);

  return (
    <SettingsPageLayout page={settingsPages.risks}>
      {variants && variants.items.length > 0 && (
        <Prose>
          <p>The hours are those of all work.</p>
        </Prose>
      )}
      <RisksExplained projectId={projectId} expectedEffort={expectedEffortOf(projectEffort)} />
    </SettingsPageLayout>
  );
}
