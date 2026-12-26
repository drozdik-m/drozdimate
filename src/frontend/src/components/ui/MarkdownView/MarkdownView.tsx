import { lazy, Suspense } from 'react';
import { LoadingState } from '@/components/ui/LoadingState';
import { Prose } from '@/components/ui/Prose';
import { cx } from '@/lib/cx';
import styles from './MarkdownView.module.scss';

// The Markdown parser loads on first use, so pages that never preview do not download it (research R-10)
const MarkdownRenderer = lazy(() => import('./MarkdownRenderer'));

export interface MarkdownViewProps {
  /** Markdown source, shown formatted */
  source: string;
  /** Shown when the source is empty or only whitespace */
  emptyText?: string;
  /** Layout only, such as margin */
  className?: string;
}

/**
 * Formatted, read-only Markdown with GitHub extensions (tables, task lists, strikethrough).
 * Raw HTML is dropped, unsafe links are removed, links open in a new tab and images show as links.
 */
export function MarkdownView({ source, emptyText = 'Nothing to preview', className }: MarkdownViewProps) {
  if (source.trim() === '') {
    return <p className={cx(styles.Empty, className)}>{emptyText}</p>;
  }

  return (
    <Prose className={className}>
      <Suspense fallback={<LoadingState label="Loading preview" />}>
        <MarkdownRenderer source={source} />
      </Suspense>
    </Prose>
  );
}
