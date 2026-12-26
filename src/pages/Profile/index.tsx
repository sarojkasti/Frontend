import { UserMenu } from "@/components/Layout/UserMenu";
import { Card, Col, Menu, Row } from "antd";
import { Link, useParams } from "react-router-dom";
import { useIsMobile } from "@/hooks/useIsMobile";

interface ProfileProps {
  component: React.ComponentType<Record<string, any>>;
}

const Profile: React.FC<ProfileProps> = ({ component: Component }) => {
  const { id } = useParams();
  const { isMobile } = useIsMobile();

  const menuItems = (UserMenu(id) || []).map((item) => ({
    key: item.key,
    icon: item.icon,
    label: <Link to={item.key}>{item.label}</Link>,
  }));

  return (
    <Card>
      <Row>
        <Col span={24}>
          <Menu
            mode={isMobile ? "inline" : "horizontal"}
            className="mb-4"
            items={menuItems}
            style={{
              borderBottom: "1px solid #f0f0f0",
              marginBottom: "16px",
            }}
          />
        </Col>
      </Row>
      <Row>
        <Col span={24} className="px-4">
          <Component {...(id ? { userId: id } : {})} />
        </Col>
      </Row>
    </Card>
  );
};

export default Profile;
