export type ActionKey = 'view' | 'create' | 'edit' | 'delete' | 'approve';

export type AccessScope = 'own' | 'assigned' | 'team' | 'all';

export type OwnershipRule = 'any' | 'created_by_me' | 'assigned_to_me' | 'team';

export type DurationPresetKey = 'permanent' | '24h' | '2d' | '3d' | '7d' | '30d' | 'custom';

export type RolePresetKey = 'none' | 'view-only' | 'standard' | 'manager' | 'full';

export type OverrideEffect = 'allow' | 'deny';

export interface PermissionRecord {
  id: string;
  description?: string;
  resource?: string;
  method?: string;
  path?: string;
  createdAt?: string;
}

export interface ModuleAttributeDefinition {
  key: string;
  label: string;
  description: string;
  defaultValue: boolean;
}

export interface ModuleDefinition {
  key: string;
  label: string;
  description: string;
  domainKey: string;
  resources: string[];
  supportsScope?: boolean;
  attributes: ModuleAttributeDefinition[];
  editableFields?: Array<{ key: string; label: string }>;
}

export interface DomainDefinition {
  key: string;
  label: string;
  description: string;
  accentColor: string;
}

export interface CatalogModule extends ModuleDefinition {
  permissions: PermissionRecord[];
  buckets: Record<ActionKey, PermissionRecord[]>;
}

export interface CatalogDomain extends DomainDefinition {
  modules: CatalogModule[];
  totalEndpoints: number;
}

export interface BucketState {
  state: 'all' | 'partial' | 'none';
  enabled: number;
  total: number;
}

export type OverrideBucketStatus = 'inherited' | 'granted' | 'revoked' | 'mixed';

export interface UserOverrideBucketState extends BucketState {
  roleState: 'all' | 'partial' | 'none';
  overrideStatus: OverrideBucketStatus;
  grantedCount: number;
  revokedCount: number;
}

export interface UserOverrideEntry {
  permissionId: string;
  effect: OverrideEffect;
  reason?: string | null;
  startsAt?: string | null;
  expiresAt?: string | null;
}

export interface ModuleAttributesMap {
  [moduleKey: string]: {
    scope?: AccessScope;
    ownership?: OwnershipRule;
    editableFields?: string[];
    [attrKey: string]: any;
  };
}

export const OWNERSHIP_OPTIONS: Array<{
  value: OwnershipRule;
  label: string;
  description: string;
}> = [
  {
    value: 'any',
    label: 'Any accessible item',
    description: 'No extra ownership check beyond data scope.'
  },
  {
    value: 'created_by_me',
    label: 'Only items created by user',
    description: 'User can edit only records they personally created.'
  },
  {
    value: 'assigned_to_me',
    label: 'Only items assigned to user',
    description: 'User can edit records they created or are assigned/lead on.'
  },
  {
    value: 'team',
    label: "My team's items",
    description: "User can edit records belonging to their supervised team."
  }
];

export const DURATION_PRESETS: Array<{
  value: DurationPresetKey;
  label: string;
  hours?: number;
}> = [
  { value: 'permanent', label: 'Permanent' },
  { value: '24h', label: '24 hours', hours: 24 },
  { value: '2d', label: '2 days', hours: 48 },
  { value: '3d', label: '3 days', hours: 72 },
  { value: '7d', label: '7 days', hours: 168 },
  { value: '30d', label: '30 days', hours: 720 },
  { value: 'custom', label: 'Until date...' }
];

export function computeExpiryFromPreset(
  preset: DurationPresetKey,
  customDate?: Date | string | null
): string | null {
  if (preset === 'permanent') return null;
  if (preset === 'custom') {
    if (!customDate) return null;
    const d = new Date(customDate);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }
  const found = DURATION_PRESETS.find((p) => p.value === preset);
  if (!found?.hours) return null;
  return new Date(Date.now() + found.hours * 3600 * 1000).toISOString();
}

