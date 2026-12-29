import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Prose } from '@/components/ui/Prose';
import { projectQuery, useUpdateEstimationSettings } from '../api';
import { CalculationExplained } from '../components/CalculationExplained';
import { EstimationSettingsForm } from '../components/EstimationSettingsForm';
import { SettingsPageLayout } from '../components/SettingsPageLayout';
import { SourceList } from '../components/SourceList';
import { furtherReadingSources, furtherReadingText, furtherReadingTitle, introductionText } from '../estimation/settingsTexts';
import { settingsPages } from '../settingsPages';
import styles from './EstimationSettingsPage.module.scss';

export interface EstimationSettingsPageProps {
  projectId: string;
}

/** The hash of the address that opens the calculation, for the notes in Work items */
const calculationId = 'calculation';

/** How the ranges of a project are calculated */
export function EstimationSettingsPage({ projectId }: EstimationSettingsPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const queryClient = useQueryClient();
  const updateSettings = useUpdateEstimationSettings(projectId);
  const [isDirty, setIsDirty] = useState(false);
  const hash = useLocation({ select: (location) => location.hash });
  // Read once: later the person has moved on, and a new render must not take them back
  const [opensCalculation] = useState(() => hash === calculationId);

  useEffect(() => {
    const target = opensCalculation && document.getElementById(calculationId);
    if (target) {
      // Not in jsdom
      target.scrollIntoView?.({ block: 'start' });
      target.focus({ preventScroll: true });
    }
  }, [opensCalculation]);

  return (
    <SettingsPageLayout page={settingsPages.estimation} hasUnsavedChanges={isDirty}>
      <Prose>{introductionText}</Prose>
      <EstimationSettingsForm
        key={project.id}
        settings={project.estimation}
        onSave={async (settings) => (await updateSettings.mutateAsync(settings)).estimation}
        onLoadLatest={async () => (await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 })).estimation}
        onDirtyChange={setIsDirty}
      />
      <div className={styles.Calculation}>
        <CalculationExplained id={calculationId} defaultOpen={opensCalculation} />
      </div>
      <Prose>
        <h3>{furtherReadingTitle}</h3>
        {furtherReadingText}
        <SourceList sources={furtherReadingSources} />
      </Prose>
    </SettingsPageLayout>
  );
}
