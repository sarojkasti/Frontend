import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Input, Modal, Spin } from 'antd';
import {
  SearchOutlined,
  FolderOutlined,
  CheckSquareOutlined,
  TeamOutlined,
  BankOutlined,
  AppstoreOutlined,
  PlusOutlined,
  RightOutlined
} from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';
import apiClient from '@/lib/apiClient';
import { useSession } from '@/context/SessionContext';

interface SearchResultItem {
  id: string;
  label: string;
  subtitle?: string;
  path: string;
  group: 'Pages' | 'Quick Actions' | 'Projects' | 'Tasks' | 'Clients' | 'Users';
}

const STATIC_PAGES: SearchResultItem[] = [
  { id: 'pg-home', label: 'Dashboard', subtitle: 'Overview & insights', path: '/', group: 'Pages' },
  { id: 'pg-users', label: 'Users', subtitle: 'Staff directory & profiles', path: '/users', group: 'Pages' },
  { id: 'pg-projects', label: 'Projects', subtitle: 'Client engagements', path: '/projects', group: 'Pages' },
  { id: 'pg-tasks', label: 'Tasks', subtitle: 'My & team tasks', path: '/tasks', group: 'Pages' },
  { id: 'pg-templates', label: 'Task Templates', subtitle: 'Reusable workflows', path: '/task-template', group: 'Pages' },
  { id: 'pg-calendar', label: 'Calendar', subtitle: 'Schedules & deadlines', path: '/calendar', group: 'Pages' },
  { id: 'pg-clients', label: 'Clients', subtitle: 'Client profiles & history', path: '/clients', group: 'Pages' },
  { id: 'pg-client-reports', label: 'Client Reports', subtitle: 'Deliverables & documents', path: '/client-reports', group: 'Pages' },
  { id: 'pg-billing', label: 'Billing & Invoices', subtitle: 'Invoices & receivables', path: '/billing', group: 'Pages' },
  { id: 'pg-worklogs', label: 'My Worklogs', subtitle: 'Daily time entries', path: '/worklogs', group: 'Pages' },
  { id: 'pg-worklogs-all', label: 'All Worklogs', subtitle: 'Team timesheets & approvals', path: '/worklogs-all', group: 'Pages' },
  { id: 'pg-attendance', label: 'Attendance', subtitle: 'Check-in/out logs', path: '/attendance', group: 'Pages' },
  { id: 'pg-leave', label: 'Leave Management', subtitle: 'Requests & approvals', path: '/leave-management', group: 'Pages' },
  { id: 'pg-holidays', label: 'Holidays', subtitle: 'Public holidays calendar', path: '/holiday', group: 'Pages' },
  { id: 'pg-reports', label: 'Reports', subtitle: 'Analytics & exports', path: '/reports', group: 'Pages' },
  { id: 'pg-notices', label: 'Notice Board', subtitle: 'Announcements', path: '/notice-board', group: 'Pages' },
  { id: 'pg-roles', label: 'Roles', subtitle: 'Permission templates', path: '/role', group: 'Pages' },
  { id: 'pg-permissions', label: 'Permissions', subtitle: 'Capabilities & API registry', path: '/permission', group: 'Pages' },
  { id: 'pg-settings', label: 'Settings', subtitle: 'System configuration', path: '/settings', group: 'Pages' },
  { id: 'qa-worklog', label: 'Log Worklog', subtitle: 'Record time entry', path: '/worklogs/new', group: 'Quick Actions' },
  { id: 'qa-project', label: 'Create Project', subtitle: 'Start new engagement', path: '/projects/new', group: 'Quick Actions' },
  { id: 'qa-task', label: 'Create Task', subtitle: 'Add a task', path: '/tasks/new', group: 'Quick Actions' },
  { id: 'qa-client', label: 'Add Client', subtitle: 'Register a new client', path: '/clients/new', group: 'Quick Actions' },
  { id: 'qa-user', label: 'Add User', subtitle: 'Invite staff member', path: '/users/new', group: 'Quick Actions' }
];

const GROUP_ICON: Record<SearchResultItem['group'], React.ReactNode> = {
  Pages: <AppstoreOutlined className="text-slate-400" />,
  'Quick Actions': <PlusOutlined className="text-[#0c66e4]" />,
  Projects: <FolderOutlined className="text-slate-500" />,
  Tasks: <CheckSquareOutlined className="text-slate-500" />,
  Clients: <BankOutlined className="text-slate-500" />,
  Users: <TeamOutlined className="text-slate-500" />
};

const extractRows = (data: any): any[] => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
};

interface GlobalSearchContentProps {
  query: string;
  setQuery: (q: string) => void;
  onSelect: (item: SearchResultItem) => void;
  inputRef?: React.RefObject<any>;
}

