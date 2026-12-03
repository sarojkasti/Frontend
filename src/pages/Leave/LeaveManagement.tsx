import React from 'react';
import LeaveManagementDashboard from './LeaveManagementDashboard';
import MyLeaveRequestsPage from './MyLeaveRequestsPage';

interface LeaveManagementProps {
  userId?: string;
}

const LeaveManagement: React.FC<LeaveManagementProps> = ({ userId }) => {
  // If viewing a specific user's leaves (e.g. from /profile/:id/leave-detail)
  if (userId) {
    return <MyLeaveRequestsPage userId={userId} />;
  }

  // Otherwise render the full Leave Management Dashboard
  return <LeaveManagementDashboard />;
};

export default LeaveManagement;
export { LeaveManagementDashboard, MyLeaveRequestsPage };
