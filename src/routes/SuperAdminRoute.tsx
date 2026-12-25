import React from "react";
import { Result, Button } from "antd";
import { useNavigate } from "react-router-dom";
import { useSession } from "@/context/SessionContext";

interface SuperAdminRouteProps {
  component: React.ReactNode;
}

/**
 * Strictly restricts access to canonical `superuser` accounts ONLY.
 * Explicitly blocks `administrator`, `admin`, and all other roles.
 */
const SuperAdminRoute: React.FC<SuperAdminRouteProps> = ({ component }) => {
  const { permissionChecker } = useSession();
  const navigate = useNavigate();

  if (!permissionChecker?.isStrictSuperAdmin()) {
    return (
      <Result
        status="403"
        title="403"
        subTitle="This section is restricted strictly to Super Admin accounts."
        extra={
          <Button type="primary" onClick={() => navigate("/settings")}>
            Back to Settings
          </Button>
        }
      />
    );
  }

  return <>{component}</>;
};

export default SuperAdminRoute;