export function formatExpiryLabel(
  expiresAt?: string | null,
  now: Date = new Date()
): string | null {
  if (!expiresAt) return null;
  const endMs = new Date(expiresAt).getTime();
  if (Number.isNaN(endMs)) return null;
  const diffMs = endMs - now.getTime();
  if (diffMs <= 0) return 'Expired';
  const diffHours = Math.round(diffMs / (3600 * 1000));
  if (diffHours < 24) return `${Math.max(1, diffHours)}h left`;
  const diffDays = Math.ceil(diffHours / 24);
  return `${diffDays}d left`;
}

export const ACTION_META: Record<
  ActionKey,
  { label: string; shortLabel: string; description: string }
> = {
  view: {
    label: 'View',
    shortLabel: 'View',
    description: 'Read lists, details, and reports.'
  },
  create: {
    label: 'Create',
    shortLabel: 'Create',
    description: 'Add new records and entries.'
  },
  edit: {
    label: 'Edit',
    shortLabel: 'Edit',
    description: 'Modify or update existing records.'
  },
  delete: {
    label: 'Delete',
    shortLabel: 'Delete',
    description: 'Permanently remove or archive records.'
  },
  approve: {
    label: 'Approve / Special',
    shortLabel: 'Approve',
    description: 'Approve, verify, sign off, assign, sync, or run special actions.'
  }
};

export const ACTION_ORDER: ActionKey[] = ['view', 'create', 'edit', 'delete', 'approve'];

export const SCOPE_OPTIONS: Array<{
  value: AccessScope;
  label: string;
  description: string;
}> = [
  {
    value: 'own',
    label: 'Own Only',
    description: 'Only records created by or belonging to this user.'
  },
  {
    value: 'assigned',
    label: 'Assigned',
    description: 'Records on projects or tasks assigned to this user.'
  },
  {
    value: 'team',
    label: 'My Team',
    description: 'Records across the user’s department or supervised team.'
  },
  {
    value: 'all',
    label: 'Entire Firm',
    description: 'Unrestricted scope across all firm records.'
  }
];

export const PERMISSION_DOMAINS: DomainDefinition[] = [
  {
    key: 'projects-tasks',
    label: 'Projects & Tasks',
    description: 'Engagements, sign-offs, task boards, templates, and evaluations.',
    accentColor: 'blue'
  },
  {
    key: 'time-worklogs',
    label: 'Time & Worklogs',
    description: 'Timesheets, approvals, attendance, working hours, and calendar.',
    accentColor: 'cyan'
  },
  {
    key: 'clients-billing',
    label: 'Clients & Billing',
    description: 'Client directory, documents, portal credentials, and invoicing.',
    accentColor: 'emerald'
  },
  {
    key: 'hr-leave',
    label: 'HR & Leave',
    description: 'Leave requests, leave policies, holidays, and team profiles.',
    accentColor: 'purple'
  },
  {
    key: 'reports-insights',
    label: 'Reports & Insights',
    description: 'Executive dashboards, analytics reports, and task rankings.',
    accentColor: 'amber'
  },
  {
    key: 'communication',
    label: 'Communication',
    description: 'Notice board, notifications, email templates, and mail settings.',
    accentColor: 'rose'
  },
  {
    key: 'system-security',
    label: 'System & Security',
    description: 'User accounts, roles, permissions, and firm master data.',
    accentColor: 'slate'
  }
];

