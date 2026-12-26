import { ConfigProvider, App as AntdApp, Spin } from "antd";
import "antd/dist/reset.css";
import React, { Suspense, useEffect } from "react";
import { useNavigate, useRoutes, useLocation } from "react-router-dom";
import Router from "./routes";
import { useSession } from "./context/SessionContext";
import { ClientAuthProvider, useClientAuth } from "./context/ClientAuthContext";
import { SocketProvider } from "./context/SocketContext";
import { WorkingYearProvider } from "./context/WorkingYearContext";
import { antTheme } from "./theme";
import { useTrackUserActivity } from "./utils/userActivityTracker";
import { isClientPortalDomain, isClientOnlyRoute } from "./utils/subdomainConfig";
import "react-quill/dist/quill.snow.css";
import { useDynamicTitle } from "./hooks/useDynamicTitle";

const AppContent: React.FC = () => {
  const routes = useRoutes(Router);
  const { isAuthenticated, loading } = useSession();
  const { isClientAuthenticated, isLoading: isClientLoading } = useClientAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Update document title based on route
  useDynamicTitle();

  // Track user activity if authenticated
  useTrackUserActivity();

  useEffect(() => {
    const pathname = location.pathname;

    // Check if we're on the client portal subdomain (e.g., client.artha.com.np)
    const isOnClientSubdomain = isClientPortalDomain();
    const isOnClientRoute = isClientOnlyRoute(pathname);
    const clientPublicRoutes = ["/client-login", "/client-forgot-password"];
    const isClientResetRoute = /^\/client\/reset-password\//.test(pathname);

    // If on client subdomain (client.artha.com.np)
    if (isOnClientSubdomain) {
      if (!isOnClientRoute) {
        navigate('/client-login', { replace: true });
        return;
      }
      return;
    }

    // Handle client authentication redirect (for client routes on main domain)
    if (isOnClientRoute && !isClientLoading) {
      if (isClientAuthenticated && pathname === "/client-login") {
        navigate("/client-portal", { replace: true });
        return;
      } else if (
        !isClientAuthenticated &&
        ![...clientPublicRoutes, ...(isClientResetRoute ? [pathname] : [])].includes(pathname)
      ) {
        navigate("/client-login", { replace: true });
        return;
      }
    }

    // Staff portal routes (task.artha.com.np)
    const isPublicStaffRoute =
      ["/login", "/signup", "/register", "/forgot-password"].includes(pathname) ||
      pathname.startsWith("/reset/") ||
      pathname.startsWith("/verify/") ||
      pathname.startsWith("/activate-account/");

    if (loading) return;

    if (isAuthenticated && (pathname === "/login" || pathname === "/signup" || pathname === "/register")) {
      navigate("/", { replace: true });
    } else if (!isAuthenticated && !isPublicStaffRoute && !isOnClientRoute) {
      navigate("/login", { replace: true });
    }
  }, [isAuthenticated, isClientAuthenticated, isClientLoading, loading, navigate, location.pathname]);

  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center min-h-[60vh]">
          <Spin size="large" />
        </div>
      }
    >
      {routes}
    </Suspense>
  );
};

const App: React.FC = () => {
  return (
    <ConfigProvider theme={antTheme}>
      <AntdApp>
        <ClientAuthProvider>
          <WorkingYearProvider>
            <SocketProvider>
              <AppContent />
            </SocketProvider>
          </WorkingYearProvider>
        </ClientAuthProvider>
      </AntdApp>
    </ConfigProvider>
  );
};

export default App;
