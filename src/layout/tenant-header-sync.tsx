import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { organizationHeaderValue, setTenantHeaders } from '@/lib/tenant-headers';
import { useAuthStore } from '@/stores/auth-store';
import { useActiveLocationId } from './location-store';
import { useModuleLocations } from './use-module-locations';

/**
 * Keeps the tenant headers used by the API client in sync with the header
 * selectors. Rendered once inside the app header.
 *
 * - organisation: undefined = all, null = global, id = that organisation
 * - location: the effective location for the active module (user default or picked)
 *
 * Tenant headers live outside the React Query cache key, so switching the
 * organisation/location must invalidate cached lists explicitly — otherwise the
 * page keeps showing the previous tenant's rows until an unrelated refetch.
 * A stale location from another organisation is also dropped: it would filter
 * every list down to zero rows.
 */
export function TenantHeaderSync() {
  const queryClient = useQueryClient();
  const selectedOrganisationId = useAuthStore((state) => state.selectedOrganisationId);
  const { scope, locations, defaultLocationId } = useModuleLocations();
  const scopeKey = scope?.key ?? 'none';
  const activeLocationId = useActiveLocationId(scopeKey, defaultLocationId);

  // Ignore a picked/account location that is not part of the current
  // organisation's location list (e.g. after switching organisation).
  const locationId =
    activeLocationId && locations.some((location) => location.id === activeLocationId)
      ? activeLocationId
      : undefined;

  const organizationId = organizationHeaderValue(selectedOrganisationId);
  const tenantKey = `${organizationId ?? ''}|${locationId ?? ''}`;
  const previousKey = useRef<string | null>(null);

  useEffect(() => {
    setTenantHeaders({ organizationId, locationId });

    // Skip the initial sync so mounting the header does not refetch everything.
    if (previousKey.current !== null && previousKey.current !== tenantKey) {
      void queryClient.invalidateQueries();
    }
    previousKey.current = tenantKey;
  }, [organizationId, locationId, tenantKey, queryClient]);

  return null;
}
