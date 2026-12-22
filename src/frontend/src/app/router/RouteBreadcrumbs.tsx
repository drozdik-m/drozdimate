import { createLink, useMatches } from '@tanstack/react-router';
import { Suspense, type ComponentPropsWithRef } from 'react';
import { Breadcrumbs, type BreadcrumbItem } from '@/components/ui/Breadcrumbs';

/**
 * The router marks a link to the current address with aria-current="page".
 * On Description, the project's crumb has that address, but only the last crumb is the current page.
 */
const CrumbLink = createLink(({ children, ...props }: ComponentPropsWithRef<'a'>) => (
  <a {...props} aria-current={undefined}>
    {children}
  </a>
));

/** The breadcrumbs of the page shown, put together from what each matched route declares */
export function RouteBreadcrumbs() {
  const items: BreadcrumbItem[] = [];

  for (const { routeId, pathname, params, status, staticData } of useMatches()) {
    const { breadcrumb } = staticData;
    if (typeof breadcrumb === 'string') {
      continue;
    }

    const { icon: Icon, text: Text, opens } = breadcrumb;
    // A name from data is unknown until the route has loaded
    if (typeof Text !== 'string' && status !== 'success') {
      return null;
    }

    const href = opens ? `${pathname}/${opens}` : pathname;
    items.push({
      id: routeId,
      icon: <Icon />,
      text: typeof Text === 'string' ? Text : <Text params={params} />,
      href,
      render: <CrumbLink to={href} />,
    });
  }

  return (
    <Suspense>
      <Breadcrumbs items={items} />
    </Suspense>
  );
}
