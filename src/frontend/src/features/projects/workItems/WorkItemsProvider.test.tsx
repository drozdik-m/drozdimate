import { createRootRoute } from '@tanstack/react-router';
import { act, render, screen, waitFor } from '@testing-library/react';
import { http } from 'msw/http';
import { Suspense } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { isSessionHeld } from '@/lib/api/sessionHold';
import { currentUser, problem, server } from '@/test/msw';
import { renderWithRouter } from '@/test/renderWithRouter';
import { workItem, workItemsServer } from '@/test/workItemsServer';
import { projectKeys, projectWorkItemsQuery } from '../api';
import type { WorkItemQueue } from './workItemQueue';
import { WorkItemsProvider } from './WorkItemsProvider';
import { useWorkItemQueue } from './workItemsContext';

const projectId = '0193f0b6-0000-7000-8000-000000000001';
const areaId = '0193f0d0-0000-7000-8000-0000000000a1';

async function start() {
  const item = workItem('Login', areaId);
  const fake = workItemsServer([item]);
  server.use(currentUser(), ...fake.handlers);

  const seen: { queue?: WorkItemQueue } = {};
  function Probe() {
    seen.queue = useWorkItemQueue();
    return <p>Section</p>;
  }
  const rootRoute = createRootRoute({
    staticData: { breadcrumb: 'none' },
    component: () => (
      <Suspense>
        <WorkItemsProvider projectId={projectId}>
          <Probe />
        </WorkItemsProvider>
      </Suspense>
    ),
  });
  const view = renderWithRouter(rootRoute);
  await screen.findByText('Section');
  await act(() => view.queryClient.fetchQuery(projectWorkItemsQuery(projectId)));
  if (!seen.queue) throw new Error('No queue');
  return { ...view, fake, item, queue: seen.queue };
}

describe('WorkItemsProvider', () => {
  it('holds the session only while something could be lost', async () => {
    const { queue, item, unmount } = await start();
    expect(isSessionHeld()).toBe(false);

    act(() => queue.setDraft('new', { kind: 'new', key: 'k', place: { areaId, parentWorkItemId: null }, text: 'x' }));
    expect(isSessionHeld()).toBe(true);
    act(() => queue.setDraft('new', undefined));
    expect(isSessionHeld()).toBe(false);

    // A delete that can be undone counts too, also after it was sent
    act(() => queue.remove(item.id));
    await waitFor(() => expect(queue.isSettled).toBe(true));
    expect(isSessionHeld()).toBe(true);

    unmount();
    expect(isSessionHeld()).toBe(false);
  });

  it('writes stored changes into the list that the sections read', async () => {
    const { queue, queryClient } = await start();

    act(() => void queue.add({ areaId, parentWorkItemId: null }, 'Report'));

    await waitFor(() => expect(queryClient.getQueryData(projectWorkItemsQuery(projectId).queryKey)?.map((item) => item.name)).toEqual(['Login', 'Report']));
  });

  it('offers undo in the message of a delete', async () => {
    const { queue, item, fake } = await start();
    act(() => queue.remove(item.id));

    const undo = await screen.findByRole('button', { name: 'Undo' });
    act(() => undo.click());

    await waitFor(() => expect(fake.state.sent.map((request) => request.action)).toEqual(['remove', 'restore']));
    await waitFor(() => expect(fake.byName('Login')).toBeDefined());
  });

  it('notices from a refreshed list that the project is gone, and has the project list loaded again', async () => {
    const { queue, queryClient, fake } = await start();
    server.use(http.get('*/api/projects/:id/areas', () => problem(404)));
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    fake.state.readStatus = 404;

    await act(() => queryClient.fetchQuery({ ...projectWorkItemsQuery(projectId), staleTime: 0 }).catch(() => undefined));

    await waitFor(() => expect(queue.getState().isProjectGone).toBe(true));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: projectKeys.list() });
  });

  it('is required', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Lonely = () => {
      useWorkItemQueue();
      return null;
    };
    expect(() => render(<Lonely />)).toThrow('Work items need a WorkItemsProvider above them.');
    vi.restoreAllMocks();
  });
});
