import { useSession } from "@/context/SessionContext";
import { BackgroundAlertsStatus } from "@/components/Notification/BackgroundAlertsStatus";
import { useLogout } from "@/hooks/auth/useLogout";
import { useMyNotifications } from "@/hooks/notification/useMyNotifications";
import useIsMobile from "@/hooks/useIsMobile";
import { BellOutlined, CloseOutlined, FileDoneOutlined, MenuFoldOutlined, MenuUnfoldOutlined, SettingOutlined } from "@ant-design/icons";
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  Dropdown,
} from "antd";
import { Header } from "antd/es/layout/layout";
import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import Notification from "../Notification/Notification";
import SearchBarWithPopover from "../SearchBarPopover";
import Clock from "../Clock/Clock";
import WorkingYearSelector from "../WorkingYearSelector";
import { isAdminOrSuperRole } from "@/routes/AdminRoute";

const Navbar = ({
  collapsed,
  setCollapsed,
}: {
  collapsed: boolean;
  setCollapsed: (collapsed: boolean) => void;
}) => {
  const { profile, permissionChecker } = useSession();
  const canAccessSettings = isAdminOrSuperRole(profile, permissionChecker);
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const { isMobile } = useIsMobile();

  const showDrawer = () => {
    setOpen(true);
  };

  const onClose = () => {
    setOpen(false);
  };

  // Auto-open notification drawer when redirected via /notifications or ?openNotifications=true
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    if (searchParams.get("openNotifications") === "true") {
      setOpen(true);
      searchParams.delete("openNotifications");
      const newSearch = searchParams.toString();
      navigate(
        {
          pathname: location.pathname,
          search: newSearch ? `?${newSearch}` : "",
        },
        { replace: true }
      );
    }
  }, [location.search, location.pathname, navigate]);

  // Global event listener to open notifications drawer from anywhere
  useEffect(() => {
    const handleOpenDrawer = () => setOpen(true);
    window.addEventListener("openNotificationsDrawer", handleOpenDrawer);
    return () => {
      window.removeEventListener("openNotificationsDrawer", handleOpenDrawer);
    };
  }, []);
  // Get userId from profile for notifications
  const userId = profile?.id ? String(profile.id) : '';
  const { data: notification } = useMyNotifications(userId);
  const { mutate: logout } = useLogout();
  // const location = useGeoLocation()

  return (
    <Header className="border-b-[1px] bg-[#fff] p-0 flex items-center justify-between">
      <div className="flex items-center">
        {/* Site logo only shown on desktop when expanded */}
        {!collapsed && !isMobile && (
          <div className="h-[32px] ml-5 mr-3 rounded">
            <div className="relative z-20 flex items-center text-lg font-medium">
              <div className="bg-gradient-to-br from-[#0c66e4] to-[#337ab7] rounded py-1 px-1 mr-3 rotate-45">
                <div className="bg-white p-1 shadow">
                  <div className="h-2 w-2 rounded-full bg-[#FF5349] shadow"></div>
                </div>
              </div>
              <h5>Artha task</h5>
            </div>
          </div>
        )}
        <Button
          type="text"
          aria-label={collapsed ? "Expand navigation menu" : "Collapse navigation menu"}
          icon={isMobile ? <MenuUnfoldOutlined /> : collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
          onClick={() => setCollapsed(!collapsed)}
          style={{
            fontSize: "18px",
            width: 44,
            height: 44,
            marginLeft: isMobile ? 8 : (collapsed ? 8 : 0),
          }}
        />
        {/* Global search: full trigger on desktop, icon trigger on mobile */}
        <div className="hidden md:block ml-2">
          <SearchBarWithPopover />
        </div>
        <div className="md:hidden ml-1">
          <SearchBarWithPopover compact />
        </div>
      </div>

      {/* Right side: Clock, FY Selector and action icons */}
      <div className="pr-3 sm:pr-4 flex gap-3 sm:gap-4 items-center">
        <Clock />
        <WorkingYearSelector size={isMobile ? "small" : "middle"} />
        {/* Worklog shortcut icon for desktop only */}
        <button
          type="button"
          aria-label="Log work"
          onClick={() => navigate("/worklogs/new")}
          className="hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-full hover:bg-gray-100 transition-colors cursor-pointer bg-transparent border-0 text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <FileDoneOutlined style={{ fontSize: "20px" }} />
        </button>
        {/* Notification icon */}
        <div className="flex items-center justify-center mr-1 sm:mr-0">
          <button
            type="button"
            aria-label="Open notifications"
            onClick={showDrawer}
            className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-gray-100 transition-colors cursor-pointer bg-transparent border-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Badge
              count={(() => {
                const unread = Array.isArray(notification)
                  ? notification.filter((n: any) => !n.isRead)
                  : [];
                return unread.length > 9 ? "9+" : unread.length;
              })()}
            >
              <BellOutlined style={{ fontSize: "20px" }} />
            </Badge>
          </button>
        </div>
        {/* Setting icon - visible only to Admin and Super User */}
        {canAccessSettings && (
          <button
            type="button"
            className="flex items-center justify-center w-10 h-10 rounded-full hover:bg-gray-100 transition-colors cursor-pointer bg-transparent border-0 text-gray-600 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            onClick={() => {
              navigate("/settings");
            }}
            aria-label="Settings"
          >
            <SettingOutlined style={{ fontSize: "20px" }} />
          </button>
        )}

        <Drawer
          placement="right"
          closable={false}
          onClose={onClose}
          open={open}
          width={isMobile ? "100%" : 360}
          className="notification-drawer"
          title={
            <div className="flex items-center justify-between w-full pr-1">
              <span className="text-base font-semibold text-gray-800 flex-shrink-0" style={{ minWidth: 95 }}>Notifications</span>
              <div className="flex items-center gap-2">
                <BackgroundAlertsStatus compact />
                <Button
                type="text"
                icon={<CloseOutlined className="text-base text-gray-600 hover:text-gray-900" />}
                onClick={onClose}
                className="flex items-center justify-center h-8 w-8 rounded-full hover:bg-gray-100"
                aria-label="Close notifications"
                />
              </div>
            </div>
          }
        >
          <Notification onItemClick={onClose} />
        </Drawer>
        <Dropdown
          placement="bottomLeft"
          menu={{
            items: [
              {
                label: <div className="py-2 border-b">{profile?.email ?? "No email"}</div>,
                key: "name",
              },
              {
                label: <Link to={`/profile/${profile?.id}`}>Profile</Link>,
                key: "profile",
              },
              {
                label: <Link to="/reset-password">Reset Password</Link>,
                key: "reset-password",
              },
              {
                label: (
                  <span
                    onClick={() => {
                      logout();
                    }}
                  >
                    Logout
                  </span>
                ),
                key: "logout",
                onClick: () => {
                  logout();
                },
              },
            ],
          }}
        >
          <div className="flex items-center justify-center cursor-pointer">
            <Avatar
              // loading={isProfilePending}
              src={profile?.avatar ? `${import.meta.env.VITE_BACKEND_URI}/document/${profile.avatar}` : undefined}
              style={{ backgroundColor: "#0c66e4" }}
            >
              {profile?.name ? profile.name[0] : "U"}
            </Avatar>
          </div>
        </Dropdown>
      </div>
    </Header>
  );
};

export default React.memo(Navbar);
