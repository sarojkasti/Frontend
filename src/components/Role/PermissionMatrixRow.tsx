import { Checkbox, Select, Tooltip, Button } from 'antd';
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
  activeIds?: Set<string>;
  onToggleBucket?: (permissionIds: string[], checked: boolean) => void;
  onApplyModulePreset?: (module: CatalogModule, preset: RolePresetKey) => void;
  roleIds?: Set<string>;
  overrideMap?: Map<string, OverrideEffect>;
  onToggleUserBucket?: (bucketPerms: { id: string }[], targetGrant: boolean) => void;
  attributes: ModuleAttributesMap;
  inheritedAttributes?: ModuleAttributesMap;
  onOpenConfigure: (module: CatalogModule) => void;
}

const ACCESS_LABEL_TEXT: Record<string, string> = {
  none: 'None',
  'view-only': 'View',
  standard: 'Standard',
  full: 'Full',
  custom: 'Custom'
};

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

  const metaParts: string[] = [];
  if (module.supportsScope && currentScope) {
    metaParts.push(`Scope: ${getScopeLabel(currentScope)}`);
  }
  if (enabledAttrCount > 0) {
    metaParts.push(`${enabledAttrCount} attr${enabledAttrCount > 1 ? 's' : ''}`);
  }
  if (hasCustomUserAttrs) {
    metaParts.push('User override');
  }

  const renderBucketCell = (actionKey: ActionKey) => {
    const perms = module.buckets[actionKey];
    if (perms.length === 0) {
      return (
        <td key={actionKey} className="px-2 py-2.5 text-center w-20">
          <span className="text-slate-300 text-xs select-none" aria-label="Not applicable">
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
        `${ACTION_META[actionKey].label}: ${ovState.enabled}/${ovState.total}`,
        ovState.grantedCount > 0 ? `+${ovState.grantedCount} granted` : '',
        ovState.revokedCount > 0 ? `−${ovState.revokedCount} revoked` : '',
        ovState.overrideStatus === 'inherited' ? 'Inherited from role' : ''
      ]
        .filter(Boolean)
        .join(' · ');

      return (
        <td key={actionKey} className="px-2 py-2.5 text-center w-20">
          <Tooltip title={tooltipText}>
            <div className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[36px] min-h-[36px]">
              <Checkbox
                checked={isChecked}
                indeterminate={isIndeterminate}
                onChange={(e) => onToggleUserBucket?.(perms, e.target.checked)}
                aria-label={`${ACTION_META[actionKey].label} for ${module.label}`}
              />
              {ovState.grantedCount > 0 && (
                <span className="text-[10px] leading-none font-medium text-emerald-700">
                  +{ovState.grantedCount}
                </span>
              )}
              {ovState.revokedCount > 0 && (
                <span className="text-[10px] leading-none font-medium text-rose-700">
                  −{ovState.revokedCount}
                </span>
              )}
              {ovState.overrideStatus === 'inherited' && isIndeterminate && (
                <span className="text-[10px] leading-none text-slate-400">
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
      <td key={actionKey} className="px-2 py-2.5 text-center w-20">
        <Tooltip
          title={`${ACTION_META[actionKey].label}: ${bucketState.enabled} of ${bucketState.total}`}
        >
          <div className="inline-flex flex-col items-center justify-center gap-0.5 min-w-[36px] min-h-[36px]">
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
              <span className="text-[10px] leading-none text-slate-400">
                {bucketState.enabled}/{bucketState.total}
              </span>
            )}
          </div>
        </Tooltip>
      </td>
    );
  };

  return (
    <tr className="border-t border-slate-100 hover:bg-[#fafafa] transition-colors">
      <td className="px-4 py-2.5 min-w-[240px]">
        <div className="text-sm font-medium text-[#111827] leading-snug">
          {module.label}
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
          <span className="text-xs text-slate-500 leading-normal">
            {module.description}
          </span>
          {metaParts.length > 0 && (
            <span className="text-[11px] font-medium text-[#0c66e4] whitespace-nowrap">
              · {metaParts.join(' · ')}
            </span>
          )}
        </div>
      </td>

      <td className="px-3 py-2.5 text-center whitespace-nowrap w-28">
        {mode === 'role' && onApplyModulePreset ? (
          <Select
            size="small"
            variant="borderless"
            value={accessLevel}
            onChange={(val) => {
              if (val !== 'custom') {
                onApplyModulePreset(module, val as RolePresetKey);
              }
            }}
            className="w-24 text-xs"
            aria-label={`Access level for ${module.label}`}
            options={[
              { value: 'none', label: 'None' },
              { value: 'view-only', label: 'View' },
              { value: 'standard', label: 'Standard' },
              { value: 'full', label: 'Full' },
              ...(accessLevel === 'custom'
                ? [{ value: 'custom', label: 'Custom', disabled: true }]
                : [])
            ]}
          />
        ) : (
          <span
            className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
              accessLevel === 'none'
                ? 'text-slate-400'
                : accessLevel === 'full'
                ? 'bg-blue-50 text-[#0c66e4]'
                : 'bg-slate-100 text-slate-700'
            }`}
          >
            {ACCESS_LABEL_TEXT[accessLevel] || 'Custom'}
          </span>
        )}
      </td>

      {ACTION_ORDER.map((actionKey) => renderBucketCell(actionKey))}

      <td className="px-3 py-2.5 text-right whitespace-nowrap w-24">
        <Button
          type="text"
          size="small"
          icon={<SlidersOutlined />}
          onClick={() => onOpenConfigure(module)}
          className="text-slate-500 hover:text-[#0c66e4] min-h-[32px]"
          aria-label={`Configure partial actions and attributes for ${module.label}`}
        >
          Details
        </Button>
      </td>
    </tr>
  );
};

export default PermissionMatrixRow;
