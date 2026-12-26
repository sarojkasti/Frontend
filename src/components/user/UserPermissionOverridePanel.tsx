import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Collapse,
  DatePicker,
  Empty,
  Input,
  Popconfirm,
  Radio,
  Segmented,
  Select,
  Space,
  Spin,
  Tabs,
  message
} from 'antd';
import dayjs, { Dayjs } from 'dayjs';
import {
  AppstoreOutlined,
  ClockCircleOutlined,
  CloseOutlined,
  CodeOutlined,
  DownOutlined,
  HistoryOutlined,
  PlusOutlined,
  RightOutlined,
  SaveOutlined,
  SearchOutlined,
  UndoOutlined
} from '@ant-design/icons';
import { usePermission } from '@/hooks/permission/usePermission';
import {
  useResetUserPermissions,
  useUpdateUserPermissions,
  useUserPermissions
} from '@/hooks/permission/useUserPermissions';
import { usePermissionAuditLogs } from '@/hooks/permission/usePermissionAuditLogs';
import {
  CatalogModule,
  DURATION_PRESETS,
  DurationPresetKey,
  ModuleAttributesMap,
  OverrideEffect,
  PermissionRecord,
  buildDomainCatalog,
  computeExpiryFromPreset,
  countModifiedAttributeModules,
  formatExpiryLabel
} from '@/lib/permissions/permissionCatalog';
import PermissionMatrixRow from '@/components/Role/PermissionMatrixRow';
import PartialAttributesDrawer from '@/components/Role/PartialAttributesDrawer';

const PAGE_SIZE = 1000;

interface UserPermissionOverridePanelProps {
  userId: string;
}

const ACTION_LABELS: Record<string, string> = {
  user_overrides_updated: 'Overrides updated',
  user_overrides_reset: 'Reset to role defaults',
  role_attributes_updated: 'Role attributes updated',
  role_permissions_updated: 'Role permissions updated'
};

