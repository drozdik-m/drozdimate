import { Link as RouterLink } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { CircleCheck } from 'lucide-react';
import { InlineError } from '@/components/ui/InlineError';
import { Link } from '@/components/ui/Link';
import { LoadingState } from '@/components/ui/LoadingState';
import type { Loadable } from '../api/loadable';
import { textsOfTodo, todoGroups, type SummaryPart, type SummaryTodo } from '../summary/todos';
import { SectionLink } from './SectionLink';
import styles from './TodoList.module.scss';

export interface TodoListProps {
  projectId: string;
  todos: readonly SummaryTodo[];
  /** Whether everything could be checked. Until then the list never says that nothing is left */
  checks: Loadable<object>;
}

/** What is missing or worth a check, each with a link to its place (015 FR-012) */
export function TodoList({ projectId, todos, checks }: TodoListProps) {
  return (
    <div className={styles.Root}>
      {todoGroups.map(({ title, kinds }) => {
        const inGroup = todos.filter(({ kind }) => kinds.includes(kind));
        return (
          inGroup.length > 0 && (
            <div key={title}>
              <h4 className={styles.Title}>{title}</h4>
              <ul className={styles.List}>
                {inGroup.map((todo) => {
                  const { finding, advice, leadsTo } = textsOfTodo(todo);
                  return (
                    <li key={todo.kind}>
                      {typeof leadsTo === 'string' ? (
                        <SectionLink projectId={projectId} to={leadsTo}>
                          {finding}
                        </SectionLink>
                      ) : (
                        <PartLink projectId={projectId} part={leadsTo.part}>
                          {finding}
                        </PartLink>
                      )}{' '}
                      {advice}
                    </li>
                  );
                })}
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

/** Leads to another part of the Summary, whose heading gets the focus */
function PartLink({ projectId, part, children }: { projectId: string; part: SummaryPart; children: ReactNode }) {
  return (
    <Link
      href={`/projects/${projectId}/summary#${part}`}
      // Pressed again, the address stays the same, so the page would not notice
      onClick={() => document.getElementById(part)?.focus()}
      render={<RouterLink to="/projects/$projectId/summary" params={{ projectId }} hash={part} />}
    >
      {children}
    </Link>
  );
}
