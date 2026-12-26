import { Collapsible } from '@/components/ui/Collapsible';
import { Prose } from '@/components/ui/Prose';
import { calculationText, calculationTitle } from '../estimation/settingsTexts';

export interface CalculationExplainedProps {
  /** Goes on the title button, so a link can lead to it */
  id?: string;
  /** Open at first, for a link that leads here */
  defaultOpen?: boolean;
}

/** The formulas behind expected efforts and ranges, closed until someone wants them (FR-036) */
export function CalculationExplained({ id, defaultOpen }: CalculationExplainedProps) {
  return (
    <Collapsible id={id} title={calculationTitle} headingLevel={3} defaultOpen={defaultOpen}>
      <Prose>{calculationText}</Prose>
    </Collapsible>
  );
}