const UserPermissionOverridePanel = ({
  userId
}: UserPermissionOverridePanelProps) => {
  const { data: allPermissions, isLoading: loadingAll } = usePermission({
    page: 1,
    limit: PAGE_SIZE
  });
  const {
    data: userPermState,
    isLoading: loadingUserState,
    error: userStateError
  } = useUserPermissions(userId);
  const {
    data: auditLogs = [],
    isLoading: loadingLogs
  } = usePermissionAuditLogs({ targetType: 'user', targetId: userId, limit: 50 });

  const updateUserPerms = useUpdateUserPermissions();
  const resetUserPerms = useResetUserPermissions();

  const [activeSubTab, setActiveSubTab] = useState<'permissions' | 'logs'>('permissions');
  const [viewMode, setViewMode] = useState<'simple' | 'advanced'>('simple');
  const [searchValue, setSearchValue] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [collapsedDomains, setCollapsedDomains] = useState<Set<string>>(new Set());

  const [overrideMap, setOverrideMap] = useState<Map<string, OverrideEffect>>(new Map());
  const [initialOverrideMap, setInitialOverrideMap] = useState<Map<string, OverrideEffect>>(new Map());
  const [overrideExpiryMap, setOverrideExpiryMap] = useState<Map<string, string | null>>(new Map());
  const [durationPreset, setDurationPreset] = useState<DurationPresetKey>('permanent');
  const [customExpiryDate, setCustomExpiryDate] = useState<Dayjs | null>(null);

  // Quick Add state
  const [quickPermId, setQuickPermId] = useState<string | undefined>(undefined);
  const [quickEffect, setQuickEffect] = useState<OverrideEffect>('allow');

  const [userAttrs, setUserAttrs] = useState<ModuleAttributesMap>({});
  const [initialUserAttrs, setInitialUserAttrs] = useState<ModuleAttributesMap>({});
  const [drawerModule, setDrawerModule] = useState<CatalogModule | null>(null);

  useEffect(() => {
    if (userPermState) {
      const nextMap = new Map<string, OverrideEffect>();
      const nextExpiry = new Map<string, string | null>();
      (userPermState.overrides || []).forEach((ov) => {
        if (ov?.permissionId && (ov.effect === 'allow' || ov.effect === 'deny')) {
          const id = ov.permissionId.toString();
          nextMap.set(id, ov.effect);
          nextExpiry.set(id, ov.expiresAt || null);
        }
      });
      setOverrideMap(new Map(nextMap));
      setInitialOverrideMap(new Map(nextMap));
      setOverrideExpiryMap(new Map(nextExpiry));
      setUserAttrs(userPermState.userAttributes || {});
      setInitialUserAttrs(userPermState.userAttributes || {});
    }
  }, [userPermState]);

  const permissions: PermissionRecord[] = allPermissions?.results || [];
  const permLookup = useMemo(() => {
    const map = new Map<string, PermissionRecord>();
    permissions.forEach((p) => {
      if (p?.id) map.set(p.id.toString(), p);
    });
    return map;
  }, [permissions]);

  const roleIdSet = useMemo(
    () => new Set((userPermState?.rolePermissionIds || []).map((k) => k.toString())),
    [userPermState?.rolePermissionIds]
  );
  const roleAttrs = userPermState?.roleAttributes || {};
  const domains = useMemo(() => buildDomainCatalog(permissions), [permissions]);

  const filteredDomains = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return domains
      .filter((d) => selectedDomain === 'all' || d.key === selectedDomain)
      .map((d) => ({
        ...d,
        modules: d.modules.filter((m) => {
          if (!q) return true;
          return (
            m.label.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.resources.some((r) => r.toLowerCase().includes(q)) ||
            m.permissions.some(
              (p) =>
                (p.description || '').toLowerCase().includes(q) ||
                (p.path || '').toLowerCase().includes(q)
            )
          );
        })
      }))
      .filter((d) => d.modules.length > 0);
  }, [domains, selectedDomain, searchValue]);

  const groupedAdvanced = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    const groups: Record<string, PermissionRecord[]> = {};
    permissions.forEach((perm) => {
      if (
        methodFilter !== 'ALL' &&
        (perm.method || '').toUpperCase() !== methodFilter
      ) {
        return;
      }
      if (q) {
        const match =
          (perm.description || '').toLowerCase().includes(q) ||
          (perm.path || '').toLowerCase().includes(q) ||
          (perm.resource || '').toLowerCase().includes(q);
        if (!match) return;
      }
      const res = perm.resource || 'other';
      if (!groups[res]) groups[res] = [];
      groups[res].push(perm);
    });
    return groups;
  }, [permissions, searchValue, methodFilter]);

  const { extraGrantsCount, revokedCount, activeExpiringCount } = useMemo(() => {
    let grants = 0;
    let revokes = 0;
    let expiring = 0;
    overrideMap.forEach((effect, permId) => {
      const exp = overrideExpiryMap.get(permId);
      const isExpired = exp ? new Date(exp).getTime() <= Date.now() : false;
      if (isExpired) return;
      if (exp) expiring++;
      if (effect === 'allow' && !roleIdSet.has(permId)) grants++;
      if (effect === 'deny' && roleIdSet.has(permId)) revokes++;
    });
    return { extraGrantsCount: grants, revokedCount: revokes, activeExpiringCount: expiring };
  }, [overrideMap, overrideExpiryMap, roleIdSet]);

  const overridesDirty = useMemo(() => {
    if (overrideMap.size !== initialOverrideMap.size) return true;
    for (const [k, v] of overrideMap.entries()) {
      if (initialOverrideMap.get(k) !== v) return true;
    }
    return false;
  }, [overrideMap, initialOverrideMap]);

  const modifiedAttrModulesCount = useMemo(
    () => countModifiedAttributeModules(initialUserAttrs, userAttrs),
    [initialUserAttrs, userAttrs]
  );

  const hasUnsavedChanges = overridesDirty || modifiedAttrModulesCount > 0;
  const customAttrsCount = Object.keys(userAttrs).filter(
    (k) => Object.keys(userAttrs[k] || {}).length > 0
  ).length;

  const getSelectedExpiryIso = () =>
    computeExpiryFromPreset(
      durationPreset,
      customExpiryDate ? customExpiryDate.endOf('day').toISOString() : null
    );

  const toggleDomainCollapse = (domainKey: string) => {
    setCollapsedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domainKey)) next.delete(domainKey);
      else next.add(domainKey);
      return next;
    });
  };

  const handleSetOverride = (permId: string, effect: OverrideEffect | null) => {
    const expiryIso = getSelectedExpiryIso();
    setOverrideMap((prev) => {
      const next = new Map(prev);
      const inRole = roleIdSet.has(permId);
      if (
        effect === null ||
        (effect === 'allow' && inRole) ||
        (effect === 'deny' && !inRole)
      ) {
        next.delete(permId);
      } else {
        next.set(permId, effect);
      }
      return next;
    });
    setOverrideExpiryMap((prev) => {
      const next = new Map(prev);
      const inRole = roleIdSet.has(permId);
      if (
        effect === null ||
        (effect === 'allow' && inRole) ||
        (effect === 'deny' && !inRole)
      ) {
        next.delete(permId);
      } else {
        next.set(permId, expiryIso);
      }
      return next;
    });
  };

  const handleQuickAdd = () => {
    if (!quickPermId) return;
    handleSetOverride(quickPermId, quickEffect);
    setQuickPermId(undefined);
    message.success('Added to pending overrides. Click Save Overrides to apply.');
  };

  const handleToggleUserBucket = (
    bucketPerms: { id: string }[],
    targetGrant: boolean
  ) => {
    const expiryIso = getSelectedExpiryIso();
    setOverrideMap((prev) => {
      const next = new Map(prev);
      for (const p of bucketPerms) {
        const id = p.id.toString();
        const inRole = roleIdSet.has(id);
        if (targetGrant) {
          if (inRole) next.delete(id);
          else next.set(id, 'allow');
        } else {
          if (inRole) next.set(id, 'deny');
          else next.delete(id);
        }
      }
      return next;
    });
    setOverrideExpiryMap((prev) => {
      const next = new Map(prev);
      for (const p of bucketPerms) {
        const id = p.id.toString();
        const inRole = roleIdSet.has(id);
        if (targetGrant) {
          if (inRole) next.delete(id);
          else next.set(id, expiryIso);
        } else {
          if (inRole) next.set(id, expiryIso);
          else next.delete(id);
        }
      }
      return next;
    });
  };

  const handleUpdateAttribute = (moduleKey: string, attrKey: string, value: any) => {
    setUserAttrs((prev) => ({
      ...prev,
      [moduleKey]: {
        ...(prev[moduleKey] || {}),
        [attrKey]: value
      }
    }));
  };

  const handleResetModuleAttributes = (moduleKey: string) => {
    setUserAttrs((prev) => {
      const next = { ...prev };
      delete next[moduleKey];
      return next;
    });
  };

  const handleSave = async () => {
    try {
      const overrides = Array.from(overrideMap.entries()).map(
        ([permissionId, effect]) => ({
          permissionId,
          effect,
          expiresAt: overrideExpiryMap.get(permissionId) || null
        })
      );
      await updateUserPerms.mutateAsync({
        userId,
        overrides,
        userAttributes: userAttrs
      });
      setInitialOverrideMap(new Map(overrideMap));
      setInitialUserAttrs(userAttrs);
      message.success('User permission overrides saved.');
    } catch (err: any) {
      message.error(
        err?.response?.data?.message || 'Failed to save user permission overrides.'
      );
    }
  };

  const handleResetToRoleDefaults = async () => {
    try {
      await resetUserPerms.mutateAsync(userId);
      setOverrideMap(new Map());
      setInitialOverrideMap(new Map());
      setOverrideExpiryMap(new Map());
      setUserAttrs({});
      setInitialUserAttrs({});
      message.success('Reset to role defaults.');
    } catch (err: any) {
      message.error(
        err?.response?.data?.message || 'Failed to reset user permissions.'
      );
    }
  };

  if (loadingAll || loadingUserState) {
    return (
      <div className="flex justify-center py-12">
        <Spin size="large" />
      </div>
    );
  }

  if (userStateError || !userPermState) {
    return (
      <Alert
        type="warning"
        showIcon
        message="Unable to load user permissions"
        description="You may not have permission to view or override permissions for this user."
      />
    );
  }

  const hasAnyOverride =
    extraGrantsCount > 0 || revokedCount > 0 || customAttrsCount > 0;

  const activeOverrideEntries = Array.from(overrideMap.entries());

  const quickSelectOptions = permissions.map((p) => {
    const inRole = roleIdSet.has(p.id.toString());
    return {
      value: p.id.toString(),
      label: `${p.description || p.path} (${(p.method || '').toUpperCase()} · ${p.resource || 'other'}${inRole ? ' · In role' : ''})`
    };
  });

  const permissionsContent = (
    <div className="flex flex-col gap-4 pb-20">
      {/* Header Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <span className="text-sm font-medium text-[#111827]">
            Base Role: {userPermState.role?.displayName || userPermState.role?.name || 'None'}
          </span>
          <span className="text-xs text-slate-500">
            {userPermState.rolePermissionIds.length} inherited
          </span>
          {extraGrantsCount > 0 && (
            <span className="text-xs font-medium text-emerald-700">
              +{extraGrantsCount} granted
            </span>
          )}
          {revokedCount > 0 && (
            <span className="text-xs font-medium text-rose-700">
              −{revokedCount} revoked
            </span>
          )}
          {customAttrsCount > 0 && (
            <span className="text-xs font-medium text-[#0c66e4]">
              {customAttrsCount} custom attr{customAttrsCount > 1 ? 's' : ''}
            </span>
          )}
          {activeExpiringCount > 0 && (
            <span className="text-xs text-slate-500">
              <ClockCircleOutlined className="mr-1" />
              {activeExpiringCount} time-bound
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasAnyOverride && (
            <Popconfirm
              title="Reset to role defaults?"
              description="Removes all grants, revocations, and custom attributes for this user."
              onConfirm={handleResetToRoleDefaults}
              okText="Reset"
              cancelText="Cancel"
            >
              <Button
                size="small"
                type="text"
                icon={<UndoOutlined />}
                loading={resetUserPerms.isPending}
                className="text-slate-600 hover:text-rose-600"
              >
                Reset
              </Button>
            </Popconfirm>
          )}
          <Button
            type="primary"
            icon={<SaveOutlined />}
            onClick={handleSave}
            loading={updateUserPerms.isPending}
          >
            Save Overrides
          </Button>
        </div>
      </div>

      {/* Quick Add Custom Override Bar */}
      <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 flex flex-col lg:flex-row lg:items-center gap-2.5">
        <span className="text-xs font-medium text-slate-600 whitespace-nowrap">
          Quick add override:
        </span>
        <Select
          showSearch
          allowClear
          placeholder="Search any permission to grant or revoke..."
          optionFilterProp="label"
          value={quickPermId}
          onChange={setQuickPermId}
          options={quickSelectOptions}
          className="flex-1 min-w-0"
          aria-label="Select permission for quick override"
        />
        <Segmented
          size="small"
          value={quickEffect}
          onChange={(v) => setQuickEffect(v as OverrideEffect)}
          options={[
            { value: 'allow', label: 'Allow' },
            { value: 'deny', label: 'Deny' }
          ]}
        />
        <Select
          value={durationPreset}
          onChange={(val) => {
            setDurationPreset(val);
            if (val !== 'custom') setCustomExpiryDate(null);
          }}
          className="w-full lg:w-36"
          suffixIcon={<ClockCircleOutlined />}
          aria-label="Override duration"
          options={DURATION_PRESETS.map((p) => ({
            value: p.value,
            label: p.label
          }))}
        />
        {durationPreset === 'custom' && (
          <DatePicker
            value={customExpiryDate}
            onChange={(date) => setCustomExpiryDate(date)}
            disabledDate={(current) => current && current < dayjs().startOf('day')}
            placeholder="Expiry date"
            className="w-full lg:w-36"
          />
        )}
        <Button
          icon={<PlusOutlined />}
          onClick={handleQuickAdd}
          disabled={!quickPermId}
        >
          Add
        </Button>
      </div>

      {/* Active Overrides Chip Strip */}
      {activeOverrideEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeOverrideEntries.slice(0, 12).map(([permId, effect]) => {
            const p = permLookup.get(permId);
            const expLabel = formatExpiryLabel(overrideExpiryMap.get(permId));
            return (
              <span
                key={permId}
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
              >
                <span
                  className={
                    effect === 'allow'
                      ? 'font-semibold text-emerald-700'
                      : 'font-semibold text-rose-700'
                  }
                >
                  {effect === 'allow' ? '+' : '−'}
                </span>
                <span className="truncate max-w-[200px]">
                  {p?.description || p?.path || permId}
                </span>
                {expLabel && (
                  <span className="text-[11px] text-slate-400">({expLabel})</span>
                )}
                <button
                  type="button"
                  onClick={() => handleSetOverride(permId, null)}
                  className="bg-transparent border-0 p-0 text-slate-400 hover:text-slate-700 cursor-pointer leading-none"
                  aria-label={`Remove override for ${p?.description || permId}`}
                >
                  <CloseOutlined className="text-[10px]" />
                </button>
              </span>
            );
          })}
          {activeOverrideEntries.length > 12 && (
            <span className="text-xs text-slate-400 px-1">
              +{activeOverrideEntries.length - 12} more
            </span>
          )}
        </div>
      )}

      {/* Search & Filter Row */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <Input
          allowClear
          prefix={<SearchOutlined className="text-slate-400" />}
          placeholder="Search modules or actions..."
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          className="flex-1"
          aria-label="Search user permission overrides"
        />

        {viewMode === 'simple' ? (
          <Select
            value={selectedDomain}
            onChange={setSelectedDomain}
            className="w-full sm:w-48"
            aria-label="Filter by domain"
            options={[
              { value: 'all', label: 'All Domains' },
              ...domains.map((d) => ({ value: d.key, label: d.label }))
            ]}
          />
        ) : (
          <Select
            value={methodFilter}
            onChange={setMethodFilter}
            className="w-full sm:w-36"
            aria-label="Filter by HTTP method"
            options={['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => ({
              value: m,
              label: m === 'ALL' ? 'All Methods' : m
            }))}
          />
        )}

        <Segmented
          value={viewMode}
          onChange={(val) => setViewMode(val as 'simple' | 'advanced')}
          options={[
            { value: 'simple', label: 'Matrix', icon: <AppstoreOutlined /> },
            { value: 'advanced', label: 'API', icon: <CodeOutlined /> }
          ]}
        />
      </div>

      {/* Unified Matrix Table / Advanced List */}
      {viewMode === 'simple' ? (
        filteredDomains.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10">
            <Empty description="No matching modules found" />
          </div>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-[#111827]">
                  <th scope="col" className="px-4 py-3">Module</th>
                  <th scope="col" className="px-3 py-3 text-center w-28">Access</th>
                  <th scope="col" className="px-2 py-3 text-center w-20">View</th>
                  <th scope="col" className="px-2 py-3 text-center w-20">Create</th>
                  <th scope="col" className="px-2 py-3 text-center w-20">Edit</th>
                  <th scope="col" className="px-2 py-3 text-center w-20">Delete</th>
                  <th scope="col" className="px-2 py-3 text-center w-20">Special</th>
                  <th scope="col" className="px-3 py-3 text-right w-24">Partial</th>
                </tr>
              </thead>
              <tbody>
                {filteredDomains.map((domain) => {
                  const isCollapsed = collapsedDomains.has(domain.key);
                  return (
                    <Fragment key={domain.key}>
                      <tr className="bg-slate-50/70 border-t border-slate-200">
                        <td colSpan={8} className="px-4 py-2">
                          <button
                            type="button"
                            onClick={() => toggleDomainCollapse(domain.key)}
                            className="w-full flex items-center justify-between gap-2 text-left bg-transparent border-0 p-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4] rounded"
                            aria-expanded={!isCollapsed}
                          >
                            <span className="flex items-center gap-2 text-xs font-semibold text-[#111827] uppercase tracking-wider">
                              {isCollapsed ? (
                                <RightOutlined className="text-[10px] text-slate-400" />
                              ) : (
                                <DownOutlined className="text-[10px] text-slate-400" />
                              )}
                              {domain.label}
                            </span>
                            <span className="text-xs text-slate-400 font-normal">
                              {domain.modules.length} modules
                            </span>
                          </button>
                        </td>
                      </tr>
                      {!isCollapsed &&
                        domain.modules.map((mod) => (
                          <PermissionMatrixRow
                            key={mod.key}
                            module={mod}
                            mode="user"
                            roleIds={roleIdSet}
                            overrideMap={overrideMap}
                            onToggleUserBucket={handleToggleUserBucket}
                            attributes={userAttrs}
                            inheritedAttributes={roleAttrs}
                            onOpenConfigure={(m) => setDrawerModule(m)}
                          />
                        ))}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )
      ) : (
        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <Collapse
            bordered={false}
            className="bg-white"
            items={Object.keys(groupedAdvanced)
              .sort()
              .map((resource) => ({
                key: resource,
                label: (
                  <span className="text-sm font-medium capitalize text-[#111827]">
                    {resource}{' '}
                    <span className="text-xs font-normal text-slate-400">
                      ({groupedAdvanced[resource].length})
                    </span>
                  </span>
                ),
                children: (
                  <div className="divide-y divide-slate-100">
                    {groupedAdvanced[resource].map((perm) => {
                      const id = perm.id.toString();
                      const inRole = roleIdSet.has(id);
                      const override = overrideMap.get(id) || null;
                      return (
                        <div
                          key={id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5"
                        >
                          <div className="min-w-0">
                            <div className="text-sm text-[#1f2937]">
                              {perm.description || perm.path}
                            </div>
                            <div className="flex flex-wrap items-center gap-2 mt-0.5">
                              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {perm.method}
                              </span>
                              <code className="text-[11px] text-slate-400 font-mono">
                                {perm.path}
                              </code>
                              {override && formatExpiryLabel(overrideExpiryMap.get(id)) && (
                                <span className="text-[10px] text-slate-500">
                                  · {formatExpiryLabel(overrideExpiryMap.get(id))}
                                </span>
                              )}
                            </div>
                          </div>
                          <Radio.Group
                            size="small"
                            optionType="button"
                            buttonStyle="solid"
                            value={override ?? 'inherit'}
                            onChange={(e) => {
                              const v = e.target.value;
                              handleSetOverride(id, v === 'inherit' ? null : v);
                            }}
                          >
                            <Radio.Button value="deny">Deny</Radio.Button>
                            <Radio.Button value="inherit">
                              Role ({inRole ? 'On' : 'Off'})
                            </Radio.Button>
                            <Radio.Button value="allow">Allow</Radio.Button>
                          </Radio.Group>
                        </div>
                      );
                    })}
                  </div>
                )
              }))}
          />
        </div>
      )}

      {/* Minimal Sticky Save Bar */}
      {hasUnsavedChanges && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl rounded-lg border border-slate-200 bg-white shadow-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
          role="region"
          aria-label="Unsaved user override changes"
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-medium text-[#111827]">Unsaved overrides</span>
            {extraGrantsCount > 0 && (
              <span className="font-medium text-emerald-700">+{extraGrantsCount}</span>
            )}
            {revokedCount > 0 && (
              <span className="font-medium text-rose-700">−{revokedCount}</span>
            )}
            {modifiedAttrModulesCount > 0 && (
              <span className="text-[#0c66e4]">
                {modifiedAttrModulesCount} custom attr{modifiedAttrModulesCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <Space size="small">
            <Button
              size="small"
              icon={<UndoOutlined />}
              onClick={() => {
                setOverrideMap(new Map(initialOverrideMap));
                setUserAttrs(initialUserAttrs);
              }}
            >
              Revert
            </Button>
            <Button
              size="small"
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSave}
              loading={updateUserPerms.isPending}
            >
              Save Overrides
            </Button>
          </Space>
        </div>
      )}
    </div>
  );

  const changeLogContent = loadingLogs ? (
    <div className="flex justify-center py-10">
      <Spin />
    </div>
  ) : auditLogs.length === 0 ? (
    <div className="rounded-lg border border-slate-200 bg-white p-10">
      <Empty description="No permission changes recorded for this user yet." />
    </div>
  ) : (
    <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
      {auditLogs.map((log) => (
        <div key={log.id} className="px-4 py-3 flex flex-col gap-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#111827]">
              {ACTION_LABELS[log.action] || log.action}
            </span>
            <span className="text-xs text-slate-400">
              {dayjs(log.createdAt).format('MMM D, YYYY · h:mm A')}
            </span>
          </div>
          <p className="text-xs text-slate-600 m-0">{log.summary}</p>
          <span className="text-[11px] text-slate-400">
            Changed by {log.actorName || 'System'}
          </span>
        </div>
      ))}
    </div>
  );

  return (
    <>
      <Tabs
        activeKey={activeSubTab}
        onChange={(k) => setActiveSubTab(k as 'permissions' | 'logs')}
        items={[
          {
            key: 'permissions',
            label: 'Permissions',
            children: permissionsContent
          },
          {
            key: 'logs',
            label: (
              <span className="flex items-center gap-1.5">
                <HistoryOutlined />
                Change Log
                {auditLogs.length > 0 && (
                  <span className="text-xs text-slate-400">({auditLogs.length})</span>
                )}
              </span>
            ),
            children: changeLogContent
          }
        ]}
      />

      <PartialAttributesDrawer
        open={!!drawerModule}
        onClose={() => setDrawerModule(null)}
        module={drawerModule}
        mode="user"
        roleIds={roleIdSet}
        overrideMap={overrideMap}
        onSetOverride={handleSetOverride}
        attributes={userAttrs}
        inheritedAttributes={roleAttrs}
        onUpdateAttribute={handleUpdateAttribute}
        onResetModuleAttributes={handleResetModuleAttributes}
      />
    </>
  );
};

export default UserPermissionOverridePanel;
