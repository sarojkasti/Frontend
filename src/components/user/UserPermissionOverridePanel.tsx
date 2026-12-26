import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Card,
  Collapse,
  Empty,
  Input,
  Popconfirm,
  Radio,
  Segmented,
  Space,
  Spin,
  Tag,
  message
} from 'antd';
import {
  AppstoreOutlined,
  CodeOutlined,
  MinusCircleOutlined,
  PlusCircleOutlined,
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
import {
  CatalogModule,
  ModuleAttributesMap,
  OverrideEffect,
  PermissionRecord,
  buildDomainCatalog,
  countModifiedAttributeModules
} from '@/lib/permissions/permissionCatalog';
import PermissionMatrixRow from '@/components/Role/PermissionMatrixRow';
import PartialAttributesDrawer from '@/components/Role/PartialAttributesDrawer';

const PAGE_SIZE = 1000;

interface UserPermissionOverridePanelProps {
  userId: string;
}

const getMethodTagColor = (method?: string) => {
  switch ((method || '').toUpperCase()) {
    case 'GET':
      return 'blue';
    case 'POST':
      return 'green';
    case 'PUT':
    case 'PATCH':
      return 'gold';
    case 'DELETE':
      return 'red';
    default:
      return 'default';
  }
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
  const updateUserPerms = useUpdateUserPermissions();
  const resetUserPerms = useResetUserPermissions();

  const [viewMode, setViewMode] = useState<'simple' | 'advanced'>('simple');
  const [searchValue, setSearchValue] = useState('');
  const [selectedDomain, setSelectedDomain] = useState<string>('all');
  const [methodFilter, setMethodFilter] = useState<string>('ALL');
  const [overrideMap, setOverrideMap] = useState<Map<string, OverrideEffect>>(
    new Map()
  );
  const [initialOverrideMap, setInitialOverrideMap] = useState<
    Map<string, OverrideEffect>
  >(new Map());
  const [userAttrs, setUserAttrs] = useState<ModuleAttributesMap>({});
  const [initialUserAttrs, setInitialUserAttrs] = useState<ModuleAttributesMap>({});
  const [drawerModule, setDrawerModule] = useState<CatalogModule | null>(null);

  useEffect(() => {
    if (userPermState) {
      const nextMap = new Map<string, OverrideEffect>();
      (userPermState.overrides || []).forEach((ov) => {
        if (ov?.permissionId && (ov.effect === 'allow' || ov.effect === 'deny')) {
          nextMap.set(ov.permissionId.toString(), ov.effect);
        }
      });
      setOverrideMap(new Map(nextMap));
      setInitialOverrideMap(new Map(nextMap));
      setUserAttrs(userPermState.userAttributes || {});
      setInitialUserAttrs(userPermState.userAttributes || {});
    }
  }, [userPermState]);

  const permissions: PermissionRecord[] = allPermissions?.results || [];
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

  const { extraGrantsCount, revokedCount } = useMemo(() => {
    let grants = 0;
    let revokes = 0;
    overrideMap.forEach((effect, permId) => {
      if (effect === 'allow' && !roleIdSet.has(permId)) grants++;
      if (effect === 'deny' && roleIdSet.has(permId)) revokes++;
    });
    return { extraGrantsCount: grants, revokedCount: revokes };
  }, [overrideMap, roleIdSet]);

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

  const handleSetOverride = (permId: string, effect: OverrideEffect | null) => {
    setOverrideMap((prev) => {
      const next = new Map(prev);
      const inRole = roleIdSet.has(permId);
      // Cleanly remove redundant override if it matches the inherited role state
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
  };

  const handleToggleUserBucket = (
    bucketPerms: { id: string }[],
    targetGrant: boolean
  ) => {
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
          effect
        })
      );
      await updateUserPerms.mutateAsync({
        userId,
        overrides,
        userAttributes: userAttrs
      });
      setInitialOverrideMap(new Map(overrideMap));
      setInitialUserAttrs(userAttrs);
      message.success('User permission overrides saved successfully!');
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
      setUserAttrs({});
      setInitialUserAttrs({});
      message.success('User permissions reset to role defaults.');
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

  return (
    <div className="flex flex-col gap-4 pb-20">
      {/* Inherited Role Summary Banner */}
      <Alert
        type="info"
        showIcon
        message={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Base Role:{' '}
              <strong>
                {userPermState.role?.displayName ||
                  userPermState.role?.name ||
                  'None'}
              </strong>{' '}
              — {userPermState.rolePermissionIds.length} permissions inherited
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <Tag color="success" icon={<PlusCircleOutlined />} className="m-0">
                +{extraGrantsCount} Extra Grants
              </Tag>
              <Tag color="error" icon={<MinusCircleOutlined />} className="m-0">
                −{revokedCount} Revoked
              </Tag>
              <Tag color="orange" className="m-0">
                {customAttrsCount} Custom Attr Modules
              </Tag>
            </div>
          </div>
        }
        description="Check a box to grant extra access beyond this user's role, or uncheck an inherited box to explicitly revoke it. Changes here only affect this user."
      />

      {/* Controls */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search modules or actions..."
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            className="flex-1"
            aria-label="Search user permission overrides"
          />

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Segmented
              value={viewMode}
              onChange={(val) => setViewMode(val as 'simple' | 'advanced')}
              options={[
                { value: 'simple', label: 'Simple Matrix', icon: <AppstoreOutlined /> },
                { value: 'advanced', label: 'Advanced', icon: <CodeOutlined /> }
              ]}
            />
            <Popconfirm
              title="Reset to role defaults?"
              description="This removes all extra grants, revocations, and custom partial attributes for this user."
              onConfirm={handleResetToRoleDefaults}
              okText="Reset"
              cancelText="Cancel"
            >
              <Button
                icon={<UndoOutlined />}
                loading={resetUserPerms.isPending}
                disabled={
                  extraGrantsCount === 0 &&
                  revokedCount === 0 &&
                  customAttrsCount === 0
                }
              >
                Reset to Role
              </Button>
            </Popconfirm>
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

        {viewMode === 'simple' ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter domains">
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
          <div className="flex flex-wrap items-center gap-2">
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
      </div>

      {/* Matrix / Advanced List */}
      {viewMode === 'simple' ? (
        filteredDomains.length === 0 ? (
          <Empty description="No matching modules found" />
        ) : (
          <Collapse
            defaultActiveKey={filteredDomains.map((d) => d.key)}
            className="bg-transparent border-0 flex flex-col gap-3"
            items={filteredDomains.map((domain) => ({
              key: domain.key,
              className:
                'rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm mb-1',
              label: (
                <div className="flex flex-wrap items-center justify-between gap-2 pr-2">
                  <span className="text-base font-semibold text-slate-900">
                    {domain.label}
                  </span>
                  <Tag color="blue" className="m-0">
                    {domain.modules.length} modules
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
                          Effective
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
                          mode="user"
                          roleIds={roleIdSet}
                          overrideMap={overrideMap}
                          onToggleUserBucket={handleToggleUserBucket}
                          attributes={userAttrs}
                          inheritedAttributes={roleAttrs}
                          onOpenConfigure={(m) => setDrawerModule(m)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            }))}
          />
        )
      ) : (
        <Card className="rounded-xl border border-slate-200">
          <Collapse
            items={Object.keys(groupedAdvanced)
              .sort()
              .map((resource) => ({
                key: resource,
                label: (
                  <span className="font-semibold capitalize text-slate-800">
                    {resource} ({groupedAdvanced[resource].length})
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
        </Card>
      )}

      {/* Sticky Save Bar */}
      {hasUnsavedChanges && (
        <div
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-4xl rounded-xl border border-slate-200 bg-white/95 backdrop-blur shadow-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          role="region"
          aria-label="Unsaved user override changes"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold text-slate-800">
              Unsaved user overrides:
            </span>
            <Tag color="success" className="m-0">
              +{extraGrantsCount} granted
            </Tag>
            <Tag color="error" className="m-0">
              −{revokedCount} revoked
            </Tag>
            {modifiedAttrModulesCount > 0 && (
              <Tag color="orange" className="m-0">
                {modifiedAttrModulesCount} custom attr module
                {modifiedAttrModulesCount > 1 ? 's' : ''}
              </Tag>
            )}
          </div>
          <Space>
            <Button
              icon={<UndoOutlined />}
              onClick={() => {
                setOverrideMap(new Map(initialOverrideMap));
                setUserAttrs(initialUserAttrs);
              }}
            >
              Revert
            </Button>
            <Button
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
    </div>
  );
};

export default UserPermissionOverridePanel;