const GlobalSearchContent: React.FC<GlobalSearchContentProps> = ({
  query,
  setQuery,
  onSelect,
  inputRef
}) => {
  const { permissionChecker } = useSession();
  const [loading, setLoading] = useState(false);
  const [remoteItems, setRemoteItems] = useState<SearchResultItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const allowedStatic = useMemo(() => {
    const isAdmin = permissionChecker.isSuperAdmin();
    return STATIC_PAGES.filter((item) => {
      if (item.path === '/role' || item.path === '/permission' || item.path === '/settings') {
        return isAdmin;
      }
      return true;
    });
  }, [permissionChecker]);

  const localItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allowedStatic.slice(0, 8);
    return allowedStatic
      .filter(
        (item) =>
          item.label.toLowerCase().includes(q) ||
          (item.subtitle || '').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [allowedStatic, query]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setRemoteItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const [projRes, clientRes, userRes] = await Promise.allSettled([
          apiClient.get('/projects', {
            params: { status: 'active', limit: 10, page: 1 },
            signal: controller.signal
          }),
          apiClient.get('/clients', {
            params: { search: q, limit: 10, page: 1 },
            signal: controller.signal
          }),
          apiClient.get('/users', {
            params: { status: 'active', limit: 25, page: 1, keywords: q },
            signal: controller.signal
          })
        ]);

        if (cancelled) return;
        const ql = q.toLowerCase();
        const combined: SearchResultItem[] = [];

        if (projRes.status === 'fulfilled') {
          extractRows(projRes.value.data)
            .filter((r) => (r?.name || '').toLowerCase().includes(ql))
            .slice(0, 4)
            .forEach((r) =>
              combined.push({
                id: `proj-${r.id}`,
                label: r.name,
                subtitle: r.status || 'Project',
                path: `/projects/${r.id}`,
                group: 'Projects'
              })
            );
        }
        if (clientRes.status === 'fulfilled') {
          extractRows(clientRes.value.data)
            .filter((r) => (r?.name || '').toLowerCase().includes(ql))
            .slice(0, 4)
            .forEach((r) =>
              combined.push({
                id: `client-${r.id}`,
                label: r.name,
                subtitle: r.panNo || r.email || 'Client',
                path: `/clients/${r.id}`,
                group: 'Clients'
              })
            );
        }
        if (userRes.status === 'fulfilled') {
          extractRows(userRes.value.data)
            .filter(
              (r) =>
                (r?.name || '').toLowerCase().includes(ql) ||
                (r?.email || '').toLowerCase().includes(ql)
            )
            .slice(0, 4)
            .forEach((r) =>
              combined.push({
                id: `user-${r.id}`,
                label: r.name,
                subtitle: r.email || r.role?.name || 'User',
                path: `/user/${r.id}`,
                group: 'Users'
              })
            );
        }

        setRemoteItems(combined);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  const allItems = useMemo(
    () => [...localItems, ...remoteItems],
    [localItems, remoteItems]
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [allItems.length, query]);

  const grouped = useMemo(() => {
    const map = new Map<SearchResultItem['group'], SearchResultItem[]>();
    allItems.forEach((item) => {
      const list = map.get(item.group) || [];
      list.push(item);
      map.set(item.group, list);
    });
    return Array.from(map.entries());
  }, [allItems]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, Math.max(0, allItems.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter' && allItems[activeIndex]) {
      e.preventDefault();
      onSelect(allItems[activeIndex]);
    }
  };

  let runningIndex = -1;

  return (
    <div className="flex flex-col gap-3">
      <Input
        ref={inputRef}
        autoFocus
        allowClear
        size="large"
        prefix={<SearchOutlined className="text-slate-400" />}
        placeholder="Search pages, projects, tasks, clients, users..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Global search"
      />

      <div className="max-h-[55vh] overflow-y-auto divide-y divide-slate-100">
        {loading && remoteItems.length === 0 && (
          <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-500">
            <Spin size="small" />
            Searching records...
          </div>
        )}

        {!loading && allItems.length === 0 && (
          <div className="py-8 text-center text-sm text-slate-500">
            No matches found for &ldquo;{query}&rdquo;
          </div>
        )}

        {grouped.map(([group, items]) => (
          <div key={group} className="py-2 first:pt-0 last:pb-0">
            <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group}
            </div>
            <div className="flex flex-col gap-0.5">
              {items.map((item) => {
                runningIndex += 1;
                const isSelected = runningIndex === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelect(item)}
                    className={`w-full flex items-center justify-between gap-3 px-2.5 py-2 rounded-md border-0 text-left cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-[#0c66e4]'
                        : 'bg-transparent text-[#1f2937] hover:bg-slate-50'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0">{GROUP_ICON[item.group]}</span>
                      <span className="min-w-0">
                        <span className="block text-sm font-medium truncate">
                          {item.label}
                        </span>
                        {item.subtitle && (
                          <span className="block text-xs text-slate-400 truncate">
                            {item.subtitle}
                          </span>
                        )}
                      </span>
                    </span>
                    <RightOutlined className="text-[10px] text-slate-300 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px] text-slate-400">
        <span>↑↓ to navigate · Enter to open</span>
        <span>Esc to close</span>
      </div>
    </div>
  );
};

interface SearchBarWithPopoverProps {
  compact?: boolean;
}

const SearchBarWithPopover: React.FC<SearchBarWithPopoverProps> = ({
  compact = false
}) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<any>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSelect = (item: SearchResultItem) => {
    setOpen(false);
    setQuery('');
    navigate(item.path);
  };

  return (
    <>
      {compact ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-slate-100 transition-colors cursor-pointer bg-transparent border-0 text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4]"
        >
          <SearchOutlined className="text-base" />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-56 lg:w-72 h-9 px-3 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300 flex items-center justify-between gap-2 text-xs text-slate-500 cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4]"
          aria-label="Open global search (Ctrl+K)"
        >
          <span className="flex items-center gap-2 truncate">
            <SearchOutlined className="text-slate-400" />
            <span className="truncate">Search pages, tasks, clients...</span>
          </span>
          <kbd className="hidden lg:inline-block px-1.5 py-0.5 text-[10px] font-medium text-slate-400 bg-white border border-slate-200 rounded">
            Ctrl K
          </kbd>
        </button>
      )}

      <Modal
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        closable={false}
        width={560}
        destroyOnClose
        styles={{ body: { padding: 16 } }}
      >
        <GlobalSearchContent
          query={query}
          setQuery={setQuery}
          onSelect={handleSelect}
          inputRef={inputRef}
        />
      </Modal>
    </>
  );
};

export default SearchBarWithPopover;
