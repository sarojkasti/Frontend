import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  Spin,
  message,
  Input,
  Button,
  Space,
  Collapse,
  Checkbox,
  Segmented,
  Select,
  Popover,
  Dropdown,
  Empty
} from 'antd';
import type { MenuProps } from 'antd';
import {
  SearchOutlined,
  SaveOutlined,
  UndoOutlined,
  DownOutlined,
  RightOutlined,
  AppstoreOutlined,
  CodeOutlined,
  EyeOutlined,
  SlidersOutlined
} from '@ant-design/icons';
import { usePermission } from '@/hooks/permission/usePermission';
import { useRolePermissionById } from '@/hooks/permission/useRolePermissionById';
import { useUpdateRolePermissions } from '@/hooks/role/useUpdateRolePermissions';
import { useRole } from '@/hooks/role/useRole';
import { useRoleById } from '@/hooks/role/useRoleById';
import {
  useRolePermissionAttributes,
  useUpdateRolePermissionAttributes
} from '@/hooks/permission/useRolePermissionAttributes';
import {
  CatalogModule,
  ModuleAttributesMap,
  PermissionRecord,
  RolePresetKey,
  buildDomainCatalog,
  buildPresetSelection,
  computeIdDiff,
  countModifiedAttributeModules,
  getModuleIdsForPreset
} from '@/lib/permissions/permissionCatalog';
import PermissionMatrixRow from './PermissionMatrixRow';
import PartialAttributesDrawer from './PartialAttributesDrawer';

const PAGE_SIZE = 1000;

interface RolePermissionFormProps {
  id: string;
}

