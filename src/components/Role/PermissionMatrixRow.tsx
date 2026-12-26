import { Checkbox, Select, Tag, Tooltip, Button } from 'antd';
import { SlidersOutlined } from '@ant-design/icons';
import {
  ACTION_META,
  ACTION_ORDER,
  ActionKey,
  CatalogModule,
  ModuleAttributesMap,
  OverrideEffect,
  RolePresetKey,
  getAccessLevelLabel,
  getBucketState,
  getScopeLabel,
  getUserOverrideBucketState
} from '@/lib/permissions/permissionCatalog';

interface PermissionMatrixRowProps {
  module: CatalogModule;
  mode: 'role' | 'user';
  // Role mode
  activeIds?: Set<string>;
  onToggleBucket?: (permissionIds: string[], checked: boolean) => void;
  onApplyModulePreset?: (module: CatalogModule, preset: RolePresetKey) => void;
  // User override mode
  roleIds?: Set<string>;
  overrideMap?: Map<string, OverrideEffect>;
  onToggleUserBucket?: (bucketPerms: { id: string }[], targetGrant: boolean) => void;
  // Partial attributes
  attributes: ModuleAttributesMap;
  inheritedAttributes?: ModuleAttributesMap;
  onOpenConfigure: (module: CatalogModule) => void;
}

