import { notifications } from '@mantine/notifications';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { websiteApi } from '@/features/shop/website/api';
import { getApiErrorMessage } from '@/lib/get-api-error-message';
import { rxsoftApi } from '@/lib/rxsoft-api';
import type { CreateSaleDto } from '../types';

export const salesKeys = {
  list: ['sales'] as any,
  detail: (id: string) => ['sales', id] as const,
};

export const customerKeys = {
  list: (search?: string) => ['customers', search] as any,
};

export const priceListKeys = {
  list: (search?: string) => ['price-lists', search] as any,
  items: (id?: string) => ['price-list-items', id] as any,
};

export const paymentMethodKeys = {
  list: ['payment-methods'] as any,
};

export const userPosConfigKeys = {
  me: ['user-pos-config', 'me'] as any,
};

export const posTerminalKeys = {
  list: ['pos-terminals'] as any,
};

export const walletKeys = {
  me: ['customer-wallet', 'me'] as any,
};

export function usePosTerminals() {
  return useQuery({
    queryKey: posTerminalKeys.list,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/pos-terminals', { params: { limit: 100 } });
      return (data?.data ?? data ?? []) as Array<{
        id: string;
        code: string;
        label: string | null;
        providerType: string;
        serial: string | null;
        isActive: boolean;
      }>;
    },
    staleTime: 60_000,
  });
}

export function useInitiatePosPayment() {
  return useMutation({
    mutationFn: async (payload: {
      amount: number;
      terminalId: string;
      paymentMethodId?: string | null;
    }) => {
      const { data } = await rxsoftApi.post('/payments/pos/initiate', payload);
      return data as { reference: string; nextAction?: string | null; status: string };
    },
  });
}

export function useQueryPosPayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (reference: string) => {
      const { data } = await rxsoftApi.get(`/payments/pos/query/${reference}`);
      return data as { reference: string; status: string; amountPaid?: number };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payments'] });
    },
  });
}

export function useCustomerWallet() {
  return useQuery({
    queryKey: walletKeys.me,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/customer/wallet');
      return data as { id: string; balance: number; currency: string };
    },
    staleTime: 30_000,
  });
}

export function useDebitWallet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { amount: number; reference?: string; note?: string }) => {
      const { data } = await rxsoftApi.post('/customer/wallet/debit', payload);
      return data as { id: string; balance: number; reference?: string };
    },
    // 'always' so a debit attempted while offline fails fast instead of hanging
    // the checkout in a paused mutation.
    networkMode: 'always',
    onSuccess: () => {
      qc.invalidateQueries(walletKeys.me);
    },
  });
}

export const webProviderKeys = {
  list: (channel: string) => ['payment-providers', channel] as const,
};

export function useWebPaymentProviders(channel: 'web' | 'pos' = 'web') {
  const isWebsiteStorefront = channel === 'web';
  return useQuery({
    queryKey: webProviderKeys.list(channel),
    queryFn: async () => {
      // The storefront must use the public website client: the admin-facing
      // /payment-providers/available endpoint is JwtAuthGuard-protected and
      // its 401 handler would bounce shoppers to /sign-in mid-checkout.
      if (isWebsiteStorefront) {
        return websiteApi.listPaymentProviders();
      }
      const { data } = await rxsoftApi.get('/payment-providers/available', { params: { channel } });
      return (Array.isArray(data) ? data : (data?.data ?? [])) as Array<{
        id: string;
        code: string;
        name: string;
        providerType: string;
        production: boolean;
        configured: boolean;
      }>;
    },
    staleTime: 60_000,
  });
}

export function useInitializeWebPayment() {
  return useMutation({
    mutationFn: async (payload: {
      amount: number;
      sourceType: 'order' | 'wallet_deposit';
      sourceId?: string | null;
      userId?: string | null;
      providerId?: string | null;
      paymentMethodId?: string | null;
      returnUrl?: string | null;
      callbackUrl?: string | null;
    }) => {
      // Storefront-only hook (used by the website checkout). Must go through
      // the website client — rxsoftApi's 401 handler redirects to the admin
      // /sign-in, which ejected shoppers mid-checkout (ui#2).
      return websiteApi.initializeWebPayment(payload);
    },
  });
}

