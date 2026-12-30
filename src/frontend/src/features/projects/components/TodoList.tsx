import { ArrowRight, CircleCheck } from 'lucide-react';
import { InlineError } from '@/components/ui/InlineError';
import { LoadingState } from '@/components/ui/LoadingState';
import { cx } from '@/lib/cx';
import type { Loadable } from '../api/loadable';
import { textsOfTodo, todoGroups, type SummaryTodo } from '../summary/todos';
import { PartLink } from './PartLink';
import { SectionLink } from './SectionLink';
import styles from './TodoList.module.scss';

export interface TodoListProps {
  projectId: string;
  todos: readonly SummaryTodo[];
  /** Whether everything could be checked. Until then the list never says that nothing is left */
  checks: Loadable<object>;
}

/** What is missing or worth a check, each with a link to its place (015 FR-012, 016 FR-014) */
export function TodoList({ projectId, todos, checks }: TodoListProps) {
  return (
    <div className={styles.Root}>
      {todoGroups.map(({ title, isWarning, kinds }) => {
        const inGroup = todos.filter(({ kind }) => kinds.includes(kind));
        return (
          inGroup.length > 0 && (
            <div key={title} className={cx(styles.Group, isWarning && styles.Warning)}>
              <h4 className={styles.Title}>{title}</h4>
              <ul className={styles.List}>
                {inGroup.map((todo) => (
                  <Todo key={todo.kind} projectId={projectId} todo={todo} />
                ))}
              </ul>
            </div>
          )
        );
      })}
      {checks.state === 'loaded' && todos.length === 0 && (
        <p className={styles.Done}>
          <CircleCheck className={styles.Icon} aria-hidden="true" />
          Nothing is left to do.
        </p>
      )}
      {checks.state === 'failed' && (
        <InlineError
          message="Some checks could not be made, because a part of the project could not be loaded."
          onRetry={checks.onRetry}
          retrying={checks.retrying}
        />
      )}
      {checks.state === 'loading' && <LoadingState label="Checking the project…" />}
    </div>
  );
}

function Todo({ projectId, todo }: { projectId: string; todo: SummaryTodo }) {
  const { number, finding, advice, link, leadsTo } = textsOfTodo(todo);
  const linkContent = (
    <>
      {link}
      {/* Several links can have the same words, which say little without the row */}
      <span className={styles.SrOnly}>
        : {number} {finding}
      </span>
      <ArrowRight className={styles.Arrow} aria-hidden="true" />
    </>
  );

  return (
    <li className={styles.Todo}>
      <span className={styles.Number}>{number}</span>{' '}
      <span className={styles.Text}>
        <strong>{finding}</strong> {advice}
      </span>{' '}
      <span className={styles.Link}>
        {'part' in leadsTo ? (
          <PartLink projectId={projectId} part={leadsTo.part}>
            {linkContent}
          </PartLink>
        ) : (
          <SectionLink projectId={projectId} to={leadsTo.section} hash={leadsTo.hash}>
            {linkContent}
          </SectionLink>
        )}
      </span>
    </li>
  );
}
