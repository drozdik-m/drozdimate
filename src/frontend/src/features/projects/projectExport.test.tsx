import { onlineManager } from '@tanstack/react-query';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { boundariesServer, boundary } from '@/test/boundariesServer';
import { anonymousUser, currentUser, problem, projectList, server } from '@/test/msw';
import { plainSpaces } from '@/test/plainSpaces';
import { goToSection } from '@/test/projectMenu';
import { projectId as shopId, projectServers, type ProjectContent } from '@/test/projectServers';
import { renderWithRouter } from '@/test/renderWithRouter';
import { risksServer } from '@/test/risksServer';
import { testProject, testProjectAnswers, testProjectExportAnswer } from '@/test/testProject';
import { variantExample } from '@/test/variantExample';
import { module, variant } from '@/test/variantsServer';
import { workItemsServer } from '@/test/workItemsServer';

// A request without an answer is repeated at once instead of after seconds
vi.mock('@/lib/api/idempotency', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/idempotency')>()),
  repeatDelays: [0, 0],
}));

const projectId = testProject.project.id;
const base = `/projects/${projectId}`;

const testAnswer = testProjectExportAnswer(false);
/** The export of a new project */
const emptyAnswer = {
  ...testAnswer,
  leafCount: 0,
  missingCount: 0,
  estimate: null,
  riskCases: [],
  areas: [],
  workItems: [],
  widestEstimates: [],
  risks: [],
  costliestRisks: [],
  boundaries: [],
  documents: [],
};

interface StartOptions {
  at?: string;
  /** A new project instead of the Test Project */
  isEmpty?: boolean;
  /** The lists of the sections get no answer until `release` */
  isHeld?: boolean;
}

async function start({ at = `${base}/export`, isEmpty = false, isHeld = false }: StartOptions = {}) {
  const risks = risksServer(isEmpty ? [] : testProject.risks);
  const items = workItemsServer(isEmpty ? [] : testProject.workItems, risks);
  const boundaries = boundariesServer(isEmpty ? [] : testProject.boundaries, undefined, risks);
  const documents = isEmpty ? { version: 'v1', items: [] } : testProjectAnswers.documents;
  let release = () => {};
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });

  server.use(
    http.get('*/api/projects/:id/:read', async ({ params }) => {
      // What to export is known only with the variants
      if (isHeld && params.read !== 'variants') {
        await gate;
      }
    }),
    currentUser(),
    projectList(),
    http.get('*/api/projects/:id', () => HttpResponse.json(testProjectAnswers.project)),
    http.get('*/api/projects/:id/areas', () =>
      HttpResponse.json(isEmpty ? { version: 'v1', shareTotal: 0, sharesComplete: false, items: [] } : testProjectAnswers.areas),
    ),
    http.get('*/api/projects/:id/documents', () => HttpResponse.json(documents)),
    http.get('*/api/projects/:id/export', ({ request }) => HttpResponse.json(testProjectExportAnswer(request.url.includes('documents=true')))),
    ...items.handlers,
    ...risks.handlers,
    ...boundaries.handlers,
  );
  const app = renderWithRouter(routeTree, { initialPath: at });
  await screen.findByRole('heading', { level: 1, name: 'Test project' });
  if (!isHeld) {
    await app.settled();
  }
  return { ...app, items, risks, boundaries, release };
}

