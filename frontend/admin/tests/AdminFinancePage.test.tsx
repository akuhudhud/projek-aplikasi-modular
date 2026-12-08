
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react';

import AdminFinancePage from '../src/features/finance/AdminFinancePage';

import * as financeApi from '../src/services/adminFinanceApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const financeSummary: financeApi.FinanceSummary = {
  generated_at: '2026-12-08T10:00:00.000Z',
  period: {
    date_from: null,
    date_to: null
  },
  platform_income: 125.5,
  runner_income: 850,
  top_up_total: 500,
  completed_deliveries: 25,
  runner_credit: {
    wallet_count: 10,
    total_balance: 350,
    negative_balance_count: 2
  },
  pending_top_ups: 3
};

const transaction: financeApi.FinanceTransaction = {
  transaction_id: 'transaction-001',
  account_id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '60123456789',
  type: 'TOP_UP',
  direction: 'CREDIT',
  amount: 100,
  balance_before: 0,
  balance_after: 100,
  currency: 'MYR',
  reference_type: 'TOP_UP',
  reference_id: 'TOPUP-001',
  description: 'Top Up Credit',
  created_at: '2026-12-08T09:00:00.000Z'
};

const runnerWallet: financeApi.RunnerCreditWallet = {
  wallet_id: 'wallet-001',
  account_id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '60123456789',
  runner_status: 'APPROVED',
  balance: -5,
  currency: 'MYR',
  wallet_status: 'ACTIVE',
  updated_at: '2026-12-08T09:00:00.000Z'
};

const pagination: financeApi.FinancePagination = {
  current_page: 1,
  per_page: 20,
  total: 1,
  last_page: 1
};

const secondPagePagination: financeApi.FinancePagination = {
  current_page: 2,
  per_page: 20,
  total: 21,
  last_page: 2
};

async function waitForSearchButton(): Promise<HTMLButtonElement> {
  await waitFor(() => {
    const button = screen.getByRole('button', {
      name: 'Cari'
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(false);
  });

  return screen.getByRole('button', {
    name: 'Cari'
  }) as HTMLButtonElement;
}

describe('AdminFinancePage', () => {
  it('memaparkan ringkasan kewangan daripada API', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    expect(
      await screen.findByText('Pendapatan Platform')
    ).toBeTruthy();

    expect(screen.getByText('Pendapatan Runner')).toBeTruthy();
    expect(screen.getByText('Jumlah Top Up')).toBeTruthy();
    expect(screen.getByText('Tugasan Selesai')).toBeTruthy();
    expect(screen.getByText('Jumlah Baki Credit')).toBeTruthy();
    expect(screen.getByText('Credit Negatif')).toBeTruthy();
    expect(screen.getByText('Top Up Menunggu')).toBeTruthy();

    expect(
      financeApi.getFinanceSummary
    ).toHaveBeenCalled();
  });

  it('tidak memaparkan tab transaksi tanpa permission', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getTransactions = vi.spyOn(
      financeApi,
      'getFinanceTransactions'
    );

    render(
      <AdminFinancePage canViewTransactions={false} />
    );

    expect(
      await screen.findByText('Pendapatan Platform')
    ).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Transaksi Credit'
      })
    ).toBeNull();

    expect(getTransactions).not.toHaveBeenCalled();
  });

  it('memaparkan transaksi Credit apabila admin mempunyai permission', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getTransactions = vi.spyOn(
      financeApi,
      'getFinanceTransactions'
    ).mockResolvedValue({
      items: [transaction],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByText('TOPUP-001')
    ).toBeTruthy();

    const table = screen.getByRole('table');

    expect(
      within(table).getByText('Top Up')
    ).toBeTruthy();

    expect(getTransactions).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        per_page: 20
      })
    );
  });

  it('pagination transaksi bergerak ke halaman kedua tanpa kembali ke halaman pertama', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getTransactions = vi.spyOn(
      financeApi,
      'getFinanceTransactions'
    )
      .mockResolvedValueOnce({
        items: [transaction],
        pagination: {
          ...pagination,
          total: 21,
          last_page: 2
        }
      })
      .mockResolvedValueOnce({
        items: [transaction],
        pagination: secondPagePagination
      });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByText('TOPUP-001')
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Seterusnya'
      })
    );

    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledTimes(2);
      expect(getTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 2,
          per_page: 20
        })
      );
    });

    expect(
      screen.getByText(/Halaman 2 daripada 2/)
    ).toBeTruthy();
  });

  it('menghantar carian transaksi kepada API', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getTransactions = vi.spyOn(
      financeApi,
      'getFinanceTransactions'
    ).mockResolvedValue({
      items: [transaction],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByText('TOPUP-001')
    ).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText(
        'Nama, telefon atau ID transaksi'
      ),
      {
        target: {
          value: 'Runner Test'
        }
      }
    );

    fireEvent.click(await waitForSearchButton());

    await waitFor(() => {
      expect(getTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'Runner Test',
          page: 1
        })
      );
    });
  });

  it('memaparkan senarai baki Credit Runner tanpa penapis tarikh', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getWallets = vi.spyOn(
      financeApi,
      'getRunnerCreditWallets'
    ).mockResolvedValue({
      items: [runnerWallet],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByText('APPROVED')
    ).toBeTruthy();

    expect(screen.getByText('Runner Test')).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Tapis Tarikh'
      })
    ).toBeNull();

    expect(
      screen.queryByLabelText('Tarikh Mula')
    ).toBeNull();

    expect(
      screen.queryByLabelText('Tarikh Akhir')
    ).toBeNull();

    expect(getWallets).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        per_page: 20
      })
    );
  });

  it('pagination baki Credit Runner bergerak ke halaman kedua tanpa kembali ke halaman pertama', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getWallets = vi.spyOn(
      financeApi,
      'getRunnerCreditWallets'
    )
      .mockResolvedValueOnce({
        items: [runnerWallet],
        pagination: {
          ...pagination,
          total: 21,
          last_page: 2
        }
      })
      .mockResolvedValueOnce({
        items: [runnerWallet],
        pagination: secondPagePagination
      });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByText('APPROVED')
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Seterusnya'
      })
    );

    await waitFor(() => {
      expect(getWallets).toHaveBeenCalledTimes(2);
      expect(getWallets).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 2,
          per_page: 20
        })
      );
    });

    expect(
      screen.getByText(/Halaman 2 daripada 2/)
    ).toBeTruthy();
  });

  it('menapis wallet dengan baki negatif sahaja', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getWallets = vi.spyOn(
      financeApi,
      'getRunnerCreditWallets'
    ).mockResolvedValue({
      items: [runnerWallet],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByText('APPROVED')
    ).toBeTruthy();

    fireEvent.click(
      screen.getByLabelText('Baki negatif sahaja')
    );

    fireEvent.click(await waitForSearchButton());

    await waitFor(() => {
      expect(getWallets).toHaveBeenLastCalledWith(
        expect.objectContaining({
          negative_only: true,
          page: 1
        })
      );
    });
  });

  it('memaparkan ralat apabila API ringkasan gagal', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockRejectedValue(
        new Error('Finance API failed')
      );

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Finance API failed')
    ).toBeTruthy();
  });
});
