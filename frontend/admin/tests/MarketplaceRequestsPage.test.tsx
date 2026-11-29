import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import MarketplaceRequestsPage from '../src/features/marketplace-requests/MarketplaceRequestsPage';
import * as adminApi from '../src/services/adminApi';

import type {
  MarketplaceRequestDetail,
  MarketplaceRequestListResult
} from '../src/services/adminMarketplaceRequestApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const listResult: MarketplaceRequestListResult = {
  requests: [
    {
      request_id: 'REQ-001',
      task_class: 'PICKUP_DELIVERY',
      description: 'Hantar barang ke Tuaran',
      status: 'OPEN',
      customer: {
        account_id: 'CUS-001',
        profile_name: 'Pelanggan Test',
        phone: '0123456789'
      },
      quotation_count: 2,
      quotation_total_amount: '30.00',
      expires_at: '2026-11-30T10:00:00.000Z',
      created_at: '2026-11-29T08:00:00.000Z',
      updated_at: '2026-11-29T08:30:00.000Z'
    }
  ],
  pagination: {
    current_page: 1,
    last_page: 2,
    per_page: 25,
    total: 30,
    from: 1,
    to: 1
  }
};

const detailResult: MarketplaceRequestDetail = {
  request_id: 'REQ-001',
  source_type: 'MARKETPLACE',
  task_class: 'PICKUP_DELIVERY',
  description: 'Hantar barang ke Tuaran',
  status: 'OPEN',
  customer: {
    account_id: 'CUS-001',
    profile_name: 'Pelanggan Test',
    phone: '0123456789'
  },
  target_runner: null,
  locations: {
    pickup: {
      address: 'Kampung Tambalang'
    },
    delivery: {
      address: 'Pekan Tuaran'
    },
    task: null
  },
  winning_quotation_id: null,
  quotation_summary: {
    count: 1,
    total_amount: '15.00'
  },
  quotations: [
    {
      quotation_id: 'QUO-001',
      amount: '15.00',
      currency: 'MYR',
      message: 'Boleh dihantar.',
      status: 'SUBMITTED',
      expires_at: '2026-11-30T10:00:00.000Z',
      accepted_at: null,
      withdrawn_at: null,
      created_at: '2026-11-29T08:30:00.000Z',
      runner: {
        account_id: 'RUN-001',
        profile_name: 'Runner Test',
        phone: '01122334455'
      }
    }
  ],
  expires_at: '2026-11-30T10:00:00.000Z',
  awarded_at: null,
  cancelled_at: null,
  created_at: '2026-11-29T08:00:00.000Z',
  updated_at: '2026-11-29T08:30:00.000Z'
};

describe('MarketplaceRequestsPage', () => {
  it('memaparkan senarai permintaan daripada API', async () => {
    const getRequests = vi.spyOn(
      adminApi,
      'getMarketplaceRequests'
    ).mockResolvedValue(listResult);

    render(<MarketplaceRequestsPage />);

    expect(
      await screen.findByText('Hantar barang ke Tuaran')
    ).toBeTruthy();

    expect(screen.getByText('Pelanggan Test')).toBeTruthy();
    expect(screen.getAllByText('OPEN').length).toBeGreaterThan(0);
    expect(screen.getByText('PICKUP DELIVERY')).toBeTruthy();

    expect(
      screen.getByText('Memaparkan 1–1 daripada 30 permintaan.')
    ).toBeTruthy();

    expect(getRequests).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        per_page: 25
      })
    );
  });

  it('memaparkan keadaan kosong apabila tiada permintaan', async () => {
    vi.spyOn(adminApi, 'getMarketplaceRequests')
      .mockResolvedValue({
        requests: [],
        pagination: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 0,
          from: null,
          to: null
        }
      });

    render(<MarketplaceRequestsPage />);

    expect(
      await screen.findByText('Tiada permintaan ditemui')
    ).toBeTruthy();
  });

  it('menghantar tapisan carian kepada API', async () => {
    const getRequests = vi.spyOn(
      adminApi,
      'getMarketplaceRequests'
    ).mockResolvedValue(listResult);

    render(<MarketplaceRequestsPage />);

    await screen.findByText('REQ-001');

    fireEvent.change(
      screen.getByPlaceholderText('Cari ID atau penerangan...'),
      {
        target: { value: 'REQ-001' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    expect(getRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'REQ-001',
        page: 1
      })
    );
  });

  it('menghantar status dan kelas tugasan yang dipilih', async () => {
    const getRequests = vi.spyOn(
      adminApi,
      'getMarketplaceRequests'
    ).mockResolvedValue(listResult);

    render(<MarketplaceRequestsPage />);

    await screen.findByText('REQ-001');

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'OPEN' }
    });

    fireEvent.change(screen.getByLabelText('Kelas Tugasan'), {
      target: { value: 'PICKUP_DELIVERY' }
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    expect(getRequests).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'OPEN',
        task_class: 'PICKUP_DELIVERY'
      })
    );
  });

  it('memaparkan butiran permintaan dan sebut harga', async () => {
    vi.spyOn(adminApi, 'getMarketplaceRequests')
      .mockResolvedValue(listResult);

    const getDetail = vi.spyOn(
      adminApi,
      'getMarketplaceRequestDetail'
    ).mockResolvedValue(detailResult);

    render(<MarketplaceRequestsPage />);

    await screen.findByText('REQ-001');

    fireEvent.click(
      screen.getByRole('button', { name: 'Lihat' })
    );

    expect(
      await screen.findByText('Runner Test')
    ).toBeTruthy();

    expect(screen.getByText('Pekan Tuaran')).toBeTruthy();
    expect(screen.getByText('Kampung Tambalang')).toBeTruthy();
    expect(screen.getByText('Boleh dihantar.')).toBeTruthy();

    expect(getDetail).toHaveBeenCalledWith('REQ-001');
  });

  it('kembali ke senarai daripada paparan butiran', async () => {
    vi.spyOn(adminApi, 'getMarketplaceRequests')
      .mockResolvedValue(listResult);

    vi.spyOn(adminApi, 'getMarketplaceRequestDetail')
      .mockResolvedValue(detailResult);

    render(<MarketplaceRequestsPage />);

    await screen.findByText('REQ-001');

    fireEvent.click(
      screen.getByRole('button', { name: 'Lihat' })
    );

    await screen.findByText('Runner Test');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Kembali ke Senarai'
      })
    );

    expect(
      await screen.findByText('Hantar barang ke Tuaran')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila API senarai gagal', async () => {
    vi.spyOn(adminApi, 'getMarketplaceRequests')
      .mockRejectedValue(
        new Error('Marketplace API failed')
      );

    render(<MarketplaceRequestsPage />);

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Marketplace API failed')
    ).toBeTruthy();
  });

  it('tidak menyediakan tindakan ubah atau padam permintaan', async () => {
    vi.spyOn(adminApi, 'getMarketplaceRequests')
      .mockResolvedValue(listResult);

    render(<MarketplaceRequestsPage />);

    await screen.findByText('REQ-001');

    expect(
      screen.queryByRole('button', { name: /ubah|edit|padam|delete/i })
    ).toBeNull();
  });
});