export const PERMISSION_MODULES: ModuleDefinition[] = [
  // 1. Projects & Tasks
  {
    key: 'projects',
    label: 'Projects & Sign-offs',
    description: 'Create, manage, and sign off client engagement projects.',
    domainKey: 'projects-tasks',
    resources: ['projects', 'project-signoff', 'project-types'],
    supportsScope: true,
    attributes: [
      {
        key: 'canAssignMembers',
        label: 'Assign Team Members',
        description: 'Add or remove staff and leads on projects.',
        defaultValue: false
      },
      {
        key: 'canViewBudget',
        label: 'View Budgets & Rates',
        description: 'Display project budgets, hourly rates, and cost totals.',
        defaultValue: false
      },
      {
        key: 'canSignOff',
        label: 'Final Project Sign-off',
        description: 'Complete engagement sign-off and lock project status.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'name', label: 'Name' },
      { key: 'description', label: 'Description' },
      { key: 'status', label: 'Status' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'budget', label: 'Budget' },
      { key: 'projectLeadId', label: 'Project Lead' }
    ]
  },
  {
    key: 'tasks',
    label: 'Tasks & Subtasks',
    description: 'Manage audit tasks, subtasks, assignments, and task types.',
    domainKey: 'projects-tasks',
    resources: ['tasks', 'task-type'],
    supportsScope: true,
    attributes: [
      {
        key: 'canAssignMembers',
        label: 'Assign Tasks to Others',
        description: 'Delegate or reassign tasks across team members.',
        defaultValue: false
      },
      {
        key: 'canVerifyTasks',
        label: 'Verify / Review Tasks',
        description: 'Mark completed tasks as reviewed or verified.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'name', label: 'Name' },
      { key: 'description', label: 'Description' },
      { key: 'status', label: 'Status' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'budgetedHours', label: 'Budgeted Hours' },
      { key: 'rank', label: 'Priority / Rank' }
    ]
  },
  {
    key: 'task-templates',
    label: 'Task Groups & Templates',
    description: 'Reusable audit templates, task groups, and super-tasks.',
    domainKey: 'projects-tasks',
    resources: [
      'task-group',
      'task-group-project',
      'task-super',
      'task-super-project',
      'task-template'
    ],
    supportsScope: true,
    attributes: [
      {
        key: 'canPublishTemplates',
        label: 'Publish Firm Templates',
        description: 'Create or edit shared templates available to all projects.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'todo-tasks',
    label: 'To-Do Lists',
    description: 'Personal and shared checklist items and headings.',
    domainKey: 'projects-tasks',
    resources: ['todo-task', 'todo-task-title'],
    supportsScope: true,
    attributes: []
  },
  {
    key: 'project-evaluation',
    label: 'Project Evaluations',
    description: 'Post-engagement reviews and team performance evaluations.',
    domainKey: 'projects-tasks',
    resources: ['project-evaluation'],
    supportsScope: true,
    attributes: [
      {
        key: 'canExport',
        label: 'Export Evaluations',
        description: 'Download evaluation summaries for partner review.',
        defaultValue: false
      }
    ]
  },

  // 2. Time & Worklogs
  {
    key: 'worklogs',
    label: 'Worklogs & Approvals',
    description: 'Daily time tracking, manager review, and team worklog summaries.',
    domainKey: 'time-worklogs',
    resources: ['worklogs'],
    supportsScope: true,
    attributes: [
      {
        key: 'canApproveTeam',
        label: 'Approve Team Worklogs',
        description: 'Approve or reject time entries submitted by staff.',
        defaultValue: false
      },
      {
        key: 'canExport',
        label: 'Export Timesheets',
        description: 'Export worklog records to Excel/CSV reports.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'description', label: 'Description' },
      { key: 'startTime', label: 'Start Time' },
      { key: 'endTime', label: 'End Time' },
      { key: 'taskId', label: 'Task' }
    ]
  },
  {
    key: 'attendance',
    label: 'Attendance',
    description: 'Staff clock-in/out logs, summaries, and attendance adjustments.',
    domainKey: 'time-worklogs',
    resources: ['attendance'],
    supportsScope: true,
    attributes: [
      {
        key: 'canAdjustRecords',
        label: 'Adjust Past Attendance',
        description: 'Edit or correct historical check-in/check-out records.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'workhour-calendar',
    label: 'Working Hours & Calendar',
    description: 'Standard work schedules and firm calendar events.',
    domainKey: 'time-worklogs',
    resources: ['workhour', 'calendar'],
    supportsScope: true,
    attributes: []
  },

  // 3. Clients & Billing
  {
    key: 'clients',
    label: 'Clients & Contacts',
    description: 'Client master profiles, linked users, and engagement history.',
    domainKey: 'clients-billing',
    resources: ['client', 'client-users'],
    supportsScope: true,
    attributes: [
      {
        key: 'canExport',
        label: 'Export Client Directory',
        description: 'Download client lists and contact details.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'name', label: 'Name' },
      { key: 'email', label: 'Email' },
      { key: 'phone', label: 'Phone' },
      { key: 'address', label: 'Address' },
      { key: 'panVat', label: 'PAN / VAT' },
      { key: 'status', label: 'Status' }
    ]
  },
  {
    key: 'client-reports',
    label: 'Client Reports & Documents',
    description: 'Client deliverables, audit reports, and document categories.',
    domainKey: 'clients-billing',
    resources: ['client-reports', 'client-report-document-type'],
    supportsScope: true,
    attributes: [
      {
        key: 'canDownloadAll',
        label: 'Download All Deliverables',
        description: 'Download confidential client documents and reports.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'client-portal',
    label: 'Client Portal Credentials',
    description: 'Sensitive portal logins and external credential vaults.',
    domainKey: 'clients-billing',
    resources: ['client-portal-credentials', 'portal-credentials'],
    supportsScope: true,
    attributes: [
      {
        key: 'canRevealSecrets',
        label: 'Reveal Saved Passwords',
        description: 'View decrypted portal passwords and access secrets.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'billing',
    label: 'Billing & Invoices',
    description: 'Fee notes, VAT invoices, receivables, and payment receipts.',
    domainKey: 'clients-billing',
    resources: ['billing'],
    supportsScope: true,
    attributes: [
      {
        key: 'canViewFinancials',
        label: 'View Financial Amounts',
        description: 'See invoice totals, VAT breakdowns, and balances due.',
        defaultValue: false
      },
      {
        key: 'canIssueInvoices',
        label: 'Issue Invoices',
        description: 'Finalize and send draft invoices to clients.',
        defaultValue: false
      },
      {
        key: 'canRecordPayments',
        label: 'Record Payments',
        description: 'Log bank/cash receipts against open invoices.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'notes', label: 'Notes' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'discount', label: 'Discount' },
      { key: 'status', label: 'Status' }
    ]
  },

  // 4. HR & Leave
  {
    key: 'leave',
    label: 'Leave Requests & Policies',
    description: 'Staff leave applications, approvals, balances, and leave types.',
    domainKey: 'hr-leave',
    resources: ['leave', 'leave-type'],
    supportsScope: true,
    attributes: [
      {
        key: 'canApproveTeam',
        label: 'Approve Leave Requests',
        description: 'Approve or reject leave requests for team members.',
        defaultValue: false
      },
      {
        key: 'canAdjustBalances',
        label: 'Adjust Leave Balances',
        description: 'Manually override annual or sick leave entitlements.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'holiday',
    label: 'Holidays',
    description: 'Public holidays and firm-wide non-working days.',
    domainKey: 'hr-leave',
    resources: ['holiday'],
    supportsScope: false,
    attributes: []
  },
  {
    key: 'profiles-departments',
    label: 'Team Profiles & Departments',
    description: 'Departments, staff HR records, and profile details.',
    domainKey: 'hr-leave',
    resources: ['department', 'edit_user_profile_details'],
    supportsScope: true,
    attributes: [
      {
        key: 'canViewSensitiveHR',
        label: 'View Bank & Contract Info',
        description: 'Access confidential bank, ID, and contract details.',
        defaultValue: false
      }
    ]
  },

  // 5. Reports & Insights
  {
    key: 'dashboard-reports',
    label: 'Dashboard & Reports',
    description: 'KPI dashboards, utilization charts, and firm-wide reports.',
    domainKey: 'reports-insights',
    resources: ['dashboard', 'reports'],
    supportsScope: true,
    attributes: [
      {
        key: 'canExport',
        label: 'Export Reports',
        description: 'Export charts and summary tables to Excel/PDF.',
        defaultValue: false
      },
      {
        key: 'canViewFinancials',
        label: 'View Revenue & Billing KPIs',
        description: 'Show financial KPI cards inside executive dashboards.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'task-ranking',
    label: 'Task Rankings',
    description: 'Team productivity rankings and leaderboard metrics.',
    domainKey: 'reports-insights',
    resources: ['task-ranking'],
    supportsScope: true,
    attributes: []
  },

  // 6. Communication
  {
    key: 'notice-board',
    label: 'Notice Board',
    description: 'Company announcements and pinned staff notices.',
    domainKey: 'communication',
    resources: ['notice-board'],
    supportsScope: true,
    attributes: [
      {
        key: 'canPinNotices',
        label: 'Pin Firm-Wide Notices',
        description: 'Publish announcements visible to every user.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'notification',
    label: 'Notifications',
    description: 'In-app alerts and notification preferences.',
    domainKey: 'communication',
    resources: ['notification'],
    supportsScope: true,
    attributes: []
  },
  {
    key: 'mail-settings',
    label: 'Email Templates & Mail Settings',
    description: 'System email templates and SMTP delivery configuration.',
    domainKey: 'communication',
    resources: ['emailTemplates', 'mailSettings'],
    supportsScope: false,
    attributes: []
  },

  // 7. System & Security
  {
    key: 'users',
    label: 'Users',
    description: 'Staff accounts, activation status, and role assignments.',
    domainKey: 'system-security',
    resources: ['user'],
    supportsScope: true,
    attributes: [
      {
        key: 'canManageRoles',
        label: 'Change User Roles',
        description: 'Promote, demote, or reassign roles for staff accounts.',
        defaultValue: false
      }
    ],
    editableFields: [
      { key: 'name', label: 'Name' },
      { key: 'phoneNumber', label: 'Phone Number' },
      { key: 'hourlyRate', label: 'Hourly Rate' },
      { key: 'status', label: 'Status' },
      { key: 'roleId', label: 'Role' }
    ]
  },
  {
    key: 'roles-permissions',
    label: 'Roles & Permissions',
    description: 'Role definitions, permission matrices, and per-user overrides.',
    domainKey: 'system-security',
    resources: ['role', 'permission'],
    supportsScope: false,
    attributes: [
      {
        key: 'canManageUserOverrides',
        label: 'Edit User Overrides',
        description: 'Grant or revoke individual permissions per user.',
        defaultValue: false
      }
    ]
  },
  {
    key: 'master-data',
    label: 'Firm Master Data',
    description: 'Business nature, size, legal status, nature of work, working years, and DSA.',
    domainKey: 'system-security',
    resources: [
      'business-nature',
      'business-size',
      'legal-status',
      'nature-of-work',
      'working-year',
      'dsa'
    ],
    supportsScope: false,
    attributes: []
  }
];

const RESOURCE_TO_MODULE = new Map<string, ModuleDefinition>();
for (const mod of PERMISSION_MODULES) {
  for (const res of mod.resources) {
    RESOURCE_TO_MODULE.set(res.toLowerCase(), mod);
  }
}

const SPECIAL_ACTION_KEYWORDS = [
  'approve',
  'reject',
  'verify',
  'signoff',
  'sign-off',
  'sync',
  'assign',
  'export',
  'record-payment',
  'payment',
  'issue',
  'toggle',
  'reset',
  'restore',
  'override',
  'evaluate',
  'rank',
  'bulk',
  'send',
  'activate',
  'deactivate'
];

export function classifyAction(perm: PermissionRecord): ActionKey {
  const method = (perm.method || '').toLowerCase();
  const path = (perm.path || '').toLowerCase();
  const desc = (perm.description || '').toLowerCase();
  const haystack = `${path} ${desc}`;

  if (SPECIAL_ACTION_KEYWORDS.some((kw) => haystack.includes(kw))) {
    // Keep pure read endpoints under "view" unless they are explicit export/signoff/approve actions
    if (
      method === 'get' &&
      !haystack.includes('export') &&
      !haystack.includes('download')
    ) {
      return 'view';
    }
    return 'approve';
  }

  switch (method) {
    case 'get':
    case 'head':
      return 'view';
    case 'post':
      return 'create';
    case 'put':
    case 'patch':
      return 'edit';
    case 'delete':
      return 'delete';
    default:
      return 'approve';
  }
}

export function getModuleForResource(resource?: string): ModuleDefinition | null {
  if (!resource) return null;
  return RESOURCE_TO_MODULE.get(resource.toLowerCase().trim()) || null;
}

export function buildDomainCatalog(permissions: PermissionRecord[]): CatalogDomain[] {
  const moduleMap = new Map<string, CatalogModule>();

  for (const def of PERMISSION_MODULES) {
    moduleMap.set(def.key, {
      ...def,
      permissions: [],
      buckets: { view: [], create: [], edit: [], delete: [], approve: [] }
    });
  }

  const otherModule: CatalogModule = {
    key: 'other-system',
    label: 'Other / Custom Endpoints',
    description: 'Additional or newly synced endpoints not yet mapped to a named module.',
    domainKey: 'system-security',
    resources: [],
    supportsScope: false,
    attributes: [],
    permissions: [],
    buckets: { view: [], create: [], edit: [], delete: [], approve: [] }
  };

  for (const perm of permissions || []) {
    if (!perm || !perm.id) continue;
    const matchedDef = getModuleForResource(perm.resource);
    const target = matchedDef ? moduleMap.get(matchedDef.key)! : otherModule;
    if (!matchedDef && perm.resource && !otherModule.resources.includes(perm.resource)) {
      otherModule.resources.push(perm.resource);
    }
    target.permissions.push(perm);
    const action = classifyAction(perm);
    target.buckets[action].push(perm);
  }

  return PERMISSION_DOMAINS.map((domain) => {
    const modules = Array.from(moduleMap.values()).filter(
      (m) => m.domainKey === domain.key && m.permissions.length > 0
    );
    if (domain.key === 'system-security' && otherModule.permissions.length > 0) {
      modules.push(otherModule);
    }
    const totalEndpoints = modules.reduce((sum, m) => sum + m.permissions.length, 0);
    return {
      ...domain,
      modules,
      totalEndpoints
    };
  }).filter((d) => d.modules.length > 0);
}

export function getBucketState(
  bucketPerms: PermissionRecord[],
  activeIds: Set<string>
): BucketState {
  const total = bucketPerms.length;
  if (total === 0) {
    return { state: 'none', enabled: 0, total: 0 };
  }
  const enabled = bucketPerms.reduce(
    (count, p) => (activeIds.has(p.id.toString()) ? count + 1 : count),
    0
  );
  return {
    state: enabled === 0 ? 'none' : enabled === total ? 'all' : 'partial',
    enabled,
    total
  };
}

export function getUserOverrideBucketState(
  bucketPerms: PermissionRecord[],
  roleIds: Set<string>,
  overrideMap: Map<string, OverrideEffect>
): UserOverrideBucketState {
  const total = bucketPerms.length;
  if (total === 0) {
    return {
      state: 'none',
      enabled: 0,
      total: 0,
      roleState: 'none',
      overrideStatus: 'inherited',
      grantedCount: 0,
      revokedCount: 0
    };
  }

  let roleEnabled = 0;
  let effectiveEnabled = 0;
  let grantedCount = 0;
  let revokedCount = 0;

  for (const p of bucketPerms) {
    const id = p.id.toString();
    const inRole = roleIds.has(id);
    const effect = overrideMap.get(id);
    const isEffective = effect === 'allow' ? true : effect === 'deny' ? false : inRole;

    if (inRole) roleEnabled++;
    if (isEffective) effectiveEnabled++;
    if (effect === 'allow' && !inRole) grantedCount++;
    if (effect === 'deny' && inRole) revokedCount++;
  }

  let overrideStatus: OverrideBucketStatus = 'inherited';
  if (grantedCount > 0 && revokedCount > 0) overrideStatus = 'mixed';
  else if (grantedCount > 0) overrideStatus = 'granted';
  else if (revokedCount > 0) overrideStatus = 'revoked';

  return {
    state: effectiveEnabled === 0 ? 'none' : effectiveEnabled === total ? 'all' : 'partial',
    enabled: effectiveEnabled,
    total,
    roleState: roleEnabled === 0 ? 'none' : roleEnabled === total ? 'all' : 'partial',
    overrideStatus,
    grantedCount,
    revokedCount
  };
}

export function getAccessLevelLabel(
  mod: CatalogModule,
  activeIds: Set<string>
): 'none' | 'view-only' | 'standard' | 'full' | 'custom' {
  const allIds = mod.permissions.map((p) => p.id.toString());
  if (allIds.length === 0) return 'none';

  const selectedCount = allIds.filter((id) => activeIds.has(id)).length;
  if (selectedCount === 0) return 'none';
  if (selectedCount === allIds.length) return 'full';

  const viewState = getBucketState(mod.buckets.view, activeIds);
  const createState = getBucketState(mod.buckets.create, activeIds);
  const editState = getBucketState(mod.buckets.edit, activeIds);
  const deleteState = getBucketState(mod.buckets.delete, activeIds);
  const approveState = getBucketState(mod.buckets.approve, activeIds);

  if (
    viewState.state === 'all' &&
    createState.enabled === 0 &&
    editState.enabled === 0 &&
    deleteState.enabled === 0 &&
    approveState.enabled === 0
  ) {
    return 'view-only';
  }

  if (
    (mod.buckets.view.length === 0 || viewState.state === 'all') &&
    (mod.buckets.create.length === 0 || createState.state === 'all') &&
    (mod.buckets.edit.length === 0 || editState.state === 'all') &&
    deleteState.enabled === 0 &&
    approveState.enabled === 0
  ) {
    return 'standard';
  }

  return 'custom';
}

export function getModuleIdsForPreset(
  mod: CatalogModule,
  preset: RolePresetKey
): string[] {
  if (preset === 'none') return [];
  if (preset === 'full') return mod.permissions.map((p) => p.id.toString());
  if (preset === 'view-only') return mod.buckets.view.map((p) => p.id.toString());
  if (preset === 'standard') {
    return [
      ...mod.buckets.view,
      ...mod.buckets.create,
      ...mod.buckets.edit
    ].map((p) => p.id.toString());
  }
  // manager: view + create + edit + approve (no delete)
  return [
    ...mod.buckets.view,
    ...mod.buckets.create,
    ...mod.buckets.edit,
    ...mod.buckets.approve
  ].map((p) => p.id.toString());
}

export function buildPresetSelection(
  permissions: PermissionRecord[],
  preset: RolePresetKey
): string[] {
  const domains = buildDomainCatalog(permissions);
  const idSet = new Set<string>();
  for (const domain of domains) {
    for (const mod of domain.modules) {
      for (const id of getModuleIdsForPreset(mod, preset)) {
        idSet.add(id);
      }
    }
  }
  return Array.from(idSet);
}

export function computeIdDiff(
  initialIds: Iterable<string>,
  currentIds: Iterable<string>
): { added: string[]; removed: string[] } {
  const initSet = new Set(initialIds);
  const currSet = new Set(currentIds);
  const added: string[] = [];
  const removed: string[] = [];

  currSet.forEach((id) => {
    if (!initSet.has(id)) added.push(id);
  });
  initSet.forEach((id) => {
    if (!currSet.has(id)) removed.push(id);
  });

  return { added, removed };
}

export function countModifiedAttributeModules(
  initialAttrs: ModuleAttributesMap,
  currentAttrs: ModuleAttributesMap
): number {
  const keys = new Set([
    ...Object.keys(initialAttrs || {}),
    ...Object.keys(currentAttrs || {})
  ]);
  let changed = 0;
  keys.forEach((k) => {
    if (
      JSON.stringify(initialAttrs?.[k] || {}) !==
      JSON.stringify(currentAttrs?.[k] || {})
    ) {
      changed++;
    }
  });
  return changed;
}

export function getScopeLabel(scope?: AccessScope): string {
  return SCOPE_OPTIONS.find((s) => s.value === scope)?.label || 'Inherited';
}
