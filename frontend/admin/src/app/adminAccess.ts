
import type { AdminPage, AdminProfile } from '../types/admin';

const PAGE_PERMISSIONS: Partial<Record<AdminPage, string>> = {
  accounts: 'accounts.view',
  'runner-applications': 'runner_applications.view',
  'identity-verifications': 'identity_verifications.review',
  'audit-logs': 'audit_logs.view',
  'custom-deliveries': 'custom_deliveries.view',
  'credit-top-ups': 'credit.topups.review',
  'platform-fee': 'platform_fee.view',
  finance: 'credit.view'
};

const DRIVING_LICENSE_PERMISSIONS = [
  'driving_license_types.manage',
  'driving_license_catalog.manage'
];

export function isAdminAccount(account: AdminProfile): boolean {
  return (
    account.role === 'ROOT_SUPER_ADMIN' ||
    account.role === 'SUPER_ADMIN'
  );
}

export function canAccessPage(
  account: AdminProfile,
  page: AdminPage
): boolean {
  if (!isAdminAccount(account)) return false;

  if (account.role === 'ROOT_SUPER_ADMIN') return true;

  if (page === 'dashboard') return true;

  if (page === 'driving-license-catalog') {
    return DRIVING_LICENSE_PERMISSIONS.some((permission) =>
      account.permissions.includes(permission)
    );
  }

  const requiredPermission = PAGE_PERMISSIONS[page];

  return Boolean(
    requiredPermission &&
    account.permissions.includes(requiredPermission)
  );
}

export function canManagePlatformFee(
  account: AdminProfile
): boolean {
  if (!isAdminAccount(account)) return false;

  return (
    account.role === 'ROOT_SUPER_ADMIN' ||
    account.permissions.includes('platform_fee.manage')
  );
}

export function getAccessiblePages(
  account: AdminProfile
): AdminPage[] {
  const pages: AdminPage[] = [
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

  return pages.filter((page) => canAccessPage(account, page));
}

export function getDefaultAdminPage(
  account: AdminProfile
): AdminPage {
  return getAccessiblePages(account)[0] ?? 'dashboard';
}
