import { ProjectType } from '@/types/project';
import { Card, Descriptions, Tag, Switch, message, Divider, Space, Typography, Avatar } from 'antd';
import { DollarOutlined, UnlockOutlined, UserOutlined } from '@ant-design/icons';
import moment from 'moment';
import { DualDateConverter } from '@/utils/dateConverter';
import dayjs from 'dayjs';
import { useSession } from '@/context/SessionContext';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { editProject } from '@/service/project.service';
import useIsMobile from '@/hooks/useIsMobile';

const { Text } = Typography;

interface ProjectDetailsProps {
  project: ProjectType;
}

const ProjectDetails = ({ project }: ProjectDetailsProps) => {
  const { isMobile } = useIsMobile();
  const { profile } = useSession();
  const queryClient = useQueryClient();

  // Check if user is superuser (has all permissions typically)
  const userRole = (profile?.role && 'name' in profile.role && typeof profile.role.name === 'string')
    ? profile.role.name.toLowerCase()
    : undefined;
  const isSuperUser = userRole === 'superuser' || userRole === 'super_user' || userRole === 'admin';

  const paymentMutation = useMutation({
    mutationFn: ({ payload, id }: { payload: any; id: string }) => editProject({ payload, id }),
    onSuccess: () => {
      message.success('Payment status updated');
      queryClient.invalidateQueries({ queryKey: ['project', project?.id?.toString()] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
    },
    onError: () => {
      message.error('Failed to update payment status');
    }
  });

  const handlePaymentToggle = (checked: boolean) => {
    paymentMutation.mutate({
      payload: { isPaymentDone: checked },
      id: project.id.toString()
    });
  };

  const handleTemporaryAccessToggle = (checked: boolean) => {
    paymentMutation.mutate({
      payload: { isPaymentTemporarilyEnabled: checked },
      id: project.id.toString()
    });
  };

  const formatDate = (dateStr: string | undefined) => {
    if (!dateStr) return 'N/A';
    try {
      const date = dayjs(dateStr);
      const dualDate = DualDateConverter.createDualDate(date);
      return DualDateConverter.formatDualDate(dualDate);
    } catch (error) {
      return moment(dateStr).format('MMM D, YYYY');
    }
  };

  return (
    <Card styles={{ body: { padding: isMobile ? '12px 8px' : '24px' } }}>
      <Descriptions 
        bordered 
        column={isMobile ? 1 : 2}
        size={isMobile ? "small" : "default"}
      >
        <Descriptions.Item label="Project Name" span={isMobile ? 1 : 2}>
          <span className="font-semibold">{project.name}</span>
        </Descriptions.Item>
        <Descriptions.Item label="Status">
          <Tag 
            color={
              project.status === 'active' 
                ? 'green' 
                : project.status === 'suspended' 
                ? 'orange' 
                : project.status === 'archived'
                ? 'red'
                : 'blue'
            }
          >
            {project.status?.toUpperCase()}
          </Tag>
        </Descriptions.Item>
        <Descriptions.Item label="Nature of Work">
          {typeof project.natureOfWork === 'string' 
            ? project.natureOfWork.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
            : (project.natureOfWork as any)?.name || 'N/A'
          }
        </Descriptions.Item>
        <Descriptions.Item label="Fiscal Year">
          {project.fiscalYear}/{(Number(project.fiscalYear) + 1).toString().slice(-2)}
        </Descriptions.Item>
        <Descriptions.Item label="Starting Date">
          {formatDate(project.startingDate)}
        </Descriptions.Item>
        <Descriptions.Item label="Ending Date">
          {formatDate(project.endingDate)}
        </Descriptions.Item>
        <Descriptions.Item label="Project Lead">
          {project.projectLead?.name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Project Manager">
          {project.projectManager?.name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Client" span={isMobile ? 1 : 2}>
          {(project as any).customer?.name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Billing Entity" span={isMobile ? 1 : 2}>
          {(project as any).billing?.name || 'N/A'}
        </Descriptions.Item>
        <Descriptions.Item label="Description" span={isMobile ? 1 : 2}>
          {project.description || 'No description provided.'}
        </Descriptions.Item>
        <Descriptions.Item label="Created By">
          <div className="flex items-center gap-2">
            <Avatar
              size={24}
              className="bg-blue-600 text-white font-medium text-xs shrink-0"
              icon={!(project as any).creator?.name ? <UserOutlined /> : undefined}
              src={
                (project as any).creator?.avatar
                  ? `${import.meta.env.VITE_BACKEND_URI}/document/${(project as any).creator.avatar}`
                  : undefined
              }
            >
              {(project as any).creator?.name?.[0] || 'U'}
            </Avatar>
            <div className="flex flex-col">
              <span className="font-semibold text-slate-800 text-sm">
                {(project as any).creator?.name || 'System / Auto-initialized'}
              </span>
              {(project as any).creator?.email && (
                <span className="text-xs text-slate-400">{(project as any).creator.email}</span>
              )}
            </div>
          </div>
        </Descriptions.Item>
        <Descriptions.Item label="Created At">
          {moment(project.createdAt).format('MMM D, YYYY h:mm A')}
        </Descriptions.Item>
        <Descriptions.Item label="Last Updated By">
          <div className="flex items-center gap-2">
            <Avatar
              size={24}
              className="bg-indigo-600 text-white font-medium text-xs shrink-0"
              icon={!(project as any).updater?.name ? <UserOutlined /> : undefined}
              src={
                (project as any).updater?.avatar
                  ? `${import.meta.env.VITE_BACKEND_URI}/document/${(project as any).updater.avatar}`
                  : undefined
              }
            >
              {(project as any).updater?.name?.[0] || 'U'}
            </Avatar>
            <div className="flex flex-col">
              <span className="font-semibold text-slate-800 text-sm">
                {(project as any).updater?.name || (project as any).creator?.name || 'System'}
              </span>
              {(project as any).updater?.email && (
                <span className="text-xs text-slate-400">{(project as any).updater.email}</span>
              )}
            </div>
          </div>
        </Descriptions.Item>
        <Descriptions.Item label="Updated At">
          {moment(project.updatedAt).format('MMM D, YYYY h:mm A')}
        </Descriptions.Item>
      </Descriptions>

      {/* Payment Status Section - Visible to super users */}
      {isSuperUser && (
        <>
          <Divider style={{ margin: isMobile ? '16px 0' : '24px 0' }} />
          <Card
            size="small"
            title={
              <Space>
                <DollarOutlined className="text-green-600" />
                <span className="text-sm sm:text-base">Client Payment & Document Access</span>
              </Space>
            }
            type="inner"
          >
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-gray-50 rounded-lg gap-3">
                <div>
                  <Text strong>Payment Done</Text>
                  <br />
                  <Text type="secondary" className="text-xs">
                    When enabled, client can access and download documents for this project in their portal.
                  </Text>
                </div>
                <Switch
                  checked={project.isPaymentDone}
                  onChange={handlePaymentToggle}
                  loading={paymentMutation.isPending}
                  checkedChildren="Paid"
                  unCheckedChildren="Pending"
                  className="self-start sm:self-auto"
                />
              </div>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between p-3 bg-gray-50 rounded-lg gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <UnlockOutlined className="text-blue-500" />
                    <Text strong>Temporary Access</Text>
                  </div>
                  <Text type="secondary" className="text-xs">
                    Temporarily grant document access even if payment is not done. Useful for urgent document needs.
                  </Text>
                </div>
                <Switch
                  checked={project.isPaymentTemporarilyEnabled}
                  onChange={handleTemporaryAccessToggle}
                  loading={paymentMutation.isPending}
                  disabled={project.isPaymentDone}
                  checkedChildren="On"
                  unCheckedChildren="Off"
                  className="self-start sm:self-auto"
                />
              </div>
              {project.isPaymentDone && (
                <Tag color="success" className="mt-2">
                  Payment completed - Client has full document access
                </Tag>
              )}
              {!project.isPaymentDone && project.isPaymentTemporarilyEnabled && (
                <Tag color="blue" className="mt-2">
                  Temporary access enabled - Client can access documents
                </Tag>
              )}
              {!project.isPaymentDone && !project.isPaymentTemporarilyEnabled && (
                <Tag color="warning" className="mt-2">
                  Payment pending - Client cannot download documents for this project
                </Tag>
              )}
            </div>
          </Card>
        </>
      )}
    </Card>
  );
};

export default ProjectDetails;