import { useState } from 'react';
import {
  Avatar,
  Button,
  Descriptions,
  Empty,
  Progress,
  Spin,
  Tooltip
} from 'antd';
import {
  ArrowLeftOutlined,
  BarChartOutlined,
  BookOutlined,
  EditOutlined,
  FileTextOutlined,
  HistoryOutlined,
  MailOutlined,
  PhoneOutlined,
  SafetyCertificateOutlined,
  UserOutlined
} from '@ant-design/icons';
import { useNavigate, useParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { useUserDetails } from '@/hooks/user/useUserDetails';
import { useSession } from '@/context/SessionContext';
import UserActivityStatus from '@/components/UserActivityStatus';
import StickySectionLayout, {
  StickySectionItem
} from '@/components/Layout/StickySectionLayout';
import UserPermissionOverridePanel from '@/components/user/UserPermissionOverridePanel';
import UserSummaryReportPanel from '@/components/user/UserSummaryReportPanel';

const UserDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { profile: currentProfile, permissionChecker } = useSession();
  const { data: user, isLoading } = useUserDetails(id);

  const canViewReports =
    permissionChecker.isSuperAdmin() ||
    permissionChecker.hasRole('projectmanager', 'manager') ||
    currentProfile?.id === id;

  const canManageOverrides =
    permissionChecker.isSuperAdmin() ||
    permissionChecker.hasResourceAccess('permission', 'put') ||
    permissionChecker.hasAttribute('roles-permissions', 'canManageUserOverrides');

  const [activeSection, setActiveSection] = useState<string>('');
  const effectiveActiveSection =
    activeSection || (canViewReports ? 'summary' : 'profile');

  const getInitials = (name?: string) => {
    if (!name) return 'U';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spin size="large" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-12 text-center">
        <Empty description="User profile not found" />
        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate('/users')}
          className="mt-4"
        >
          Back to Users
        </Button>
      </div>
    );
  }

  const lastActiveTime = user.lastActiveAt
    ? new Date(user.lastActiveAt).getTime()
    : null;

  const completenessItems = [
    { label: 'Personal', done: !!user.profile },
    { label: 'Bank', done: !!user.bank_detail?.length },
    { label: 'Education', done: !!user.education_detail?.length },
    { label: 'Training', done: !!user.trainning_detail?.length },
    { label: 'Contract', done: !!user.contract_detail?.length },
    { label: 'Documents', done: !!user.document?.length }
  ];
  const completedCount = completenessItems.filter((i) => i.done).length;
  const completenessPct = Math.round(
    (completedCount / completenessItems.length) * 100
  );

  const profileData = user.profile || {};

  const sections: StickySectionItem[] = [
    ...(canViewReports && id
      ? [
          {
            key: 'summary',
            label: 'Summary & Reports',
            description: 'Projects, tasks, worklogs, attendance, and leave metrics.',
            icon: <BarChartOutlined />
          }
        ]
      : []),
    {
      key: 'profile',
      label: 'Profile & HR',
      description: 'Personal information, addresses, emergency contact, and bank accounts.',
      icon: <UserOutlined />,
      completed: !!user.profile && !!user.bank_detail?.length
    },
    {
      key: 'education',
      label: 'Education & Training',
      description: 'Academic qualifications, certifications, and workshops.',
      icon: <BookOutlined />,
      completed: !!user.education_detail?.length || !!user.trainning_detail?.length
    },
    {
      key: 'documents',
      label: 'Contracts & Docs',
      description: 'Employment contracts and uploaded identity documents.',
      icon: <FileTextOutlined />,
      completed: !!user.contract_detail?.length && !!user.document?.length
    },
    ...(canManageOverrides && id
      ? [
          {
            key: 'permissions',
            label: 'Permissions & Overrides',
            description: 'Custom grants, revocations, time-bound overrides, and change log.',
            icon: <SafetyCertificateOutlined />
          }
        ]
      : [])
  ];

  const renderContent = () => {
    switch (effectiveActiveSection) {
      case 'summary':
        return id ? <UserSummaryReportPanel userId={id} /> : null;
      case 'profile':
        return (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
                  Personal Details
                </h3>
              </div>
              <div className="p-4">
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="Full Name">
                    {user.name || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Email">
                    {user.email || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Phone">
                    {user.phoneNumber || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Department">
                    {profileData.department?.name || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Joined Date">
                    {user.joinedDate
                      ? dayjs(user.joinedDate).format('MMM D, YYYY')
                      : '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Gender">
                    {profileData.gender || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Date of Birth">
                    {profileData.dob
                      ? dayjs(profileData.dob).format('MMM D, YYYY')
                      : '—'}
                  </Descriptions.Item>
                </Descriptions>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
                  Addresses &amp; Emergency
                </h3>
              </div>
              <div className="p-4">
                <Descriptions column={1} size="small">
                  <Descriptions.Item label="Current Address">
                    {profileData.temporaryAddress || profileData.currentAddress || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Permanent Address">
                    {profileData.permanentAddress || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Citizenship / ID">
                    {profileData.citizenshipNo || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="PAN No">
                    {profileData.panNo || '—'}
                  </Descriptions.Item>
                  <Descriptions.Item label="Emergency Contact">
                    {profileData.emergencyContactName
                      ? `${profileData.emergencyContactName} (${profileData.emergencyContactNumber || '—'})`
                      : '—'}
                  </Descriptions.Item>
                </Descriptions>
              </div>
            </section>

            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden xl:col-span-2">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
                  Bank Accounts ({user.bank_detail?.length || 0})
                </h3>
              </div>
              {!user.bank_detail?.length ? (
                <div className="p-6">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No bank details added"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">
                  {user.bank_detail.map((detail: any, idx: number) => (
                    <div
                      key={detail.id || idx}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="text-sm font-medium text-[#111827] mb-2">
                        {detail.bankName || 'Bank Account'}
                      </div>
                      <Descriptions column={1} size="small">
                        <Descriptions.Item label="Account Name">
                          {detail.accountName || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Account No">
                          {detail.accountNo || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Branch">
                          {detail.bankBranch || '—'}
                        </Descriptions.Item>
                      </Descriptions>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      case 'education':
        return (
          <div className="flex flex-col gap-4">
            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
                  Education ({user.education_detail?.length || 0})
                </h3>
              </div>
              {!user.education_detail?.length ? (
                <div className="p-6">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No educational details added"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">
                  {user.education_detail.map((d: any, idx: number) => (
                    <div
                      key={d.id || idx}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <div className="text-sm font-medium text-[#111827] mb-2">
                        {d.faculty || 'Education'}
                      </div>
                      <Descriptions column={1} size="small">
                        <Descriptions.Item label="Institution">
                          {d.universityCollege || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Passed Year">
                          {d.yearOfPassing || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Issue Place">
                          {d.placeOfIssue || '—'}
                        </Descriptions.Item>
                      </Descriptions>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200">
                <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0">
                  Training &amp; Certificates ({user.trainning_detail?.length || 0})
                </h3>
              </div>
              {!user.trainning_detail?.length ? (
                <div className="p-6">
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description="No training records added"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4">
                  {user.trainning_detail.map((t: any, idx: number) => (
                    <div
                      key={t.id || idx}
                      className="rounded-lg border border-slate-200 p-3.5"
                    >
                      <Descriptions column={1} size="small">
                        <Descriptions.Item label="Topic">
                          {t.topic || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Institution">
                          {t.institution || '—'}
                        </Descriptions.Item>
                        <Descriptions.Item label="Duration">
                          {t.duration || '—'}
                        </Descriptions.Item>
                      </Descriptions>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        );
      case 'documents':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0 mb-3">
                Contracts ({user.contract_detail?.length || 0})
              </h3>
              {!user.contract_detail?.length ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No contracts uploaded"
                />
              ) : (
                <div className="text-sm text-slate-700">
                  {user.contract_detail.length} contract record(s) on file.
                </div>
              )}
            </section>
            <section className="rounded-lg border border-slate-200 bg-white p-4">
              <h3 className="text-xs font-semibold text-[#111827] uppercase tracking-wide m-0 mb-3">
                Documents ({user.document?.length || 0})
              </h3>
              {!user.document?.length ? (
                <Empty
                  image={Empty.PRESENTED_IMAGE_SIMPLE}
                  description="No documents uploaded"
                />
              ) : (
                <div className="text-sm text-slate-700">
                  {user.document.length} document(s) uploaded.
                </div>
              )}
            </section>
          </div>
        );
      case 'permissions':
        return id ? <UserPermissionOverridePanel userId={id} /> : null;
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Compact Minimal Profile Hero Card (No Breadcrumb) */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3 sm:gap-4 min-w-0">
            <Button
              type="text"
              icon={<ArrowLeftOutlined />}
              onClick={() => navigate('/users')}
              aria-label="Back to users"
              className="shrink-0 text-slate-500 hover:text-[#111827] -ml-1"
            />
            <Avatar
              size={56}
              src={user.avatar}
              style={{
                backgroundColor: user.avatar ? 'transparent' : '#0c66e4',
                fontSize: 20,
                fontWeight: 600,
                flexShrink: 0
              }}
            >
              {!user.avatar && getInitials(user.name)}
            </Avatar>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg sm:text-xl font-semibold text-[#111827] m-0 truncate">
                  {user.name}
                </h1>
                <UserActivityStatus
                  userId={id || ''}
                  lastActiveTime={lastActiveTime}
                  size="small"
                  showAvatar={false}
                />
              </div>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 mt-0.5 text-xs text-slate-500">
                <span className="font-medium text-slate-700 capitalize">
                  {user.role?.displayName || user.role?.name || 'User'}
                </span>
                {profileData.department?.name && (
                  <span>· {profileData.department.name}</span>
                )}
                <span
                  className={
                    user.status === 'active'
                      ? 'text-emerald-700 font-medium capitalize'
                      : 'text-rose-700 font-medium capitalize'
                  }
                >
                  · {user.status}
                </span>
                {user.joinedDate && (
                  <span>· Joined {dayjs(user.joinedDate).format('MMM D, YYYY')}</span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5 truncate max-w-full">
                  <MailOutlined className="text-slate-400 shrink-0" />
                  <span className="truncate">{user.email}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <PhoneOutlined className="text-slate-400 shrink-0" />
                  {user.phoneNumber || 'No phone'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0">
            <div className="flex items-center gap-2">
              <Button
                icon={<HistoryOutlined />}
                onClick={() => navigate(`/user/${id}/history`)}
                className="flex-1 sm:flex-initial"
              >
                History
              </Button>
              <Button
                type="primary"
                icon={<EditOutlined />}
                onClick={() => navigate(`/user/${id}/edit`)}
                className="flex-1 sm:flex-initial"
              >
                Edit Profile
              </Button>
            </div>

            <Tooltip
              title={completenessItems
                .map((i) => `${i.done ? '✓' : '○'} ${i.label}`)
                .join('  ')}
            >
              <span className="flex items-center gap-2 w-full sm:w-48">
                <Progress
                  percent={completenessPct}
                  showInfo={false}
                  strokeColor="#0c66e4"
                  size={['100%', 5]}
                  className="m-0 flex-1"
                />
                <span className="text-[11px] text-slate-500 whitespace-nowrap">
                  {completenessPct}% complete
                </span>
              </span>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* Sticky Section Submenu + Content */}
      <StickySectionLayout
        sections={sections}
        activeKey={effectiveActiveSection}
        onChange={setActiveSection}
      >
        {renderContent()}
      </StickySectionLayout>
    </div>
  );
};

export default UserDetails;
