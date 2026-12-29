import { Link as RouterLink } from '@tanstack/react-router';
import { useId } from 'react';
import { Card } from '@/components/ui/Card';
import { settingsPages } from '../settingsPages';
import styles from './SettingsCards.module.scss';

export interface SettingsCardsProps {
  projectId: string;
}

/** The pages of Settings, each a card that says what is there and leads to it (014 FR-010, FR-011) */
export function SettingsCards({ projectId }: SettingsCardsProps) {
  const id = useId();

  return (
    <ul className={styles.List} aria-label="Settings pages">
      {Object.values(settingsPages).map(({ path, icon: Icon, text, description }) => (
        <Card.Root key={path} interactive render={<li />}>
          <Card.Title level={3} className={styles.Title}>
            <Icon className={styles.Icon} aria-hidden="true" />
            <Card.Link
              href={`/projects/${projectId}/settings/${path}`}
              aria-describedby={`${id}-${path}`}
              render={<RouterLink to={`/projects/$projectId/settings/${path}`} params={{ projectId }} state={{ focusHeading: true }} />}
            >
              {text}
            </Card.Link>
          </Card.Title>
          <Card.Body id={`${id}-${path}`}>{description}</Card.Body>
        </Card.Root>
      ))}
    </ul>
  );
}
