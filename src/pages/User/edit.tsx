import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Breadcrumb, Button, Spin } from 'antd';
import {
  ArrowLeftOutlined,
  BankOutlined,
  BookOutlined,
  CheckCircleFilled,
  FileTextOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  UserOutlined
} from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useUserDetails } from '@/hooks/user/useUserDetails';
import { useSession } from '@/context/SessionContext';
import PersonalDetailForm from '@/components/user/PersonalDetailForm';
import BankDetailForm from '@/components/user/BankDetailForm';
import EducationDetailForm from '@/components/user/EducationDetailForm';
import TrainningDetailForm from '@/components/user/TrainningDetailForm';
import UserDocumentForm from '@/components/user/UserDocumentForm';
import ContractDetailForm from '@/components/user/ContractDetailForm';
import UserForm from '@/components/user/UserForm';

interface SectionDef {
  key: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  completed?: boolean;
}

const UserEdit = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { permissionChecker } = useSession();
  const canEditAccount = permissionChecker.isSuperAdmin();

  const { data: user, isLoading } = useUserDetails(id);
  const [activeSection, setActiveSection] = useState<string>('');
  const effectiveActiveSection =
    activeSection || (canEditAccount ? 'account' : 'profile');

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Spin size="large" />
      </div>
    );
  }

  const sections: SectionDef[] = [
    ...(canEditAccount
      ? [
          {
            key: 'account',
            label: 'Account & Role',
            description: 'Name, email, role, hourly rate, joined date, and status.',
            icon: <SettingOutlined />,
            completed: true
          }
        ]
      : []),
    {
      key: 'profile',
      label: 'Personal Profile',
      description: 'Personal information, addresses, and emergency contact.',
      icon: <UserOutlined />,
      completed: !!user?.profile
    },
    {
      key: 'bank',
      label: 'Bank Details',
      description: 'Salary and reimbursement bank account information.',
      icon: <BankOutlined />,
      completed: !!user?.bank_detail?.length
    },
    {
      key: 'education',
      label: 'Education',
      description: 'Academic qualifications and degrees.',
      icon: <BookOutlined />,
      completed: !!user?.education_detail?.length
    },
    {
      key: 'training',
      label: 'Training & Certificates',
      description: 'Professional workshops, courses, and certifications.',
      icon: <SafetyCertificateOutlined />,
      completed: !!user?.trainning_detail?.length
    },
    {
      key: 'documents',
      label: 'Documents',
      description: 'Citizenship, PAN, resume, and personal IDs.',
      icon: <FileTextOutlined />,
      completed: !!user?.document?.length
    },
    {
      key: 'contracts',
      label: 'Contracts',
      description: 'Employment agreements and renewal dates.',
      icon: <FileTextOutlined />,
      completed: !!user?.contract_detail?.length
    }
  ];

  const currentSection =
    sections.find((s) => s.key === effectiveActiveSection) || sections[0];

  const renderSectionForm = () => {
    switch (currentSection.key) {
      case 'account':
        return (
          <UserForm
            initialValues={user}
            handleCancel={() => {
              queryClient.invalidateQueries({ queryKey: ['users', id] });
              navigate(`/user/${id}`);
            }}
          />
        );
      case 'profile':
        return (
          <PersonalDetailForm
            initialValues={user?.profile}
            userData={user}
          />
        );
      case 'bank':
        return <BankDetailForm initialValues={user?.bank_detail} />;
      case 'education':
        return <EducationDetailForm initialValues={user?.education_detail} />;
      case 'training':
        return <TrainningDetailForm initialValues={user?.trainning_detail} />;
      case 'documents':
        return <UserDocumentForm initialValues={user?.document} />;
      case 'contracts':
        return (
          <ContractDetailForm initialValues={user?.contract_detail?.[0]} />
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-4 pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <Breadcrumb
            items={[
              { title: <Link to="/users">Users</Link> },
              { title: <Link to={`/user/${id}`}>{user?.name || 'User'}</Link> },
              { title: 'Edit' }
            ]}
          />
          <h1 className="text-xl font-semibold text-[#111827] m-0 mt-1">
            Edit {user?.name || 'User'}
          </h1>
        </div>

        <Button
          icon={<ArrowLeftOutlined />}
          onClick={() => navigate(`/user/${id}`)}
        >
          Back to Profile
        </Button>
      </div>

      {/* 2-Column Settings-Style Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-4 items-start">
        <nav
          className="rounded-lg border border-slate-200 bg-white p-2 flex lg:flex-col gap-1 overflow-x-auto"
          aria-label="Edit user sections"
        >
          {sections.map((section) => {
            const isActive = currentSection.key === section.key;
            return (
              <button
                key={section.key}
                type="button"
                onClick={() => setActiveSection(section.key)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-md border-0 text-left text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4] ${
                  isActive
                    ? 'bg-blue-50 text-[#0c66e4] font-medium'
                    : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#111827]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="text-sm shrink-0">{section.icon}</span>
                  <span className="truncate">{section.label}</span>
                </span>
                {section.completed && (
                  <CheckCircleFilled
                    className={`text-xs shrink-0 ${
                      isActive ? 'text-[#0c66e4]' : 'text-emerald-600'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </nav>

        <div className="rounded-lg border border-slate-200 bg-white overflow-hidden min-w-0">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-base font-semibold text-[#111827] m-0">
              {currentSection.label}
            </h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              {currentSection.description}
            </p>
          </div>
          <div className="p-5">{renderSectionForm()}</div>
        </div>
      </div>
    </div>
  );
};

export default UserEdit;
