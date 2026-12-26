import PageTitle from "@/components/PageTitle";
import RolePermissionForm from "@/components/Role/RolePermissionForm";
import { Button } from "antd";
import { useNavigate, useParams } from "react-router-dom";

const RolePermision = () => {
  const navigate = useNavigate();
  const { id } = useParams();

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Assign Permissions to Role"
        backUrl="/role"
        element={
          <Button onClick={() => navigate("/role")}>
            Back to Roles
          </Button>
        }
      />
      {id && <RolePermissionForm id={id} />}
    </div>
  );
};

export default RolePermision;
