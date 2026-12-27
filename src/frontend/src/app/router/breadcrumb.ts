import type { LucideIcon } from 'lucide-react';
import type { ComponentType } from 'react';

/** What a route adds to the breadcrumbs */
export type RouteBreadcrumb =
  | {
      icon: LucideIcon;
      /** Fixed text, or a component that shows a name from data the route's loader has fetched */
      text: string | ComponentType<{ params: Readonly<Record<string, string>>; fallbackText?: string }>;
      /**
       * Stands in for a name that is loading or could not be loaded, so the breadcrumbs stay. `text` gets it too, for a name that does not exist.
       * Without it there are no breadcrumbs until the name is known.
       */
      fallbackText?: string;
      /** The child path a link to this page opens, when the route's own address only redirects there */
      opens?: string;
    }
  /** Adds no crumb of its own: index routes and routes that only redirect */
  | 'inherited'
  /** The page has no breadcrumbs: only pages outside the application, such as sign-in errors */
  | 'none';

declare module '@tanstack/react-router' {
  // Required, so a route that says nothing about its breadcrumbs does not compile
  interface StaticDataRouteOption {
    breadcrumb: RouteBreadcrumb;
  }
}
