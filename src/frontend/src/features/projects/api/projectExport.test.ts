import { QueryClient } from '@tanstack/react-query';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api/errors';
import { server } from '@/test/msw';
import { testProjectAnswers, testProjectExportAnswer } from '@/test/testProject';
import { projectExportQuery, toProjectExport } from './projectExport';

const model = testProjectAnswers.export;

const load = (withDocuments: boolean) => new QueryClient({ defaultOptions: { queries: { retry: false } } }).fetchQuery(projectExportQuery('p1', null, withDocuments));

describe('toProjectExport', () => {
  it('turns numbers sent as texts into numbers', () => {
    // The document of the API allows both
    const asTexts = JSON.parse(JSON.stringify(model), (key, value: unknown) =>
      typeof value === 'number' && key !== '' ? String(value) : value,
    ) as typeof model;

    expect(toProjectExport(asTexts)).toEqual(toProjectExport(model));
  });

  it('counts what is not estimated', () => {
    expect(toProjectExport(model)).toMatchObject({ leafCount: 100, missingCount: 14 });
    expect(toProjectExport(model).areas.map(({ missingCount }) => missingCount)).toEqual([0, 2, 0, 2, 3, 2, 4, 0, 0, 0, 1, 0]);
  });

  it('uses the names of the Summary', () => {
    const { areas, todos, riskCases } = toProjectExport({ ...model, todos: [{ kind: 'complete-shares', count: 90, outOf: null }] });

    expect(new Set(areas.map(({ status }) => status))).toEqual(new Set(['onTarget', 'bitOff', 'farOff', null]));
    expect(riskCases.map(({ kind }) => kind)).toEqual(['noneHappens', 'onAverage', 'allHappen']);
    // The number of areas tells which of two texts applies
    expect(todos).toEqual([{ kind: 'completeShares', count: 90, outOf: 12 }]);
  });

  it('keeps apart what is 0 and what is not known', () => {
    const { estimate, riskCases, reserve } = toProjectExport({
      ...model,
      estimate: null,
      riskRange: null,
      riskTotals: { ...model.riskTotals, reserve: 0, reserveShare: null },
    });

    expect(estimate).toBeNull();
    expect(riskCases).toEqual([]);
    expect(reserve).toMatchObject({ effort: 0, share: null });
  });
});

describe('projectExportQuery', () => {
  it.each([true, false])('asks for the contents of the documents only when they are needed: %s', async (withDocuments) => {
    let asked: string | null = null;
    server.use(
      http.get('*/api/projects/p1/export', ({ request }) => {
        asked = new URL(request.url).searchParams.get('documents');
        return HttpResponse.json(testProjectExportAnswer(withDocuments));
      }),
    );

    const { documents } = await load(withDocuments);

    expect(asked).toBe(String(withDocuments));
    expect(documents.some(({ content }) => content !== null)).toBe(withDocuments);
  });

  it.each([null, 'v1'])('names the variant only when there is one: %s', async (variantId) => {
    let asked: string | null = null;
    server.use(
      http.get('*/api/projects/p1/export', ({ request }) => {
        asked = new URL(request.url).searchParams.get('variantId');
        return HttpResponse.json({ ...testProjectExportAnswer(false), variant: { id: 'v1', name: 'Basic user' }, leftOutModules: [{ name: 'Photos', description: '' }] });
      }),
    );

    const answer = await new QueryClient().fetchQuery(projectExportQuery('p1', variantId, false));

    expect(asked).toBe(variantId);
    expect(answer).toMatchObject({ variant: { name: 'Basic user' }, leftOutModules: [{ name: 'Photos', description: '' }] });
    // One answer never stands for another one
    expect(projectExportQuery('p1', variantId, false).queryKey).not.toEqual(projectExportQuery('p1', 'v2', false).queryKey);
  });

  it('fails with the status of the answer', async () => {
    server.use(http.get('*/api/projects/p1/export', () => new HttpResponse(null, { status: 404 })));

    await expect(load(false)).rejects.toMatchObject(new ApiError(404));
  });

  it('never loads again by itself, so a report stays as it is while someone reads it', () => {
    expect(projectExportQuery('p1', null, true).staleTime).toBe('static');
  });
});
