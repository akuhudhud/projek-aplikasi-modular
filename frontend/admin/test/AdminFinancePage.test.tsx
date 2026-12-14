
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';

import AdminFinancePage from '../src/features/finance/AdminFinancePage';

import * as financeApi from '../src/services/adminFinanceApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const summary: financeApi.FinanceSummary = {
  generated_at: '2026-12-14T10:00:00.000Z',
  period: {
    date_from: null,
    date_to: null
  },
  platform_income: 250.5,
  runner_income: 1250,
  top_up_total: 500,
  completed_deliveries: 25,
  runner_credit: {
    wallet_count: 10,
    total_balance: 350,
    negative_balance_count: 2
  },
  pending_top_ups: 3
};

const pagination: financeApi.FinancePagination = {
  current_page: 1,
  per_page: 20,
  total: 1,
  last_page: 1
};

const transaction: financeApi.FinanceTransaction = {
  transaction_id: 'txn-001',
  account_id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '0123456789',
  type: 'PLATFORM_FEE_DEBIT',
  direction: 'DEBIT',
  amount: 5,
  balance_before: 20,
  balance_after: 15,
  currency: 'MYR',
  reference_type: 'CUSTOM_DELIVERY',
  reference_id: 'CD-001',
  description: 'Platform Fee',
  created_at: '2026-12-14T10:00:00.000Z'
};

const wallet: financeApi.RunnerCreditWallet = {
  wallet_id: 'wallet-001',
  account_id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '0123456789',
  runner_status: 'ACTIVE',
  balance: -5,
  currency: 'MYR',
  wallet_status: 'ACTIVE',
  updated_at: '2026-12-14T10:00:00.000Z'
};

function mockSummary(): void {
  vi.spyOn(
    financeApi,
    'getFinanceSummary'
  ).mockResolvedValue(summary);
}

function mockTransactions(
  items: financeApi.FinanceTransaction[] = [transaction]
): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(
    financeApi,
    'getFinanceTransactions'
  ).mockResolvedValue({
    items,
    pagination
  });
}

function mockWallets(
  items: financeApi.RunnerCreditWallet[] = [wallet]
): ReturnType<typeof vi.spyOn> {
  return vi.spyOn(
    financeApi,
    'getRunnerCreditWallets'
  ).mockResolvedValue({
    items,
    pagination
  });
}

describe('AdminFinancePage', () => {
  it('memaparkan ringkasan kewangan', async () => {
    const getSummary = vi.spyOn(
      financeApi,
      'getFinanceSummary'
    ).mockResolvedValue(summary);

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

    expect(getSummary).toHaveBeenCalledTimes(1);
  });

  it('menghantar penapis tarikh kepada API ringkasan', async () => {
    const getSummary = vi.spyOn(
      financeApi,
      'getFinanceSummary'
    ).mockResolvedValue(summary);

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.change(
      screen.getByLabelText('Tarikh Mula'),
      {
        target: { value: '2026-12-01' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Tarikh Akhir'),
      {
        target: { value: '2026-12-14' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Tapis Tarikh' })
    );

    await waitFor(() => {
      expect(getSummary).toHaveBeenLastCalledWith({
        date_from: '2026-12-01',
        date_to: '2026-12-14'
      });
    });
  });

  it('memaparkan transaksi Credit apabila tab dipilih', async () => {
    mockSummary();

    const getTransactions = mockTransactions();

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByText('Runner Test')
    ).toBeTruthy();

    expect(screen.getByText('Platform Fee')).toBeTruthy();
    expect(screen.getByText('DEBIT')).toBeTruthy();
    expect(screen.getByText('CD-001')).toBeTruthy();

    await waitFor(() => {
      expect(getTransactions).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          per_page: 20
        })
      );
    });
  });

  it('menghantar carian dan penapis transaksi kepada API', async () => {
    mockSummary();

    const getTransactions = mockTransactions();

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    await screen.findByText('Runner Test');

    fireEvent.change(
      screen.getByPlaceholderText(
        'Nama, telefon atau ID transaksi'
      ),
      {
        target: { value: 'Runner Test' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Jenis Transaksi'),
      {
        target: { value: 'PLATFORM_FEE_DEBIT' }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Arah Transaksi'),
      {
        target: { value: 'DEBIT' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    await waitFor(() => {
      expect(getTransactions).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'Runner Test',
          type: 'PLATFORM_FEE_DEBIT',
          direction: 'DEBIT',
          page: 1,
          per_page: 20
        })
      );
    });
  });

  it('tidak memaparkan tab transaksi tanpa permission', async () => {
    mockSummary();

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
  });

  it('memaparkan senarai baki Credit Runner', async () => {
    mockSummary();

    const getWallets = mockWallets();

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByText('Runner Test')
    ).toBeTruthy();

    expect(screen.getByText('0123456789')).toBeTruthy();
    expect(screen.getByText('ACTIVE')).toBeTruthy();

    await waitFor(() => {
      expect(getWallets).toHaveBeenCalledWith(
        expect.objectContaining({
          page: 1,
          per_page: 20,
          negative_only: false
        })
      );
    });
  });

  it('menapis wallet yang mempunyai baki negatif sahaja', async () => {
    mockSummary();

    const getWallets = mockWallets();

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    await screen.findByText('Runner Test');

    fireEvent.click(
      screen.getByLabelText('Baki negatif sahaja')
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    await waitFor(() => {
      expect(getWallets).toHaveBeenLastCalledWith(
        expect.objectContaining({
          negative_only: true,
          page: 1,
          per_page: 20
        })
      );
    });
  });

  it('memaparkan keadaan kosong apabila tiada transaksi', async () => {
    mockSummary();
    mockTransactions([]);

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByText('Tiada rekod transaksi Credit.')
    ).toBeTruthy();
  });

  it('memaparkan keadaan kosong apabila tiada wallet Runner', async () => {
    mockSummary();
    mockWallets([]);

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByText('Tiada rekod Credit Runner.')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila API ringkasan gagal', async () => {
    vi.spyOn(
      financeApi,
      'getFinanceSummary'
    ).mockRejectedValue(
      new Error('Finance summary API failed')
    );

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Finance summary API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila API transaksi gagal', async () => {
    mockSummary();

    vi.spyOn(
      financeApi,
      'getFinanceTransactions'
    ).mockRejectedValue(
      new Error('Finance transactions API failed')
    );

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Transaksi Credit'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Finance transactions API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila API wallet gagal', async () => {
    mockSummary();

    vi.spyOn(
      financeApi,
      'getRunnerCreditWallets'
    ).mockRejectedValue(
      new Error('Runner wallet API failed')
    );

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    await screen.findByText('Pendapatan Platform');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Baki Credit Runner'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Runner wallet API failed')
    ).toBeTruthy();
  });
});
