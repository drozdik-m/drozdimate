import { createLink, useMatches } from '@tanstack/react-router';
import { Suspense, type ComponentPropsWithRef } from 'react';
import { Breadcrumbs, type BreadcrumbItem } from '@/components/ui/Breadcrumbs';

/**
 * The router marks a link to the current address with aria-current="page".
 * On the overview of the documents, the project's crumb has that address, but only the last crumb is the current page.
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

    const { icon: Icon, text: Text, fallbackText, opens } = breadcrumb;
    // A name from data is unknown until the route has loaded
    const isUnknown = typeof Text !== 'string' && status !== 'success';
    if (isUnknown && fallbackText === undefined) {
      return null;
    }

    const href = opens ? `${pathname}/${opens}` : pathname;
    items.push({
      id: routeId,
      icon: <Icon />,
      text: isUnknown ? fallbackText : typeof Text === 'string' ? Text : <Text params={params} fallbackText={fallbackText} />,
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