export const whitelistedItemsKeys = {
  list: ['whitelisted-items'] as any,
};

export const itemUomsKeys = {
  list: (itemId?: string) => ['item-uoms', itemId] as any,
};

export async function createSale(payload: CreateSaleDto) {
  const { data } = await rxsoftApi.post('/sales', payload);
  return data;
}

export async function fetchSales() {
  const { data } = await rxsoftApi.get('/sales');
  return data;
}

export function useCreateSale(options?: {
  onSuccess?: (data: any) => void;
  onError?: (error: unknown) => void;
}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateSaleDto) => createSale(payload),
    // 'always' so an offline POST actually fails and surfaces an onError (and
    // the offline-complete prompt) instead of being paused until reconnect.
    networkMode: 'always',
    onSuccess: (data) => {
      qc.invalidateQueries(salesKeys.list);
      qc.invalidateQueries({ queryKey: ['rxsoft-sales-analytics'] });
      options?.onSuccess?.(data);
    },
    // A hook-level onError replaces the QueryClient's default mutation onError
    // (TanStack Query merges defaults as `{ ...defaults, ...options }`), so the
    // backend message is surfaced exactly once here instead of toast-twice.
    onError: (error) => {
      options?.onError?.(error);
      if (!options?.onError) {
        notifications.show({ color: 'red', message: getApiErrorMessage(error) });
      }
    },
  });
}

export function useSales() {
  return useQuery({
    queryKey: salesKeys.list,
    queryFn: fetchSales,
    staleTime: 1000 * 30,
  });
}

export function useSale(id?: string) {
  return useQuery({
    queryKey: id ? salesKeys.detail(id) : (['sales', 'undefined'] as const),
    queryFn: async () => {
      if (!id) {
        return null;
      }
      const { data } = await rxsoftApi.get(`/sales/${id}`);
      return data;
    },
    enabled: !!id,
  });
}

function useDebouncedValue(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

export function useSearchSales(search?: string) {
  const debounced = useDebouncedValue(search ?? '', 300);
  return useQuery({
    queryKey: ['sales', 'search', debounced] as const,
    queryFn: async () => {
      if (!debounced) {
        return [];
      }
      const { data } = await rxsoftApi.get('/sales', {
        params: { search: debounced, limit: 10 },
      });
      return data?.data ?? data ?? [];
    },
    enabled: !!debounced && debounced.length >= 2,
    staleTime: 30_000,
  });
}

export function useCustomers(search?: string, options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: customerKeys.list(search),
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/customers', {
        params: { search, limit: 20 },
      });
      return data?.data ?? data ?? [];
    },
    staleTime: 60_000,
    // The POS payment dialog looks a customer up from the phone being typed, so
    // it must not fire on an empty search.
    enabled: options.enabled ?? true,
  });
}

export function usePriceLists(search?: string) {
  return useQuery({
    queryKey: priceListKeys.list(search),
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/price-lists/search', {
        params: { search, limit: 20 },
      });
      return data?.data ?? data ?? [];
    },
    staleTime: 60_000,
  });
}

export function usePriceListItems(priceListId?: string) {
  return useQuery({
    queryKey: priceListKeys.items(priceListId),
    queryFn: async () => {
      if (!priceListId) {
        return [];
      }
      const { data } = await rxsoftApi.get(`/price-lists/${priceListId}/items`, {
        params: { limit: 100000 },
      });
      return data?.data ?? data ?? [];
    },
    enabled: !!priceListId,
    staleTime: 60_000,
  });
}

export function useWhitelistedItems() {
  return useQuery({
    queryKey: whitelistedItemsKeys.list,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/items/me', { params: { limit: 100000 } });
      return Array.isArray(data) ? data : (data?.data ?? data ?? []);
    },
    staleTime: 30_000,
  });
}

