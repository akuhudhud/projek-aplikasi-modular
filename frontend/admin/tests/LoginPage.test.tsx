
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import LoginPage from '../src/features/auth/LoginPage';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('LoginPage', () => {
  it('memaparkan borang log masuk pentadbir', () => {
    render(
      <LoginPage
        onLogin={vi.fn()}
        error=""
        loading={false}
      />
    );

    expect(
      screen.getByRole('heading', {
        name: 'Log Masuk Pentadbir'
      })
    ).toBeTruthy();

    expect(
      screen.getByLabelText('Nombor Telefon / E-mel')
    ).toBeTruthy();

    expect(
      screen.getByLabelText('Kata Laluan')
    ).toBeTruthy();

    expect(
      screen.getByRole('button', { name: 'Log Masuk' })
    ).toBeTruthy();
  });

  it('menghantar identifier yang telah dibuang ruang di hadapan dan belakang', async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);

    render(
      <LoginPage
        onLogin={onLogin}
        error=""
        loading={false}
      />
    );

    fireEvent.change(
      screen.getByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: '  admin@example.com  ' }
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

    expect(onLogin).toHaveBeenCalledWith(
      'admin@example.com',
      'password123'
    );
  });

  it('tidak mengubah ruang dalam kata laluan', async () => {
    const onLogin = vi.fn().mockResolvedValue(undefined);

    render(
      <LoginPage
        onLogin={onLogin}
        error=""
        loading={false}
      />
    );

    fireEvent.change(
      screen.getByLabelText('Nombor Telefon / E-mel'),
      {
        target: { value: '0123456789' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Kata Laluan'),
      {
        target: { value: ' pass word ' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Log Masuk' })
    );

    expect(onLogin).toHaveBeenCalledWith(
      '0123456789',
      ' pass word '
    );
  });

  it('memaparkan keadaan loading dan menyahaktifkan butang', () => {
    render(
      <LoginPage
        onLogin={vi.fn()}
        error=""
        loading={true}
      />
    );

    const button = screen.getByRole('button', {
      name: 'Sedang log masuk...'
    });

    expect(button).toBeTruthy();
    expect((button as HTMLButtonElement).disabled).toBe(true);
  });

  it('memaparkan mesej ralat daripada proses login', () => {
    render(
      <LoginPage
        onLogin={vi.fn()}
        error="Maklumat log masuk tidak sah."
        loading={false}
      />
    );

    expect(screen.getByRole('alert')).toBeTruthy();

    expect(
      screen.getByText('Maklumat log masuk tidak sah.')
    ).toBeTruthy();
  });

  it('menetapkan medan identifier dan password sebagai wajib', () => {
    render(
      <LoginPage
        onLogin={vi.fn()}
        error=""
        loading={false}
      />
    );

    expect(
      (screen.getByLabelText(
        'Nombor Telefon / E-mel'
      ) as HTMLInputElement).required
    ).toBe(true);

    expect(
      (screen.getByLabelText(
        'Kata Laluan'
      ) as HTMLInputElement).required
    ).toBe(true);
  });
});
