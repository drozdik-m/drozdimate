import type { ComponentPropsWithoutRef } from 'react';
import Markdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Link } from '@/components/ui/Link';
import { ProseTable } from '@/components/ui/Prose';
import { plainNumber } from '@/lib/numbers';
import type { HeadingLevel } from './headingLevel';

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
 * The headings of a text stand below the headings of the page, so its first level ranks at `firstLevel`.
 * HTML has six levels; those below them are told to assistive technology only. The look stays that of the written level.
 */
function headingOf(writtenLevel: 1 | 2 | 3 | 4 | 5 | 6, firstLevel: HeadingLevel) {
  const level = firstLevel + writtenLevel - 1;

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
const componentsFrom = (firstLevel: HeadingLevel): Components => ({
  a: MarkdownLink,
  h1: headingOf(1, firstLevel),
  h2: headingOf(2, firstLevel),
  h3: headingOf(3, firstLevel),
  h4: headingOf(4, firstLevel),
  h5: headingOf(5, firstLevel),
  h6: headingOf(6, firstLevel),
  input: MarkdownCheckbox,
  img: MarkdownImage,
  table: MarkdownTable,
});

// Made once for each level, because new components would make React build the whole text again
const components: Readonly<Record<HeadingLevel, Components>> = { 3: componentsFrom(3), 4: componentsFrom(4), 5: componentsFrom(5) };

const remarkPlugins = [remarkGfm];

export interface MarkdownRendererProps {
  source: string;
  headingLevel?: HeadingLevel;
}

/** Renders Markdown source; MarkdownView wraps it with lazy loading and the empty message */
export default function MarkdownRenderer({ source, headingLevel = 3 }: MarkdownRendererProps) {
  return (
    <Markdown remarkPlugins={remarkPlugins} components={components[headingLevel]} skipHtml>
      {source}
    </Markdown>
  );
}
