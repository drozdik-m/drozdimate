import { focusManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { currentUser, problem, projectList, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
import { projectId as shopId, projectServers } from '@/test/projectServers';
import { renderWithRouter } from '@/test/renderWithRouter';
import { testProject, testProjectAnswers, testProjectExportAnswer } from '@/test/testProject';
import { variantExample } from '@/test/variantExample';
import { exportParts, partsToText, presetParts, type ExportPartId } from './export/exportParts';

const projectId = testProject.project.id;
const base = `/projects/${projectId}`;
const documentCount = testProject.export.documents.filter(({ state }) => state === 'current').length;

const print = vi.fn();
const report = () => screen.findByRole('article', { name: 'Report' });
const printButton = () => screen.getByRole('button', { name: 'Print or save as PDF' });
const documentsOnPage = () => screen.getAllByRole('article').length - 1;
const addressOf = (parts: Iterable<ExportPartId>) => `${base}/export/report?parts=${partsToText(new Set(parts))}`;

const answerExport = (answer: (withDocuments: boolean) => Response | Promise<Response>) =>
  server.use(http.get('*/api/projects/:id/export', ({ request }) => answer(request.url.includes('documents=true'))));

async function open(at: string) {
  const app = renderWithRouter(routeTree, { initialPath: at });
  await screen.findByRole('heading', { level: 1, name: 'Test project' });
  return app;
}

/** Presses "Export PDF" on the page Export after `prepare` */
async function exportPdf(prepare: () => Promise<void> = () => Promise.resolve()) {
  const app = await open(`${base}/export`);
  const button = await screen.findByRole('button', { name: 'Export PDF' });
  await prepare();
  await userEvent.click(button);
  return app;
}

beforeEach(() => {
  window.localStorage.clear();
  print.mockClear();
  vi.stubGlobal('print', print);
  // jsdom loads no fonts
  Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
  document.title = 'Drozdimate';
  server.use(
    currentUser({ displayName: 'Jana Nováková', email: 'jana@example.com' }),
    projectList(),
    http.get('*/api/projects/:id', () => HttpResponse.json(testProjectAnswers.project)),
    http.get('*/api/projects/:id/areas', () => HttpResponse.json(testProjectAnswers.areas)),
    http.get('*/api/projects/:id/work-items', () => HttpResponse.json(testProjectAnswers.workItems)),
    http.get('*/api/projects/:id/risks', () => HttpResponse.json(testProjectAnswers.risks)),
    http.get('*/api/projects/:id/boundaries', () => HttpResponse.json(testProjectAnswers.boundaries)),
    http.get('*/api/projects/:id/documents', () => HttpResponse.json(testProjectAnswers.documents)),
  );
  answerExport((withDocuments) => HttpResponse.json(testProjectExportAnswer(withDocuments)));
});

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, 'fonts');
});

