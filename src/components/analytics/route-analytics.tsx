import { useRouterState } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { trackLeave, trackPageView } from '@/lib/analytics';
import { getModuleFromPath } from '@/lib/module-routing';

type PageState = { path: string; startedAt: number };

/**
 * Emits one pageview per resolved route and a dwell-time `leave` event when the
 * route changes or the tab is hidden. Mounted once in the root route.
 */
export function RouteAnalytics() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const pathRef = useRef<PageState | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }
    const path = pathname || '/';
    const previous = pathRef.current;

    if (previous && previous.path !== path) {
      trackLeave({
        path: previous.path,
        durationMs: Date.now() - previous.startedAt,
      });
    }

    pathRef.current = { path, startedAt: Date.now() };
    trackPageView({
      path,
      moduleId: getModuleFromPath(path) ?? undefined,
    });
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const flush = () => {
      const page = pathRef.current;
      if (!page) {
        return;
      }
      trackLeave({ path: page.path, durationMs: Date.now() - page.startedAt });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flush();
      }
    };

    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return null;
}
