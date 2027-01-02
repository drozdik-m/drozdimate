import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw/http';
import { describe, expect, it } from 'vitest';
import { routeTree } from '@/app/router/routes';
import { documentsServer, storedDocument } from '@/test/documentsServer';
import { currentUser, defaultEstimationModel, defaultWarrantyModel, server } from '@/test/msw';
import { goToSection, goToSettingsPage, sectionLink, settingsPageLink } from '@/test/projectMenu';
import { renderWithRouter } from '@/test/renderWithRouter';

const gardenId = '0193f0b6-0000-7000-8000-000000000001';
const orchardId = '0193f0b6-0000-7000-8000-000000000002';

const sample = () => [storedDocument('Brief'), storedDocument('Glossary'), storedDocument('Old', { state: 'outdated' })];

/** Opens a path below the project; a document's name stands for its id */
function start(path: string, fake = documentsServer(sample())) {
  server.use(
    currentUser(),
    ...fake.handlers,
    http.get('*/api/projects', () => HttpResponse.json([{ id: gardenId, name: 'Garden' }, { id: orchardId, name: 'Orchard' }])),
    http.get('*/api/projects/:id', ({ params }) =>
      HttpResponse.json({ id: params.id, name: params.id === gardenId ? 'Garden' : 'Orchard', version: 'p1', estimation: defaultEstimationModel, ...defaultWarrantyModel }),
    ),
    http.get('*/api/projects/:id/areas', () => HttpResponse.json({ version: 'a1', shareTotal: 0, sharesComplete: false, items: [] })),
    http.get('*/api/projects/:id/work-items', () => HttpResponse.json({ items: [] })),
    http.get('*/api/projects/:id/boundaries', () => HttpResponse.json({ items: [] })),
    http.get('*/api/projects/:id/risks', () => HttpResponse.json({ items: [] })),
  );
  const document = fake.state.documents.find(({ name }) => path === `documents/${name}`);
  const address = `/projects/${gardenId}/${document ? `documents/${document.id}` : path}`;
  return { fake, ...renderWithRouter(routeTree, { initialPath: address }) };
}

const menu = () => screen.findByRole('navigation', { name: 'Project sections' });
const link = async (name: string) => within(await menu()).findByRole('link', { name });
const arrow = async (name: 'Show documents' | 'Hide documents') => within(await menu()).findByRole('button', { name });
/** The entries shown below "Documents"; none while folded */
const entries = async () => {
  const names = within(await menu())
    .getAllByRole('link')
    .map((entry) => entry.textContent);
  return names.slice(names.indexOf('Documents') + 1, names.indexOf('Boundaries'));
};
const all = ['Brief', 'Glossary', 'Old outdated'];

describe('the sections', () => {
  it('starts with Summary and has Boundaries between Documents and Areas', async () => {
    start('boundaries');

    await waitFor(
      async () =>
        expect(
          within(await menu())
            .getAllByRole('link')
            .map((entry) => entry.textContent),
        ).toEqual(['Summary', 'Documents', 'Boundaries', 'Areas', 'Work items', 'Risks', 'Variants', 'Export', 'Settings']),
      // The first page of this file also loads the app, which takes longer on a busy computer
      { timeout: 4000 },
    );
    expect(await link('Boundaries')).toHaveAttribute('aria-current', 'page');
    expect(await screen.findByRole('heading', { level: 2, name: 'Boundaries' })).toBeInTheDocument();
  });

  it('opens Export from its entry', async () => {
    start('risks');
    await menu();
    await goToSection('Export');

    expect(await screen.findByRole('heading', { level: 2, name: 'Export' })).toBeInTheDocument();
    expect(sectionLink('Export')).toHaveAttribute('aria-current', 'page');
  });

  it('opens Variants from its entry', async () => {
    start('risks');
    await menu();
    await goToSection('Variants');

    expect(await screen.findByRole('heading', { level: 2, name: 'Variants' })).toBeInTheDocument();
    expect(sectionLink('Variants')).toHaveAttribute('aria-current', 'page');
  });

  it('opens Risks from its entry', async () => {
    const { router } = start('settings');
    await menu();
    await goToSection('Risks');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/risks`));
    expect(await screen.findByRole('heading', { level: 2, name: 'Risks' })).toBeInTheDocument();
    expect(sectionLink('Risks')).toHaveAttribute('aria-current', 'page');
  });
});

describe('the section "Summary"', () => {
  it('opens from its entry, with its own address', async () => {
    const { router } = start('risks');
    await menu();
    await goToSection('Summary');

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/summary`));
    expect(await screen.findByRole('heading', { level: 2, name: 'Summary' })).toBeInTheDocument();
    expect(sectionLink('Summary')).toHaveAttribute('aria-current', 'page');
  });
});

