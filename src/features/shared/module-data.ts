import { AxiosInstance } from 'axios';
import { codingConceptApi } from '@/lib/coding-concept-api';
import { communicationApi } from '@/lib/communication-api';
import { conversationApi } from '@/lib/conversation-api';
import { documentationApi } from '@/lib/documentation-api';
import { emrApi } from '@/lib/emr-api';
import { identityApi } from '@/lib/identity-api';
import { lisApi } from '@/lib/lis-api';
import { rxsoftApi } from '@/lib/rxsoft-api';

export type ModuleId =
  | 'conversation'
  | 'documentation'
  | 'communication'
  | 'coding-concept'
  | 'lis'
  | 'emr'
  | 'rxsoft'
  | 'admin'
  | 'website'
  | 'identity';

export type ModuleDefinition = {
  id: ModuleId;
  title: string;
  description: string;
  root: string;
  apiProvider: AxiosInstance;
  routes: string[];
  resources: string[];
  /**
   * Permission roots that grant this module when its API is served by a
   * backend module that the user *does* have. Lets frontend-only consoles
   * (`admin`, `website`) reappear under the RxSoft API after login compresses
   * `rxsoft.website.*` to `rxsoft.*`. Defaults to `[id]`.
   */
  permissionRoots?: string[];
};

