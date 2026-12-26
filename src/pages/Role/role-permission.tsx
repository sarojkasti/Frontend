import PageTitle from "@/components/PageTitle";
import RolePermissionForm from "@/components/Role/RolePermissionForm";
import { useParams } from "react-router-dom";

const RolePermision = () => {
  const { id } = useParams();

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Role Permissions"
        backUrl="/role"
      />
      {id && <RolePermissionForm id={id} />}
    </div>
  );
};

export default RolePermision;