describe('the submenu of the documents', () => {
  it('is folded in another section, and the arrow unfolds it without leaving the page', async () => {
    const { router } = start('areas');
    await userEvent.click(await arrow('Show documents'));

    expect(await entries()).toEqual(all);
    expect(await arrow('Hide documents')).toHaveAttribute('aria-expanded', 'true');
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/areas`);

    await userEvent.click(await arrow('Hide documents'));
    await waitFor(async () => expect(await entries()).toEqual([]));
  });

  it('unfolds with the link, also on the overview itself', async () => {
    const { router } = start('areas');
    await arrow('Show documents');
    await userEvent.click(await link('Documents'));

    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/documents`));
    expect(await entries()).toEqual(all);
    expect(await link('Documents')).toHaveAttribute('aria-current', 'page');

    await userEvent.click(await arrow('Hide documents'));
    await userEvent.click(await link('Documents'));
    expect(await arrow('Hide documents')).toBeInTheDocument();
  });

  it('is unfolded at the address of a document, whose entry is the current page', async () => {
    start('documents/Glossary');

    expect(await link('Glossary')).toHaveAttribute('aria-current', 'page');
    expect(await link('Documents')).toHaveAttribute('aria-current', 'true');
    expect(await link('Brief')).not.toHaveAttribute('aria-current');

    await userEvent.click(await link('Brief'));
    await waitFor(async () => expect(await link('Brief')).toHaveAttribute('aria-current', 'page'));
    expect(await link('Glossary')).not.toHaveAttribute('aria-current');
  });

  it('marks "Documents" while it is folded with a document open', async () => {
    start('documents/Glossary');

    await userEvent.click(await arrow('Hide documents'));

    await waitFor(async () => expect(await entries()).toEqual([]));
    expect(await link('Documents')).toHaveAttribute('aria-current', 'true');
  });

  it('stays as chosen between sections, and unfolds again when a document opens', async () => {
    start('documents');
    await userEvent.click(await arrow('Hide documents'));
    await userEvent.click(await link('Areas'));
    await screen.findByRole('heading', { level: 2, name: 'Areas' });
    expect(await arrow('Show documents')).toBeInTheDocument();
    await userEvent.click(await link('Settings'));
    await screen.findByRole('heading', { level: 2, name: 'Settings' });
    expect(await arrow('Show documents')).toBeInTheDocument();

    await userEvent.click(await link('Documents'));
    await userEvent.click(await arrow('Hide documents'));
    const list = await screen.findByRole('list', { name: 'Documents' });
    await userEvent.click(within(list).getByRole('link', { name: 'Glossary' }));

    expect(await arrow('Hide documents')).toBeInTheDocument();
    await waitFor(async () => expect(await link('Glossary')).toHaveAttribute('aria-current', 'page'));
  });

  it('starts anew in another project', async () => {
    const { router } = start('documents');
    await arrow('Hide documents');
    await userEvent.click(await link('Areas'));
    await screen.findByRole('heading', { level: 2, name: 'Areas' });
    expect(await arrow('Hide documents')).toBeInTheDocument();

    await router.navigate({ to: '/projects/$projectId/areas', params: { projectId: orchardId } });
    await screen.findByRole('heading', { level: 1, name: 'Orchard' });

    expect(await arrow('Show documents')).toBeInTheDocument();
  });

  it('asks nothing when the arrow is pressed with unsaved changes', async () => {
    start('documents/Glossary');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    await userEvent.type(await screen.findByRole('textbox', { name: /^Content/ }), 'Draft');

    await userEvent.click(await arrow('Hide documents'));

    expect(await arrow('Show documents')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /^Content/ })).toHaveValue('Draft');
  });

  it('has no arrow without documents, and gets one with the first', async () => {
    const { fake } = start('documents/new', documentsServer());
    await userEvent.type(await screen.findByRole('textbox', { name: /^Name/ }), 'Notes');
    expect(within(await menu()).queryByRole('button', { name: /documents$/ })).not.toBeInTheDocument();

    await userEvent.keyboard('{Enter}');

    expect(await link('Notes')).toHaveAttribute('aria-current', 'page');
    expect(fake.names()).toEqual(['Notes']);
  });
});

