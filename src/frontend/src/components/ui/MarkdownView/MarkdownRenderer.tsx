import type { ComponentPropsWithoutRef } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from '@/components/ui/Link';
import styles from './MarkdownView.module.scss';

// research R-10. Raw HTML is dropped (skipHtml), and react-markdown's default urlTransform removes
// javascript: and other unsafe protocols from links and image sources before these components see them.

function MarkdownLink({ href, children }: ComponentPropsWithoutRef<'a'>) {
  // An empty href is what remains of a removed unsafe address: keep the text, drop the link
  if (!href) {
    return <span>{children}</span>;
  }

  return (
    <Link href={href} external>
      {children}
    </Link>
  );
}

/** An image becomes a link to it, so a preview never fetches from another site */
function MarkdownImage({ src, alt }: ComponentPropsWithoutRef<'img'>) {
  const label = alt?.trim() || 'Image';
  if (typeof src !== 'string' || !src) {
    return <span>{label}</span>;
  }

  return (
    <Link href={src} external>
      {`Image: ${label}`}
    </Link>
  );
}

/** A GFM task list box: read-only, and named, since the list item text is not its label */
function MarkdownCheckbox({ type, checked }: ComponentPropsWithoutRef<'input'>) {
  if (type !== 'checkbox') {
    return null;
  }

  return <input type="checkbox" checked={Boolean(checked)} disabled readOnly aria-label={checked ? 'Done' : 'Not done'} />;
}

/** Wide tables scroll inside their own box instead of widening the page */
function MarkdownTable({ children }: ComponentPropsWithoutRef<'table'>) {
  return (
    // A scrollable region must be reachable by keyboard; the label names it for screen readers
    <div className={styles.TableScroll} tabIndex={0} role="region" aria-label="Table">
      <table>{children}</table>
    </div>
  );
}

// Each component reads only the props it needs, so react-markdown's `node` never reaches the DOM
const components: Components = {
  a: MarkdownLink,
  input: MarkdownCheckbox,
  img: MarkdownImage,
  table: MarkdownTable,
};

const remarkPlugins = [remarkGfm];

/** Renders Markdown source; MarkdownView wraps it with lazy loading and the empty message */
export default function MarkdownRenderer({ source }: { source: string }) {
  return (
    <Markdown remarkPlugins={remarkPlugins} components={components} skipHtml>
      {source}
    </Markdown>
  );
}
