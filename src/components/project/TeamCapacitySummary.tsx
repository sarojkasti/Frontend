import React, { useEffect, useMemo, useState } from "react";
import { Alert, Card, Col, Row, Statistic, Tag, Tooltip, Typography } from "antd";
import { CalendarOutlined, TeamOutlined, WarningOutlined } from "@ant-design/icons";
import axios from "axios";
import dayjs from "dayjs";

const { Text } = Typography;
const backendURI = import.meta.env.VITE_BACKEND_URI || "http://localhost:7777";

interface StaffAvailabilityLite {
  userId: string;
  userName: string;
  projects: Array<{ isActive: boolean; projectName: string }>;
}

interface TeamCapacitySummaryProps {
  users: StaffAvailabilityLite[];
}

export const TeamCapacitySummary: React.FC<TeamCapacitySummaryProps> = ({ users }) => {
  const [leaves, setLeaves] = useState<any[]>([]);
  const [holidays, setHolidays] = useState<any[]>([]);

  useEffect(() => {
    let active = true;
    axios
      .get(`${backendURI}/leave`, { params: { status: "approved" } })
      .then((res) => {
        if (active) setLeaves(Array.isArray(res.data) ? res.data : res.data?.results || []);
      })
      .catch(() => {});

    axios
      .get(`${backendURI}/holiday`)
      .then((res) => {
        if (active) setHolidays(Array.isArray(res.data) ? res.data : res.data?.results || []);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  const today = dayjs().format("YYYY-MM-DD");
  const onLeaveUserIds = useMemo(() => {
    const ids = new Set<string>();
    for (const l of leaves) {
      if (l.startDate <= today && l.endDate >= today) {
        if (l.user?.id) ids.add(String(l.user.id));
        if (l.userId) ids.add(String(l.userId));
      }
    }
    return ids;
  }, [leaves, today]);

  const upcomingHolidays = useMemo(() => {
    return holidays
      .filter((h: any) => h.date && h.date >= today)
      .sort((a: any, b: any) => String(a.date).localeCompare(String(b.date)))
      .slice(0, 3);
  }, [holidays, today]);

  const metrics = useMemo(() => {
    let available = 0;
    let balanced = 0;
    let overloaded = 0;
    let onLeave = 0;
    const rows = users.map((u) => {
      const activeCount = (u.projects || []).filter((p) => p.isActive).length;
      const isOnLeave = onLeaveUserIds.has(String(u.userId));
      let status: "On Leave" | "Available" | "Balanced" | "Overloaded" = "Available";
      if (isOnLeave) {
        status = "On Leave";
        onLeave += 1;
      } else if (activeCount >= 3) {
        status = "Overloaded";
        overloaded += 1;
      } else if (activeCount >= 1) {
        status = "Balanced";
        balanced += 1;
      } else {
        available += 1;
      }
      return { ...u, activeCount, status };
    });
    return { available, balanced, overloaded, onLeave, rows };
  }, [users, onLeaveUserIds]);

  const statusColor = (status: string) => {
    if (status === "On Leave") return "purple";
    if (status === "Overloaded") return "red";
    if (status === "Balanced") return "blue";
    return "green";
  };

  return (
    <Card
      size="small"
      className="mb-4 border border-slate-200 shadow-sm rounded-xl"
      title={
        <div className="flex items-center gap-2">
          <TeamOutlined className="text-blue-600" />
          <span>Team Capacity & Leave/Holiday Heatmap</span>
        </div>
      }
    >
      <Row gutter={[12, 12]} className="mb-3">
        <Col xs={12} sm={6}>
          <Statistic title="Available" value={metrics.available} valueStyle={{ color: "#15803d" }} />
        </Col>
        <Col xs={12} sm={6}>
          <Statistic title="Balanced (1–2)" value={metrics.balanced} valueStyle={{ color: "#0c66e4" }} />
        </Col>
        <Col xs={12} sm={6}>
          <Statistic
            title="Overloaded (3+)"
            value={metrics.overloaded}
            valueStyle={{ color: metrics.overloaded > 0 ? "#dc2626" : "#64748b" }}
            prefix={metrics.overloaded > 0 ? <WarningOutlined /> : undefined}
          />
        </Col>
        <Col xs={12} sm={6}>
          <Statistic title="On Leave Today" value={metrics.onLeave} valueStyle={{ color: "#7c3aed" }} />
        </Col>
      </Row>

      {upcomingHolidays.length > 0 && (
        <Alert
          type="info"
          showIcon
          icon={<CalendarOutlined />}
          className="mb-3"
          message="Upcoming Firm Holidays"
          description={upcomingHolidays
            .map((h: any) => `${h.title} (${h.date})`)
            .join("  •  ")}
        />
      )}

      {metrics.rows.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {metrics.rows.slice(0, 24).map((r) => (
            <Tooltip
              key={r.userId}
              title={`${r.userName}: ${r.activeCount} active project(s) — ${r.status}`}
            >
              <Tag color={statusColor(r.status)} className="px-2 py-1 text-xs m-0">
                {r.userName} ({r.activeCount})
              </Tag>
            </Tooltip>
          ))}
        </div>
      )}
    </Card>
  );
};
