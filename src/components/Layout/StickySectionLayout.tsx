import React from 'react';
import { CheckCircleFilled } from '@ant-design/icons';

export interface StickySectionItem {
  key: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  badge?: number | string;
  completed?: boolean;
}

interface StickySectionLayoutProps {
  sections: StickySectionItem[];
  activeKey: string;
  onChange: (key: string) => void;
  children: React.ReactNode;
  sectionTitle?: string;
  sectionDescription?: string;
  sidebarWidth?: number;
  wrapContentCard?: boolean;
  className?: string;
}

const StickySectionLayout: React.FC<StickySectionLayoutProps> = ({
  sections,
  activeKey,
  onChange,
  children,
  sectionTitle,
  sectionDescription,
  sidebarWidth = 236,
  wrapContentCard = true,
  className = ''
}) => {
  const activeSection =
    sections.find((s) => s.key === activeKey) || sections[0];
  const displayTitle = sectionTitle ?? activeSection?.label;
  const displayDescription = sectionDescription ?? activeSection?.description;

  return (
    <div
      className={`grid grid-cols-1 lg:grid-cols-[var(--sticky-sidebar-w)_minmax(0,1fr)] gap-4 items-start ${className}`}
      style={{ '--sticky-sidebar-w': `${sidebarWidth}px` } as React.CSSProperties}
    >
      {/* Sticky Left Navigation (Desktop) / Horizontal Scrollable Pills (Mobile) */}
      <nav
        className="rounded-lg border border-slate-200 bg-white p-2 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible lg:sticky lg:top-4 z-10"
        aria-label="Section navigation"
      >
        {sections.map((section) => {
          const isActive = activeSection?.key === section.key;
          return (
            <button
              key={section.key}
              type="button"
              onClick={() => onChange(section.key)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-md border-0 text-left text-sm cursor-pointer transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0c66e4] min-h-[38px] ${
                isActive
                  ? 'bg-blue-50 text-[#0c66e4] font-medium'
                  : 'bg-transparent text-slate-600 hover:bg-slate-50 hover:text-[#111827]'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                {section.icon && (
                  <span className="text-sm shrink-0 flex items-center">
                    {section.icon}
                  </span>
                )}
                <span className="truncate">{section.label}</span>
              </span>

              {section.badge !== undefined && section.badge !== null ? (
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded shrink-0 ${
                    isActive
                      ? 'bg-blue-100 text-[#0c66e4]'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {section.badge}
                </span>
              ) : section.completed ? (
                <CheckCircleFilled
                  className={`text-xs shrink-0 ${
                    isActive ? 'text-[#0c66e4]' : 'text-emerald-600'
                  }`}
                />
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Main Content Area */}
      <div className="min-w-0">
        {wrapContentCard ? (
          <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
            {(displayTitle || displayDescription) && (
              <div className="px-5 py-4 border-b border-slate-100">
                {displayTitle && (
                  <h2 className="text-base font-semibold text-[#111827] m-0">
                    {displayTitle}
                  </h2>
                )}
                {displayDescription && (
                  <p className="text-xs text-slate-500 m-0 mt-0.5">
                    {displayDescription}
                  </p>
                )}
              </div>
            )}
            <div className="p-4 sm:p-5">{children}</div>
          </div>
        ) : (
          children
        )}
      </div>
    </div>
  );
};

export default StickySectionLayout;
