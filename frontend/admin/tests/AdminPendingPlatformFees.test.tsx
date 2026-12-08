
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
  pending_platform_fees_count: 1,
  pending_platform_fees_total: 7.5,
  runner_credit: {
    wallet_count: 10,
    total_balance: 350,
    negative_balance_count: 2
  },
  pending_top_ups: 3
};

const pendingFee: financeApi.PendingPlatformFee = {
  custom_delivery_id: 'CD-TEST-001',
  runner_account_id: 'runner-001',
  runner_name: 'Runner Test',
  runner_phone: '60123456789',
  platform_fee_amount: 7.5,
  currency: 'MYR',
  completed_at: '2026-12-08T09:00:00.000Z',
  fee_debit_status: 'PENDING'
};

const pagination: financeApi.FinancePagination = {
  current_page: 1,
  per_page: 20,
  total: 1,
  last_page: 1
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

describe('Admin Pending Platform Fees', () => {
  it('memaparkan tab dan senarai Platform Fee tertunggak', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getPendingFees = vi.spyOn(
      financeApi,
      'getPendingPlatformFees'
    ).mockResolvedValue({
      items: [pendingFee],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Fee Tertunggak'
      })
    );

    expect(
      await screen.findByText('CD-TEST-001')
    ).toBeTruthy();

    expect(screen.getByText('Runner Test')).toBeTruthy();
    expect(screen.getByText('PENDING')).toBeTruthy();

    expect(getPendingFees).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        per_page: 20
      })
    );
  });

  it('menghantar carian kepada API senarai fee tertunggak', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getPendingFees = vi.spyOn(
      financeApi,
      'getPendingPlatformFees'
    ).mockResolvedValue({
      items: [pendingFee],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Fee Tertunggak'
      })
    );

    expect(
      await screen.findByText('CD-TEST-001')
    ).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText(
        'Nama, telefon atau ID Custom Delivery'
      ),
      {
        target: {
          value: 'Runner Test'
        }
      }
    );

    fireEvent.click(await waitForSearchButton());

    await waitFor(() => {
      expect(getPendingFees).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'Runner Test',
          page: 1,
          per_page: 20
        })
      );
    });
  });

  it('menapis senarai fee tertunggak mengikut tarikh selesai', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    const getPendingFees = vi.spyOn(
      financeApi,
      'getPendingPlatformFees'
    ).mockResolvedValue({
      items: [pendingFee],
      pagination
    });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Fee Tertunggak'
      })
    );

    expect(
      await screen.findByText('CD-TEST-001')
    ).toBeTruthy();

    fireEvent.change(
      screen.getByLabelText('Tarikh Mula'),
      {
        target: {
          value: '2026-12-01'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Tarikh Akhir'),
      {
        target: {
          value: '2026-12-08'
        }
      }
    );

    await waitFor(() => {
      const button = screen.getByRole('button', {
        name: 'Tapis Tarikh'
      }) as HTMLButtonElement;

      expect(button.disabled).toBe(false);
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tapis Tarikh'
      })
    );

    await waitFor(() => {
      expect(getPendingFees).toHaveBeenLastCalledWith(
        expect.objectContaining({
          date_from: '2026-12-01',
          date_to: '2026-12-08',
          page: 1,
          per_page: 20
        })
      );
    });
  });

  it('memaparkan keadaan kosong apabila tiada fee tertunggak', async () => {
    vi.spyOn(financeApi, 'getFinanceSummary')
      .mockResolvedValue(financeSummary);

    vi.spyOn(financeApi, 'getPendingPlatformFees')
      .mockResolvedValue({
        items: [],
        pagination: {
          ...pagination,
          total: 0
        }
      });

    render(
      <AdminFinancePage canViewTransactions={true} />
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Fee Tertunggak'
      })
    );

    expect(
      await screen.findByText('Tiada Platform Fee tertunggak.')
    ).toBeTruthy();
  });
});
