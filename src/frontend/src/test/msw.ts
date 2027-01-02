import { http, HttpResponse } from 'msw/http';
import { setupServer } from 'msw/node';
import type { components } from '@/lib/api/schema';

type CurrentUser = components['schemas']['CurrentUserModel'];
type ProjectListItem = components['schemas']['ProjectListModel'];

/**
 * The network every unit test runs against.
 * Each test declares the responses it relies on with `server.use(...)`. Only the modules and variants are answered from the start, with none,
 * because every page of a project asks for them and most projects have none (018 SC-004).
 */
export const server = setupServer(
  http.get('*/api/projects/:id/modules', () => HttpResponse.json({ items: [] })),
  http.get('*/api/projects/:id/variants', () => HttpResponse.json({ items: [] })),
);

/** A signed-in person with the `user` role, the common case for page tests. */
export const defaultCurrentUser: CurrentUser = {
  id: '0193f0a8-0000-7000-8000-000000000001',
  email: 'jana@drozdimate.test',
  displayName: 'Jana Nováková',
  roles: ['user'],
};

/** The estimation settings of a new project, for fixtures of projects */
export const defaultEstimationModel: components['schemas']['EstimationSettingsModel'] = {
  correlation: 0.2,
  spreadDivisor: 6,
  rangeConfidence: 80,
  version: '0193f0d0-0000-7000-8000-000000000001',
};

/** The warranty of a new project with its version, to spread in fixtures of projects */
export const defaultWarrantyModel: Pick<components['schemas']['ProjectModel'], 'warranty' | 'warrantyVersion'> = {
  warranty: 20,
  warrantyVersion: '0193f0d0-0000-7000-8000-000000000002',
};

/**
 * Answers `GET /api/auth/me` with the default person, changed by `overrides`.
 */
export function currentUser(overrides: Partial<CurrentUser> = {}) {
  return http.get('*/api/auth/me', () => HttpResponse.json({ ...defaultCurrentUser, ...overrides }));
}

/**
 * Answers `GET /api/projects`, which the home page loads, with `projects` (none by default).
 */
export function projectList(projects: ProjectListItem[] = []) {
  return http.get('*/api/projects', () => HttpResponse.json(projects));
}

/** Answers `GET /api/projects/{id}/documents` with no documents, for tests of other pages of a project: its menu asks for them everywhere */
export function noDocuments() {
  return http.get('*/api/projects/:id/documents', () => HttpResponse.json({ version: 'documents-v1', items: [] }));
}

/**
 * Answers `GET /api/auth/me` as the server does for a visitor without a session.
 */
export function anonymousUser() {
  return http.get('*/api/auth/me', () => problem(401));
}

/**
 * Builds an RFC 9457 problem details response like the server's.
 */
export function problem(status: number, extensions: Record<string, unknown> = {}) {
  return HttpResponse.json(
    { status, title: 'Error', ...extensions },
    { status, headers: { 'Content-Type': 'application/problem+json' } },
  );
}
