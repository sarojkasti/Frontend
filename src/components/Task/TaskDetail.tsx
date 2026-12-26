import { Card, Descriptions, Tag, List, Typography } from 'antd';

const { Title, Text } = Typography;

const getAssigneeLabel = (item: any): string => {
  if (typeof item === 'string') return item;
  if (item && typeof item === 'object') {
    return item.name || item.username || item.email || 'Unknown User';
  }
  return 'Unknown User';
};

const TaskDetail = ({ data }: { data: any }) => {
  if (!data) {
    return <Text type="secondary">No task data available</Text>;
  }

  const getStatusColor = (status: any) => {
    switch (status) {
      case 'open':
        return 'blue';
      case 'in_progress':
        return 'green';
      case 'done':
        return 'red';
      default:
        return 'default';
    }
  };

  const getPriorityColor = (priority: any) => {
    switch (String(priority || '').toLowerCase()) {
      case 'low':
        return 'green';
      case 'medium':
        return 'orange';
      case 'high':
        return 'red';
      default:
        return 'default';
    }
  };

  const natureOfWorkLabel =
    typeof data.project?.natureOfWork === 'object'
      ? data.project.natureOfWork?.name || '-'
      : data.project?.natureOfWork || '-';

  const assignees = Array.isArray(data.assignees) ? data.assignees : [];
  const subTasks = Array.isArray(data.subTasks) ? data.subTasks : [];

  return (
    <div style={{ padding: '20px', maxWidth: '800px', margin: '0 auto' }}>
      <Card
        title={<Title level={2}>{data.name || 'Unnamed Task'}</Title>}
        bordered={false}
        style={{ marginBottom: 24 }}
      >
        <Text>{data.description || 'No description provided'}</Text>

        <Descriptions
          title="Task Information"
          bordered
          column={1}
          style={{ marginTop: 24 }}
        >
          <Descriptions.Item label="Task Code">{data.tcode || '-'}</Descriptions.Item>
          <Descriptions.Item label="Status">
            <Tag color={getStatusColor(data.status)}>{data.status || '-'}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Priority">
            <Tag color={getPriorityColor(data.priority)}>{data.priority || '-'}</Tag>
          </Descriptions.Item>
          <Descriptions.Item label="Type">{data.taskType || '-'}</Descriptions.Item>
          <Descriptions.Item label="Due Date">
            {data.dueDate ? new Date(data.dueDate).toLocaleDateString() : 'Not set'}
          </Descriptions.Item>
          <Descriptions.Item label="Created">
            {data.createdAt ? new Date(data.createdAt).toLocaleString() : '-'}
          </Descriptions.Item>
          <Descriptions.Item label="Updated">
            {data.updatedAt ? new Date(data.updatedAt).toLocaleString() : '-'}
          </Descriptions.Item>
        </Descriptions>

        {data.project && (
          <Descriptions
            title="Project Details"
            bordered
            column={1}
            style={{ marginTop: 24 }}
          >
            <Descriptions.Item label="Project Name">{data.project.name || '-'}</Descriptions.Item>
            <Descriptions.Item label="Description">{data.project.description || '-'}</Descriptions.Item>
            <Descriptions.Item label="Status">
              <Tag color={getStatusColor(data.project.status)}>{data.project.status || '-'}</Tag>
            </Descriptions.Item>
            <Descriptions.Item label="Nature of Work">{natureOfWorkLabel}</Descriptions.Item>
            <Descriptions.Item label="Fiscal Year">{data.project.fiscalYear || '-'}</Descriptions.Item>
            <Descriptions.Item label="Start Date">
              {data.project.startingDate ? new Date(data.project.startingDate).toLocaleDateString() : '-'}
            </Descriptions.Item>
            <Descriptions.Item label="End Date">
              {data.project.endingDate ? new Date(data.project.endingDate).toLocaleDateString() : '-'}
            </Descriptions.Item>
          </Descriptions>
        )}

        {(data.group || data.groupProject) && (
          <Descriptions
            title="Group Details"
            bordered
            column={1}
            style={{ marginTop: 24 }}
          >
            <Descriptions.Item label="Group Name">
              {data.group?.name || data.groupProject?.name || '-'}
            </Descriptions.Item>
            <Descriptions.Item label="Description">
              {data.group?.description || data.groupProject?.description || '-'}
            </Descriptions.Item>
          </Descriptions>
        )}
      </Card>

      <Card title="Assignees" style={{ marginBottom: 24 }}>
        {assignees.length > 0 ? (
          <List
            dataSource={assignees}
            renderItem={(item: any) => (
              <List.Item>
                <Text>{getAssigneeLabel(item)}</Text>
                {item?.email && typeof item === 'object' && (
                  <Text type="secondary" style={{ marginLeft: 8, fontSize: 12 }}>
                    ({item.email})
                  </Text>
                )}
              </List.Item>
            )}
          />
        ) : (
          <Text type="secondary">No assignees yet</Text>
        )}
      </Card>

      <Card title="Subtasks">
        {subTasks.length > 0 ? (
          <List
            dataSource={subTasks}
            renderItem={(item: any) => (
              <List.Item>
                <Text>{item?.name || 'Untitled Subtask'}</Text>
              </List.Item>
            )}
          />
        ) : (
          <Text type="secondary">No subtasks available</Text>
        )}
      </Card>
    </div>
  );
};

export default TaskDetail;
