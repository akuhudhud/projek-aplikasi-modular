
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render } from '@testing-library/react';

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
    <>
      <button type="button" id="outside-focus">
        Fokus luar
      </button>

      <AdminLayout
        account={rootAccount}
        activePage="dashboard"
        onNavigate={() => undefined}
        onLogout={() => undefined}
      >
        <div>Halaman ujian</div>
      </AdminLayout>
    </>
  );
}

function openSidebar() {
  fireEvent.click(
    document.querySelector<HTMLButtonElement>('.admin-menu-toggle')!
  );
}

afterEach(() => {
  cleanup();
});

describe('AdminLayout focus boundary', () => {
  it('mengalihkan fokus ke item terakhir apabila Shift+Tab ditekan dari luar sidebar', () => {
    renderLayout();
    openSidebar();

    const sidebar = document.getElementById('admin-sidebar')!;
    const focusableElements = Array.from(
      sidebar.querySelectorAll<HTMLElement>(
        'button:not([disabled]):not([tabindex="-1"]), a[href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])'
      )
    );

    const lastElement = focusableElements[focusableElements.length - 1];
    const outsideButton = document.getElementById('outside-focus')!;

    outsideButton.focus();

    fireEvent.keyDown(window, {
      key: 'Tab',
      shiftKey: true
    });

    expect(document.activeElement).toBe(lastElement);
  });

  it('mengalihkan fokus ke item pertama apabila Tab ditekan dari luar sidebar', () => {
    renderLayout();
    openSidebar();

    const sidebar = document.getElementById('admin-sidebar')!;
    const firstElement = sidebar.querySelector<HTMLElement>(
      'button:not([disabled]):not([tabindex="-1"]), a[href]:not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])'
    );

    const outsideButton = document.getElementById('outside-focus')!;

    outsideButton.focus();

    fireEvent.keyDown(window, {
      key: 'Tab'
    });

    expect(document.activeElement).toBe(firstElement);
  });
});
