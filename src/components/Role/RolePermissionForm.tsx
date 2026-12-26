import { useEffect, useMemo, useState } from 'react';
import {
  Spin,
  message,
  Input,
  Button,
  Space,
  Card,
  Collapse,
  Checkbox,
  Alert,
  Segmented,
  Tag,
  Select,
  Popover,
  Empty
} from 'antd';
import {
  SearchOutlined,
  SaveOutlined,
  UndoOutlined,
  CopyOutlined,
  AppstoreOutlined,
  CodeOutlined,
  EyeOutlined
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

const getMethodTagColor = (method?: string) => {
  switch ((method || '').toUpperCase()) {
    case 'GET':
      return 'blue';
    case 'POST':
      return 'green';
    case 'PUT':
      return 'gold';
    case 'PATCH':
      return 'orange';
    case 'DELETE':
      return 'red';
    default:
      return 'default';
  }
};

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

  const enabledModulesCount = useMemo(() => {
    let count = 0;
    domains.forEach((d) =>
      d.modules.forEach((m) => {
        if (m.permissions.some((p) => activeIdSet.has(p.id.toString()))) count++;
      })
    );
    return count;
  }, [domains, activeIdSet]);

  const totalModulesCount = useMemo(
    () => domains.reduce((sum, d) => sum + d.modules.length, 0),
    [domains]
  );

  const handleTogglePermission = (permId: string, checked: boolean) => {
    setCheckedKeys((prev) => {
      if (checked) return prev.includes(permId) ? prev : [...prev, permId];
      return prev.filter((k) => k !== permId);
    });
  };

  const handleToggleBucket = (bucketIds: string[], checked: boolean) => {
    const idSet = new Set(bucketIds);
    setCheckedKeys((prev) => {
      if (checked) {
        return Array.from(new Set([...prev, ...bucketIds]));
      }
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
      `Copied ${copiedIds.length} permissions from "${source.displayName || source.name}". Review and click Save.`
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
      message.success('Role permissions and partial attributes saved successfully!');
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

  const reviewPopoverContent = (
    <div className="max-w-sm max-h-72 overflow-y-auto flex flex-col gap-3">
      {diff.added.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-emerald-700 mb-1">
            Added ({diff.added.length})
          </div>
          <ul className="list-disc pl-4 m-0 text-xs text-slate-700 space-y-0.5">
            {diff.added.slice(0, 15).map((permId) => {
              const p = permissionLookup.get(permId);
              return (
                <li key={permId}>
                  {p?.description || p?.path || permId}
                </li>
              );
            })}
            {diff.added.length > 15 && (
              <li className="text-slate-500">...and {diff.added.length - 15} more</li>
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
            {diff.removed.slice(0, 15).map((permId) => {
              const p = permissionLookup.get(permId);
              return (
                <li key={permId}>
                  {p?.description || p?.path || permId}
                </li>
              );
            })}
            {diff.removed.length > 15 && (
              <li className="text-slate-500">...and {diff.removed.length - 15} more</li>
            )}
          </ul>
        </div>
      )}
      {modifiedAttrModulesCount > 0 && (
        <div className="text-xs text-blue-700 font-medium">
          Partial attributes updated for {modifiedAttrModulesCount} module
          {modifiedAttrModulesCount > 1 ? 's' : ''}.
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-4 pb-24">
      <Card className="rounded-xl border border-slate-200 shadow-sm">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold text-slate-900 m-0">
                {roleDetails?.displayName || roleDetails?.name || 'Role Permissions'}
              </h2>
              <Tag color="blue" className="m-0">
                {enabledModulesCount} / {totalModulesCount} modules enabled
              </Tag>
              <Tag color="default" className="m-0">
                {checkedKeys.length} / {permissions.length} actions
              </Tag>
            </div>
            {roleDetails?.description && (
              <p className="text-sm text-slate-500 m-0 mt-1">
                {roleDetails.description}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Segmented
              value={viewMode}
              onChange={(val) => setViewMode(val as 'simple' | 'advanced')}
              options={[
                {
                  value: 'simple',
                  label: 'Simple Matrix',
                  icon: <AppstoreOutlined />
                },
                {
                  value: 'advanced',
                  label: 'Advanced (API)',
                  icon: <CodeOutlined />
                }
              ]}
            />
            <Button
              type="primary"
              icon={<SaveOutlined />}
              onClick={handleSubmit}
              loading={isSaving}
            >
              Save Permissions
            </Button>
          </div>
        </div>

        <Alert
          type="info"
          showIcon
          className="mt-4"
          message="Baseline Employee Self-Service Included"
          description="Standard employee actions (clocking in/out, viewing assigned tasks, creating personal worklogs, and submitting leave requests) are enabled by default for all signed-in users. Use this matrix to manage role privileges, partial actions, and data scope attributes."
        />

        {/* Toolbar */}
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col md:flex-row gap-3">
            <Input
              allowClear
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder={
                viewMode === 'simple'
                  ? 'Search modules, actions (e.g. invoices, approve leave)...'
                  : 'Search endpoints by description, path, or method...'
              }
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              className="flex-1"
              aria-label="Search permissions"
            />

            {rolesList.length > 0 && (
              <Select
                placeholder="Copy from existing role..."
                className="w-full md:w-64"
                suffixIcon={<CopyOutlined />}
                onChange={handleCopyFromRole}
                value={undefined}
                aria-label="Copy permissions from another role"
                options={rolesList.map((r: any) => ({
                  value: r.id,
                  label: r.displayName || r.name
                }))}
              />
            )}
          </div>

          {/* Domain Filter Pills + Quick Presets */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            {viewMode === 'simple' ? (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by business domain">
                <Button
                  size="small"
                  type={selectedDomain === 'all' ? 'primary' : 'default'}
                  onClick={() => setSelectedDomain('all')}
                  className="rounded-full"
                >
                  All Domains
                </Button>
                {domains.map((d) => (
                  <Button
                    key={d.key}
                    size="small"
                    type={selectedDomain === d.key ? 'primary' : 'default'}
                    onClick={() => setSelectedDomain(d.key)}
                    className="rounded-full"
                  >
                    {d.label}
                  </Button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter by HTTP method">
                {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                  <Button
                    key={m}
                    size="small"
                    type={methodFilter === m ? 'primary' : 'default'}
                    onClick={() => setMethodFilter(m)}
                    className="rounded-full"
                  >
                    {m}
                  </Button>
                ))}
              </div>
            )}

            <Space wrap size="small">
              <span className="text-xs text-slate-500 font-medium">Quick preset:</span>
              <Button size="small" onClick={() => handleApplyGlobalPreset('view-only')}>
                View Only
              </Button>
              <Button size="small" onClick={() => handleApplyGlobalPreset('standard')}>
                Standard
              </Button>
              <Button size="small" onClick={() => handleApplyGlobalPreset('manager')}>
                Manager
              </Button>
              <Button size="small" onClick={() => handleApplyGlobalPreset('full')}>
                Full Access
              </Button>
              <Button size="small" danger onClick={() => handleApplyGlobalPreset('none')}>
                Clear
              </Button>
            </Space>
          </div>
        </div>
      </Card>

      {/* Main Content */}
      {viewMode === 'simple' ? (
        filteredDomains.length === 0 ? (
          <Card className="rounded-xl border border-slate-200">
            <Empty description="No matching modules found" />
          </Card>
        ) : (
          <Collapse
            defaultActiveKey={filteredDomains.map((d) => d.key)}
            className="bg-transparent border-0 flex flex-col gap-3"
            items={filteredDomains.map((domain) => {
              const domainIds = domain.modules.flatMap((m) =>
                m.permissions.map((p) => p.id.toString())
              );
              const enabledInDomain = domainIds.filter((k) => activeIdSet.has(k)).length;
              return {
                key: domain.key,
                className:
                  'rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm mb-1',
                label: (
                  <div className="flex flex-wrap items-center justify-between gap-2 pr-2">
                    <div>
                      <span className="text-base font-semibold text-slate-900">
                        {domain.label}
                      </span>
                      <span className="hidden sm:inline ml-2 text-xs text-slate-500 font-normal">
                        {domain.description}
                      </span>
                    </div>
                    <Tag color={enabledInDomain > 0 ? 'blue' : 'default'} className="m-0">
                      {enabledInDomain} / {domainIds.length} active
                    </Tag>
                  </div>
                ),
                children: (
                  <div className="overflow-x-auto -mx-4 -my-3">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase tracking-wide">
                          <th scope="col" className="px-4 py-3">
                            Module
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            Access Level
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            View
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            Create
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            Edit
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            Delete
                          </th>
                          <th scope="col" className="px-3 py-3 text-center">
                            Approve / Special
                          </th>
                          <th scope="col" className="px-3 py-3 text-right">
                            Partial
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {domain.modules.map((mod) => (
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
                      </tbody>
                    </table>
                  </div>
                )
              };
            })}
          />
        )
      ) : (
        <Card className="rounded-xl border border-slate-200 shadow-sm">
          {Object.keys(groupedAdvanced).length === 0 ? (
            <Empty description="No matching API endpoints" />
          ) : (
            <Collapse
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
                          <span className="font-semibold text-slate-800 capitalize">
                            {resource}
                          </span>
                        </div>
                        <Tag color={selectedCount > 0 ? 'blue' : 'default'} className="m-0">
                          {selectedCount} / {resIds.length}
                        </Tag>
                      </div>
                    ),
                    children: (
                      <div className="divide-y divide-slate-100">
                        {resPerms.map((perm) => {
                          const pid = perm.id.toString();
                          return (
                            <label
                              key={pid}
                              className="flex items-start gap-3 py-2.5 px-2 cursor-pointer hover:bg-slate-50 rounded-md"
                            >
                              <Checkbox
                                checked={activeIdSet.has(pid)}
                                onChange={(e) =>
                                  handleTogglePermission(pid, e.target.checked)
                                }
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-medium text-slate-800">
                                  {perm.description || perm.path}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-1">
                                  <Tag
                                    color={getMethodTagColor(perm.method)}
                                    className="m-0 text-xs font-bold uppercase"
                                  >
                                    {perm.method}
                                  </Tag>
                                  <code className="text-xs text-slate-500 font-mono">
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
        </Card>
      )}

      {/* Sticky Save & Diff Bar */}
      {hasUnsavedChanges && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl rounded-xl border border-slate-200 bg-white/95 backdrop-blur shadow-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          role="region"
          aria-label="Unsaved permission changes"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-800">
              Unsaved changes:
            </span>
            {diff.added.length > 0 && (
              <Tag color="success" className="m-0">
                +{diff.added.length} added
              </Tag>
            )}
            {diff.removed.length > 0 && (
              <Tag color="error" className="m-0">
                −{diff.removed.length} removed
              </Tag>
            )}
            {modifiedAttrModulesCount > 0 && (
              <Tag color="blue" className="m-0">
                {modifiedAttrModulesCount} attr module
                {modifiedAttrModulesCount > 1 ? 's' : ''}
              </Tag>
            )}
            <Popover
              title="Pending Changes"
              trigger="click"
              content={reviewPopoverContent}
            >
              <Button size="small" type="link" icon={<EyeOutlined />}>
                Review
              </Button>
            </Popover>
          </div>

          <Space>
            <Button icon={<UndoOutlined />} onClick={handleResetChanges}>
              Reset
            </Button>
            <Button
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

      {/* Partial Actions & Attributes Drawer */}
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