/** Adds an exclusion that is still on its way on the page Export. `finish` lets the server refuse or store it */
async function startSlowChange() {
  const { boundaries, router } = await start({ at: `${base}/boundaries` });
  let finish: (status: number) => void = () => {};
  const answer = new Promise<number>((resolve) => {
    finish = resolve;
  });
  server.use(
    http.post('*/api/projects/:id/boundaries', async () => {
      const status = await answer;
      return status === 200 ? undefined : problem(status);
    }),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Add exclusion' }));
  await userEvent.keyboard('No support at night{Enter}{Escape}');

  void router.navigate({ to: '/projects/$projectId/export', params: { projectId } });
  // Asked after two seconds of waiting for the change
  await userEvent.click(await screen.findByRole('button', { name: 'Leave without saving' }));
  await screen.findByRole('heading', { level: 2, name: 'Export' });
  return { boundaries, finish: (status: number) => finish(status) };
}

/** The page Export, or another section, of the project "Shop", which has modules and variants */
async function startShop(content: ProjectContent, section: 'export' | 'variants' = 'export', prepare?: (fake: ReturnType<typeof projectServers>) => void) {
  const fake = projectServers(content);
  prepare?.(fake);
  const app = renderWithRouter(routeTree, { initialPath: `/projects/${shopId}/${section}` });
  await screen.findByRole('heading', { level: 2, name: section === 'export' ? 'Export' : 'Variants' });
  return { ...app, fake };
}

const findSwitch = () => screen.findByRole('combobox', { name: 'Variant' });
const expectChosen = async (name: string) => waitFor(async () => expect(await findSwitch()).toHaveTextContent(name));
const choose = async (name: string) => {
  await userEvent.click(await findSwitch());
  await userEvent.click(await screen.findByRole('option', { name }));
  await expectChosen(name);
};

const checkbox = (name: string) => screen.getByRole('checkbox', { name });
const preset = (name: string) => screen.getByRole('radio', { name });
const note = () => screen.getByRole('textbox', { name: 'Note (optional)' });
const click = (element: HTMLElement) => userEvent.click(element);
const ticked = () => screen.getAllByRole('checkbox', { checked: true }).map((box) => box.closest('label')?.textContent?.replace('Internal', ''));
const warning = () => screen.queryByText(/not estimated, see/);

beforeEach(() => {
  window.localStorage.clear();
  // jsdom has no layout, and the router scrolls to the part that the address names
  Element.prototype.scrollIntoView = vi.fn();
});

describe('the variant on the page Export', () => {
  beforeEach(() => {
    // For the report, as jsdom prints nothing and loads no fonts
    vi.stubGlobal('print', vi.fn());
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
  });

  const details = 'Modules not included';
  /** Whether the row of a part says that it has no content */
  const isEmptyPart = (name: string) => checkbox(name).closest('li, [data-part], div')?.textContent?.includes('Nothing here yet.') ?? false;

  it('has no switch and no detail without a variant, and names nothing in the address', async () => {
    const { modules, workItems, boundaries } = variantExample();
    const { router } = await startShop({ modules, workItems, boundaries });
    await screen.findByRole('button', { name: 'Export PDF' });

    expect(screen.queryByRole('combobox', { name: 'Variant' })).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: details })).not.toBeInTheDocument();
    await click(screen.getByRole('button', { name: 'Export PDF' }));
    await waitFor(() => expect(router.state.location.searchStr).toBe('?parts=final-numbers%2Cboundaries'));
  });

  it('offers what the variant leaves out as a detail, ticked in both presets', async () => {
    await startShop(variantExample());

    expect(await screen.findByRole('checkbox', { name: details })).toBeChecked();
    expect(checkbox(details)).toHaveAccessibleDescription(/Adds the modules that this variant leaves out to the exclusions, with their descriptions\./);
    await click(preset('Developer'));
    expect(checkbox(details)).toBeChecked();
  });

  it('follows the switch of the other sections', async () => {
    await startShop(variantExample());
    await choose('Full user management');

    await goToSection('Summary');
    await expectChosen('Full user management');
  });

  it('says that nothing is left out for all work', async () => {
    await startShop({ ...variantExample(), boundaries: [] });
    await waitFor(() => expect(checkbox(details)).toBeChecked());
    await waitFor(() => expect(isEmptyPart('Boundaries')).toBe(false));

    await choose('All work');
    await waitFor(() => expect(isEmptyPart('Boundaries')).toBe(true));
    expect(isEmptyPart(details)).toBe(true);
  });

  it('counts the detail as content of Boundaries only while it is ticked', async () => {
    // The only boundary belongs to a module that is left out
    await startShop(variantExample());
    await expectChosen('Basic user');
    await waitFor(() => expect(isEmptyPart('Boundaries')).toBe(false));

    await click(checkbox(details));
    await waitFor(() => expect(isEmptyPart('Boundaries')).toBe(true));
  });

  it('cannot export while the variants are not known', async () => {
    await startShop(variantExample(), 'export', ({ variants }) => {
      variants.state.variantsReadStatus = 500;
    });

    expect(await screen.findByText('The variants could not be loaded.', { selector: '[id]' }, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export PDF' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('puts the variant into the address of the report', async () => {
    const content = variantExample();
    const { router } = await startShop(content);
    await choose('Full user management');
    await click(screen.getByRole('button', { name: 'Export PDF' }));

    await waitFor(() => expect(router.state.location.search).toEqual({ parts: 'final-numbers,boundaries,left-out-modules', variant: content.variants[1].id }));
  });

  it('can export a variant that leaves out nothing but has no other content', async () => {
    const alone = module('Alone');
    await startShop({ modules: [alone], variants: [variant('Everything', [alone]), variant('Less')] });
    await expectChosen('Everything');
    await screen.findByText('There is nothing to export yet.');

    await choose('Less');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Copy Markdown' })).not.toHaveAttribute('aria-disabled', 'true'));
  });
});

