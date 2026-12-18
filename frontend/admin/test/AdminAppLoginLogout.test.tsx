
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import AdminApp from '../src/app/AdminApp';
import * as adminApi from '../src/services/adminApi';
import type { AdminProfile } from '../src/types/admin';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const adminProfile: AdminProfile = {
  id: 'admin-001',
  profile_name: 'Admin Test',
  verified_name: null,
  phone: '0123456789',
  email: 'admin@example.com',
  profile_picture: null,
  role: 'SUPER_ADMIN',
  status: 'ACTIVE',
  permissions: []
};

const userProfile: AdminProfile = {
  ...adminProfile,
  id: 'user-001',
  role: 'USER'
};

describe('AdminApp login and logout', () => {
  it('membenarkan pentadbir log masuk dan membuka dashboard', async () => {
    const login = vi.spyOn(adminApi, 'login')
      .mockImplementation(async () => {
        adminApi.saveSession('admin-session-token');
        return adminProfile;
      });

    render(<AdminApp />);

    fireEvent.change(
      await screen.findByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: 'admin@example.com' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Kata Laluan'),
      {
        target: { value: 'password123' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Log Masuk' })
    );

    expect(login).toHaveBeenCalledWith(
      'admin@example.com',
      'password123'
    );

    expect(
      await screen.findByRole('button', {
        name: 'Buka menu navigasi'
      })
    ).toBeTruthy();

    expect(screen.getByText('Admin Test')).toBeTruthy();
    expect(screen.getByRole('heading', {
      name: 'Dashboard'
    })).toBeTruthy();

    expect(adminApi.hasSession()).toBe(true);
  });

  it('memaparkan ralat apabila login gagal', async () => {
    vi.spyOn(adminApi, 'login')
      .mockRejectedValue(new Error('Maklumat log masuk tidak sah.'));

    render(<AdminApp />);

    fireEvent.change(
      await screen.findByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: 'admin@example.com' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Kata Laluan'),
      {
        target: { value: 'wrong-password' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Log Masuk' })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Maklumat log masuk tidak sah.')
    ).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: 'Log Masuk Pentadbir'
      })
    ).toBeTruthy();
  });

  it('menolak login apabila akaun yang diterima bukan akaun pentadbir', async () => {
    vi.spyOn(adminApi, 'login')
      .mockImplementation(async () => {
        adminApi.saveSession('user-session-token');
        return userProfile;
      });

    render(<AdminApp />);

    fireEvent.change(
      await screen.findByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: 'user@example.com' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Kata Laluan'),
      {
        target: { value: 'password123' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Log Masuk' })
    );

    expect(
      await screen.findByText(
        'Akaun ini bukan akaun pentadbir.'
      )
    ).toBeTruthy();

    expect(adminApi.hasSession()).toBe(false);

    expect(
      screen.queryByRole('button', {
        name: 'Buka menu navigasi'
      })
    ).toBeNull();
  });

  it('membolehkan pentadbir keluar dan kembali ke halaman login', async () => {
    vi.spyOn(adminApi, 'login')
      .mockImplementation(async () => {
        adminApi.saveSession('admin-session-token');
        return adminProfile;
      });

    const logout = vi.spyOn(adminApi, 'logout')
      .mockImplementation(async () => {
        adminApi.clearSession();
      });

    render(<AdminApp />);

    fireEvent.change(
      await screen.findByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: 'admin@example.com' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Kata Laluan'),
      {
        target: { value: 'password123' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Log Masuk' })
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Buka menu navigasi'
      })
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Keluar' })
    );

    expect(logout).toHaveBeenCalledTimes(1);

    expect(
      await screen.findByRole('heading', {
        name: 'Log Masuk Pentadbir'
      })
    ).toBeTruthy();

    expect(adminApi.hasSession()).toBe(false);
  });
});
