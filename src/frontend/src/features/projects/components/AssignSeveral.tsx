import { Blocks } from 'lucide-react';
import type { ReactNode, Ref } from 'react';
import { Button } from '@/components/ui/Button';
import { AssignArea, type AssignAreaProps } from './AssignArea';
import { AssignBar, type AssignBarProps } from './AssignBar';

export interface AssignSeveralButtonProps {
  ref: Ref<HTMLButtonElement>;
  onClick: () => void;
}

/** Starts "Assign several". Only in a project with modules */
export function AssignSeveralButton(props: AssignSeveralButtonProps) {
  return (
    <Button size="sm" variant="secondary" iconStart={<Blocks />} {...props}>
      Assign several
    </Button>
  );
}

export interface AssignSeveralAreaProps {
  areaProps: Omit<AssignAreaProps, 'children'>;
  barProps: AssignBarProps;
  /** The list */
  children: ReactNode;
}

/** A list, with the bar above it while several of its entries are being assigned */
export function AssignSeveralArea({ areaProps, barProps, children }: AssignSeveralAreaProps) {
  return (
    <AssignArea {...areaProps}>
      {areaProps.active && <AssignBar {...barProps} />}
      {children}
    </AssignArea>
  );
}
