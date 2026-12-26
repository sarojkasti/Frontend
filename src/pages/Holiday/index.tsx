import React from "react";
import { Row, Col } from "antd";
import PageTitle from "../../components/PageTitle";
import HolidayTable from "../../components/Holiday/HolidayTable";
import HolidayForm from "../../components/Holiday/HolidayForm";
import { useSession } from "@/context/SessionContext";

const HolidayPage: React.FC = () => {
  const { permissionChecker } = useSession();
  const canManageHolidays = Boolean(permissionChecker?.isSuperAdmin?.());

  return (
    <div>
      <PageTitle
        title={canManageHolidays ? "Holiday Management" : "Company Holidays"}
        backUrl={canManageHolidays ? "/settings" : undefined}
      />

      <Row gutter={[16, 16]}>
        {canManageHolidays && (
          <Col xs={24}>
            <HolidayForm />
          </Col>
        )}
        <Col xs={24}>
          <HolidayTable readOnly={!canManageHolidays} />
        </Col>
      </Row>
    </div>
  );
};

export default HolidayPage;
