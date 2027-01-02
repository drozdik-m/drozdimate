import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';

export interface VariantsExplainedProps {
  onAddModule: () => void;
}

/** The section without a module: what modules are, and the first step (FR-013) */
export function VariantsExplained({ onAddModule }: VariantsExplainedProps) {
  return (
    <EmptyState
      title="Offer more than one version of this project"
      action={
        <Button iconStart={<Plus />} data-part="add" onClick={onAddModule}>
          Add module
        </Button>
      }
    >
      <p>
        A module is a piece of the project. Pieces can be combined into a plan. Module examples: “Profile picture”, “Online payments”, “Outage map”. Work without
        a module is always included in all variants.
      </p>
    </EmptyState>
  );
}
