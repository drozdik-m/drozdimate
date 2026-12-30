import type { ComponentPropsWithoutRef } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from '@/components/ui/Link';
import { ProseTable } from '@/components/ui/Prose';
import { plainNumber } from '@/lib/numbers';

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

function MarkdownTable({ children }: ComponentPropsWithoutRef<'table'>) {
  return <ProseTable>{children}</ProseTable>;
}

/**
 * The headings of a text stand below the headings of the page, which end at level 2, so they rank from level 3 on.
 * HTML has six levels; the two below them are told to assistive technology only. The look stays that of the written level.
 */
function headingOf(writtenLevel: 1 | 2 | 3 | 4 | 5 | 6) {
  const level = writtenLevel + 2;

  return function MarkdownHeading({ children }: ComponentPropsWithoutRef<'h1'>) {
    if (level > 6) {
      return (
        <div role="heading" aria-level={level} data-look={writtenLevel}>
          {children}
        </div>
      );
    }
    const Heading = `h${plainNumber(level)}` as 'h3' | 'h4' | 'h5' | 'h6';
    return <Heading data-look={writtenLevel}>{children}</Heading>;
  };
}

// Each component reads only the props it needs, so react-markdown's `node` never reaches the DOM
const components: Components = {
  a: MarkdownLink,
  h1: headingOf(1),
  h2: headingOf(2),
  h3: headingOf(3),
  h4: headingOf(4),
  h5: headingOf(5),
  h6: headingOf(6),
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
