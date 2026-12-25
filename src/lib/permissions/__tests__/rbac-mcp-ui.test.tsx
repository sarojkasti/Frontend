import '@testing-library/jest-dom/vitest';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi, beforeAll } from 'vitest';
import { PermissionChecker } from '../permission-checker';
import SuperAdminRoute from '@/routes/SuperAdminRoute';
import Setting from '@/pages/Setting';

let mockRoleName = 'superuser';

vi.mock('@/context/SessionContext', () => ({
  useSession: () => ({
    profile: { id: 'u-1', role: { name: mockRoleName, permission: [] } },
    permissionChecker: new PermissionChecker([], mockRoleName),
    isProfilePending: false,
  }),
}));

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as any;
});

describe('PermissionChecker.isStrictSuperAdmin()', () => {
  it('returns true only for canonical superuser variants', () => {
    expect(new PermissionChecker([], 'superuser').isStrictSuperAdmin()).toBe(true);
    expect(new PermissionChecker([], 'super_user').isStrictSuperAdmin()).toBe(true);
    expect(new PermissionChecker([], 'superadmin').isStrictSuperAdmin()).toBe(true);
  });

  it.each(['administrator', 'admin', 'projectmanager', 'auditsenior', 'auditjunior', ''])(
    'returns false for role "%s"',
    (role) => {
      const checker = new PermissionChecker([{ resource: 'admin', method: 'get', path: '/x' }], role);
      expect(checker.isStrictSuperAdmin()).toBe(false);
    },
  );
});

describe('SuperAdminRoute', () => {
  it('renders protected MCP content for superuser', () => {
    mockRoleName = 'superuser';
    render(
      <MemoryRouter>
        <SuperAdminRoute component={<div>MCP Secret Console</div>} />
      </MemoryRouter>,
    );
    expect(screen.getByText('MCP Secret Console')).toBeInTheDocument();
  });

  it.each(['administrator', 'projectmanager', 'auditsenior', 'auditjunior'])(
    'renders 403 Forbidden for role "%s"',
    (role) => {
      mockRoleName = role;
      render(
        <MemoryRouter>
          <SuperAdminRoute component={<div>MCP Secret Console</div>} />
        </MemoryRouter>,
      );
      expect(screen.queryByText('MCP Secret Console')).not.toBeInTheDocument();
      expect(screen.getByText('403')).toBeInTheDocument();
    },
  );
});

describe('Setting page MCP card visibility', () => {
  it('shows MCP Server & AI Access card to superuser', () => {
    mockRoleName = 'superuser';
    render(
      <MemoryRouter>
        <Setting />
      </MemoryRouter>,
    );
    expect(screen.getByText('MCP Server & AI Access')).toBeInTheDocument();
  });

  it.each(['administrator', 'projectmanager', 'auditsenior', 'auditjunior'])(
    'hides MCP Server & AI Access card from role "%s"',
    (role) => {
      mockRoleName = role;
      render(
        <MemoryRouter>
          <Setting />
        </MemoryRouter>,
      );
      expect(screen.queryByText('MCP Server & AI Access')).not.toBeInTheDocument();
    },
  );
});
