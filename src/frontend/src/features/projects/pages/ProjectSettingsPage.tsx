import { useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { useLocation } from '@tanstack/react-router';
import { useEffect, useState } from 'react';
import { Prose } from '@/components/ui/Prose';
import { projectQuery, useUpdateEstimationSettings, useUpdateWarranty } from '../api';
import { CalculationExplained } from '../components/CalculationExplained';
import { DeleteProjectArea } from '../components/DeleteProjectArea';
import { EstimationSettingsForm } from '../components/EstimationSettingsForm';
import { RenameProjectForm } from '../components/RenameProjectForm';
import { RisksExplained } from '../components/RisksExplained';
import { SourceList } from '../components/SourceList';
import { UnsavedChangesDialog } from '../components/UnsavedChangesDialog';
import { WarrantyForm } from '../components/WarrantyForm';
import { furtherReadingSources, furtherReadingText, furtherReadingTitle, introductionText } from '../estimation/settingsTexts';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { expectedEffortOf, useProjectEffort } from '../workItems/useProjectEffort';
import styles from './ProjectSettingsPage.module.scss';

export interface ProjectSettingsPageProps {
  projectId: string;
}

/** The parts of this section that notes in Work items and Risks link to, by the hash of the address */
const linkedParts: readonly string[] = ['estimation', 'calculation', 'risks'];

/** The Settings section of a project: its name, how its ranges are calculated, how risks are rated, its warranty, then the danger area */
export function ProjectSettingsPage({ projectId }: ProjectSettingsPageProps) {
  const { data: project } = useSuspenseQuery(projectQuery(projectId));
  const queryClient = useQueryClient();
  const projectEffort = useProjectEffort(projectId);
  const updateSettings = useUpdateEstimationSettings(projectId);
  const updateWarranty = useUpdateWarranty(projectId);
  // One guard for all forms: several would ask several times
  const [isNameDirty, setIsNameDirty] = useState(false);
  const [areSettingsDirty, setAreSettingsDirty] = useState(false);
  const [isWarrantyDirty, setIsWarrantyDirty] = useState(false);
  const blocker = useUnsavedChangesGuard(isNameDirty || areSettingsDirty || isWarrantyDirty);
  const hash = useLocation({ select: (location) => location.hash });
  // Read once: later the person has moved on, and a new render must not take them back
  const [linkedPart] = useState(() => linkedParts.find((part) => part === hash));

  useEffect(() => {
    const target = linkedPart && document.getElementById(linkedPart);
    if (target) {
      // Not in jsdom
      target.scrollIntoView?.({ block: 'start' });
      target.focus({ preventScroll: true });
    }
  }, [linkedPart]);

  return (
    <div className={styles.Root}>
      <section className={styles.Section} aria-labelledby="settings-name-heading">
        <h2 id="settings-name-heading" className={styles.Heading}>
          Name
        </h2>
        <RenameProjectForm key={project.id} project={project} onDirtyChange={setIsNameDirty} />
      </section>
      <section className={styles.Section} aria-labelledby="estimation">
        <h2 id="estimation" className={styles.Heading} tabIndex={-1}>
          Estimation
        </h2>
        <Prose>{introductionText}</Prose>
        <EstimationSettingsForm
          key={project.id}
          settings={project.estimation}
          onSave={async (settings) => (await updateSettings.mutateAsync(settings)).estimation}
          onLoadLatest={async () => (await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 })).estimation}
          onDirtyChange={setAreSettingsDirty}
        />
        <div className={styles.Calculation}>
          <CalculationExplained id="calculation" defaultOpen={linkedPart === 'calculation'} />
        </div>
        <Prose>
          <h3>{furtherReadingTitle}</h3>
          {furtherReadingText}
          <SourceList sources={furtherReadingSources} />
        </Prose>
      </section>
      <section className={styles.Section} aria-labelledby="risks">
        <h2 id="risks" className={styles.Heading} tabIndex={-1}>
          Risks
        </h2>
        <RisksExplained projectId={projectId} expectedEffort={expectedEffortOf(projectEffort)} />
      </section>
      <section className={styles.Section} aria-labelledby="settings-warranty-heading">
        <h2 id="settings-warranty-heading" className={styles.Heading}>
          Warranty
        </h2>
        <WarrantyForm
          key={project.id}
          warranty={project.warranty}
          onSave={async (warranty) => (await updateWarranty.mutateAsync(warranty)).warranty}
          onLoadLatest={async () => (await queryClient.fetchQuery({ ...projectQuery(project.id), staleTime: 0 })).warranty}
          onDirtyChange={setIsWarrantyDirty}
        />
      </section>
      <DeleteProjectArea project={project} />
      <UnsavedChangesDialog
        open={blocker.status === 'blocked'}
        onStay={() => blocker.reset?.()}
        onLeave={() => blocker.proceed?.()}
      />
    </div>
  );
}
