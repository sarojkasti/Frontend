import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, Spin } from 'antd';
import {
  ArrowLeftOutlined,
  BankOutlined,
  BookOutlined,
  FileTextOutlined,
  SafetyCertificateOutlined,
  SettingOutlined,
  UserOutlined
} from '@ant-design/icons';
import { useQueryClient } from '@tanstack/react-query';
import { useUserDetails } from '@/hooks/user/useUserDetails';
import { useSession } from '@/context/SessionContext';
import StickySectionLayout, {
  StickySectionItem
} from '@/components/Layout/StickySectionLayout';
import PersonalDetailForm from '@/components/user/PersonalDetailForm';
import BankDetailForm from '@/components/user/BankDetailForm';
import EducationDetailForm from '@/components/user/EducationDetailForm';
import TrainningDetailForm from '@/components/user/TrainningDetailForm';
import UserDocumentForm from '@/components/user/UserDocumentForm';
import ContractDetailForm from '@/components/user/ContractDetailForm';
import UserForm from '@/components/user/UserForm';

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

  const sections: StickySectionItem[] = [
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

  const renderSectionForm = () => {
    switch (effectiveActiveSection) {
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
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            type="text"
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate(`/user/${id}`)}
            aria-label="Back to profile"
            className="shrink-0 text-slate-500 hover:text-[#111827] -ml-1"
          />
          <h1 className="text-lg sm:text-xl font-semibold text-[#111827] m-0 truncate">
            Edit {user?.name || 'User'}
          </h1>
        </div>
      </div>

      <StickySectionLayout
        sections={sections}
        activeKey={effectiveActiveSection}
        onChange={setActiveSection}
      >
        {renderSectionForm()}
      </StickySectionLayout>
    </div>
  );
};

export default UserEdit;
