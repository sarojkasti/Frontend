import { useState } from 'react';
import {
  Drawer,
  Tabs,
  Checkbox,
  Switch,
  Tag,
  Button,
  Radio,
  Space,
  Tooltip,
  Empty
} from 'antd';
import {
  SettingOutlined,
  UndoOutlined,
  CheckCircleOutlined,
  PlusCircleOutlined,
  MinusCircleOutlined
} from '@ant-design/icons';
import {
  ACTION_META,
  ACTION_ORDER,
  AccessScope,
  CatalogModule,
  ModuleAttributesMap,
  OverrideEffect,
  SCOPE_OPTIONS,
  getScopeLabel
} from '@/lib/permissions/permissionCatalog';

interface PartialAttributesDrawerProps {
  open: boolean;
  onClose: () => void;
  module: CatalogModule | null;
  mode: 'role' | 'user';
  // Role mode state
  activeIds?: Set<string>;
  onTogglePermission?: (permissionId: string, checked: boolean) => void;
  onToggleBucket?: (permissionIds: string[], checked: boolean) => void;
  // User override mode state
  roleIds?: Set<string>;
  overrideMap?: Map<string, OverrideEffect>;
  onSetOverride?: (permissionId: string, effect: OverrideEffect | null) => void;
  // Partial attributes state
  attributes: ModuleAttributesMap;
  inheritedAttributes?: ModuleAttributesMap;
  onUpdateAttribute: (moduleKey: string, attrKey: string, value: any) => void;
  onResetModuleAttributes?: (moduleKey: string) => void;
}

const getMethodBadgeClass = (method?: string) => {
  switch ((method || '').toUpperCase()) {
    case 'GET':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'POST':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'PUT':
    case 'PATCH':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'DELETE':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-slate-50 text-slate-700 border-slate-200';
  }
};

