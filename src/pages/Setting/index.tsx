import React, { useMemo, useState } from "react";
import { Input, Empty } from "antd";
import { useNavigate } from "react-router-dom";
import {
  SafetyCertificateOutlined,
  KeyOutlined,
  ClockCircleOutlined,
  CalendarOutlined,
  ScheduleOutlined,
  ProjectOutlined,
  TeamOutlined,
  ApartmentOutlined,
  CheckSquareOutlined,
  MailOutlined,
  FileTextOutlined,
  BellOutlined,
  SettingOutlined,
  ControlOutlined,
  PhoneOutlined,
  ReadOutlined,
  ApiOutlined,
  AppstoreOutlined,
  SearchOutlined,
  RightOutlined,
} from "@ant-design/icons";
import { useSession } from "@/context/SessionContext";
import StickySectionLayout, {
  StickySectionItem,
} from "@/components/Layout/StickySectionLayout";

type SettingCategory =
  | "all"
  | "access"
  | "hr"
  | "projects"
  | "clients"
  | "system";

interface SettingItem {
  key: string;
  title: string;
  description: string;
  category: Exclude<SettingCategory, "all">;
  path?: string;
  icon: React.ReactNode;
  superAdminOnly?: boolean;
}

const SETTING_ITEMS: SettingItem[] = [
  {
    key: "role",
    title: "Roles & Permissions",
    description: "Manage user roles and assign granular resource permissions to control access.",
    category: "access",
    path: "/role",
    icon: <SafetyCertificateOutlined />,
  },
  {
    key: "permission",
    title: "Permissions",
    description: "View and manage system capabilities, API endpoints, and resource-level permissions.",
    category: "access",
    path: "/permission",
    icon: <KeyOutlined />,
  },
  {
    key: "mcp-server",
    title: "MCP Server & AI Access",
    description:
      "Super Admin only: manage API keys, OAuth 2.1 clients, scopes, and full AI audit logs for MCP connections.",
    category: "access",
    path: "/mcp-settings",
    icon: <ApiOutlined />,
    superAdminOnly: true,
  },
  {
    key: "workhour",
    title: "Work Hour Settings",
    description: "Configure standard work hours for roles and individual users, schedules, and daily thresholds.",
    category: "hr",
    path: "/workhour-settings",
    icon: <ClockCircleOutlined />,
  },
  {
    key: "holiday",
    title: "Holiday Management",
    description: "Manage official company holidays and leave policies. Import annual calendar from CSV.",
    category: "hr",
    path: "/holiday",
    icon: <CalendarOutlined />,
  },
  {
    key: "leave-types",
    title: "Leave Types",
    description: "Configure annual leave categories, maximum quotas, carry-forward limits, and policies.",
    category: "hr",
    path: "/leave-types",
    icon: <ScheduleOutlined />,
  },
  {
    key: "department",
    title: "Department Management",
    description: "Create and organize internal organizational departments and assign staff hierarchies.",
    category: "hr",
    path: "/department-setting",
    icon: <ApartmentOutlined />,
  },
  {
    key: "project",
    title: "Project Setting",
    description: "Manage Nature of Work types, short codes, and categorizations for project automation.",
    category: "projects",
    path: "/project-setting",
    icon: <ProjectOutlined />,
  },
  {
    key: "working-year",
    title: "Fiscal Year (Working Year)",
    description: "Configure the fiscal year calendar system, switch active working years, and manage boundaries.",
    category: "projects",
    path: "/working-year-setting",
    icon: <CalendarOutlined />,
  },
  {
    key: "task-types",
    title: "Task Type Settings",
    description: "Manage task types, workflow categories, and templates for the Todo Task module.",
    category: "projects",
    path: "/todotask/task-types",
    icon: <CheckSquareOutlined />,
  },
  {
    key: "training-categories",
    title: "LMS Course Categories",
    description: "Add and manage categories for self-paced LMS training courses.",
    category: "projects",
    path: "/training-categories",
    icon: <ReadOutlined />,
  },
  {
    key: "customer",
    title: "Customer Setting",
    description: "Manage customer business sizes, business natures, and legal entity classifications.",
    category: "clients",
    path: "/customer-setting",
    icon: <TeamOutlined />,
  },
  {
    key: "client-report-doc-types",
    title: "Client Report Document Types",
    description: "Manage document templates and categories for client-facing status and billing reports.",
    category: "clients",
    path: "/client-report-document-types",
    icon: <FileTextOutlined />,
  },
  {
    key: "phonebook-categories",
    title: "Phonebook Categories",
    description: "Add and organize categories for shared and personal phonebook numbers.",
    category: "clients",
    path: "/phonebook-categories",
    icon: <PhoneOutlined />,
  },
  {
    key: "mail",
    title: "Mail Settings",
    description: "Configure automated attendance reminder emails, cron schedules, grace periods, and exclusions.",
    category: "clients",
    path: "/mail-settings",
    icon: <MailOutlined />,
  },
  {
    key: "notifications",
    title: "Notification Settings",
    description: "Test push & in-app alerts, target specific users & devices, and inspect active subscriptions.",
    category: "system",
    path: "/notification-settings",
    icon: <BellOutlined />,
  },
  {
    key: "general",
    title: "General Settings",
    description: "Advanced portal preferences, theme configurations, attachment limits, and approval workflows.",
    category: "system",
    icon: <SettingOutlined />,
  },
  {
    key: "instance",
    title: "Instance Configuration",
    description: "Instance regions, sites, operational hours, holiday groups, currency, and organization parameters.",
    category: "system",
    icon: <ControlOutlined />,
  },
];

