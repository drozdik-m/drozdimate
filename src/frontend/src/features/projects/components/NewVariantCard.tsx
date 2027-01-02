import { Plus } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { InlineInput } from '@/components/ui/InlineEdit';
import { useNewRowInput } from '../hooks/useNewRowInput';
import { maxVariants } from '../limits';
import { variantNameSchema } from '../schemas';
import { variantLimitMessage } from '../variants/variantMessages';
import styles from './NewVariantCard.module.scss';

export interface NewVariantCardProps {
  /** The names of all variants of the project */
  names: readonly string[];
  /** Stores a valid name. The input stays open for the next one */
  onAdd: (name: string) => void;
  /** The typed name, `undefined` while empty */
  onDraftChange?: (name: string | undefined) => void;
}

/** The place after the last card: a button that turns into an input for the name */
export function NewVariantCard({ names, onAdd, onDraftChange }: NewVariantCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const takeFocusBack = useRef(false);
  const isFull = names.length >= maxVariants;

  useEffect(() => {
    if (!isOpen && takeFocusBack.current) {
      takeFocusBack.current = false;
      buttonRef.current?.focus();
    }
  }, [isOpen]);

  return (
    <div className={styles.Root}>
      {names.length === 0 && <p className={styles.Text}>Add a variant to choose which modules it contains.</p>}
      {isFull ? (
        <p className={styles.Text}>{variantLimitMessage}</p>
      ) : isOpen ? (
        <NameInput
          names={names}
          onAdd={onAdd}
          onDraftChange={onDraftChange}
          onClose={(byKeyboard) => {
            takeFocusBack.current = byKeyboard;
            setIsOpen(false);
          }}
        />
      ) : (
        <Button ref={buttonRef} variant="secondary" size="sm" iconStart={<Plus />} data-part="add" onClick={() => setIsOpen(true)}>
          Add variant
        </Button>
      )}
    </div>
  );
}

function NameInput({ names, ...handlers }: NewVariantCardProps & { onClose: (byKeyboard: boolean) => void }) {
  const schema = useMemo(() => variantNameSchema(names), [names]);
  const { rowRef, inputProps } = useNewRowInput({ ...handlers, schema });
  return (
    <div ref={rowRef} className={styles.Input}>
      <InlineInput {...inputProps} label="New variant" placeholder="Name, such as “Basic user”" wrap />
    </div>
  );
}
