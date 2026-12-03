import { useState, useEffect } from "react";
import { Button, Card, Input, Space, Tabs, Tooltip, message } from "antd";
import {
  ArrowLeftOutlined,
  FileTextOutlined,
  LinkOutlined,
  ClockCircleOutlined,
  BarChartOutlined,
  PlusOutlined,
  SearchOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import { fetchRole } from "../../service/role.service";
import EmailTemplatesTab from "../../components/settings/mail/EmailTemplatesTab";
import TemplateAssignmentsTab from "../../components/settings/mail/TemplateAssignmentsTab";
import AttendanceRemindersTab from "../../components/settings/mail/AttendanceRemindersTab";
import DailyReportTab from "../../components/settings/mail/DailyReportTab";

interface RoleItem {
  id: string;
  name: string;
  displayName?: string;
}

const MailSettings = () => {
  const navigate = useNavigate();
  const [roles, setRoles] = useState<RoleItem[]>([]);
  const [activeTab, setActiveTab] = useState("templates");
  const [templateRefreshSignal, setTemplateRefreshSignal] = useState(0);
  const [assignmentRefreshSignal, setAssignmentRefreshSignal] = useState(0);
  const [templateSearch, setTemplateSearch] = useState("");
  const [openCreateSignal, setOpenCreateSignal] = useState(0);

  useEffect(() => {
    const loadRoles = async () => {
      try {
        const response = await fetchRole({ limit: 100, page: 1 });
        let rolesData: RoleItem[] = [];
        if (response?.results) {
          rolesData = response.results;
        } else if (response?.data) {
          rolesData = response.data;
        } else if (Array.isArray(response)) {
          rolesData = response;
        }
        setRoles(rolesData);
      } catch {
        message.error("Failed to load roles");
      }
    };
    loadRoles();
  }, []);

  const renderTabExtra = () => {
    if (activeTab === "templates") {
      return (
        <Space size={8}>
          <Input
            placeholder="Search templates..."
            prefix={<SearchOutlined className="text-gray-400" />}
            value={templateSearch}
            onChange={(e) => setTemplateSearch(e.target.value)}
            allowClear
            style={{ width: 220 }}
          />
          <Button
            icon={<ReloadOutlined />}
            onClick={() => setTemplateRefreshSignal((n) => n + 1)}
          />
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => setOpenCreateSignal((n) => n + 1)}
          >
            Create Template
          </Button>
        </Space>
      );
    }
    if (activeTab === "assignments") {
      return (
        <Button
          icon={<ReloadOutlined />}
          onClick={() => setAssignmentRefreshSignal((n) => n + 1)}
        >
          Refresh
        </Button>
      );
    }
    return null;
  };

  return (
    <div className="pb-16 sm:pb-0 px-2 sm:px-0">
      <div className="flex items-center gap-2 mb-3">
        <Tooltip title="Back to Settings">
          <Button
            type="text"
            size="small"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/settings")}
            className="text-gray-600 hover:text-gray-900"
          />
        </Tooltip>
        <h1 className="text-base font-semibold text-gray-900 m-0">
          Mail &amp; Report Settings
        </h1>
      </div>

      <Card styles={{ body: { padding: 16 } }} className="shadow-xs border-slate-200">
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          tabBarExtraContent={renderTabExtra()}
          items={[
            {
              key: "templates",
              label: (
                <span>
                  <FileTextOutlined className="mr-1.5" />
                  Email Templates
                </span>
              ),
              children: (
                <EmailTemplatesTab
                  searchText={templateSearch}
                  refreshSignal={templateRefreshSignal}
                  openCreateSignal={openCreateSignal}
                  onTemplatesChanged={() => setAssignmentRefreshSignal((n) => n + 1)}
                />
              ),
            },
            {
              key: "assignments",
              label: (
                <span>
                  <LinkOutlined className="mr-1.5" />
                  Template Assignments
                </span>
              ),
              children: <TemplateAssignmentsTab refreshSignal={assignmentRefreshSignal} />,
            },
            {
              key: "attendance",
              label: (
                <span>
                  <ClockCircleOutlined className="mr-1.5" />
                  Attendance Reminders
                </span>
              ),
              children: <AttendanceRemindersTab roles={roles} />,
            },
            {
              key: "daily-report",
              label: (
                <span>
                  <BarChartOutlined className="mr-1.5" />
                  Daily Admin Report
                </span>
              ),
              children: <DailyReportTab roles={roles} />,
            },
          ]}
        />
      </Card>
    </div>
  );
};

export default MailSettings;
