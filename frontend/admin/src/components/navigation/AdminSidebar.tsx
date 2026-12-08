
import { useState } from 'react';

import type { AdminPage, AdminProfile } from '../../types/admin';
import { canAccessPage } from '../../app/adminAccess';
import SidebarMenuGroup from './SidebarMenuGroup';

interface AdminSidebarProps {
  account: AdminProfile;
  activePage: AdminPage;
  isOpen: boolean;
  onNavigate: (page: AdminPage, section?: string) => void;
}

export default function AdminSidebar({
  account,
  activePage,
  isOpen,
  onNavigate
}: AdminSidebarProps) {
  const isRoot = account.role === 'ROOT_SUPER_ADMIN';

  const canViewAccounts = canAccessPage(account, 'accounts');
  const canViewRunners = canAccessPage(account, 'runner-applications');
  const canViewLicenseCatalog = canAccessPage(account, 'driving-license-catalog');
  const canViewCustomDeliveries = canAccessPage(account, 'custom-deliveries');
  const canReviewCreditTopUps = canAccessPage(account, 'credit-top-ups');
  const canViewPlatformFee = canAccessPage(account, 'platform-fee');
  const canViewFinance = canAccessPage(account, 'finance');

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    users: activePage === 'accounts',
    runners: activePage === 'runner-applications'
  });

  function toggleGroup(group: string) {
    setExpanded((current) => ({
      ...current,
      [group]: !current[group]
    }));
  }

  function navigate(page: AdminPage, section?: string) {
    onNavigate(page, section);
  }

  const menuItemStyle = {
    width: '100%',
    flex: 'initial',
    whiteSpace: 'normal' as const
  };

  return (
    <aside
      id="admin-sidebar"
      className={[
        'admin-sidebar',
        isOpen ? 'admin-sidebar--open' : ''
      ].join(' ')}
      aria-label="Menu utama"
      aria-hidden={!isOpen}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        bottom: 0,
        zIndex: 20,
        display: 'flex',
        width: '250px',
        maxWidth: '85vw',
        flexDirection: 'column',
        overflowY: 'auto',
        transform: isOpen ? 'translateX(0)' : 'translateX(-100%)',
        visibility: isOpen ? 'visible' : 'hidden',
        transition: 'transform 0.2s ease, visibility 0.2s ease'
      }}
    >
      <div className="admin-sidebar__brand">
        <div className="admin-sidebar__logo">SR</div>
        <div>
          <strong>SUPER RUNNER</strong>
          <span>ADMINISTRATION</span>
        </div>
      </div>

      <div className="admin-sidebar__section-label">MENU UTAMA</div>

      <nav
        className="admin-sidebar__nav"
        aria-label="Navigasi utama"
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr)',
          gap: '5px',
          overflow: 'visible',
          paddingBottom: 0
        }}
      >
        <button
          type="button"
          className={[
            'admin-sidebar__item',
            activePage === 'dashboard' ? 'admin-sidebar__item--active' : ''
          ].join(' ')}
          aria-current={activePage === 'dashboard' ? 'page' : undefined}
          onClick={() => navigate('dashboard')}
          style={menuItemStyle}
        >
          <span>Dashboard</span>
        </button>

        {canViewAccounts && (
          <SidebarMenuGroup
            title="Pengurusan Pengguna"
            expanded={Boolean(expanded.users)}
            active={activePage === 'accounts'}
            onToggle={() => toggleGroup('users')}
          >
            <button
              type="button"
              className="admin-sidebar__child"
              aria-current={activePage === 'accounts' ? 'page' : undefined}
              onClick={() => navigate('accounts', 'accounts')}
            >
              Senarai Akaun
            </button>

            {isRoot && (
              <button
                type="button"
                className="admin-sidebar__child"
                onClick={() => navigate('accounts', 'super-admin')}
              >
                Pengurusan Super Admin
              </button>
            )}
          </SidebarMenuGroup>
        )}

        {canViewRunners && (
          <SidebarMenuGroup
            title="Pengurusan Runner"
            expanded={Boolean(expanded.runners)}
            active={activePage === 'runner-applications'}
            onToggle={() => toggleGroup('runners')}
          >
            <button
              type="button"
              className="admin-sidebar__child"
              onClick={() => navigate('runner-applications', 'applications')}
            >
              Permohonan Runner
            </button>

            <button
              type="button"
              className="admin-sidebar__child"
              onClick={() => navigate('runner-applications', 'directory')}
            >
              Direktori Runner
            </button>
          </SidebarMenuGroup>
        )}

        {canAccessPage(account, 'identity-verifications') && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'identity-verifications'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'identity-verifications' ? 'page' : undefined}
            onClick={() => navigate('identity-verifications')}
            style={menuItemStyle}
          >
            <span>Pengesahan Identiti</span>
          </button>
        )}

        {canViewLicenseCatalog && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'driving-license-catalog'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'driving-license-catalog' ? 'page' : undefined}
            onClick={() => navigate('driving-license-catalog')}
            style={menuItemStyle}
          >
            <span>Katalog Lesen Memandu</span>
          </button>
        )}

        {canViewCustomDeliveries && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'custom-deliveries'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'custom-deliveries' ? 'page' : undefined}
            onClick={() => navigate('custom-deliveries')}
            style={menuItemStyle}
          >
            <span>Custom Delivery</span>
          </button>
        )}

        {canReviewCreditTopUps && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'credit-top-ups'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'credit-top-ups' ? 'page' : undefined}
            onClick={() => navigate('credit-top-ups')}
            style={menuItemStyle}
          >
            <span>Top Up Credit</span>
          </button>
        )}

        {canViewPlatformFee && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'platform-fee'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'platform-fee' ? 'page' : undefined}
            onClick={() => navigate('platform-fee')}
            style={menuItemStyle}
          >
            <span>Platform Fee</span>
          </button>
        )}

        {canViewFinance && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'finance'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'finance' ? 'page' : undefined}
            onClick={() => navigate('finance')}
            style={menuItemStyle}
          >
            <span>Finance</span>
          </button>
        )}

        {canAccessPage(account, 'audit-logs') && (
          <button
            type="button"
            className={[
              'admin-sidebar__item',
              activePage === 'audit-logs'
                ? 'admin-sidebar__item--active'
                : ''
            ].join(' ')}
            aria-current={activePage === 'audit-logs' ? 'page' : undefined}
            onClick={() => navigate('audit-logs')}
            style={menuItemStyle}
          >
            <span>Log Audit</span>
          </button>
        )}
      </nav>

      <div className="admin-sidebar__footer">
        <span>SUPER RUNNER</span>
        <small>Admin Web v0.4.7</small>
      </div>
    </aside>
  );
}
