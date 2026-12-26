import { useMemo, useState } from 'react';
import { Input, Button, Spin, Empty } from 'antd';
import { SearchOutlined, ArrowRightOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import { usePermission } from '@/hooks/permission/usePermission';
import {
  ACTION_META,
  ACTION_ORDER,
  buildDomainCatalog
} from '@/lib/permissions/permissionCatalog';

const PermissionOverview = () => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { data, isLoading } = usePermission({ page: 1, limit: 1000 });

  const domains = useMemo(
    () => buildDomainCatalog(data?.results || []),
    [data?.results]
  );

  const filteredDomains = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return domains;
    return domains
      .map((d) => ({
        ...d,
        modules: d.modules.filter(
          (m) =>
            m.label.toLowerCase().includes(q) ||
            m.description.toLowerCase().includes(q) ||
            m.resources.some((r) => r.toLowerCase().includes(q)) ||
            d.label.toLowerCase().includes(q)
        )
      }))
      .filter((d) => d.modules.length > 0);
  }, [domains, search]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <Spin size="large" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-slate-500 m-0">
          Permissions are grouped by business module. Manage access under Roles or override per user from their profile.
        </p>

        <div className="flex items-center gap-2 shrink-0">
          <Input
            allowClear
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search modules..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-56"
            aria-label="Search permission modules"
          />
          <Button
            type="primary"
            icon={<ArrowRightOutlined />}
            onClick={() => navigate('/role')}
          >
            Manage Roles
          </Button>
        </div>
      </div>

      {filteredDomains.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8">
          <Empty description="No matching modules found" />
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {filteredDomains.map((domain) => (
            <section key={domain.key} className="flex flex-col gap-3">
              <div className="flex items-baseline justify-between gap-2 pb-1.5 border-b border-slate-200">
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2 className="text-sm font-semibold text-[#111827] m-0">
                    {domain.label}
                  </h2>
                  <span className="text-xs text-slate-500">
                    {domain.description}
                  </span>
                </div>
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  {domain.modules.length} modules
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {domain.modules.map((mod) => {
                  const actionSummary = ACTION_ORDER.filter(
                    (k) => mod.buckets[k].length > 0
                  )
                    .map((k) => ACTION_META[k].shortLabel)
                    .join(' · ');

                  const extras: string[] = [];
                  if (mod.supportsScope) extras.push('Scope');
                  if (mod.attributes.length > 0) {
                    extras.push(
                      `${mod.attributes.length} attr${mod.attributes.length > 1 ? 's' : ''}`
                    );
                  }

                  return (
                    <div
                      key={mod.key}
                      className="rounded-lg border border-slate-200 bg-white px-4 py-3.5 flex flex-col justify-between gap-2.5 hover:border-slate-300 transition-colors"
                    >
                      <div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h3 className="text-sm font-medium text-[#111827] m-0">
                            {mod.label}
                          </h3>
                          <span className="text-xs text-slate-400 shrink-0">
                            {mod.permissions.length}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 m-0 mt-1 leading-relaxed">
                          {mod.description}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <span className="truncate">{actionSummary}</span>
                        {extras.length > 0 && (
                          <span className="text-[#0c66e4] font-medium shrink-0">
                            {extras.join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};

export default PermissionOverview;
