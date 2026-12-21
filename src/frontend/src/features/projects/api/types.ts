import type { components } from '@/lib/api/schema';

/** One project with its current `version`, the token every save sends back */
export type Project = components['schemas']['ProjectModel'];

/** A project in the home page list */
export type ProjectListItem = components['schemas']['ProjectListModel'];
