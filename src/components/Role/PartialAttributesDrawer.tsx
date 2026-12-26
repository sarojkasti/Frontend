import { useState } from 'react';
import {
  Drawer,
  Tabs,
  Checkbox,
  Switch,
  Button,
  Radio,
  Space,
  Empty
} from 'antd';
import { UndoOutlined } from '@ant-design/icons';
import {
  ACTION_META,
  ACTION_ORDER,
  AccessScope,
  CatalogModule,
  ModuleAttributesMap,
  OWNERSHIP_OPTIONS,
  OverrideEffect,
  OwnershipRule,
  SCOPE_OPTIONS,
  getScopeLabel
} from '@/lib/permissions/permissionCatalog';

interface PartialAttributesDrawerProps {
  open: boolean;
  onClose: () => void;
  module: CatalogModule | null;
  mode: 'role' | 'user';
  activeIds?: Set<string>;
  onTogglePermission?: (permissionId: string, checked: boolean) => void;
  onToggleBucket?: (permissionIds: string[], checked: boolean) => void;
  roleIds?: Set<string>;
  overrideMap?: Map<string, OverrideEffect>;
  onSetOverride?: (permissionId: string, effect: OverrideEffect | null) => void;
  attributes: ModuleAttributesMap;
  inheritedAttributes?: ModuleAttributesMap;
  onUpdateAttribute: (moduleKey: string, attrKey: string, value: any) => void;
  onResetModuleAttributes?: (moduleKey: string) => void;
}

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
  const hasAttributesConfig =
    module.supportsScope ||
    module.attributes.length > 0 ||
    (module.editableFields && module.editableFields.length > 0);
  const currentScope: AccessScope | undefined =
    moduleAttrs.scope ?? roleAttrs.scope ?? (mode === 'role' ? 'assigned' : undefined);
  const currentOwnership: OwnershipRule =
    moduleAttrs.ownership ?? roleAttrs.ownership ?? 'any';
  const currentEditableFields: string[] = Array.isArray(moduleAttrs.editableFields)
    ? moduleAttrs.editableFields
    : Array.isArray(roleAttrs.editableFields)
    ? roleAttrs.editableFields
    : [];
  const isScopeOverridden =
    mode === 'user' &&
    moduleAttrs.scope !== undefined &&
    moduleAttrs.scope !== roleAttrs.scope;

  const tabItems = [
    {
      key: 'actions',
      label: `Actions (${module.permissions.length})`,
      children: (
        <div className="flex flex-col gap-4">
          <p className="text-xs text-slate-500 leading-relaxed m-0">
            {mode === 'user'
              ? 'Override individual actions for this user. Changes apply immediately on save.'
              : 'Toggle individual actions to set partial access for this module.'}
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
                className="rounded-lg border border-slate-200 bg-white overflow-hidden"
                aria-label={`${meta.label} actions for ${module.label}`}
              >
                <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-xs font-semibold text-[#111827] uppercase tracking-wide">
                      {meta.shortLabel}
                    </span>
                    <span className="text-xs text-slate-400">
                      {enabledCount}/{perms.length}
                    </span>
                  </div>
                  {mode === 'role' && onToggleBucket && (
                    <Space size={4}>
                      <Button
                        size="small"
                        type="text"
                        className="text-xs text-slate-600 hover:text-[#0c66e4] px-2"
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
                        type="text"
                        className="text-xs text-slate-500 hover:text-rose-600 px-2"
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
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm text-[#1f2937]">
                                {perm.description || perm.path}
                              </span>
                              {override === 'allow' && !inRole && (
                                <span className="text-[11px] font-medium text-emerald-700">
                                  + Granted
                                </span>
                              )}
                              {override === 'deny' && inRole && (
                                <span className="text-[11px] font-medium text-rose-700">
                                  − Revoked
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                {(perm.method || '').toUpperCase()}
                              </span>
                              <code className="text-[11px] text-slate-400 font-mono truncate max-w-full">
                                {perm.path}
                              </code>
                            </div>
                          </div>

                          <div className="shrink-0">
                            <Radio.Group
                              size="small"
                              optionType="button"
                              buttonStyle="solid"
                              value={override ?? 'inherit'}
                              onChange={(e) => {
                                const val = e.target.value;
                                onSetOverride?.(id, val === 'inherit' ? null : val);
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
                        className="flex items-start gap-3 px-4 py-2.5 cursor-pointer hover:bg-[#fafafa] transition-colors"
                      >
                        <Checkbox
                          checked={checked}
                          onChange={(e) => onTogglePermission?.(id, e.target.checked)}
                          className="mt-0.5"
                          aria-label={`Allow ${perm.description || perm.path}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm text-[#1f2937]">
                            {perm.description || perm.path}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                              {(perm.method || '').toUpperCase()}
                            </span>
                            <code className="text-[11px] text-slate-400 font-mono truncate max-w-full">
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
      label: 'Attributes',
      children: hasAttributesConfig ? (
        <div className="flex flex-col gap-5">
          {mode === 'user' && onResetModuleAttributes && (
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <span className="text-xs text-slate-500">
                Custom values override this user&apos;s role defaults.
              </span>
              <Button
                size="small"
                type="text"
                icon={<UndoOutlined />}
                onClick={() => onResetModuleAttributes(module.key)}
                className="text-slate-600 hover:text-[#0c66e4]"
              >
                Reset
              </Button>
            </div>
          )}

          {module.supportsScope && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <h4 className="text-sm font-semibold text-[#111827] m-0">
                    Data Scope
                  </h4>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Which records are visible inside this module.
                  </p>
                </div>
                {mode === 'user' && roleAttrs.scope && (
                  <span
                    className={`text-xs font-medium ${
                      isScopeOverridden ? 'text-[#0c66e4]' : 'text-slate-400'
                    }`}
                  >
                    Role: {getScopeLabel(roleAttrs.scope)}
                  </span>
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
                      className={`flex items-start gap-3 px-3.5 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                        currentScope === opt.value
                          ? 'border-[#0c66e4] bg-blue-50/40'
                          : 'border-slate-200 hover:bg-[#fafafa]'
                      }`}
                    >
                      <Radio value={opt.value} className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111827]">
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
            <section>
              <h4 className="text-sm font-semibold text-[#111827] m-0 mb-2.5">
                Feature &amp; Field Access
              </h4>
              <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100">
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
                      className="flex items-center justify-between gap-4 px-4 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium text-[#1f2937]">
                            {attr.label}
                          </span>
                          {hasUserOverride && (
                            <span className="text-[11px] font-medium text-[#0c66e4]">
                              Custom
                            </span>
                          )}
                          {mode === 'user' && !hasUserOverride && (
                            <span className="text-[11px] text-slate-400">
                              Role: {roleValue ? 'On' : 'Off'}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 m-0 mt-0.5 leading-normal">
                          {attr.description}
                        </p>
                      </div>
                      <Switch
                        size="small"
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

          {module.supportsScope && (
            <section>
              <div className="mb-2.5">
                <h4 className="text-sm font-semibold text-[#111827] m-0">
                  Edit Ownership Condition
                </h4>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Restrict edits based on who created or owns the record.
                </p>
              </div>
              <Radio.Group
                value={currentOwnership}
                onChange={(e) =>
                  onUpdateAttribute(module.key, 'ownership', e.target.value)
                }
                className="w-full"
              >
                <div className="grid grid-cols-1 gap-2">
                  {OWNERSHIP_OPTIONS.map((opt) => (
                    <label
                      key={opt.value}
                      className={`flex items-start gap-3 px-3.5 py-2.5 rounded-lg border cursor-pointer transition-colors ${
                        currentOwnership === opt.value
                          ? 'border-[#0c66e4] bg-blue-50/40'
                          : 'border-slate-200 hover:bg-[#fafafa]'
                      }`}
                    >
                      <Radio value={opt.value} className="mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#111827]">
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

          {module.editableFields && module.editableFields.length > 0 && (
            <section>
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <div>
                  <h4 className="text-sm font-semibold text-[#111827] m-0">
                    Editable Fields
                  </h4>
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    Leave unchecked to allow all fields, or select specific fields to restrict edits.
                  </p>
                </div>
                {currentEditableFields.length > 0 && (
                  <Button
                    size="small"
                    type="text"
                    className="text-xs text-slate-500 hover:text-[#0c66e4]"
                    onClick={() => onUpdateAttribute(module.key, 'editableFields', [])}
                  >
                    Allow all
                  </Button>
                )}
              </div>
              <div className="rounded-lg border border-slate-200 bg-white p-3 grid grid-cols-2 gap-2">
                {module.editableFields.map((field) => {
                  const isChecked = currentEditableFields.includes(field.key);
                  return (
                    <label
                      key={field.key}
                      className="flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[#fafafa] cursor-pointer text-sm text-[#1f2937]"
                    >
                      <Checkbox
                        checked={isChecked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? Array.from(new Set([...currentEditableFields, field.key]))
                            : currentEditableFields.filter((f) => f !== field.key);
                          onUpdateAttribute(module.key, 'editableFields', next);
                        }}
                      />
                      <span>{field.label}</span>
                    </label>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      ) : (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description="No extra attributes for this module. Use the Actions tab to toggle individual actions."
        />
      )
    }
  ];

  return (
    <Drawer
      title={
        <div className="min-w-0">
          <div className="text-base font-semibold text-[#111827] truncate">
            {module.label}
          </div>
          <div className="text-xs font-normal text-slate-500 truncate">
            {mode === 'user' ? 'User overrides & attributes' : 'Partial actions & role attributes'}
          </div>
        </div>
      }
      open={open}
      onClose={onClose}
      width={520}
      styles={{ body: { padding: '12px 24px 24px' } }}
      extra={
        <Button type="primary" size="small" onClick={onClose}>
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
