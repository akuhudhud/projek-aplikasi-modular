
import { useEffect, useState } from 'react';

import AdminLayout from './AdminLayout';
import DashboardPage from '../features/dashboard/DashboardPage';
import LoginPage from '../features/auth/LoginPage';
import AccountsPage from '../features/accounts/AccountsPage';
import RunnerApplicationsPage from '../features/runner-applications/RunnerApplicationsPage';
import AuditLogsPage from '../features/audit-logs/AuditLogsPage';
import IdentityVerificationsPage from '../features/verification/IdentityVerificationsPage';
import DrivingLicenseCatalogPage from '../features/driving-license-catalog/DrivingLicenseCatalogPage';
import CustomDeliveriesPage from '../features/custom-deliveries/CustomDeliveriesPage';
import CreditTopUpsPage from '../features/credit-top-ups/CreditTopUpsPage';
import PlatformFeePage from '../features/platform-fee/PlatformFeePage';
import AdminFinancePage from '../features/finance/AdminFinancePage';

import {
  clearSession,
  getApiError,
  getCurrentAdmin,
  hasSession,
  isUnauthorizedError,
  login,
  logout
} from '../services/adminApi';

import { SESSION_EXPIRED_EVENT } from '../services/adminApiClient';

import {
  canAccessPage,
  canManagePlatformFee,
  getDefaultAdminPage,
  isAdminAccount
} from './adminAccess';

import type { AdminPage, AdminProfile } from '../types/admin';

const ADMIN_PAGES: AdminPage[] = [
  'dashboard',
  'accounts',
  'runner-applications',
  'identity-verifications',
  'audit-logs',
  'driving-license-catalog',
  'custom-deliveries',
  'credit-top-ups',
  'platform-fee',
  'finance'
];

const NOTIFICATION_QUERY_PARAM = 'admin_notification_page';

function getNotificationPageFromUrl(): AdminPage | null {
  const params = new URLSearchParams(window.location.search);
  const requestedPage = params.get(NOTIFICATION_QUERY_PARAM);

  if (
    typeof requestedPage !== 'string' ||
    !ADMIN_PAGES.includes(requestedPage as AdminPage)
  ) {
    return null;
  }

  return requestedPage as AdminPage;
}

function clearNotificationPageFromUrl(): void {
  const url = new URL(window.location.href);

  if (!url.searchParams.has(NOTIFICATION_QUERY_PARAM)) return;

  url.searchParams.delete(NOTIFICATION_QUERY_PARAM);

  window.history.replaceState(
    window.history.state,
    '',
    `${url.pathname}${url.search}${url.hash}`
  );
}

export default function AdminApp() {
  const [account, setAccount] = useState<AdminProfile | null>(null);
  const [activePage, setActivePage] = useState<AdminPage>('dashboard');
  const [checkingSession, setCheckingSession] = useState(true);
  const [loggingIn, setLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  useEffect(() => {
    function handleSessionExpired() {
      setAccount(null);
      setActivePage('dashboard');
      setLoginError('Sesi telah tamat. Sila log masuk semula.');
      setLoggingIn(false);
      setCheckingSession(false);
    }

    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);

    return () => {
      window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    };
  }, []);

  useEffect(() => {
    function handleNotificationNavigation(event: Event) {
      if (!account) return;

      const requestedPage = (event as CustomEvent<unknown>).detail;

      if (
        typeof requestedPage !== 'string' ||
        !ADMIN_PAGES.includes(requestedPage as AdminPage)
      ) return;

      const page = requestedPage as AdminPage;

      if (canAccessPage(account, page)) setActivePage(page);
    }

    window.addEventListener(
      'admin:notification-navigate',
      handleNotificationNavigation
    );

    return () => {
      window.removeEventListener(
        'admin:notification-navigate',
        handleNotificationNavigation
      );
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;

    const requestedPage = getNotificationPageFromUrl();

    if (requestedPage && canAccessPage(account, requestedPage)) {
      setActivePage(requestedPage);
    }

    clearNotificationPageFromUrl();
  }, [account]);

  useEffect(() => {
    let mounted = true;

    async function checkSession() {
      if (!hasSession()) {
        setCheckingSession(false);
        return;
      }

      try {
        const current = await getCurrentAdmin();

        if (!isAdminAccount(current)) {
          clearSession();

          if (mounted) {
            setLoginError('Akaun ini tidak mempunyai akses pentadbir.');
          }

          return;
        }

        if (mounted) {
          setAccount(current);
          setActivePage(getDefaultAdminPage(current));
        }
      } catch (error) {
        if (isUnauthorizedError(error)) {
          clearSession();

          if (mounted) {
            setLoginError('Sesi telah tamat. Sila log masuk semula.');
          }
        } else if (mounted) {
          setLoginError(getApiError(error));
        }
      } finally {
        if (mounted) setCheckingSession(false);
      }
    }

    void checkSession();

    return () => {
      mounted = false;
    };
  }, []);

  async function handleLogin(identifier: string, password: string) {
    setLoggingIn(true);
    setLoginError('');

    try {
      const current = await login(identifier, password);

      if (!isAdminAccount(current)) {
        clearSession();
        throw new Error('Akaun ini bukan akaun pentadbir.');
      }

      setAccount(current);
      setActivePage(getDefaultAdminPage(current));
    } catch (error) {
      setLoginError(getApiError(error));
    } finally {
      setLoggingIn(false);
    }
  }

  async function handleLogout() {
    try {
      await logout();
    } finally {
      setAccount(null);
      setActivePage('dashboard');
    }
  }

  function handleNavigate(page: AdminPage) {
    if (!account || !canAccessPage(account, page)) return;

    setActivePage(page);
  }

  if (checkingSession) {
    return <div className="admin-state">Memeriksa sesi pentadbir...</div>;
  }

  if (!account) {
    return (
      <LoginPage
        onLogin={handleLogin}
        error={loginError}
        loading={loggingIn}
      />
    );
  }

  const authenticatedAccount = account;

  const safePage = canAccessPage(authenticatedAccount, activePage)
    ? activePage
    : getDefaultAdminPage(authenticatedAccount);

  function renderPage() {
    switch (safePage) {
      case 'dashboard':
        return <DashboardPage />;

      case 'accounts':
        return <AccountsPage account={authenticatedAccount} />;

      case 'runner-applications':
        return <RunnerApplicationsPage account={authenticatedAccount} />;

      case 'identity-verifications':
        return <IdentityVerificationsPage account={authenticatedAccount} />;

      case 'audit-logs':
        return <AuditLogsPage />;

      case 'driving-license-catalog':
        return <DrivingLicenseCatalogPage account={authenticatedAccount} />;

      case 'custom-deliveries':
        return <CustomDeliveriesPage />;

      case 'credit-top-ups':
        return <CreditTopUpsPage />;

      case 'platform-fee':
        return (
          <PlatformFeePage
            canManage={canManagePlatformFee(authenticatedAccount)}
          />
        );

      case 'finance':
        return (
          <AdminFinancePage
            canViewTransactions={authenticatedAccount.permissions.includes(
              'credit.transactions.view'
            )}
          />
        );

      default:
        return <DashboardPage />;
    }
  }

  return (
    <AdminLayout
      account={authenticatedAccount}
      activePage={safePage}
      onNavigate={handleNavigate}
      onLogout={() => void handleLogout()}
    >
      {renderPage()}
    </AdminLayout>
  );
}