export function useItemUoms(itemId?: string) {
  return useQuery({
    queryKey: itemUomsKeys.list(itemId),
    queryFn: async () => {
      if (!itemId) {
        return [];
      }
      const { data } = await rxsoftApi.get(`/items/${itemId}/uoms`);
      return (data?.data ?? data ?? []) as UomOption[];
    },
    enabled: !!itemId,
    staleTime: 300_000,
  });
}

export interface UomOption {
  id: string;
  name: string;
  code: string | null;
  factor: number;
  uomType: string;
  categoryId?: string | null;
  rounding?: number | null;
  isActive?: boolean;
}

export function usePaymentMethods() {
  return useQuery({
    queryKey: paymentMethodKeys.list,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/payment-methods', {
        params: { limit: 50 },
      });
      return data?.data ?? data ?? [];
    },
    staleTime: 60_000,
  });
}

export function useCreateCustomer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { name: string; phone?: string }) => {
      const { data } = await rxsoftApi.post('/customers', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries(customerKeys.list());
    },
  });
}

export function useUserPosConfig() {
  return useQuery({
    queryKey: userPosConfigKeys.me,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/user-pos-config/me');
      return data;
    },
    staleTime: 60_000,
  });
}

export function useUpdateUserPosConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      stockLocationId?: string | null;
      storeId?: string | null;
      allowA4Print?: boolean;
      allowPos?: boolean;
      loginTimeoutMinutes?: number | null;
      defaultCustomerId?: string | null;
      defaultPriceListId?: string | null;
      autoSelectLocation?: boolean;
      autoSelectCustomer?: boolean;
      autoSelectPriceList?: boolean;
    }) => {
      const { data } = await rxsoftApi.patch('/user-pos-config/me', payload);
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries(userPosConfigKeys.me);
    },
    onError: (err: any) => {
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(err),
      });
    },
  });
}

export function useStockLocations() {
  return useQuery({
    queryKey: ['stock-locations', 'pos'] as const,
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/stock-locations', {
        params: { limit: 200 },
      });
      return (data?.data ?? data ?? []) as Array<{ id: string; name: string; code: string | null }>;
    },
    staleTime: 300_000,
  });
}

export function usePosItems(search?: string) {
  return useQuery({
    queryKey: ['pos-items', search ?? ''],
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/items', { params: { search, limit: 25 } });
      return (data?.data ?? data ?? []) as Array<{
        id: string;
        code?: string;
        itemCode?: string;
        barcode?: string;
        name: string;
        displayName?: string;
        saleUomId?: string | null;
        purchaseUomId?: string | null;
        baseUomId?: string | null;
        priceListItems?: Array<{
          priceListId: string;
          organizationId: string;
          uomId: string;
          uomCode: string | null;
          unitPrice: number;
          currencyCode: string;
        }>;
        smallImageUrl?: string;
        imageUrl?: string;
        /**
         * Organisation visibility. `whitelisted` = the org has an
         * organisation_items row for it; `default` = catalog-only;
         * `blacklisted` = explicitly excluded. Only whitelisted items can be
         * sold, so the POS prompts before adding anything else (rxsoft-qa#806).
         */
        visibility?: 'default' | 'whitelisted' | 'blacklisted';
      }>;
    },
    staleTime: 60_000,
  });
}

export function usePosItemUoms(itemId?: string | null) {
  return useQuery({
    queryKey: ['item-uoms', itemId],
    queryFn: async () => {
      if (!itemId) {
        return [];
      }
      let itemUoms: UomOption[] = [];
      try {
        const { data } = await rxsoftApi.get(`/items/${itemId}/uoms`);
        itemUoms = (data?.data ?? data ?? []) as UomOption[];
      } catch {
        itemUoms = [];
      }
      if (itemUoms.length > 0) {
        return itemUoms;
      }
      const all = await rxsoftApi.get('/uoms', { params: { limit: 1000 } });
      return (all.data?.data ?? all.data ?? []) as UomOption[];
    },
    enabled: !!itemId,
    staleTime: 60_000,
  });
}

