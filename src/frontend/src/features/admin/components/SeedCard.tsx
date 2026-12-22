import { useState } from 'react';
import { AlertDialog } from '@/components/ui/AlertDialog';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { isServerAnswer } from '@/lib/api/errors';
import styles from './SeedCard.module.scss';

export interface SeedCardProps {
  /** What is seeded, for example "Test Project"; the heading, and "Seed Test Project" on the button */
  name: string;
  /** What the seed creates; shown on the card and in the dialog */
  description: string;
  /** Runs the seed once the person confirms; the dialog closes when it resolves and shows an error when it rejects */
  onSeed: () => Promise<void>;
}

/** One seed on the administration page, with the dialog that asks before it runs */
export function SeedCard({ name, description, onSeed }: SeedCardProps) {
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string>();

  const seed = async () => {
    setRunning(true);
    setError(undefined);
    try {
      await onSeed();
      setOpen(false);
    } catch (reason) {
      setError(failureText(reason));
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card.Root>
      <Card.Title>{name}</Card.Title>
      <Card.Body>
        <p>{description}</p>
      </Card.Body>
      <Card.Footer>
        <Button
          onClick={() => {
            setError(undefined);
            setOpen(true);
          }}
        >
          Seed {name}
        </Button>
      </Card.Footer>
      <AlertDialog.Root
        open={open}
        onOpenChange={(next) => {
          // A running seed cannot be abandoned from the dialog
          if (!running) {
            setOpen(next);
          }
        }}
      >
        <AlertDialog.Popup>
          <AlertDialog.Title>Seed {name}?</AlertDialog.Title>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          {/* Always there, because screen readers announce only changes of a region they already know */}
          <p className={styles.Status} role="status">
            {running && `Seeding ${name}…`}
          </p>
          {error && (
            <p className={styles.Error} role="alert">
              {error}
            </p>
          )}
          <AlertDialog.Actions>
            <AlertDialog.Close disabled={running}>Cancel</AlertDialog.Close>
            <Button loading={running} onClick={() => void seed()}>
              Seed
            </Button>
          </AlertDialog.Actions>
        </AlertDialog.Popup>
      </AlertDialog.Root>
    </Card.Root>
  );
}

function failureText(reason: unknown): string {
  return isServerAnswer(reason)
    ? 'The seed failed and nothing was created. Try again.'
    : 'The server did not answer, so the project may exist already. Check your projects before you try again.';
}