describe('the submenu of Settings', () => {
  const settingsArrow = async (name: 'Show settings pages' | 'Hide settings pages') => within(await menu()).findByRole('button', { name });
  /** The entries shown below "Settings", the last section; none while folded */
  const pages = async () => {
    const names = within(await menu())
      .getAllByRole('link')
      .map((entry) => entry.textContent);
    return names.slice(names.indexOf('Settings') + 1);
  };
  const allPages = ['General', 'Estimation', 'Risks', 'Warranty'];
  const settingsPath = `/projects/${gardenId}/settings`;

  it('is folded in another section, and the arrow unfolds it without leaving the page', async () => {
    const { router } = start('areas');
    expect(await settingsArrow('Show settings pages')).toHaveAttribute('aria-expanded', 'false');
    expect(await pages()).toEqual([]);

    await userEvent.click(await settingsArrow('Show settings pages'));

    expect(await pages()).toEqual(allPages);
    expect(router.state.location.pathname).toBe(`/projects/${gardenId}/areas`);
  });

  it('unfolds with the link, also on the overview itself', async () => {
    const { router } = start('areas');
    await menu();
    await goToSection('Settings');

    await waitFor(() => expect(router.state.location.pathname).toBe(settingsPath));
    expect(await pages()).toEqual(allPages);
    expect(sectionLink('Settings')).toHaveAttribute('aria-current', 'page');

    await userEvent.click(await settingsArrow('Hide settings pages'));
    await goToSection('Settings');
    expect(await settingsArrow('Hide settings pages')).toBeInTheDocument();
  });

  it('is unfolded at the address of a page, whose entry is the current one, and not the section with the same name', async () => {
    const { router } = start('settings/risks');
    await screen.findByRole('heading', { level: 2, name: 'Risks' });

    expect(settingsPageLink('Risks')).toHaveAttribute('aria-current', 'page');
    expect(sectionLink('Risks')).not.toHaveAttribute('aria-current');
    expect(sectionLink('Settings')).toHaveAttribute('aria-current', 'true');

    await goToSettingsPage('Warranty');
    await screen.findByRole('heading', { level: 2, name: 'Warranty' });
    expect(router.state.location.pathname).toBe(`${settingsPath}/warranty`);
    expect(settingsPageLink('Warranty')).toHaveAttribute('aria-current', 'page');
    expect(settingsPageLink('Risks')).not.toHaveAttribute('aria-current');
  });

  it('marks "Settings" while it is folded with a page open', async () => {
    start('settings/general');
    await userEvent.click(await settingsArrow('Hide settings pages'));

    await waitFor(async () => expect(await pages()).toEqual([]));
    expect(sectionLink('Settings')).toHaveAttribute('aria-current', 'true');
  });

  it('folds without the documents, and they without it', async () => {
    start('settings');
    expect(await arrow('Show documents')).toBeInTheDocument();
    expect(await settingsArrow('Hide settings pages')).toBeInTheDocument();

    await userEvent.click(await arrow('Show documents'));
    await userEvent.click(await settingsArrow('Hide settings pages'));

    expect(await arrow('Hide documents')).toBeInTheDocument();
    expect(await settingsArrow('Show settings pages')).toBeInTheDocument();
  });

  it('is reached with Tab: the link, the arrow, then the entries', async () => {
    start('settings');
    await screen.findByRole('heading', { level: 2, name: 'Settings' });
    act(() => sectionLink('Settings').focus());

    await userEvent.tab();
    expect(await settingsArrow('Hide settings pages')).toHaveFocus();
    for (const name of allPages) {
      await userEvent.tab();
      expect(settingsPageLink(name)).toHaveFocus();
    }
  });
});

describe('while the documents are not known', () => {
  it('opens another section at once, without an arrow', async () => {
    let answer: (() => void) | undefined;
    const fake = documentsServer(sample());
    start('areas', fake);
    server.use(
      http.get('*/api/projects/:id/documents', async () => {
        await new Promise<void>((resolve) => (answer = resolve));
        return HttpResponse.json({ version: 'v1', items: [] });
      }),
    );

    expect(await screen.findByRole('heading', { level: 2, name: 'Areas' })).toBeInTheDocument();
    expect(await link('Documents')).toBeInTheDocument();
    expect(within(await menu()).queryByRole('button', { name: /documents$/ })).not.toBeInTheDocument();
    answer?.();
  });

  it('works without them when they fail to load', async () => {
    const fake = documentsServer(sample());
    fake.fail('list', { status: 500 }, { status: 500 });
    const { router } = start('areas', fake);

    expect(await screen.findByRole('heading', { level: 2, name: 'Areas' })).toBeInTheDocument();
    expect(within(await menu()).queryByRole('button', { name: /documents$/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();

    await userEvent.click(await link('Documents'));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/projects/${gardenId}/documents`));
  });
});
