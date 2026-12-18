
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

function getHamburger() {
  return document.querySelector<HTMLButtonElement>(
    '.admin-menu-toggle'
  )!;
}

afterEach(() => {
  cleanup();
});

describe('AdminHeader accessibility', () => {
  it('menghubungkan butang hamburger dengan sidebar melalui aria-controls', () => {
    renderLayout();

    const toggle = getHamburger();
    const sidebar = document.getElementById('admin-sidebar');

    expect(toggle.getAttribute('aria-label')).toBe('Buka menu navigasi');
    expect(toggle.getAttribute('aria-controls')).toBe('admin-sidebar');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(sidebar).not.toBeNull();
  });

  it('mengemas kini label dan aria-expanded apabila sidebar dibuka dan ditutup', () => {
    renderLayout();

    const toggle = getHamburger();

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-label')).toBe('Tutup menu navigasi');
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(toggle.getAttribute('aria-controls')).toBe('admin-sidebar');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-label')).toBe('Buka menu navigasi');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(toggle.getAttribute('aria-controls')).toBe('admin-sidebar');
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