describe('the page Export', () => {
  it('has the parts, the note and the warning in the order of FR-002', async () => {
    await start();
    const missing = await screen.findByText(/14 of 100 work items are not estimated, see/);

    const inOrder = [
      screen.getByRole('heading', { level: 2, name: 'Export' }),
      screen.getByRole('radiogroup', { name: 'Unit of effort' }),
      screen.getByRole('radiogroup', { name: 'Preset' }),
      checkbox('Final number'),
      checkbox('Documents'),
      note(),
      missing,
    ];
    for (const [index, element] of inOrder.entries()) {
      if (index > 0) {
        expect(inOrder[index - 1].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      }
    }
  });

  it('starts with Client and shares the unit with the Summary', async () => {
    await start();

    expect(preset('Client')).toBeChecked();
    expect(ticked()).toEqual(['Final number', 'Boundaries']);

    await click(screen.getByRole('radio', { name: /MD/ }));
    await goToSection('Summary');
    expect(await screen.findByRole('radio', { name: /MD/ })).toBeChecked();
  });

  it('keeps the ticks, the own ticks and the note while other sections are open', async () => {
    const { router } = await start();
    await click(checkbox('Documents'));
    await userEvent.type(note(), 'Valid until 31 January');
    await click(preset('Developer'));

    await goToSection('Boundaries');
    await screen.findByRole('heading', { level: 2, name: 'Boundaries' });
    await router.navigate({ to: '/projects/$projectId/export', params: { projectId } });

    expect(await screen.findByRole('radio', { name: 'Developer' })).toBeChecked();
    expect(note()).toHaveValue('Valid until 31 January');
    await click(preset('Custom'));
    expect(ticked()).toEqual(['Final number', 'Boundaries', 'Documents']);
  });

  it('forgets them with the project', async () => {
    const { router } = await start();
    await click(preset('Developer'));

    await router.navigate({ to: '/' });
    await screen.findByRole('heading', { level: 1, name: 'Projects' });
    await router.navigate({ to: '/projects/$projectId/export', params: { projectId } });

    expect(await screen.findByRole('radio', { name: 'Client' })).toBeChecked();
  });

  it('says which parts have nothing yet, once that is known', async () => {
    const { release } = await start({ isEmpty: true, isHeld: true });
    expect(screen.queryByText('Nothing here yet.')).not.toBeInTheDocument();

    release();
    // Also the to-dos, although a new project has some
    await waitFor(() => expect(screen.getAllByText('Nothing here yet.')).toHaveLength(14));
  });

  it('says of a full project that nothing is missing', async () => {
    await start();
    await screen.findByText(/14 of 100/);

    expect(screen.queryByText('Nothing here yet.')).not.toBeInTheDocument();
  });
});

describe('the note', () => {
  it('says where it appears, and that it is not stored', async () => {
    await start();

    expect(note()).toHaveAccessibleDescription(/^Stands at the top of the PDF and the Markdown\. It is not stored\./);
  });

  it('may have 1,000 characters, and is not cut when it is longer', async () => {
    await start();

    await click(note());
    await userEvent.paste('x'.repeat(1_000));
    expect(note()).not.toHaveAttribute('aria-invalid', 'true');
    await userEvent.paste('yz!');
    expect(await screen.findByText('3 characters too long. A note can have at most 1,000.')).toBeInTheDocument();
    expect(note()).toHaveValue(`${'x'.repeat(1_000)}yz!`);
  });

  it('is not changed by a preset', async () => {
    await start();
    await userEvent.type(note(), 'Text');

    await click(preset('Developer'));

    expect(note()).toHaveValue('Text');
  });
});

describe('the warnings', () => {
  it('speak of missing estimates only while a part has totals', async () => {
    await start();
    await screen.findByText(/14 of 100/);
    expect(plainSpaces(warning()?.textContent)).toBe('14 of 100 work items are not estimated, see to-do');
    expect(within(warning()!).getByRole('link', { name: 'to-do' })).toHaveAttribute('href', `${base}/summary#to-do`);

    await click(checkbox('Effort by area'));
    await click(checkbox('Final number'));
    expect(warning()).toBeInTheDocument();
    await click(checkbox('Effort by area'));
    expect(warning()).not.toBeInTheDocument();
    await click(checkbox('If risks happen'));
    expect(warning()).toBeInTheDocument();
  });

  it('speak of a change that could not be stored', async () => {
    const change = await startSlowChange();
    expect(screen.queryByText(/Some changes are not stored/)).not.toBeInTheDocument();

    change.finish(400);

    expect(await screen.findByText('Some changes are not stored and will be missing in the export.')).toBeInTheDocument();
  });

  it('are not there without a reason', async () => {
    await start({ isEmpty: true });
    await screen.findAllByText('Nothing here yet.');

    expect(warning()).not.toBeInTheDocument();
    expect(screen.queryByText(/Some changes are not stored/)).not.toBeInTheDocument();
  });
});

describe('an ended session', () => {
  it('takes neither the ticks nor the note', async () => {
    const { queryClient } = await start();
    await click(checkbox('Documents'));
    await userEvent.type(note(), 'Text');

    let isEnded = true;
    server.use(anonymousUser(), http.get('*/api/projects/:id/risks', () => (isEnded ? problem(401) : undefined)));
    void queryClient.refetchQueries();
    const banner = await screen.findByRole('region', { name: 'Session ended' });
    expect(checkbox('Documents')).toBeChecked();
    expect(note()).toHaveValue('Text');

    isEnded = false;
    server.use(currentUser());
    await click(within(banner).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Session ended' })).not.toBeInTheDocument());
    expect(note()).toHaveValue('Text');
  });
});

describe('Copy Markdown', () => {
  let written: string | undefined;
  /** What the browser does with the text before it takes it */
  let write: () => Promise<void> = () => Promise.resolve();

  beforeEach(() => {
    written = undefined;
    write = () => Promise.resolve();
    vi.stubGlobal(
      'ClipboardItem',
      class {
        readonly data: Record<string, Promise<Blob>>;

        constructor(data: Record<string, Promise<Blob>>) {
          this.data = data;
        }
      },
    );
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        write: async ([{ data }]: { data: Record<string, Promise<Blob>> }[]) => {
          await write();
          written = await readBlob(await data['text/plain']);
        },
      },
      configurable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(navigator, 'clipboard');
    vi.unstubAllGlobals();
  });

  const readBlob = (blob: Blob) =>
    new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(blob);
    });

  const button = () => screen.getByRole('button', { name: 'Copy Markdown' });
  // userEvent brings its own clipboard, which would replace the one above
  const copy = () => act(() => button().click());
  const answerExport = (answer: () => Response | Promise<Response>) => server.use(http.get('*/api/projects/:id/export', answer));
  const exportAnswer = () => HttpResponse.json(testProjectExportAnswer(false));

  describe('of a variant', () => {
    it('has only its entries, its name and what it leaves out', async () => {
      const content = variantExample();
      const { fake } = await startShop(content);
      await expectChosen('Basic user');

      copy();

      expect(await screen.findByText('Markdown copied')).toBeInTheDocument();
      expect(fake.api.exported).toEqual([content.variants[0].id]);
      expect(written).toMatch(/^# Shop\n\nVariant: Basic user\n\nExported on /);
      expect(written).toMatch(/Profile picture[\s\S]*Uploading and storing a photo\.[\s\S]*Single sign-on/);
      expect(written).not.toContain('No video');
    });

    it('leaves the modules out without the tick', async () => {
      await startShop({ ...variantExample(), boundaries: [boundary('exclusion', 'No app')] });
      await click(await screen.findByRole('checkbox', { name: 'Modules not included' }));

      copy();

      await screen.findByText('Markdown copied');
      expect(written).toContain('No app');
      expect(written).not.toMatch(/Profile picture|Single sign-on/);
    });

    it('mentions no variant for all work', async () => {
      const { fake } = await startShop(variantExample());
      await choose('All work');

      copy();

      await screen.findByText('Markdown copied');
      expect(fake.api.exported).toEqual([null]);
      expect(written).toContain('No video');
      expect(written).not.toMatch(/variant|all work/i);
    });

    it('says when the variant was deleted meanwhile, and offers it no longer', async () => {
      const { fake } = await startShop(variantExample());
      await expectChosen('Basic user');
      fake.variants.byOther.removeVariant('Basic user');

      copy();

      expect(await screen.findByText('This variant no longer exists.')).toBeInTheDocument();
      expect(written).toBeUndefined();
      await expectChosen('Full user management');
    });

    it('waits for a module that is being added to the variant', async () => {
      const { fake } = await startShop(variantExample(), 'variants');
      const release = fake.variants.hold();
      const card = await screen.findByRole('group', { name: 'Basic user' });
      await click(within(card).getByRole('checkbox', { name: /^Single sign-on/ }));
      await goToSection('Export');
      await expectChosen('Basic user');

      copy();
      await screen.findByText('Preparing the Markdown…');
      expect(fake.api.exported).toEqual([]);
      release();

      await screen.findByText('Markdown copied');
      expect(written).toContain('Profile picture');
      expect(written).not.toContain('Single sign-on');
    });
  });

  it('copies the ticked parts with the note, and says how many characters', async () => {
    await start();
    await userEvent.type(note(), 'Valid until 31 January');

    copy();

    expect(await screen.findByText('Markdown copied')).toBeInTheDocument();
    expect(written).toMatch(/^# Test project\n\nExported on .*\. Effort in MH\.\n\nValid until 31 January\n\n## Final number\n/);
    expect(written).not.toMatch(/^## (Risk|Work items|Documents)/m);
    expect(screen.getByText(`${(written ?? '').length.toLocaleString('en-US')} characters.`)).toBeInTheDocument();
  });

  it('names the outdated documents that were left out, when Documents is ticked', async () => {
    await start();
    await click(preset('Developer'));

    copy();

    expect(await screen.findByText(/^[\d,]+ characters\. 1 outdated document was left out\.$/)).toBeInTheDocument();
    expect(written).toContain('\n# Document 8 of 8 ends\n');
  });

  it('shows progress and ignores a second press', async () => {
    await start();
    let release = () => {};
    let requests = 0;
    answerExport(async () => {
      requests += 1;
      await new Promise<void>((resolve) => {
        release = resolve;
      });
      return exportAnswer();
    });

    copy();
    copy();

    expect(await screen.findByText('Preparing the Markdown…')).toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-busy', 'true');
    await waitFor(() => expect(requests).toBe(1));
    copy();
    release();
    await screen.findByText('Markdown copied');
    expect(requests).toBe(1);
    expect(button()).not.toHaveAttribute('aria-busy');
    expect(screen.queryByText('Preparing the Markdown…')).not.toBeInTheDocument();
  });

  it('shows the text for copying by hand when the browser refuses, until another try works', async () => {
    write = () => Promise.reject(new DOMException('No', 'NotAllowedError'));
    await start();
    button().focus();

    copy();

    const dialog = await screen.findByRole('alertdialog', { name: 'Copy the Markdown by hand' });
    expect(within(dialog).getByRole<HTMLTextAreaElement>('textbox').value).toMatch(/^# Test project\n/);
    expect(screen.queryByText('Markdown copied')).not.toBeInTheDocument();
    act(() => within(dialog).getByRole('button', { name: 'Try again' }).click());
    expect(await within(dialog).findByText('The browser refused access again.')).toBeInTheDocument();

    write = () => Promise.resolve();
    act(() => within(dialog).getByRole('button', { name: 'Try again' }).click());
    expect(await screen.findByText('Markdown copied')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button()).toHaveFocus());
  });

  it.each([
    ['the connection is lost', () => HttpResponse.error(), 'The server could not be reached. Try again.'],
    ['the server fails', () => problem(500), 'The server could not put the export together. Try again.'],
    ['the session has ended', () => problem(401), 'Your session has ended. Sign in again, then repeat the export.'],
  ])('says so when %s', async (_, fault, message) => {
    await start();
    answerExport(fault);

    copy();

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText('Nothing was exported')).toBeInTheDocument();
    expect(written).toBeUndefined();
    expect(button()).toBeEnabled();
  });

  it('does not wait for the connection while the browser is offline', async () => {
    await start();
    answerExport(() => HttpResponse.error());
    onlineManager.setOnline(false);
    onTestFinished(() => onlineManager.setOnline(true));

    copy();

    expect(await screen.findByText('The server could not be reached. Try again.')).toBeInTheDocument();
  });

  it('says that the project is gone', async () => {
    await start();
    answerExport(() => problem(404));

    copy();

    expect(await screen.findByText(/This project no longer exists, or you are no longer a member\./)).toBeInTheDocument();
    expect(screen.queryByText('Nothing was exported')).not.toBeInTheDocument();
  });

  it('waits for a change on its way', async () => {
    const change = await startSlowChange();
    let requests = 0;
    answerExport(() => {
      requests += 1;
      return exportAnswer();
    });

    copy();
    await screen.findByText('Preparing the Markdown…');
    expect(requests).toBe(0);

    change.finish(200);
    expect(await screen.findByText(/^[\d,]+ characters\.$/)).toBeInTheDocument();
    expect(requests).toBe(1);
  });

  it('says that a change is missing when it could not be stored', async () => {
    const change = await startSlowChange();

    copy();
    change.finish(400);

    expect(await screen.findByText(/^[\d,]+ characters\. Some changes were not stored and are missing\.$/)).toBeInTheDocument();
  });

  describe('is not available', () => {
    const expectReason = (reason: string) => {
      expect(button()).toHaveAttribute('aria-disabled', 'true');
      expect(button()).toHaveAccessibleDescription(reason);
    };

    it('while the note is too long', async () => {
      await start();
      await click(note());
      await userEvent.paste('x'.repeat(1_001));

      expectReason('The note is too long.');
    });

    it('without a ticked part', async () => {
      await start();
      for (const name of ['Final number', 'Boundaries']) {
        await click(checkbox(name));
      }

      expectReason('Tick at least one part that has content.');
      await click(checkbox('Risk list'));
      expect(button()).not.toHaveAttribute('aria-disabled', 'true');
    });

    it('in an empty project', async () => {
      await start({ isEmpty: true });
      await screen.findAllByText('Nothing here yet.');

      expectReason('There is nothing to export yet.');
    });
  });

  it('finds out only by loading that there is nothing to export, when that is not known yet', async () => {
    const { release } = await start({ isEmpty: true, isHeld: true });
    server.use(http.get('*/api/projects/:id/export', () => HttpResponse.json(emptyAnswer)));

    copy();

    expect(await screen.findByText('Nothing was exported')).toBeInTheDocument();
    expect(screen.getByText('There is nothing to export yet.')).toBeInTheDocument();
    expect(written).toBeUndefined();
    release();
  });
});

describe('"Export PDF"', () => {
  const button = () => screen.getByRole('button', { name: 'Export PDF' });
  const copyButton = () => screen.getByRole('button', { name: 'Copy Markdown' });

  beforeEach(() => {
    vi.stubGlobal('print', vi.fn());
    // jsdom loads no fonts
    Object.defineProperty(document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'fonts');
  });

  it('opens the report with the ticked parts in its address, and never the note', async () => {
    const { router } = await start();
    await userEvent.type(note(), 'Secret');
    await click(checkbox('Risk list'));

    await click(button());

    await screen.findByRole('article', { name: 'Report' });
    expect(router.state.location.pathname).toBe(`${base}/export/report`);
    expect(router.state.location.search).toEqual({ parts: 'final-numbers,risk-list,boundaries' });
    expect(router.state.location.href).not.toContain('Secret');
  });

  it('waits for a change on its way, while nothing else can start', async () => {
    const change = await startSlowChange();

    await click(button());
    expect(await screen.findByText('Preparing the report…')).toBeInTheDocument();
    expect(button()).toHaveAttribute('aria-busy', 'true');
    expect(copyButton()).toHaveAttribute('aria-disabled', 'true');
    expect(copyButton()).not.toHaveAttribute('aria-busy');

    change.finish(200);
    expect(await screen.findByRole('article', { name: 'Report' })).toBeInTheDocument();
    expect(screen.queryByText(/Some changes were not stored/)).not.toBeInTheDocument();
  });

  it('says on the report that a change is missing when it could not be stored', async () => {
    const change = await startSlowChange();

    await click(button());
    change.finish(400);

    expect(await screen.findByText('Some changes were not stored and are missing.')).toBeInTheDocument();
  });

  it('does not take a person away from the page they opened meanwhile', async () => {
    const change = await startSlowChange();
    await click(button());

    await goToSection('Summary');
    await screen.findByRole('heading', { level: 2, name: 'Summary' });
    change.finish(200);
    await new Promise((resolve) => setTimeout(resolve, 100));

    expect(screen.queryByRole('article', { name: 'Report' })).not.toBeInTheDocument();
  });

  it('is not available with the same reasons as "Copy Markdown"', async () => {
    await start();
    await click(note());
    await userEvent.paste('x'.repeat(1_001));

    expect(button()).toHaveAttribute('aria-disabled', 'true');
    expect(button()).toHaveAccessibleDescription('The note is too long.');
  });
});
