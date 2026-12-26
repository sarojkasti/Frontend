import PersonalDetailForm from "@/components/user/PersonalDetailForm";
import { useUserDetails } from "@/hooks/user/useUserDetails";
import { Space, Spin } from "antd";
import { useState, useEffect } from "react";
import Title from "antd/es/typography/Title";
import { useParams } from "react-router-dom";

const PersonalDetails = () => {
  const { id } = useParams();
  const { data: user, isLoading } = useUserDetails(id);
  const [processedData, setProcessedData] = useState<any>(null);
  const [dataProcessed, setDataProcessed] = useState(false);

  // Process the profile data when it arrives (handle users with no profile record yet)
  useEffect(() => {
    if (user) {
      setProcessedData(user.profile || {});
      setDataProcessed(true);
    }
  }, [user]);

  return (
    <>
      <Space size="large" className="pb-4">
        <Title level={4}>Personal Details</Title>
      </Space>
      {isLoading || (!dataProcessed && !user) ? (
        <div style={{ display: "flex", justifyContent: "center", padding: "40px" }}>
          <Spin size="large" />
        </div>
      ) : (
        <PersonalDetailForm initialValues={processedData || {}} userData={user} />
      )}
    </>
  );
};

export default PersonalDetails;
