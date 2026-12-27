import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import type { ChangeFailure } from '../changes/pendingChange';
import styles from './FailureActions.module.scss';

/** What a person can do about something typed that is not stored */
export interface FailureHandlers<Field extends string> {
  onRetry: (id: string, field: Field) => void;
  onDiscard: (id: string, field: Field) => void;
  onLoadLatest: (id: string, field: Field) => void;
}

export interface FailureActionsProps<Field extends string> {
  id: string;
  field: Field;
  /** What was not stored, in words that follow the name of each button, such as "the description of Login" */
  what: string;
  failure: ChangeFailure;
  /** Off when the same change can never be stored */
  canRetry?: boolean;
  /** More about what was typed */
  children?: ReactNode;
  actions: FailureHandlers<Field>;
}

/** Why something typed is not stored and what can be done about it. A toast has announced it already */
export function FailureActions<Field extends string>({ id, field, what, failure, canRetry = true, children, actions }: FailureActionsProps<Field>) {
  const context = <span className={styles.SrOnly}> {what}</span>;

  return (
    <RowProblem>
      <p>
        <strong>Not saved.</strong> {failure.message}
      </p>
      {children}
      {failure.reason === 'changed' ? (
        <Button size="sm" variant="secondary" onClick={() => actions.onLoadLatest(id, field)}>
          Load latest{context}
        </Button>
      ) : (
        <>
          {canRetry && (
            <Button size="sm" variant="secondary" onClick={() => actions.onRetry(id, field)}>
              Retry{context}
            </Button>
          )}
          <Button size="sm" variant="ghost" onClick={() => actions.onDiscard(id, field)}>
            Discard{context}
          </Button>
        </>
      )}
    </RowProblem>
  );
}

/** The box of a problem below a row */
export function RowProblem({ children }: { children: ReactNode }) {
  return <div className={styles.Problem}>{children}</div>;
}
