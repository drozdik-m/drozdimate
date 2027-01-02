import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadMarkdownRenderer } from '@/components/ui/MarkdownView';
import { useToast } from '@/components/ui/Toast';
import { useCurrentUser } from '@/features/auth';
import { ApiError } from '@/lib/api/errors';
import { projectExportQuery, projectKeys } from '../api';
import { isVariantGone } from '../api/errors';
import { ProjectGoneNotice } from '../components/ProjectGoneNotice';
import { ReportBar, type ReportState } from '../components/ReportBar';
import { ReportHeader } from '../components/ReportHeader';
import { ReportSection } from '../components/ReportSection';
import type { ExportContent } from '../export/blocks';
import { buildExport } from '../export/exportContent';
import { useExport } from '../export/exportContext';
import { partsFromText } from '../export/exportParts';
import { exportDayForFile, exportTexts } from '../export/exportTexts';
import { useHoldSession } from '../hooks/useHoldSession';
import { useEffortUnit } from '../summary/useEffortUnit';
import styles from './ProjectReportPage.module.scss';

export interface ProjectReportPageProps {
  projectId: string;
  /** Ids of parts separated by commas, as in the address (017 R-12) */
  parts: string;
  /** The id of a variant, as in the address. `null` for all work */
  variantId: string | null;
}

/** The chosen parts as a document for paper. Opened by "Export PDF", it prints once, as soon as everything is on the page (017 FR-022) */
export function ProjectReportPage({ projectId, parts, variantId }: ProjectReportPageProps) {
  const [unit] = useEffortUnit();
  const { note, printRequest, setPrintRequest } = useExport();
  const { displayName } = useCurrentUser();
  // The note lives only in the memory of this page, so an ended session must not leave it
  useHoldSession(true);

  // Taken from the shared state at once, so the report does not print again in the history
  const [request] = useState(printRequest);
  useEffect(() => setPrintRequest(undefined), [setPrintRequest]);

  const chosen = useMemo(() => partsFromText(parts), [parts]);
  const hasDocuments = chosen.has('documents');
  const answer = useQuery(projectExportQuery(projectId, variantId, hasDocuments));
  const renderer = useQuery({ ...markdownRendererQuery, enabled: hasDocuments });

  // Built once: with new documents in every render, each of them would be formatted again
  const content = useMemo(() => answer.data && buildExport(answer.data, chosen, unit, note), [answer.data, chosen, unit, note]);
  const documentCount = content ? documentCountOf(content) : 0;
  const [shownCount, setShownCount] = useState(0);

  const isLeaving = useLeaveWithoutVariant(projectId, isVariantGone(answer.error, variantId));

  const state = ((): ReportState => {
    if (isLeaving) {
      return { kind: 'loading' };
    }
    if (answer.isError || renderer.isError) {
      return {
        kind: 'failed',
        onRetry: () => void Promise.all([answer, renderer].filter(({ isError }) => isError).map(({ refetch }) => refetch())),
        retrying: answer.isFetching || renderer.isFetching,
      };
    }
    if (!content || (hasDocuments && !renderer.isSuccess)) {
      return { kind: 'loading' };
    }
    if (content.sections.length === 0) {
      return { kind: 'empty' };
    }
    return shownCount < documentCount ? { kind: 'preparing', documentNumber: shownCount + 1, documentCount } : { kind: 'ready' };
  })();
  const isShown = state.kind === 'preparing' || state.kind === 'ready';

  usePrintOnce(request !== undefined && state.kind === 'ready');
  usePageTitle(isShown && content ? fileNameOf(content) : undefined);
  const headingRef = useFocusWhenShown(isShown);

  return (
    <div className={styles.Root}>
      {answer.error instanceof ApiError && answer.error.status === 404 && <ProjectGoneNotice />}
      <ReportBar projectId={projectId} state={state} isChangeMissing={request?.isEverythingStored === false} onPrint={() => window.print()} />
      {isShown && content && (
        // Everything but this element is hidden while it is printed, see styles/_print.scss
        <article data-print="" aria-label="Report" className={styles.Report}>
          <ReportHeader {...content} memberName={displayName ?? undefined} headingRef={headingRef} />
          {content.sections.map((section) => (
            <ReportSection key={section.key} section={section} onDocumentsShown={setShownCount} />
          ))}
        </article>
      )}
    </div>
  );
}

/** Loaded before the first document is shown, so that nothing prints "Loading preview" (017 R-08) */
const markdownRendererQuery = {
  queryKey: ['markdown-renderer'],
  queryFn: async () => {
    await loadMarkdownRenderer();
    return true;
  },
  staleTime: 'static',
  networkMode: 'always',
} as const;

const fileNameOf = ({ projectName, variantName, exportedAt }: ExportContent) =>
  [projectName, ...(variantName === undefined ? [] : [variantName]), 'estimate', exportDayForFile(exportedAt)].join(' - ');

const documentCountOf = ({ sections }: ExportContent) =>
  sections.flatMap(({ blocks }) => blocks).reduce((count, block) => count + (block.kind === 'documents' ? block.documents.length : 0), 0);

/** A variant that is gone leads to Export, where another one can be chosen (018 FR-031). Returns whether that happens */
function useLeaveWithoutVariant(projectId: string, isGone: boolean): boolean {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const toast = useToast();
  // The toasts change with each message, which must not send another one
  const hasLeft = useRef(false);

  useEffect(() => {
    if (!isGone || hasLeft.current) {
      return;
    }
    hasLeft.current = true;
    // Deleted by someone else, it may still be offered
    void queryClient.invalidateQueries({ queryKey: projectKeys.variants(projectId) });
    toast.error({ title: exportTexts.variantGone });
    void navigate({ to: '/projects/$projectId/export', params: { projectId }, replace: true });
  }, [isGone, projectId, navigate, queryClient, toast]);

  return isGone;
}

/** Opens the print dialog the first time `isReady` is true, when the fonts are there too */
function usePrintOnce(isReady: boolean) {
  const hasPrinted = useRef(false);

  useEffect(() => {
    if (!isReady || hasPrinted.current) {
      return;
    }
    let isOpen = true;
    void document.fonts.ready.then(() => {
      if (isOpen && !hasPrinted.current) {
        hasPrinted.current = true;
        window.print();
      }
    });
    return () => {
      isOpen = false;
    };
  }, [isReady]);
}

/** Browsers suggest the title of the page as the name of the PDF */
function usePageTitle(title: string | undefined) {
  useEffect(() => {
    if (title === undefined) {
      return;
    }
    const titleBefore = document.title;
    document.title = title;
    return () => {
      document.title = titleBefore;
    };
  }, [title]);
}

/** Moves the focus to the heading of the report when it appears, unless the person has moved on to the bar meanwhile */
function useFocusWhenShown(isShown: boolean) {
  const router = useRouter();
  const headingRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (isShown && router.state.location.state.focusHeading && document.activeElement === document.body) {
      headingRef.current?.focus();
    }
  }, [isShown, router]);

  return headingRef;
}
