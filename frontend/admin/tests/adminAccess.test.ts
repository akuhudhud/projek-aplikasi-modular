
import { describe, expect, it } from 'vitest';

import {
  canAccessPage,
  canManagePlatformFee,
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
  it('memberikan akses semua halaman dalam skop kepada Root Super Admin', () => {
    const root = createAdmin('ROOT_SUPER_ADMIN');

    expect(getAccessiblePages(root)).toEqual([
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

  it('memberikan akses Top Up Credit dengan permission yang betul', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'credit.topups.review'
    ]);

    expect(canAccessPage(admin, 'credit-top-ups')).toBe(true);
    expect(getAccessiblePages(admin)).toContain('credit-top-ups');
  });

  it('menolak akses Top Up Credit tanpa permission', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(canAccessPage(admin, 'credit-top-ups')).toBe(false);
    expect(getAccessiblePages(admin)).not.toContain('credit-top-ups');
  });

  it('memberikan akses Custom Delivery dengan permission yang betul', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'custom_deliveries.view'
    ]);

    expect(canAccessPage(admin, 'custom-deliveries')).toBe(true);
    expect(getAccessiblePages(admin)).toContain('custom-deliveries');
  });

  it('menolak akses Custom Delivery tanpa permission', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(canAccessPage(admin, 'custom-deliveries')).toBe(false);
    expect(getAccessiblePages(admin)).not.toContain('custom-deliveries');
  });

  it('memberikan akses katalog lesen melalui permission jenis lesen', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'driving_license_types.manage'
    ]);

    expect(canAccessPage(admin, 'driving-license-catalog')).toBe(true);
  });

  it('memberikan akses katalog lesen melalui permission kelas lesen', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'driving_license_catalog.manage'
    ]);

    expect(canAccessPage(admin, 'driving-license-catalog')).toBe(true);
  });

  it('menolak akses katalog lesen tanpa permission berkaitan', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(canAccessPage(admin, 'driving-license-catalog')).toBe(false);
  });

  it('memberikan akses Platform Fee dengan permission view', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'platform_fee.view'
    ]);

    expect(canAccessPage(admin, 'platform-fee')).toBe(true);
    expect(getAccessiblePages(admin)).toContain('platform-fee');
  });

  it('menolak akses Platform Fee tanpa permission view', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(canAccessPage(admin, 'platform-fee')).toBe(false);
    expect(getAccessiblePages(admin)).not.toContain('platform-fee');
  });

  it('memberikan akses Finance dengan permission credit.view', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'credit.view'
    ]);

    expect(canAccessPage(admin, 'finance')).toBe(true);
    expect(getAccessiblePages(admin)).toContain('finance');
  });

  it('menolak akses Finance tanpa permission credit.view', () => {
    const admin = createAdmin('SUPER_ADMIN', [
      'accounts.view'
    ]);

    expect(canAccessPage(admin, 'finance')).toBe(false);
    expect(getAccessiblePages(admin)).not.toContain('finance');
  });

  it('hanya Root atau admin dengan permission manage boleh mengurus Platform Fee', () => {
    const root = createAdmin('ROOT_SUPER_ADMIN');
    const manager = createAdmin('SUPER_ADMIN', [
      'platform_fee.manage'
    ]);
    const viewer = createAdmin('SUPER_ADMIN', [
      'platform_fee.view'
    ]);

    expect(canManagePlatformFee(root)).toBe(true);
    expect(canManagePlatformFee(manager)).toBe(true);
    expect(canManagePlatformFee(viewer)).toBe(false);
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
      'custom_deliveries.view',
      'credit.topups.review',
      'platform_fee.view',
      'platform_fee.manage',
      'credit.view'
    ]);

    expect(getAccessiblePages(user)).toEqual([]);
    expect(canAccessPage(user, 'accounts')).toBe(false);
    expect(canAccessPage(user, 'driving-license-catalog')).toBe(false);
    expect(canAccessPage(user, 'custom-deliveries')).toBe(false);
    expect(canAccessPage(user, 'credit-top-ups')).toBe(false);
    expect(canAccessPage(user, 'platform-fee')).toBe(false);
    expect(canAccessPage(user, 'finance')).toBe(false);
    expect(canManagePlatformFee(user)).toBe(false);
  });

  it('tidak memberikan permission berdasarkan jawatan sahaja', () => {
    const admin = createAdmin('SUPER_ADMIN', []);

    expect(canAccessPage(admin, 'accounts')).toBe(false);
    expect(canAccessPage(admin, 'runner-applications')).toBe(false);
    expect(canAccessPage(admin, 'audit-logs')).toBe(false);
    expect(canAccessPage(admin, 'driving-license-catalog')).toBe(false);
    expect(canAccessPage(admin, 'custom-deliveries')).toBe(false);
    expect(canAccessPage(admin, 'credit-top-ups')).toBe(false);
    expect(canAccessPage(admin, 'platform-fee')).toBe(false);
    expect(canAccessPage(admin, 'finance')).toBe(false);
    expect(canManagePlatformFee(admin)).toBe(false);
  });
});
