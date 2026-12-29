import { SettingsCards } from '../components/SettingsCards';
import { useFocusHeading } from '../hooks/useFocusHeading';
import { projectSections } from '../sections';
import styles from './ProjectSettingsPage.module.scss';

export interface ProjectSettingsPageProps {
  projectId: string;
}

/** The overview of Settings: a card for each of its pages */
export function ProjectSettingsPage({ projectId }: ProjectSettingsPageProps) {
  const headingRef = useFocusHeading();

  return (
    <section className={styles.Root} aria-labelledby="settings-heading">
      <h2 ref={headingRef} id="settings-heading" className={styles.Heading} tabIndex={-1}>
        {projectSections.settings.text}
      </h2>
      <SettingsCards projectId={projectId} />
    </section>
  );
}