describe('"Export PDF"', () => {
  it('opens the report of a client with the note and prints it once', async () => {
    await exportPdf(async () => {
      await userEvent.type(screen.getByRole('textbox', { name: 'Note (optional)' }), 'Valid until 31 January');
    });

    const text = plainSpaces((await report()).textContent);
    expect(text).toContain('by Jana Nováková · Effort in MH');
    expect(text).toContain('Valid until 31 January');
    expect(text).toContain('Expected effort3,034.9 MH2,614 to 3,455 MH at 80 %');
    expect(text).not.toMatch(/2,529|warranty|not estimated|Risks are not included/i);
    expect(text).not.toContain('jana@example.com');
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
    expect(screen.getByRole('heading', { level: 2, name: 'Test project' })).toHaveFocus();
  });

  it('prints only after the last document', async () => {
    const shownWhenPrinted: number[] = [];
    print.mockImplementation(() => shownWhenPrinted.push(documentsOnPage()));

    await exportPdf(() => userEvent.click(screen.getByRole('radio', { name: 'Developer' })));

    await waitFor(() => expect(print).toHaveBeenCalledOnce(), { timeout: 10_000 });
    expect(shownWhenPrinted).toEqual([documentCount]);
    expect(screen.queryByText('Loading preview')).not.toBeInTheDocument();
  });

  it('keeps the ticks and the note for the way back, and does not print again in the history', async () => {
    const { router } = await exportPdf(async () => {
      await userEvent.click(screen.getByRole('checkbox', { name: 'Risk list' }));
      await userEvent.type(screen.getByRole('textbox', { name: 'Note (optional)' }), 'Text');
    });
    await waitFor(() => expect(print).toHaveBeenCalledOnce());

    await userEvent.click(screen.getByRole('link', { name: 'Back to Export' }));
    expect(await screen.findByRole('checkbox', { name: 'Risk list' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Note (optional)' })).toHaveValue('Text');
    expect(screen.getByRole('heading', { level: 2, name: 'Export' })).toHaveFocus();

    act(() => router.history.back());
    await report();
    await waitFor(() => expect(printButton()).not.toHaveAttribute('aria-disabled', 'true'));
    expect(print).toHaveBeenCalledOnce();
  });

  it('does not print a report that could not be loaded, until a retry works', async () => {
    answerExport(() => problem(500));
    await exportPdf();

    expect(await screen.findByText('The report could not be loaded.')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Report' })).not.toBeInTheDocument();
    expect(printButton()).toHaveAttribute('aria-disabled', 'true');
    expect(print).not.toHaveBeenCalled();

    answerExport((withDocuments) => HttpResponse.json(testProjectExportAnswer(withDocuments)));
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await report();
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
  });
});

describe('the address of a report', () => {
  it('shows its parts without a note and without the print dialog', async () => {
    await open(addressOf(['final-numbers', 'risk-list']));

    const sections = within(await report()).getAllByRole('heading', { level: 3 });
    expect(sections.map(({ textContent }) => textContent)).toEqual(['Final number', 'Risk list']);
    expect(print).not.toHaveBeenCalled();
    await userEvent.click(printButton());
    expect(print).toHaveBeenCalledOnce();
  });

  it('ignores unknown parts and details without their part', async () => {
    await open(`${base}/export/report?parts=nonsense,boundary-details,final-numbers`);

    const sections = within(await report()).getAllByRole('heading', { level: 3 });
    expect(sections.map(({ textContent }) => textContent)).toEqual(['Final number']);
  });

  it.each(['', '?parts=nonsense', '?parts=work-item-details'])('leads to Export without a part: "%s"', async (search) => {
    const { router } = await open(`${base}/export/report${search}`);

    expect(await screen.findByRole('radiogroup', { name: 'Preset' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`${base}/export`);
  });

  it('marks Export in the menu', async () => {
    await open(addressOf(['boundaries']));

    expect(within(screen.getByRole('navigation', { name: 'Project sections' })).getByRole('link', { name: 'Export' })).toHaveAttribute('aria-current');
  });
});

describe('the report of a variant', () => {
  const parts = 'parts=boundaries,left-out-modules';
  async function openShop(search: string, content = variantExample()) {
    const fake = projectServers(content);
    const app = renderWithRouter(routeTree, { initialPath: `/projects/${shopId}/export/report?${search}` });
    await screen.findByRole('heading', { level: 1, name: 'Shop' });
    return { ...app, fake };
  }

  it('shows the variant of the address, whatever this device has chosen', async () => {
    const content = variantExample();
    window.localStorage.setItem(`drozdimate.variant.${shopId}`, content.variants[1].id);
    const { router } = await openShop(`${parts}&variant=${content.variants[0].id}`, content);

    const text = plainSpaces((await report()).textContent);
    expect(text).toMatch(/^ShopVariant: Basic user/);
    expect(text).toContain('Profile picture');
    expect(text).toContain('Uploading and storing a photo.');
    expect(text).toContain('Single sign-on');
    expect(text).not.toContain('No video');
    expect(document.title).toMatch(/^Shop - Basic user - estimate - \d{4}-\d{2}-\d{2}$/);
    expect(router.state.location.search).toEqual({ parts: 'boundaries,left-out-modules', variant: content.variants[0].id });
  });

  it('is of all work without one, and mentions no variant', async () => {
    const { fake } = await openShop(parts);

    const text = (await report()).textContent;
    expect(fake.api.exported).toEqual([null]);
    expect(text).toContain('No video');
    expect(text).not.toMatch(/variant|all work/i);
    expect(document.title).toMatch(/^Shop - estimate - /);
  });

  it.each(['01a00000-0000-7000-8000-00000000dead', 'nonsense'])('leads to Export when the variant "%s" is not there', async (id) => {
    const { router } = await openShop(`${parts}&variant=${id}`);

    expect(await screen.findByText('This variant no longer exists.')).toBeInTheDocument();
    expect(await screen.findByRole('radiogroup', { name: 'Preset' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/projects/${shopId}/export`);
    expect(print).not.toHaveBeenCalled();
  });
});

describe('the report', () => {
  const topParts = exportParts.filter(({ detailOf }) => detailOf === undefined);

  it.each(topParts)('has nothing of the parts that are not ticked: $name', async ({ id, name }) => {
    await open(addressOf([id]));

    const sections = within(await report()).getAllByRole('heading', { level: 3 });
    expect(sections.map(({ textContent }) => textContent)).toEqual([name]);
  });

  it('has nothing to press and no link into the app', async () => {
    await open(addressOf(presetParts.developer));
    const page = await report();
    await waitFor(() => expect(documentsOnPage()).toBe(documentCount), { timeout: 5_000 });

    expect(within(page).queryByRole('button')).not.toBeInTheDocument();
    const links = within(page).queryAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links.filter((href) => !href?.startsWith('http'))).toEqual([]);
  });

  it('leaves out a member without a name, and never shows the e-mail address', async () => {
    server.use(currentUser({ displayName: null, email: 'jana@example.com' }));
    await open(addressOf(['final-numbers']));

    const text = plainSpaces((await report()).textContent);
    expect(text).toMatch(/Exported on \d+ \w+ \d{4} · Effort in MH/);
    expect(text).not.toContain('jana@example.com');
  });

  it('names the page for the file only while it is open', async () => {
    const { router } = await open(addressOf(['final-numbers']));
    await report();
    expect(document.title).toMatch(/^Test project - estimate - \d{4}-\d{2}-\d{2}$/);

    await router.navigate({ to: '/projects/$projectId/export', params: { projectId } });
    await screen.findByRole('radiogroup', { name: 'Preset' });
    expect(document.title).toBe('Drozdimate');
  });

  it('says that there is nothing to export', async () => {
    answerExport(() => HttpResponse.json({ ...testProjectExportAnswer(false), boundaries: [] }));
    await open(addressOf(['boundaries']));

    expect(await screen.findByText('There is nothing to export yet.')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Report' })).not.toBeInTheDocument();
    expect(printButton()).toHaveAttribute('aria-disabled', 'true');
  });

  it('is not loaded again when the window gets the focus back', async () => {
    let requests = 0;
    answerExport((withDocuments) => {
      requests += 1;
      return HttpResponse.json(testProjectExportAnswer(withDocuments));
    });
    await open(addressOf(['final-numbers']));
    await report();

    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
    await new Promise((resolve) => setTimeout(resolve, 50));
    focusManager.setFocused(undefined);

    expect(requests).toBe(1);
  });

  it('says that the project is gone', async () => {
    answerExport(() => problem(404));
    await open(addressOf(['final-numbers']));

    expect(await screen.findByText(/This project no longer exists, or you are no longer a member\./)).toBeInTheDocument();
  });

  it('stays when the session has ended', async () => {
    answerExport(() => problem(401));
    await open(addressOf(['final-numbers']));

    expect(await screen.findByText('The report could not be loaded.')).toBeInTheDocument();
    expect(await screen.findByText('Your session has ended.')).toBeInTheDocument();
  });
});