const RolePermissionForm = ({ id }: RolePermissionFormProps) => {
  const { data: allPermissions, isLoading: loadingPermissions } = usePermission({
    page: 1,
    limit: PAGE_SIZE
  });
  const { data: rolePermissions, isLoading: loadingRolePerms } =
    useRolePermissionById({ id });
  const { data: roleDetails } = useRoleById({ id });
  const { data: rolesListData } = useRole({ page: 1, limit: 100 });
  const { data: roleAttrsData } = useRolePermissionAttributes(id);

  const updateRolePermissions = useUpdateRolePermissions();
  const updateRoleAttrs = useUpdateRolePermissionAttributes();

  const [viewMode, setViewMode] = useState<'simple' | 'advanced'>('simple');
  const [checkedKeys, setCheckedKeys] = useState<string[]>([]);
  const [initialKeys, setInitialKeys] = useState<string[]>([]);
  const [attributes, setAttributes] = useState<ModuleAttributesMap>({});
  const [initialAttributes, setInitialAttributes] = useState<ModuleAttributesMap>({});
  const [searchValue, setSearchValue] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [collapsedDomains, setCollapsedDomains] = useState<Set<string>>(new Set());
  const [drawerModule, setDrawerModule] = useState<CatalogModule | null>(null);

  useEffect(() => {
    if (rolePermissions) {
      const normalized = rolePermissions.map((perm: any) => perm.toString());
      setCheckedKeys(normalized);
      setInitialKeys(normalized);
    }
  }, [rolePermissions]);

  useEffect(() => {
    if (roleAttrsData) {
      setAttributes(roleAttrsData);
      setInitialAttributes(roleAttrsData);
    }
  }, [roleAttrsData]);

  const permissions: PermissionRecord[] = allPermissions?.results || [];
  const activeIdSet = useMemo(() => new Set(checkedKeys), [checkedKeys]);
  const domains = useMemo(() => buildDomainCatalog(permissions), [permissions]);

  const permissionLookup = useMemo(() => {
    const map = new Map<string, PermissionRecord>();
    permissions.forEach((p) => {
      if (p?.id) map.set(p.id.toString(), p);
    });
    return map;
  }, [permissions]);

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
                (p.path || '').toLowerCase().includes(q) ||
                (p.method || '').toLowerCase().includes(q)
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
          (perm.resource || '').toLowerCase().includes(q) ||
          (perm.method || '').toLowerCase().includes(q);
        if (!match) return;
      }
      const res = perm.resource || 'other';
      if (!groups[res]) groups[res] = [];
      groups[res].push(perm);
    });
    return groups;
  }, [permissions, searchValue, methodFilter]);

  const diff = useMemo(
    () => computeIdDiff(initialKeys, checkedKeys),
    [initialKeys, checkedKeys]
  );
  const modifiedAttrModulesCount = useMemo(
    () => countModifiedAttributeModules(initialAttributes, attributes),
    [initialAttributes, attributes]
  );
  const hasUnsavedChanges =
    diff.added.length > 0 ||
    diff.removed.length > 0 ||
    modifiedAttrModulesCount > 0;
  const isSaving = updateRolePermissions.isPending || updateRoleAttrs.isPending;

  const toggleDomainCollapse = (domainKey: string) => {
    setCollapsedDomains((prev) => {
      const next = new Set(prev);
      if (next.has(domainKey)) next.delete(domainKey);
      else next.add(domainKey);
      return next;
    });
  };

  const handleTogglePermission = (permId: string, checked: boolean) => {
    setCheckedKeys((prev) => {
      if (checked) return prev.includes(permId) ? prev : [...prev, permId];
      return prev.filter((k) => k !== permId);
    });
  };

  const handleToggleBucket = (bucketIds: string[], checked: boolean) => {
    const idSet = new Set(bucketIds);
    setCheckedKeys((prev) => {
      if (checked) return Array.from(new Set([...prev, ...bucketIds]));
      return prev.filter((k) => !idSet.has(k));
    });
  };

  const handleApplyModulePreset = (mod: CatalogModule, preset: RolePresetKey) => {
    const allModIds = new Set(mod.permissions.map((p) => p.id.toString()));
    const nextModIds = getModuleIdsForPreset(mod, preset);
    setCheckedKeys((prev) => {
      const kept = prev.filter((k) => !allModIds.has(k));
      return Array.from(new Set([...kept, ...nextModIds]));
    });
  };

  const handleApplyGlobalPreset = (preset: RolePresetKey) => {
    setCheckedKeys(buildPresetSelection(permissions, preset));
  };

  const handleCopyFromRole = (sourceRoleId: string) => {
    const roles: any[] = rolesListData?.results || rolesListData || [];
    const source = roles.find((r) => r.id === sourceRoleId);
    if (!source) return;
    const copiedIds = (source.permission || [])
      .map((p: any) => (typeof p === 'string' ? p : p?.id?.toString()))
      .filter(Boolean);
    setCheckedKeys(Array.from(new Set(copiedIds)));
    message.info(
      `Copied ${copiedIds.length} permissions from ${source.displayName || source.name}.`
    );
  };

  const handleUpdateAttribute = (moduleKey: string, attrKey: string, value: any) => {
    setAttributes((prev) => ({
      ...prev,
      [moduleKey]: {
        ...(prev[moduleKey] || {}),
        [attrKey]: value
      }
    }));
  };

  const handleResetChanges = () => {
    setCheckedKeys(initialKeys);
    setAttributes(initialAttributes);
  };

  const handleSubmit = async () => {
    try {
      const permissionIds = checkedKeys.filter((k) => k && k.trim() !== '');
      await updateRolePermissions.mutateAsync({ id, permissions: permissionIds });
      if (modifiedAttrModulesCount > 0) {
        await updateRoleAttrs.mutateAsync({ roleId: id, attributes });
      }
      setInitialKeys(permissionIds);
      setInitialAttributes(attributes);
      message.success('Role permissions saved.');
    } catch (_error) {
      message.error('Failed to update role permissions.');
    }
  };

  if (loadingPermissions || loadingRolePerms) {
    return (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  }

  const rolesList: any[] = (rolesListData?.results || rolesListData || []).filter(
    (r: any) => r?.id && r.id !== id
  );

  const presetMenuItems: MenuProps['items'] = [
    { key: 'view-only', label: 'View Only', onClick: () => handleApplyGlobalPreset('view-only') },
    { key: 'standard', label: 'Standard (View + Create + Edit)', onClick: () => handleApplyGlobalPreset('standard') },
    { key: 'manager', label: 'Manager (No Delete)', onClick: () => handleApplyGlobalPreset('manager') },
    { key: 'full', label: 'Full Access', onClick: () => handleApplyGlobalPreset('full') },
    { key: 'none', label: 'Clear All', danger: true, onClick: () => handleApplyGlobalPreset('none') },
    ...(rolesList.length > 0
      ? [
          { type: 'divider' as const },
          {
            key: 'copy-group',
            type: 'group' as const,
            label: 'Copy from role',
            children: rolesList.map((r: any) => ({
              key: `copy-${r.id}`,
              label: r.displayName || r.name,
              onClick: () => handleCopyFromRole(r.id)
            }))
          }
        ]
      : [])
  ];

  const reviewPopoverContent = (
    <div className="max-w-sm max-h-72 overflow-y-auto flex flex-col gap-3">
      {diff.added.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-emerald-700 mb-1">
            Added ({diff.added.length})
          </div>
          <ul className="list-disc pl-4 m-0 text-xs text-slate-700 space-y-0.5">
            {diff.added.slice(0, 15).map((permId) => (
              <li key={permId}>
                {permissionLookup.get(permId)?.description ||
                  permissionLookup.get(permId)?.path ||
                  permId}
              </li>
            ))}
            {diff.added.length > 15 && (
              <li className="text-slate-400">...and {diff.added.length - 15} more</li>
            )}
          </ul>
        </div>
      )}
      {diff.removed.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-rose-700 mb-1">
            Removed ({diff.removed.length})
          </div>
          <ul className="list-disc pl-4 m-0 text-xs text-slate-700 space-y-0.5">
            {diff.removed.slice(0, 15).map((permId) => (
              <li key={permId}>
                {permissionLookup.get(permId)?.description ||
                  permissionLookup.get(permId)?.path ||
                  permId}
              </li>
            ))}
            {diff.removed.length > 15 && (
              <li className="text-slate-400">...and {diff.removed.length - 15} more</li>
            )}
          </ul>
        </div>
      )}
      {modifiedAttrModulesCount > 0 && (
        <div className="text-xs text-[#0c66e4]">
          Attributes updated in {modifiedAttrModulesCount} module
          {modifiedAttrModulesCount > 1 ? 's' : ''}.
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-24">
      {/* Header + Toolbar Card */}
      <div className="rounded-lg border border-slate-200 bg-white px-5 py-4 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-2.5">
              <h2 className="text-lg font-semibold text-[#111827] m-0">
                {roleDetails?.displayName || roleDetails?.name || 'Role Permissions'}
              </h2>
              <span className="text-xs text-slate-500">
                {checkedKeys.length} of {permissions.length} actions enabled
              </span>
            </div>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              {roleDetails?.description ||
                'Self-service actions (clock-in, own tasks, own worklogs, leave requests) are always included.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Segmented
              size="middle"
              value={viewMode}
              onChange={(val) => setViewMode(val as 'simple' | 'advanced')}
              options={[
                { value: 'simple', label: 'Matrix', icon: <AppstoreOutlined /> },
                { value: 'advanced', label: 'API', icon: <CodeOutlined /> }
              ]}
            />
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSubmit}
              loading={isSaving}
            >
              Save
            </Button>
          </div>
        </div>

        {/* Single-row Toolbar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-3 border-t border-slate-100">
          <Input
            allowClear
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search modules or actions..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="flex-1"
            aria-label="Search permissions"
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

          <Dropdown menu={{ items: presetMenuItems }} trigger={['click']}>
            <Button icon={<SlidersOutlined />}>
              Presets <DownOutlined className="text-[10px]" />
            </Button>
          </Dropdown>
        </div>
      </div>

      {/* Unified Table Matrix */}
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
                  <th scope="col" className="px-4 py-3">
                    Module
                  </th>
                  <th scope="col" className="px-3 py-3 text-center w-28">
                    Access
                  </th>
                  <th scope="col" className="px-2 py-3 text-center w-20">
                    View
                  </th>
                  <th scope="col" className="px-2 py-3 text-center w-20">
                    Create
                  </th>
                  <th scope="col" className="px-2 py-3 text-center w-20">
                    Edit
                  </th>
                  <th scope="col" className="px-2 py-3 text-center w-20">
                    Delete
                  </th>
                  <th scope="col" className="px-2 py-3 text-center w-20">
                    Special
                  </th>
                  <th scope="col" className="px-3 py-3 text-right w-24">
                    Partial
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredDomains.map((domain) => {
                  const isCollapsed = collapsedDomains.has(domain.key);
                  const domainIds = domain.modules.flatMap((m) =>
                    m.permissions.map((p) => p.id.toString())
                  );
                  const enabledInDomain = domainIds.filter((k) =>
                    activeIdSet.has(k)
                  ).length;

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
                              {enabledInDomain} / {domainIds.length} active
                            </span>
                          </button>
                        </td>
                      </tr>
                      {!isCollapsed &&
                        domain.modules.map((mod) => (
                          <PermissionMatrixRow
                            key={mod.key}
                            module={mod}
                            mode="role"
                            activeIds={activeIdSet}
                            onToggleBucket={handleToggleBucket}
                            onApplyModulePreset={handleApplyModulePreset}
                            attributes={attributes}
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
          {Object.keys(groupedAdvanced).length === 0 ? (
            <div className="p-10">
              <Empty description="No matching API endpoints" />
            </div>
          ) : (
            <Collapse
              bordered={false}
              className="bg-white"
              items={Object.keys(groupedAdvanced)
                .sort()
                .map((resource) => {
                  const resPerms = groupedAdvanced[resource];
                  const resIds = resPerms.map((p) => p.id.toString());
                  const selectedCount = resIds.filter((k) => activeIdSet.has(k)).length;
                  const allSelected = selectedCount === resIds.length && resIds.length > 0;
                  const partial = selectedCount > 0 && selectedCount < resIds.length;

                  return {
                    key: resource,
                    label: (
                      <div className="flex items-center justify-between w-full pr-2">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            checked={allSelected}
                            indeterminate={partial}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) =>
                              handleToggleBucket(resIds, e.target.checked)
                            }
                            aria-label={`Select all ${resource} permissions`}
                          />
                          <span className="text-sm font-medium text-[#111827] capitalize">
                            {resource}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">
                          {selectedCount} / {resIds.length}
                        </span>
                      </div>
                    ),
                    children: (
                      <div className="divide-y divide-slate-100">
                        {resPerms.map((perm) => {
                          const pid = perm.id.toString();
                          return (
                            <label
                              key={pid}
                              className="flex items-start gap-3 py-2 px-2 cursor-pointer hover:bg-[#fafafa] rounded"
                            >
                              <Checkbox
                                checked={activeIdSet.has(pid)}
                                onChange={(e) =>
                                  handleTogglePermission(pid, e.target.checked)
                                }
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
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
                                </div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    )
                  };
                })}
            />
          )}
        </div>
      )}

      {/* Minimal Sticky Save Bar */}
      {hasUnsavedChanges && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-3xl rounded-lg border border-slate-200 bg-white shadow-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
          role="region"
          aria-label="Unsaved permission changes"
        >
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="font-medium text-[#111827]">Unsaved changes</span>
            {diff.added.length > 0 && (
              <span className="font-medium text-emerald-700">+{diff.added.length}</span>
            )}
            {diff.removed.length > 0 && (
              <span className="font-medium text-rose-700">−{diff.removed.length}</span>
            )}
            {modifiedAttrModulesCount > 0 && (
              <span className="text-[#0c66e4]">
                {modifiedAttrModulesCount} attr{modifiedAttrModulesCount > 1 ? 's' : ''}
              </span>
            )}
            <Popover
              title="Pending Changes"
              trigger="click"
              content={reviewPopoverContent}
            >
              <Button size="small" type="link" icon={<EyeOutlined />} className="px-1">
                Review
              </Button>
            </Popover>
          </div>

          <Space size="small">
            <Button size="small" icon={<UndoOutlined />} onClick={handleResetChanges}>
              Reset
            </Button>
            <Button
              size="small"
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSubmit}
              loading={isSaving}
            >
              Save Changes
            </Button>
          </Space>
        </div>
      )}

      <PartialAttributesDrawer
        open={!!drawerModule}
        onClose={() => setDrawerModule(null)}
        module={drawerModule}
        mode="role"
        activeIds={activeIdSet}
        onTogglePermission={handleTogglePermission}
        onToggleBucket={handleToggleBucket}
        attributes={attributes}
        onUpdateAttribute={handleUpdateAttribute}
      />
    </div>
  );
};

export default RolePermissionForm;
