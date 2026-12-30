import type { ComponentType } from 'react';
import type { MarkdownRendererProps } from './MarkdownRenderer';

type Renderer = ComponentType<MarkdownRendererProps>;

/** Empty until the renderer was loaded beforehand */
export const loadedRenderer: { current?: Renderer } = {};

/**
 * Loads the renderer of `MarkdownView` before the first text is shown, so none ever says "Loading preview".
 * For a page that is printed as soon as everything is on it. It rejects when the renderer cannot be loaded.
 */
export async function loadMarkdownRenderer(): Promise<void> {
  loadedRenderer.current = (await import('./MarkdownRenderer')).default;
}