const PartialAttributesDrawer = ({
  open,
  onClose,
  module,
  mode,
  activeIds,
  onTogglePermission,
  onToggleBucket,
  roleIds,
  overrideMap,
  onSetOverride,
  attributes,
  inheritedAttributes,
  onUpdateAttribute,
  onResetModuleAttributes
}: PartialAttributesDrawerProps) => {
  const [activeTab, setActiveTab] = useState<'actions' | 'attributes'>('actions');

  if (!module) return null;

  const moduleAttrs = attributes?.[module.key] || {};
  const roleAttrs = inheritedAttributes?.[module.key] || {};
  const hasAttributesConfig = module.supportsScope || module.attributes.length > 0;
  const currentScope: AccessScope | undefined =
    moduleAttrs.scope ?? roleAttrs.scope ?? (mode === 'role' ? 'assigned' : undefined);
  const isScopeOverridden =
    mode === 'user' &&
    moduleAttrs.scope !== undefined &&
    moduleAttrs.scope !== roleAttrs.scope;

  const tabItems = [
    {
      key: 'actions',
      label: `Sub-Actions (${module.permissions.length})`,
      children: (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600 leading-relaxed m-0">
            {mode === 'user'
              ? 'Fine-tune individual actions for this user. Grant extra actions beyond their role or revoke inherited ones.'
              : 'Enable only specific actions inside this module to configure partial permissions.'}
          </p>

          {ACTION_ORDER.map((actionKey) => {
            const perms = module.buckets[actionKey] || [];
            if (perms.length === 0) return null;
            const meta = ACTION_META[actionKey];

            const enabledCount = perms.filter((p) => {
              const id = p.id.toString();
              if (mode === 'user') {
                const eff = overrideMap?.get(id);
                return eff === 'allow' ? true : eff === 'deny' ? false : !!roleIds?.has(id);
              }
              return !!activeIds?.has(id);
            }).length;

            return (
              <section
                key={actionKey}
                className="rounded-xl border border-slate-200 bg-white overflow-hidden"
                aria-label={`${meta.label} actions for ${module.label}`}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3 bg-slate-50 border-b border-slate-200">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-800">
                      {meta.label}
                    </div>
                    <div className="text-xs text-slate-500">
                      {enabledCount} of {perms.length} enabled
                    </div>
                  </div>
                  {mode === 'role' && onToggleBucket && (
                    <Space size="small">
                      <Button
                        size="small"
                        type="link"
                        className="px-2"
                        onClick={() =>
                          onToggleBucket(
                            perms.map((p) => p.id.toString()),
                            true
                          )
                        }
                      >
                        All
                      </Button>
                      <Button
                        size="small"
                        type="link"
                        danger
                        className="px-2"
                        onClick={() =>
                          onToggleBucket(
                            perms.map((p) => p.id.toString()),
                            false
                          )
                        }
                      >
                        None
                      </Button>
                    </Space>
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {perms.map((perm) => {
                    const id = perm.id.toString();

                    if (mode === 'user') {
                      const inRole = !!roleIds?.has(id);
                      const override = overrideMap?.get(id) || null;
                      const isEffective =
                        override === 'allow'
                          ? true
                          : override === 'deny'
                          ? false
                          : inRole;

                      return (
                        <div
                          key={id}
                          className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 ${
                            override === 'allow'
                              ? 'bg-emerald-50/50'
                              : override === 'deny'
                              ? 'bg-rose-50/50'
                              : ''
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-slate-800">
                                {perm.description || perm.path}
                              </span>
                              {override === 'allow' && !inRole && (
                                <Tag
                                  color="success"
                                  icon={<PlusCircleOutlined />}
                                  className="m-0 text-xs"
                                >
                                  Extra Grant
                                </Tag>
                              )}
                              {override === 'deny' && inRole && (
                                <Tag
                                  color="error"
                                  icon={<MinusCircleOutlined />}
                                  className="m-0 text-xs"
                                >
                                  Revoked
                                </Tag>
                              )}
                              {!override && inRole && (
                                <Tag
                                  color="default"
                                  icon={<CheckCircleOutlined />}
                                  className="m-0 text-xs"
                                >
                                  From Role
                                </Tag>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span
                                className={`text-xs font-semibold px-1.5 py-0.5 rounded border ${getMethodBadgeClass(
                                  perm.method
                                )}`}
                              >
                                {(perm.method || '').toUpperCase()}
                              </span>
                              <code className="text-xs text-slate-500 font-mono truncate max-w-full">
                                {perm.path}
                              </code>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <Radio.Group
                              size="small"
                              optionType="button"
                              buttonStyle="solid"
                              value={override ?? 'inherit'}
                              onChange={(e) => {
                                const val = e.target.value;
                                if (val === 'inherit') {
                                  onSetOverride?.(id, null);
                                } else {
                                  onSetOverride?.(id, val);
                                }
                              }}
                              aria-label={`Override for ${perm.description || perm.path}`}
                            >
                              <Radio.Button value="deny">Deny</Radio.Button>
                              <Radio.Button value="inherit">
                                Role ({inRole ? 'On' : 'Off'})
                              </Radio.Button>
                              <Radio.Button value="allow">Allow</Radio.Button>
                            </Radio.Group>
                            <span className="sr-only">
                              Effective access: {isEffective ? 'Allowed' : 'Denied'}
                            </span>
                          </div>
                        </div>
                      );
                    }

                    const checked = !!activeIds?.has(id);
                    return (
                      <label
                        key={id}
                        className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors min-h-[44px]"
                      >
                        <Checkbox
                          checked={checked}
                          onChange={(e) => onTogglePermission?.(id, e.target.checked)}
                          className="mt-0.5"
                          aria-label={`Allow ${perm.description || perm.path}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-slate-800">
                            {perm.description || perm.path}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            <span
                              className={`text-xs font-semibold px-1.5 py-0.5 rounded border ${getMethodBadgeClass(
                                perm.method
                              )}`}
                            >
                              {(perm.method || '').toUpperCase()}
                            </span>
                            <code className="text-xs text-slate-500 font-mono truncate max-w-full">
                              {perm.path}
                            </code>
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )
    },
    {
      key: 'attributes',
      label: 'Partial Attributes',
      children: hasAttributesConfig ? (
        <div className="flex flex-col gap-5">
          {mode === 'user' && onResetModuleAttributes && (
            <div className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
              <span className="text-xs text-slate-600">
                Overrides here apply only to this user and take precedence over role defaults.
              </span>
              <Button
                size="small"
                icon={<UndoOutlined />}
                onClick={() => onResetModuleAttributes(module.key)}
              >
                Reset Module
              </Button>
            </div>
          )}

          {module.supportsScope && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div>
                  <h4 className="text-sm font-semibold text-slate-800 m-0">
                    Data Scope
                  </h4>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Control which records are visible when this module is accessed.
                  </p>
                </div>
                {mode === 'user' && roleAttrs.scope && (
                  <Tag color={isScopeOverridden ? 'orange' : 'default'} className="m-0 text-xs">
                    Role: {getScopeLabel(roleAttrs.scope)}
                  </Tag>
                )}
              </div>

              <Radio.Group
                value={currentScope}
                onChange={(e) => onUpdateAttribute(module.key, 'scope', e.target.value)}
                className="w-full"
              >
                <div className="grid grid-cols-1 gap-2">
                  {SCOPE_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors min-h-[44px] ${
                        currentScope === opt.value
                          ? 'border-blue-500 bg-blue-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <Radio value={opt.value} className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-800">
                          {opt.label}
                        </div>
                        <div className="text-xs text-slate-500">{opt.description}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </Radio.Group>
            </section>
          )}

          {module.attributes.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                <h4 className="text-sm font-semibold text-slate-800 m-0">
                  Module Capabilities & Field Access
                </h4>
              </div>
              <div className="divide-y divide-slate-100">
                {module.attributes.map((attr) => {
                  const hasUserOverride =
                    mode === 'user' && moduleAttrs[attr.key] !== undefined;
                  const roleValue =
                    typeof roleAttrs[attr.key] === 'boolean'
                      ? roleAttrs[attr.key]
                      : attr.defaultValue;
                  const effectiveValue =
                    typeof moduleAttrs[attr.key] === 'boolean'
                      ? moduleAttrs[attr.key]
                      : roleValue;

                  return (
                    <div
                      key={attr.key}
                      className="flex items-center justify-between gap-4 px-4 py-3 min-h-[56px]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-slate-800">
                            {attr.label}
                          </span>
                          {hasUserOverride && (
                            <Tag color="orange" className="m-0 text-xs">
                              Custom
                            </Tag>
                          )}
                          {mode === 'user' && !hasUserOverride && (
                            <Tooltip title="Inherited from user’s role">
                              <Tag color="default" className="m-0 text-xs">
                                Role: {roleValue ? 'On' : 'Off'}
                              </Tag>
                            </Tooltip>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 m-0 mt-0.5 leading-normal">
                          {attr.description}
                        </p>
                      </div>
                      <Switch
                        checked={effectiveValue}
                        onChange={(checked) =>
                          onUpdateAttribute(module.key, attr.key, checked)
                        }
                        aria-label={attr.label}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No extra partial attributes are defined for this module. Use the Sub-Actions tab to toggle individual actions."
        />
      )
    }
  ];

  return (
    <Drawer
      title={
        <div className="flex items-center gap-2 min-w-0">
          <SettingOutlined className="text-blue-600 shrink-0" />
          <div className="min-w-0">
            <div className="text-base font-semibold text-slate-900 truncate">
              {module.label}
            </div>
            <div className="text-xs font-normal text-slate-500 truncate">
              {mode === 'user' ? 'User Override & Partial Attributes' : 'Partial Actions & Role Attributes'}
            </div>
          </div>
        </div>
      }
      open={open}
      onClose={onClose}
      width={560}
      styles={{ body: { padding: '16px 24px' } }}
      extra={
        <Button type="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <Tabs
        activeKey={activeTab}
        onChange={(key) => setActiveTab(key as 'actions' | 'attributes')}
        items={tabItems}
      />
    </Drawer>
  );
};

export default PartialAttributesDrawer;
