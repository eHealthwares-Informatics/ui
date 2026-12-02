import { ModuleId, modules } from '@/features/shared/module-data';

export type RouteModuleMapping = Record<string, ModuleId[]>;

const routeModuleMap: RouteModuleMapping = {};

for (const mod of modules) {
  for (const route of mod.routes) {
    routeModuleMap[route] = [mod.id, 'admin'];
  }
}

routeModuleMap['/'] = ['rxsoft', 'conversation', 'communication', 'admin'];
routeModuleMap['/dashboard'] = ['rxsoft', 'conversation', 'communication', 'admin'];
routeModuleMap['/rxsoft/dashboard'] = ['rxsoft'];
routeModuleMap['/dashboard/sales'] = ['rxsoft'];
routeModuleMap['/dashboard/purchases'] = ['rxsoft'];
routeModuleMap['/conversation/dashboard'] = ['conversation'];
routeModuleMap['/communication/dashboard'] = ['communication'];
routeModuleMap['/coding-concept/dashboard'] = ['coding-concept'];
routeModuleMap['/lis/dashboard'] = ['lis'];
routeModuleMap['/emr/dashboard'] = ['emr'];
routeModuleMap['/admin/dashboard'] = ['admin'];
routeModuleMap['/website/dashboard'] = ['website'];
routeModuleMap['/website/analytics'] = ['website'];
routeModuleMap['/website/backend-analytics'] = ['website'];
routeModuleMap['/identity/dashboard'] = ['identity'];

export { routeModuleMap };

export function isRouteAllowedForModule(pathname: string, moduleId: ModuleId): boolean {
  if (moduleId === 'admin') {
    return true;
  }

  if (routeModuleMap[pathname]) {
    return routeModuleMap[pathname].includes(moduleId);
  }

  const pathSegments = pathname.split('/').filter(Boolean);
  if (pathSegments.length > 1) {
    const parentRoute = `/${pathSegments[0]}`;
    if (routeModuleMap[parentRoute]) {
      return routeModuleMap[parentRoute].includes(moduleId);
    }
  }

  return true;
}

export function getModuleDashboard(moduleId: ModuleId): string {
  const mod = modules.find((m) => m.id === moduleId);
  // `navigate({ to })` takes a URL path, not a route id. Module dashboards are
  // file routes on the pathless `_authenticated` layout, so their *path* is the
  // module root (`/admin/dashboard`). Prefixing with `/_authenticated` produced
  // a literal URL that matched no route and bounced through `/` to `/modules`.
  return mod?.root ?? '/';
}

export function getModuleFromPath(pathname: string): ModuleId | null {
  if (routeModuleMap[pathname]) {
    const allowed = routeModuleMap[pathname];
    return (allowed[0] as ModuleId) ?? null;
  }
  const sorted = [...modules].sort((a, b) => b.routes.length - a.routes.length);
  for (const mod of sorted) {
    if (mod.routes.some((route) => pathname.startsWith(`${route}/`) || pathname === route)) {
      return mod.id;
    }
  }
  return null;
}
