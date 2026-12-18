
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import AdminLayout from '../src/app/AdminLayout';
import type { AdminProfile } from '../src/types/admin';

const rootAccount: AdminProfile = {
  id: 'root-001',
  profile_name: 'Root Admin',
  verified_name: null,
  phone: '0123456789',
  email: 'root@example.com',
  profile_picture: null,
  role: 'ROOT_SUPER_ADMIN',
  status: 'ACTIVE',
  permissions: []
};

function renderLayout() {
  return render(
    <AdminLayout
      account={rootAccount}
      activePage="dashboard"
      onNavigate={() => undefined}
      onLogout={() => undefined}
    >
      <div>Halaman ujian</div>
    </AdminLayout>
  );
}

afterEach(() => {
  cleanup();
});

describe('AdminHeader accessibility', () => {
  it('menghubungkan butang hamburger dengan sidebar melalui aria-controls', () => {
    renderLayout();

    const toggle = screen.getByRole('button', {
      name: 'Buka menu navigasi'
    });

    const sidebar = document.getElementById('admin-sidebar');

    expect(toggle.getAttribute('aria-controls')).toBe('admin-sidebar');
    expect(sidebar).not.toBeNull();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('mengemas kini label dan aria-expanded apabila sidebar dibuka dan ditutup', () => {
    renderLayout();

    const openButton = screen.getByRole('button', {
      name: 'Buka menu navigasi'
    });

    fireEvent.click(openButton);

    const closeButton = screen.getByRole('button', {
      name: 'Tutup menu navigasi'
    });

    expect(closeButton.getAttribute('aria-expanded')).toBe('true');
    expect(closeButton.getAttribute('aria-controls')).toBe('admin-sidebar');

    fireEvent.click(closeButton);

    const reopenedButton = screen.getByRole('button', {
      name: 'Buka menu navigasi'
    });

    expect(reopenedButton.getAttribute('aria-expanded')).toBe('false');
    expect(reopenedButton.getAttribute('aria-controls')).toBe('admin-sidebar');
  });

  it('memaparkan tajuk halaman berdasarkan halaman aktif', () => {
    render(
      <AdminLayout
        account={rootAccount}
        activePage="custom-deliveries"
        onNavigate={() => undefined}
        onLogout={() => undefined}
      >
        <div>Halaman ujian</div>
      </AdminLayout>
    );

    expect(
      screen.getByRole('heading', { name: 'Custom Delivery' })
    ).toBeTruthy();
  });
});