export function usePosItemPrice(priceListId?: string | null, itemId?: string | null) {
  return useQuery({
    queryKey: ['price-list-items', priceListId, itemId],
    queryFn: async () => {
      if (!priceListId || !itemId) {
        return null;
      }
      const { data } = await rxsoftApi.get(`/price-lists/${priceListId}/items`, {
        params: { itemId, limit: 1 },
      });
      const rows = data?.data ?? data ?? [];
      const row = Array.isArray(rows) ? rows[0] : rows;
      return row ? Number(row.unitPrice) || 0 : null;
    },
    enabled: !!priceListId && !!itemId,
    staleTime: 60_000,
  });
}

export function useOrganisationConfig() {
  return useQuery({
    queryKey: ['organisation-config'],
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/organisation-config');
      return data;
    },
    staleTime: 60_000,
  });
}

// ── Quick Add Product ─────────────────────────────────────────────

export function useCategoriesSearch(search?: string) {
  return useQuery({
    queryKey: ['pos-categories', search ?? ''],
    queryFn: async () => {
      const { data } = await rxsoftApi.get('/categories', {
        params: { search, limit: 20 },
      });
      return (data?.data ?? data ?? []) as Array<{
        id: string;
        name: string;
        code?: string;
      }>;
    },
    staleTime: 60_000,
  });
}

export function useUomsSearch(search?: string) {
  const term = search?.trim();
  return useQuery({
    queryKey: ['pos-uoms', term ?? ''],
    queryFn: async () => {
      // Unfiltered → fetch the full UOM list (backend caps at 1000);
      // filtered → pass the search term through for server-side ranking.
      const { data } = await rxsoftApi.get('/uoms', {
        params: term ? { search: term, limit: 100 } : { limit: 1000 },
      });
      return (data?.data ?? data ?? []) as Array<{
        id: string;
        name: string;
        code: string | null;
        factor: number;
      }>;
    },
    staleTime: 300_000,
  });
}

/**
 * Whitelists a catalog item for the current organisation (PUT /items/me/:id
 * creates an active organisation_items row) so the POS can sell it. Same
 * activation the purchases flow uses before a PO line lands.
 */
export function useActivatePosItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (itemId: string) => {
      const { data } = await rxsoftApi.put(`/items/me/${itemId}`, { isActive: true });
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-items'] });
      qc.invalidateQueries({ queryKey: ['whitelisted-items'] });
    },
  });
}

export function useQuickCreateItem() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      categoryId: string;
      baseUomId: string;
      purchaseUomId?: string;
      saleUomId?: string;
      isActive?: boolean;
    }) => {
      const { data } = await rxsoftApi.post('/items', payload);
      return data as { id: string; name: string; code?: string; itemCode?: string };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['pos-items'] });
      qc.invalidateQueries({ queryKey: ['whitelisted-items'] });
    },
  });
}

export function useDispenseOrders(search?: string) {
  return useQuery({
    queryKey: ['dispense-orders', search ?? ''],
    queryFn: async () => {
      const params: Record<string, any> = { limit: 25 };
      if (search) {
        params.search = search;
      }
      const { data } = await rxsoftApi.get('/orders/admin/orders/dispense', { params });
      return data?.data ?? data ?? [];
    },
    staleTime: 30_000,
  });
}

export function useOrderDetail(id?: string) {
  return useQuery({
    queryKey: ['dispense-order', id],
    queryFn: async () => {
      const { data } = await rxsoftApi.get(`/orders/admin/orders/dispense/${id}`);
      return data;
    },
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCompleteDispense() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { orderId: string; saleId?: string; saleNumber?: string }) => {
      const { data } = await rxsoftApi.post(
        `/orders/admin/orders/dispense/${payload.orderId}/complete`,
        { saleId: payload.saleId, saleNumber: payload.saleNumber }
      );
      return data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['dispense-orders'] });
    },
    onError: (err: any) => {
      notifications.show({
        color: 'red',
        message: getApiErrorMessage(err),
      });
    },
  });
}
