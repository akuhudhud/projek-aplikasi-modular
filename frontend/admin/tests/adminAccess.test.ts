
import { describe, expect, it } from 'vitest';

import {
  canAccessPage,
  getAccessiblePages,
  getDefaultAdminPage
} from '../src/app/adminAccess';

import type { AdminProfile } from '../src/types/admin';

function createAdmin(
  role: string,
  permissions: string[] = []
): AdminProfile {
  return {
    id: 'admin-test',
    profile_name: 'Admin Test',
    verified_name: null,
    phone: null,
    email: 'admin@example.com',
    profile_picture: null,
    role,
    status: 'ACTIVE',
    permissions
  };
}

describe('Admin permission access', () => {
  it('memberikan akses halaman dalam skop kepada Root Super Admin', () => {
    const root = createAdmin('ROOT_SUPER_ADMIN');

    expect(getAccessiblePages(root)).toEqual([
      'dashboard',
      'accounts',
      'runner-applications',
      'identity-verifications',
      'audit-logs',
      'driving-license-catalog',
      'marketplace-requests',
      'marketplace-tasks',
      'custom-deliveries'
    ]);
  });

  it('menggunakan permission untuk akses halaman Super Admin', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view',
      'runner_applications.view',
      'audit_logs.view'
    ]);

    expect(canAccessPage(admin, 'dashboard')).toBe(true);
    expect(canAccessPage(admin, 'accounts')).toBe(true);
    expect(canAccessPage(admin, 'runner-applications')).toBe(true);
    expect(canAccessPage(admin, 'audit-logs')).toBe(true);
    expect(canAccessPage(admin, 'identity-verifications')).toBe(false);
  });

  it('memberikan akses Custom Delivery dengan permission yang betul', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'custom_deliveries.view'
    ]);

    expect(
      canAccessPage(admin, 'custom-deliveries')
    ).toBe(true);

    expect(
      getAccessiblePages(admin)
    ).toContain('custom-deliveries');
  });

  it('menolak akses Custom Delivery tanpa permission', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(
      canAccessPage(admin, 'custom-deliveries')
    ).toBe(false);

    expect(
      getAccessiblePages(admin)
    ).not.toContain('custom-deliveries');
  });

  it('memberikan akses Marketplace Requests dengan permission yang betul', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'marketplace_requests.view'
    ]);

    expect(
      canAccessPage(admin, 'marketplace-requests')
    ).toBe(true);

    expect(
      getAccessiblePages(admin)
    ).toContain('marketplace-requests');
  });

  it('menolak akses Marketplace Requests tanpa permission', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(
      canAccessPage(admin, 'marketplace-requests')
    ).toBe(false);

    expect(
      getAccessiblePages(admin)
    ).not.toContain('marketplace-requests');
  });

  it('memberikan akses Marketplace Tasks dengan permission yang betul', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'marketplace_tasks.view'
    ]);

    expect(
      canAccessPage(admin, 'marketplace-tasks')
    ).toBe(true);

    expect(
      getAccessiblePages(admin)
    ).toContain('marketplace-tasks');
  });

  it('menolak akses Marketplace Tasks tanpa permission', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(
      canAccessPage(admin, 'marketplace-tasks')
    ).toBe(false);

    expect(
      getAccessiblePages(admin)
    ).not.toContain('marketplace-tasks');
  });

  it('memberikan akses katalog lesen melalui permission jenis lesen', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'driving_license_types.manage'
    ]);

    expect(
      canAccessPage(admin, 'driving-license-catalog')
    ).toBe(true);
  });

  it('memberikan akses katalog lesen melalui permission kelas lesen', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'driving_license_catalog.manage'
    ]);

    expect(
      canAccessPage(admin, 'driving-license-catalog')
    ).toBe(true);
  });

  it('menolak akses katalog lesen tanpa permission berkaitan', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(
      canAccessPage(admin, 'driving-license-catalog')
    ).toBe(false);
  });

  it('menggunakan dashboard sebagai halaman lalai', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'audit_logs.view'
    ]);

    expect(getDefaultAdminPage(admin)).toBe('dashboard');
  });

  it('menolak akses halaman untuk akaun biasa', () => {
    const user = createAdmin('USER', [
      'accounts.view',
      'audit_logs.view',
      'driving_license_catalog.manage',
      'marketplace_requests.view',
      'marketplace_tasks.view',
      'custom_deliveries.view'
    ]);

    expect(getAccessiblePages(user)).toEqual([]);
    expect(canAccessPage(user, 'accounts')).toBe(false);
    expect(
      canAccessPage(user, 'driving-license-catalog')
    ).toBe(false);
    expect(
      canAccessPage(user, 'marketplace-requests')
    ).toBe(false);
    expect(
      canAccessPage(user, 'marketplace-tasks')
    ).toBe(false);
    expect(
      canAccessPage(user, 'custom-deliveries')
    ).toBe(false);
  });

  it('tidak memberikan permission berdasarkan jawatan sahaja', () => {
    const admin = createAdmin('SUPER_ADMIN', []);

    expect(canAccessPage(admin, 'accounts')).toBe(false);
    expect(canAccessPage(admin, 'runner-applications')).toBe(false);
    expect(canAccessPage(admin, 'audit-logs')).toBe(false);
    expect(
      canAccessPage(admin, 'driving-license-catalog')
    ).toBe(false);
    expect(
      canAccessPage(admin, 'marketplace-requests')
    ).toBe(false);
    expect(
      canAccessPage(admin, 'marketplace-tasks')
    ).toBe(false);
    expect(
      canAccessPage(admin, 'custom-deliveries')
    ).toBe(false);
  });
});
