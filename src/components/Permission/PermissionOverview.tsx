import { useMemo, useState } from 'react';
import { Card, Input, Tag, Button, Spin, Empty } from 'antd';
import {
  SearchOutlined,
  ArrowRightOutlined,
  SafetyCertificateOutlined
} from '@ant-design/icons';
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
    <div className="flex flex-col gap-5">
      <Card className="rounded-xl border border-slate-200 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <SafetyCertificateOutlined className="text-blue-600 text-lg" />
              <h2 className="text-lg font-semibold text-slate-900 m-0">
                System Capabilities Overview
              </h2>
            </div>
            <p className="text-sm text-slate-600 m-0 mt-1 max-w-2xl leading-relaxed">
              Every backend API permission is grouped below into plain-English business domains and modules. To assign access, configure partial attributes, or set per-user overrides, manage roles or open a user profile.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Input
              allowClear
              prefix={<SearchOutlined className="text-slate-400" />}
              placeholder="Search modules..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-60"
              aria-label="Search permission modules"
            />
            <Button
              type="primary"
              icon={<ArrowRightOutlined />}
              onClick={() => navigate('/role')}
            >
              Manage Role Access
            </Button>
          </div>
        </div>
      </Card>

      {filteredDomains.length === 0 ? (
        <Card className="rounded-xl border border-slate-200">
          <Empty description="No matching modules found" />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {filteredDomains.map((domain) => (
            <Card
              key={domain.key}
              className="rounded-xl border border-slate-200 shadow-sm"
              title={
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-base font-semibold text-slate-900">
                      {domain.label}
                    </span>
                    <span className="ml-2 text-xs font-normal text-slate-500">
                      {domain.description}
                    </span>
                  </div>
                  <Tag color="blue" className="m-0">
                    {domain.modules.length} modules · {domain.totalEndpoints} actions
                  </Tag>
                </div>
              }
            >
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {domain.modules.map((mod) => (
                  <div
                    key={mod.key}
                    className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-semibold text-slate-800 m-0 leading-snug">
                          {mod.label}
                        </h3>
                        <Tag color="default" className="m-0 text-xs shrink-0">
                          {mod.permissions.length}
                        </Tag>
                      </div>
                      <p className="text-xs text-slate-600 m-0 mt-1 leading-relaxed">
                        {mod.description}
                      </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {ACTION_ORDER.filter((k) => mod.buckets[k].length > 0).map(
                        (k) => (
                          <Tag key={k} color="geekblue" className="m-0 text-xs">
                            {ACTION_META[k].shortLabel} ({mod.buckets[k].length})
                          </Tag>
                        )
                      )}
                      {mod.supportsScope && (
                        <Tag color="cyan" className="m-0 text-xs">
                          Scope
                        </Tag>
                      )}
                      {mod.attributes.length > 0 && (
                        <Tag color="purple" className="m-0 text-xs">
                          {mod.attributes.length} partial attr
                          {mod.attributes.length > 1 ? 's' : ''}
                        </Tag>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default PermissionOverview;
