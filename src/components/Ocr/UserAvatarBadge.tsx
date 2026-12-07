import React from 'react';
import { OcrUserSummary } from '@/types/ocr';

const backendURI = import.meta.env.VITE_BACKEND_URI || 'http://localhost:7777';

interface UserAvatarBadgeProps {
  user?: OcrUserSummary | null;
  fallbackText?: string;
  showName?: boolean;
  size?: 'xs' | 'sm';
  prefix?: string;
}

export const UserAvatarBadge: React.FC<UserAvatarBadgeProps> = ({
  user,
  fallbackText = '?',
  showName = true,
  size = 'sm',
  prefix
}) => {
  if (!user && !fallbackText) return null;

  const displayName = user?.name || fallbackText;
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';

  const avatarUrl = user?.avatar
    ? user.avatar.startsWith('http')
      ? user.avatar
      : `${backendURI}${user.avatar.startsWith('/') ? '' : '/'}${user.avatar}`
    : null;

  const dim = size === 'xs' ? 'h-5 w-5 text-[9px]' : 'h-6 w-6 text-[10px]';

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={prefix ? `${prefix}: ${displayName}` : displayName}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={displayName}
          className={`${dim} rounded-full object-cover ring-1 ring-slate-200 shrink-0`}
        />
      ) : (
        <span
          className={`${dim} inline-flex items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-700 ring-1 ring-blue-200 shrink-0`}
        >
          {initials}
        </span>
      )}
      {showName && (
        <span className="truncate max-w-[120px] text-xs font-medium text-slate-700">
          {prefix ? `${prefix} ${displayName}` : displayName}
        </span>
      )}
    </span>
  );
};
