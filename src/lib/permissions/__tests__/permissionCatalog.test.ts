import { describe, expect, it } from 'vitest';
import {
  OverrideEffect,
  PermissionRecord,
  buildDomainCatalog,
  buildPresetSelection,
  classifyAction,
  computeExpiryFromPreset,
  computeIdDiff,
  countModifiedAttributeModules,
  formatExpiryLabel,
  getAccessLevelLabel,
  getBucketState,
  getUserOverrideBucketState
} from '../permissionCatalog';
import { PermissionChecker } from '../permission-checker';

const samplePermissions: PermissionRecord[] = [
  { id: '1', resource: 'projects', method: 'GET', path: '/projects', description: 'List projects' },
  { id: '2', resource: 'projects', method: 'POST', path: '/projects', description: 'Create project' },
  { id: '3', resource: 'projects', method: 'PATCH', path: '/projects/:id', description: 'Edit project' },
  { id: '4', resource: 'projects', method: 'DELETE', path: '/projects/:id', description: 'Delete project' },
  { id: '5', resource: 'project-signoff', method: 'POST', path: '/project-signoff', description: 'Signoff project' },
  { id: '6', resource: 'billing', method: 'GET', path: '/billing/invoices', description: 'List invoices' },
  { id: '7', resource: 'billing', method: 'POST', path: '/billing/invoices/:id/payments', description: 'Record payment' },
  { id: '8', resource: 'unknown-future-slug', method: 'GET', path: '/future', description: 'Future route' }
];

describe('permissionCatalog', () => {
  it('groups all permissions losslessly including unknown slugs', () => {
    const domains = buildDomainCatalog(samplePermissions);
    const totalMapped = domains.reduce((sum, d) => sum + d.totalEndpoints, 0);
    expect(totalMapped).toBe(samplePermissions.length);

    const sysDomain = domains.find((d) => d.key === 'system-security');
    expect(sysDomain?.modules.some((m) => m.key === 'other-system')).toBe(true);
  });

  it('classifies HTTP methods and special keywords accurately', () => {
    expect(classifyAction(samplePermissions[0])).toBe('view');
    expect(classifyAction(samplePermissions[1])).toBe('create');
    expect(classifyAction(samplePermissions[2])).toBe('edit');
    expect(classifyAction(samplePermissions[3])).toBe('delete');
    expect(classifyAction(samplePermissions[4])).toBe('approve');
    expect(classifyAction(samplePermissions[6])).toBe('approve');
  });

  it('computes partial bucket states and access levels', () => {
    const domains = buildDomainCatalog(samplePermissions);
    const projMod = domains
      .find((d) => d.key === 'projects-tasks')!
      .modules.find((m) => m.key === 'projects')!;

    expect(getBucketState(projMod.buckets.view, new Set(['1']))).toEqual({
      state: 'all',
      enabled: 1,
      total: 1
    });
    expect(getAccessLevelLabel(projMod, new Set(['1']))).toBe('view-only');
    expect(getAccessLevelLabel(projMod, new Set(['1', '2', '3']))).toBe('standard');
    expect(getAccessLevelLabel(projMod, new Set(['1', '2', '3', '4', '5']))).toBe('full');
    expect(getAccessLevelLabel(projMod, new Set(['1', '5']))).toBe('custom');
  });

  it('computes user override bucket states for extra grants and revocations', () => {
    const roleIds = new Set(['1', '2']);
    const overrides = new Map<string, OverrideEffect>([
      ['2', 'deny'],
      ['3', 'allow']
    ]);

    const state = getUserOverrideBucketState(
      [
        { id: '1' },
        { id: '2' },
        { id: '3' }
      ],
      roleIds,
      overrides
    );

    expect(state.enabled).toBe(2);
    expect(state.total).toBe(3);
    expect(state.state).toBe('partial');
    expect(state.grantedCount).toBe(1);
    expect(state.revokedCount).toBe(1);
    expect(state.overrideStatus).toBe('mixed');
  });

  it('builds presets and calculates diffs accurately', () => {
    const viewOnly = buildPresetSelection(samplePermissions, 'view-only');
    expect(viewOnly.sort()).toEqual(['1', '6', '8']);

    const diff = computeIdDiff(['1', '2'], ['1', '3', '4']);
    expect(diff.added.sort()).toEqual(['3', '4']);
    expect(diff.removed).toEqual(['2']);

    expect(
      countModifiedAttributeModules(
        { projects: { scope: 'assigned' } },
        { projects: { scope: 'team' }, billing: { canViewFinancials: true } }
      )
    ).toBe(2);
  });
});

describe('PermissionChecker partial attributes', () => {
  it('returns scope and boolean attributes with strict superuser fallback', () => {
    const checker = new PermissionChecker([], 'auditsenior', {
      projects: { scope: 'team', canViewBudget: true },
      billing: { scope: 'own', canRecordPayments: false }
    });

    expect(checker.getScope('projects')).toBe('team');
    expect(checker.hasAttribute('projects', 'canViewBudget')).toBe(true);
    expect(checker.hasAttribute('billing', 'canRecordPayments')).toBe(false);
    expect(checker.getScope('unknown')).toBe('assigned');

    const superChecker = new PermissionChecker([], 'superuser', {});
    expect(superChecker.getScope('projects')).toBe('all');
    expect(superChecker.hasAttribute('billing', 'canRecordPayments')).toBe(true);
  });

  it('enforces ownership rule, editableFields allowlist, and expiry formatting', () => {
    const checker = new PermissionChecker([], 'auditjunior', {
      tasks: {
        ownership: 'created_by_me',
        editableFields: ['status', 'description']
      }
    });

    expect(checker.getOwnershipRule('tasks')).toBe('created_by_me');
    expect(checker.canEditField('tasks', 'status')).toBe(true);
    expect(checker.canEditField('tasks', 'dueDate')).toBe(false);
    expect(checker.canEditField('projects', 'budget')).toBe(true); // unrestricted

    const now = new Date('2026-12-26T12:00:00Z');
    expect(formatExpiryLabel('2026-12-25T12:00:00Z', now)).toBe('Expired');
    expect(formatExpiryLabel('2026-12-26T18:00:00Z', now)).toBe('6h left');
    expect(formatExpiryLabel('2026-12-29T12:00:00Z', now)).toBe('3d left');
    expect(computeExpiryFromPreset('permanent')).toBeNull();
    expect(computeExpiryFromPreset('3d')).toBeTruthy();
  });
});
