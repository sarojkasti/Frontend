import PageTitle from "@/components/PageTitle";
import { PermissionForm } from "@/components/Permission/PermissionForm";
import PerimssionTable from "@/components/Permission/PermissionTable";
import PermissionOverview from "@/components/Permission/PermissionOverview";
import { Button, Tabs } from "antd";
import { AppstoreOutlined, CodeOutlined } from "@ant-design/icons";
import { useState } from "react";
import { FormattedMessage } from "react-intl";
import message from "./message";
import { PermissionType } from "./types";

const Perimssion = () => {
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [showPermissionForm, setShowPermissionForm] = useState<boolean>(false);
  const [isFormEdit, setIsFormEdit] = useState<boolean>(false);
  const [editPermissionData, setEditPermissionData] =
    useState<PermissionType>();

  const showEditModal = (record: PermissionType) => {
    setShowPermissionForm(true);
    setEditPermissionData(record);
    setIsFormEdit(true);
  };

  const handleClosePermissionForm = () => {
    setShowPermissionForm(false);
    setIsFormEdit(false);
  };

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        title="Permissions"
        backUrl="/settings"
        element={
          activeTab === "registry" ? (
            <Button
              type="primary"
              onClick={() => setShowPermissionForm(true)}
            >
              <FormattedMessage {...message.addLabel} />
            </Button>
          ) : null
        }
      />

      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          {
            key: "overview",
            label: (
              <span className="flex items-center gap-1.5">
                <AppstoreOutlined />
                Capabilities Overview
              </span>
            ),
            children: <PermissionOverview />,
          },
          {
            key: "registry",
            label: (
              <span className="flex items-center gap-1.5">
                <CodeOutlined />
                API Registry (Developer)
              </span>
            ),
            children: <PerimssionTable showEditModal={showEditModal} />,
          },
        ]}
      />

      <PermissionForm
        visible={showPermissionForm}
        onCancel={handleClosePermissionForm}
        editPermissionData={editPermissionData}
        isformEdit={isFormEdit}
      />
    </div>
  );
};

export default Perimssion;