const Setting: React.FC = () => {
  const navigate = useNavigate();
  const { permissionChecker } = useSession();
  const isStrictSuperAdmin = permissionChecker?.isStrictSuperAdmin?.() ?? false;
  const [activeCategory, setActiveCategory] = useState<SettingCategory>("all");
  const [search, setSearch] = useState("");

  const visibleItems = useMemo(
    () =>
      SETTING_ITEMS.filter((item) => !item.superAdminOnly || isStrictSuperAdmin),
    [isStrictSuperAdmin]
  );

  const sections: StickySectionItem[] = useMemo(() => {
    const countFor = (cat: SettingCategory) =>
      cat === "all"
        ? visibleItems.length
        : visibleItems.filter((i) => i.category === cat).length;

    return [
      { key: "all", label: "All Settings", icon: <AppstoreOutlined />, badge: countFor("all") },
      { key: "access", label: "Access & Security", icon: <SafetyCertificateOutlined />, badge: countFor("access") },
      { key: "hr", label: "HR & Attendance", icon: <ClockCircleOutlined />, badge: countFor("hr") },
      { key: "projects", label: "Projects & Tasks", icon: <ProjectOutlined />, badge: countFor("projects") },
      { key: "clients", label: "Clients & Mail", icon: <TeamOutlined />, badge: countFor("clients") },
      { key: "system", label: "System", icon: <SettingOutlined />, badge: countFor("system") },
    ];
  }, [visibleItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return visibleItems.filter((item) => {
      if (activeCategory !== "all" && item.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [visibleItems, activeCategory, search]);

  return (
    <StickySectionLayout
      sections={sections}
      activeKey={activeCategory}
      onChange={(k) => setActiveCategory(k as SettingCategory)}
      wrapContentCard={false}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <Input
            allowClear
            prefix={<SearchOutlined className="text-slate-400" />}
            placeholder="Search settings..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full sm:max-w-sm"
            aria-label="Search settings"
          />
          <span className="text-xs text-slate-400">
            {filteredItems.length} configuration{filteredItems.length === 1 ? "" : "s"}
          </span>
        </div>

        {filteredItems.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-10">
            <Empty description="No matching settings found" />
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredItems.map((item) => {
              const isClickable = Boolean(item.path);
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!isClickable}
                  aria-label={isClickable ? `Open ${item.title}` : item.title}
                  onClick={() => {
                    if (item.path) navigate(item.path);
                  }}
                  className={`group rounded-lg border border-slate-200 bg-white p-4 text-left flex flex-col justify-between gap-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4] ${
                    isClickable
                      ? "cursor-pointer hover:border-[#0c66e4]/50"
                      : "opacity-65 cursor-default"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-slate-100 group-hover:bg-blue-50 text-[#0c66e4] flex items-center justify-center text-base shrink-0 transition-colors">
                        {item.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-[#111827] leading-snug">
                            {item.title}
                          </span>
                          {item.superAdminOnly && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-blue-50 text-[#0c66e4]">
                              Super Admin
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 m-0 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                    {isClickable ? (
                      <RightOutlined className="text-[10px] text-slate-300 group-hover:text-[#0c66e4] mt-1 shrink-0 transition-colors" />
                    ) : (
                      <span className="text-[10px] text-slate-400 shrink-0 mt-1">
                        Soon
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </StickySectionLayout>
  );
};

export default Setting;
