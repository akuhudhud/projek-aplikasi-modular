
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen
} from '@testing-library/react';

import SuperAdminManagement from '../../../src/features/accounts/SuperAdminManagement';
import * as adminApi from '../../../src/services/adminApi';

import type { AdminAccount } from '../../../src/types/admin';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const superAdmin: AdminAccount = {
  id: 'super-admin-001',
  profile_name: 'Pentadbir Ujian',
  verified_name: null,
  job_title: 'Ketua Operasi',
  phone: '60123456789',
  email: 'admin@example.com',
  profile_picture: null,
  role: 'SUPER_ADMIN',
  status: 'ACTIVE',
  created_at: '2026-11-20T10:00:00.000Z',
  updated_at: '2026-11-20T10:00:00.000Z'
};

describe('SuperAdminManagement', () => {
  it('memaparkan senarai Super Admin daripada API', async () => {
    vi.spyOn(adminApi, 'getAccounts').mockResolvedValue({
      accounts: [superAdmin],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 1,
        from: 1,
        to: 1
      }
    });

    render(
      <SuperAdminManagement
        onRefresh={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(
      await screen.findByRole('heading', {
        name: 'Pengurusan Super Admin'
      })
    ).toBeTruthy();

    expect(
      await screen.findByRole('option', {
        name: 'Pentadbir Ujian — Ketua Operasi'
      })
    ).toBeTruthy();
  });

  it('memaparkan keadaan kosong apabila tiada Super Admin', async () => {
    vi.spyOn(adminApi, 'getAccounts').mockResolvedValue({
      accounts: [],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 0,
        from: null,
        to: null
      }
    });

    render(
      <SuperAdminManagement
        onRefresh={vi.fn().mockResolvedValue(undefined)}
      />
    );

    expect(
      await screen.findByText('Tiada akaun Super Admin ditemui.')
    ).toBeTruthy();
  });
});
