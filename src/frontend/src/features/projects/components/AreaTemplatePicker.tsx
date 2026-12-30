import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { InlineError } from '@/components/ui/InlineError';
import { formatPercent } from '@/lib/numbers';
import { areaTemplates, type AreaTemplate } from '../areaTemplates';
import styles from './AreaTemplatePicker.module.scss';

export interface AreaTemplatePickerProps {
  /** Creates the areas of the template */
  onApply: (templateId: AreaTemplate['id']) => void;
  /** Adds one empty area instead of a template */
  onAddArea: () => void;
  /** The template being applied; while set, nothing else can be chosen */
  pending?: AreaTemplate['id'];
  /** Why the last application failed */
  error?: string;
}

/** The Areas section of a project without areas: what areas are, the two templates, and a start by hand (FR-019) */
export function AreaTemplatePicker({ onApply, onAddArea, pending, error }: AreaTemplatePickerProps) {
  const [lastApplied, setLastApplied] = useState<AreaTemplate['id']>();
  const busy = pending !== undefined;

  const apply = (templateId: AreaTemplate['id']) => {
    setLastApplied(templateId);
    onApply(templateId);
  };

  return (
    // A size container, so the cards can be as wide as the section and never wider
    <div className={styles.Root}>
      <EmptyState
        title="This project has no areas yet"
        action={
          <div className={styles.Picker}>
            <ul className={styles.Templates} aria-label="Templates">
              {areaTemplates.map((template) => (
                <Card.Root key={template.id} render={<li />} className={styles.Template}>
                  <Card.Header>
                    <Card.Title>{template.name}</Card.Title>
                  </Card.Header>
                  <Card.Body>
                    <ul className={styles.Areas}>
                      {template.areas.map((area) => (
                        <li key={area.name} className={styles.Area}>
                          <span>{area.name}</span>
                          <span className={styles.Share}>{formatPercent(area.targetWorkloadShare)}</span>
                        </li>
                      ))}
                    </ul>
                  </Card.Body>
                  <Card.Footer>
                    <Button
                      variant="primary"
                      loading={pending === template.id}
                      disabled={busy && pending !== template.id}
                      onClick={() => apply(template.id)}
                    >
                      {/* Part of the text, not aria-label, so the name holds while the button shows progress */}
                      Apply<span className={styles.SrOnly}> {template.name}</span>
                    </Button>
                  </Card.Footer>
                </Card.Root>
              ))}
            </ul>
            {error && (
              <InlineError message={error} onRetry={lastApplied && !busy ? () => apply(lastApplied) : undefined} />
            )}
            <Button variant="secondary" iconStart={<Plus />} disabled={busy} onClick={onAddArea}>
              Add an area yourself
            </Button>
          </div>
        }
      >
        <p>
          Areas split a project into large parts of work that need different specialities, such as analysis, design or
          implementation. Each area gets a share of the project&apos;s effort. Later, requirements, work breakdowns and
          estimates are kept per area.
        </p>
      </EmptyState>
    </div>
  );
}