const PermissionMatrixRow = ({
  module,
  mode,
  activeIds,
  onToggleBucket,
  onApplyModulePreset,
  roleIds,
  overrideMap,
  onToggleUserBucket,
  attributes,
  inheritedAttributes,
  onOpenConfigure
}: PermissionMatrixRowProps) => {
  const effectiveActiveSet =
    mode === 'user'
      ? new Set(
          module.permissions
            .filter((p) => {
              const id = p.id.toString();
              const eff = overrideMap?.get(id);
              return eff === 'allow' ? true : eff === 'deny' ? false : !!roleIds?.has(id);
            })
            .map((p) => p.id.toString())
        )
      : activeIds || new Set<string>();

  const accessLevel = getAccessLevelLabel(module, effectiveActiveSet);
  const moduleAttrs = attributes?.[module.key] || {};
  const roleAttrs = inheritedAttributes?.[module.key] || {};
  const currentScope = moduleAttrs.scope ?? roleAttrs.scope;
  const hasCustomUserAttrs =
    mode === 'user' && Object.keys(moduleAttrs).length > 0;
  const enabledAttrCount = module.attributes.filter((attr) => {
    const val =
      typeof moduleAttrs[attr.key] === 'boolean'
        ? moduleAttrs[attr.key]
        : typeof roleAttrs[attr.key] === 'boolean'
        ? roleAttrs[attr.key]
        : attr.defaultValue;
    return val;
  }).length;

  const hasPartialBucket = ACTION_ORDER.some((actionKey) => {
    const perms = module.buckets[actionKey];
    if (perms.length === 0) return false;
    return getBucketState(perms, effectiveActiveSet).state === 'partial';
  });

  const renderBucketCell = (actionKey: ActionKey) => {
    const perms = module.buckets[actionKey];
    if (perms.length === 0) {
      return (
        <td key={actionKey} className="px-3 py-3 text-center">
          <span className="text-slate-300 text-xs" aria-label="Not applicable">
            —
          </span>
        </td>
      );
    }

    if (mode === 'user') {
      const ovState = getUserOverrideBucketState(
        perms,
        roleIds || new Set(),
        overrideMap || new Map()
      );
      const isChecked = ovState.state === 'all';
      const isIndeterminate = ovState.state === 'partial';

      const tooltipText = [
        `${ACTION_META[actionKey].label}: ${ovState.enabled}/${ovState.total} effective`,
        ovState.grantedCount > 0 ? `+${ovState.grantedCount} extra granted` : '',
        ovState.revokedCount > 0 ? `−${ovState.revokedCount} revoked from role` : '',
        ovState.overrideStatus === 'inherited' ? 'Inherited from role' : ''
      ]
        .filter(Boolean)
        .join(' · ');

      return (
        <td key={actionKey} className="px-3 py-3 text-center">
          <Tooltip title={tooltipText}>
            <div className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px]">
              <Checkbox
                checked={isChecked}
                indeterminate={isIndeterminate}
                onChange={(e) => onToggleUserBucket?.(perms, e.target.checked)}
                aria-label={`${ACTION_META[actionKey].label} for ${module.label}`}
              />
              {ovState.grantedCount > 0 && (
                <span className="text-[10px] leading-none font-semibold text-emerald-700">
                  +{ovState.grantedCount}
                </span>
              )}
              {ovState.revokedCount > 0 && (
                <span className="text-[10px] leading-none font-semibold text-rose-700">
                  −{ovState.revokedCount}
                </span>
              )}
              {ovState.overrideStatus === 'inherited' && isIndeterminate && (
                <span className="text-[10px] leading-none text-slate-500">
                  {ovState.enabled}/{ovState.total}
                </span>
              )}
            </div>
          </Tooltip>
        </td>
      );
    }

    const bucketState = getBucketState(perms, effectiveActiveSet);
    const isChecked = bucketState.state === 'all';
    const isIndeterminate = bucketState.state === 'partial';

    return (
      <td key={actionKey} className="px-3 py-3 text-center">
        <Tooltip
          title={`${ACTION_META[actionKey].label}: ${bucketState.enabled} of ${bucketState.total} actions enabled`}
        >
          <div className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[44px] min-h-[44px]">
            <Checkbox
              checked={isChecked}
              indeterminate={isIndeterminate}
              onChange={(e) =>
                onToggleBucket?.(
                  perms.map((p) => p.id.toString()),
                  e.target.checked
                )
              }
              aria-label={`Allow ${ACTION_META[actionKey].label} for ${module.label}`}
            />
            {isIndeterminate && (
              <span className="text-[10px] leading-none font-medium text-amber-700">
                {bucketState.enabled}/{bucketState.total}
              </span>
            )}
          </div>
        </Tooltip>
      </td>
    );
  };

  return (
    <tr className="border-t border-slate-100 hover:bg-slate-50/70 transition-colors">
      <td className="px-4 py-3 min-w-[220px]">
        <div className="text-sm font-semibold text-slate-800 leading-snug">
          {module.label}
        </div>
        <div className="text-xs text-slate-500 leading-normal mt-0.5">
          {module.description}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 mt-2">
          {module.supportsScope && currentScope && (
            <Tag color="blue" className="m-0 text-xs">
              Scope: {getScopeLabel(currentScope)}
            </Tag>
          )}
          {hasPartialBucket && (
            <Tag color="gold" className="m-0 text-xs">
              Partial
            </Tag>
          )}
          {enabledAttrCount > 0 && (
            <Tag color="geekblue" className="m-0 text-xs">
              {enabledAttrCount} attr{enabledAttrCount > 1 ? 's' : ''}
            </Tag>
          )}
          {hasCustomUserAttrs && (
            <Tag color="orange" className="m-0 text-xs">
              Custom Attrs
            </Tag>
          )}
        </div>
      </td>

      <td className="px-3 py-3 text-center whitespace-nowrap">
        {mode === 'role' && onApplyModulePreset ? (
          <Select
            size="small"
            value={accessLevel}
            onChange={(val) => {
              if (val !== 'custom') {
                onApplyModulePreset(module, val as RolePresetKey);
              }
            }}
            className="w-28"
            aria-label={`Access level for ${module.label}`}
            options={[
              { value: 'none', label: 'No Access' },
              { value: 'view-only', label: 'View Only' },
              { value: 'standard', label: 'Standard' },
              { value: 'full', label: 'Full Access' },
              ...(accessLevel === 'custom'
                ? [{ value: 'custom', label: 'Custom', disabled: true }]
                : [])
            ]}
          />
        ) : (
          <Tag
            color={
              accessLevel === 'full'
                ? 'green'
                : accessLevel === 'none'
                ? 'default'
                : accessLevel === 'custom'
                ? 'gold'
                : 'blue'
            }
            className="m-0 capitalize text-xs"
          >
            {accessLevel === 'none'
              ? 'No Access'
              : accessLevel === 'view-only'
              ? 'View Only'
              : accessLevel === 'standard'
              ? 'Standard'
              : accessLevel === 'full'
              ? 'Full'
              : 'Custom'}
          </Tag>
        )}
      </td>

      {ACTION_ORDER.map((actionKey) => renderBucketCell(actionKey))}

      <td className="px-3 py-3 text-right whitespace-nowrap">
        <Button
          size="small"
          icon={<SlidersOutlined />}
          onClick={() => onOpenConfigure(module)}
          className="min-h-[36px]"
          aria-label={`Configure partial actions and attributes for ${module.label}`}
        >
          Configure
        </Button>
      </td>
    </tr>
  );
};

export default PermissionMatrixRow;