export const modules: ModuleDefinition[] = [
  {
    id: 'conversation',
    title: 'Conversation',
    description: 'Conversation workspace with lists, inspectors, and chat operations.',
    root: '/conversation/dashboard',
    apiProvider: conversationApi,
    routes: [
      '/conversation',
      '/conversation/dashboard',
      '/conversation/participants',
      '/conversation/questionnaires',
      '/conversation/questions',
      '/conversation/option-lists',
      '/conversation/workflows',
      '/conversation/workflow-configuration',
      '/conversation/workflow-instances',
      '/conversation/workflow-events',
      '/conversation/channels',
      '/conversation/exchanges',
      '/conversation/invites',
      '/conversation/menus',
      '/conversation/notification-templates',
      '/conversation/notification-events',
      '/conversation/notification-dispatches',
      '/conversation/notification-delivery',
      '/conversation/billing-rules',
      '/conversation/billing-wallets',
      '/conversation/billing-charges',
      '/conversation/billing-config',
    ],
    resources: [
      'conversations',
      'participants',
      'questionnaires',
      'questions',
      'option-lists',
      'workflows',
      'channels',
      'exchanges',
      'invites',
      'notification-channels',
      'notification-templates',
      'notification-events',
      'notification-dispatches',
      'notification-deliveries',
      'billing-rules',
      'billing-wallets',
      'billing-charges',
      'billing-config',
    ],
  },
  {
    id: 'documentation',
    title: 'Documentation',
    description:
      'Controlled document management: register, review workflows, electronic signatures, version comparison and audit trail.',
    root: '/documentation',
    apiProvider: documentationApi,
    routes: [
      '/documentation',
      '/documentation/reviews',
      '/documentation/reports',
      '/documentation/configuration',
      '/documentation/dashboard',
    ],
    resources: [],
  },
  {
    id: 'communication',
    title: 'Switch',
    description: 'Switch backend module for messaging, notifications, and channel routing.',
    root: '/communication/dashboard',
    apiProvider: communicationApi,
    routes: [
      '/communication',
      '/communication/dashboard',
      '/communication/aes',
      '/communication/messages',
      '/communication/notifications',
      '/communication/notification-templates',
      '/communication/message-templates',
      '/communication/communication-channels',
      '/communication/message-logs',
      '/communication/audit-center',
      '/communication/flow-graph',
      '/communication/trace-explorer',
      '/communication/message-tester',
      '/communication/routing',
      '/communication/mapping',
    ],
    resources: ['messages', 'notifications', 'notification-templates', 'message-templates'],
  },
  {
    id: 'coding-concept',
    title: 'Coding Concept',
    description:
      'Standard terminology workspace for concept codes, metadata values, mappings, and validation lookups.',
    root: '/coding-concept/dashboard',
    apiProvider: codingConceptApi,
    routes: ['/coding-concept', '/coding-concept/dashboard'],
    resources: ['coding-concepts'],
  },
  {
    id: 'rxsoft',
    title: 'RxSoft',
    description: 'RxSoft pharmacy admin module with reporting, catalog, and operations.',
    root: '/rxsoft/dashboard',
    apiProvider: rxsoftApi,
    routes: [
      '/rxsoft/dashboard',
      '/dashboard/sales',
      '/dashboard/purchases',
      '/rxsoft',
      '/rxsoft/products',
      '/rxsoft/items',
      '/rxsoft/items/create',
      '/rxsoft/categories',
      '/rxsoft/uoms',
      '/rxsoft/pharmaceutics',
      '/rxsoft/drug-components',
      '/rxsoft/manufacturers',
      '/rxsoft/price-lists',
      '/rxsoft/price-list-items',
      '/rxsoft/users',
      '/rxsoft/customers',
      '/rxsoft/suppliers',
      '/rxsoft/roles',
      '/rxsoft/sales',
      '/rxsoft/receivables',
      '/rxsoft/purchases',
      '/rxsoft/payment-methods',
      '/rxsoft/inventory',
      '/rxsoft/branches',
      '/rxsoft/settings',
      '/rxsoft/gl-accounts',
      '/rxsoft/journals',
      '/rxsoft/journal-entries',
      '/rxsoft/journal-entry-lines',
      '/rxsoft/reports/trial-balance',
      '/rxsoft/reports/balance-sheet',
      '/rxsoft/reports/income-statement',
      '/rxsoft/organizations',
    ],
    resources: [
      'products',
      'categories',
      'uoms',
      'uom-category',
      'pharmaceutics',
      'drug-components',
      'manufacturers',
      'price-lists',
      'price-list-items',
      'users',
      'customers',
      'suppliers',
      'roles',
      'sales',
      'receivables',
      'purchases',
      'payment-methods',
      'inventory',
      'stock-balances',
      'stock-movements',
      'stock-locations',
      'branches',
      'settings',
      'gl-accounts',
      'journals',
      'journal-entries',
      'journal-entry-lines',
      'trial-balance',
      'balance-sheet',
      'income-statement',
      'organizations',
      'audit-logs',
    ],
  },
  {
    id: 'lis',
    title: 'LIS',
    description: 'Laboratory Information System workspace backed by the standalone LIS service.',
    root: '/lis/dashboard',
    apiProvider: lisApi,
    routes: ['/lis', '/lis/dashboard'],
    resources: [
      'lis-test-definitions',
      'lis-reference-ranges',
      'lis-rejection-reasons',
      'lis-programs',
      'lis-location-types',
      'lis-locations',
      'lis-attribute-definitions',
      'lis-sample-types',
      'lis-priorities',
      'lis-test-categories',
      'lis-loinc',
    ],
  },
  {
    id: 'emr',
    title: 'EMR',
    description:
      'Electronic Medical Record: appointments, visits, encounters, dynamic forms and clinical requests.',
    root: '/emr/dashboard',
    apiProvider: emrApi,
    routes: [
      '/emr',
      '/emr/dashboard',
      '/emr/appointments',
      '/emr/patients',
      '/emr/visits',
      '/emr/encounters',
      '/emr/forms',
      '/emr/requests',
    ],
    resources: [
      'emr-patients',
      'emr-appointments',
      'emr-visits',
      'emr-encounters',
      'emr-form-definitions',
      'emr-requests',
    ],
  },
  {
    id: 'admin',
    title: 'Admin Console',
    description: 'Full shadcn-admin workspace with the normal menu and shared controls.',
    root: '/admin/dashboard',
    apiProvider: rxsoftApi,
    routes: ['/admin/dashboard'],
    resources: [],
    permissionRoots: ['rxsoft.admin'],
  },
  {
    id: 'website',
    title: 'Website Console',
    description:
      'Website content management: eHealthwares products, services, sections and site settings.',
    root: '/website/dashboard',
    apiProvider: rxsoftApi,
    permissionRoots: ['rxsoft.website'],
    routes: [
      '/website/dashboard',
      '/website/analytics',
      '/website/backend-analytics',
      '/rxsoft/ehealthwares-hero-slides',
      '/rxsoft/ehealthwares-products',
      '/rxsoft/ehealthwares-services',
      '/rxsoft/ehealthwares-categories',
      '/rxsoft/ehealthwares-articles',
      '/rxsoft/ehealthwares-testimonials',
      '/rxsoft/ehealthwares-partners',
      '/rxsoft/ehealthwares-team',
      '/rxsoft/ehealthwares-investors',
      '/rxsoft/ehealthwares-careers',
      '/rxsoft/ehealthwares-career-applications',
      '/rxsoft/ehealthwares-sections',
      '/rxsoft/ehealthwares-settings',
      '/rxsoft/ehealthwares-contact-submissions',
    ],
    resources: [
      'ehealthwares-hero-slides',
      'ehealthwares-products',
      'ehealthwares-services',
      'ehealthwares-categories',
      'ehealthwares-articles',
      'ehealthwares-testimonials',
      'ehealthwares-partners',
      'ehealthwares-team',
      'ehealthwares-investors',
      'ehealthwares-careers',
      'ehealthwares-career-applications',
      'ehealthwares-sections',
      'ehealthwares-settings',
      'ehealthwares-contact-submissions',
    ],
  },
  {
    id: 'identity',
    title: 'Identity',
    description:
      'Identity & access management: users, roles, permissions, organizations and locations.',
    root: '/identity/dashboard',
    apiProvider: identityApi,
    routes: [
      '/identity',
      '/identity/dashboard',
      '/identity/users',
      '/identity/roles',
      '/identity/permissions',
      '/identity/organizations',
      '/identity/locations',
    ],
    resources: ['identity-users', 'identity-roles', 'identity-organizations', 'identity-locations'],
  },
];

export const moduleMap: Record<ModuleId, ModuleDefinition> = {
  conversation: modules[0],
  documentation: modules[1],
  communication: modules[2],
  'coding-concept': modules[3],
  rxsoft: modules[4],
  lis: modules[5],
  emr: modules[6],
  admin: modules[7],
  website: modules[8],
  identity: modules[9],
};

export const defaultModule: ModuleId = 'rxsoft';

export function getModuleRoot(moduleId: ModuleId) {
  return moduleMap[moduleId]?.root ?? '/';
}
