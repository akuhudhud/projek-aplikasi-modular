
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';

import CustomDeliveriesPage from '../src/features/custom-deliveries/CustomDeliveriesPage';
import * as adminApi from '../src/services/adminApi';
import type {
  CustomDeliveryDetail,
  CustomDeliveryFilters,
  CustomDeliveryListResult,
  CustomDeliverySummary
} from '../src/services/adminCustomDeliveryApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const pagination = {
  current_page: 1,
  last_page: 2,
  per_page: 25,
  total: 26,
  from: 1,
  to: 25
};

const customer = {
  account_id: 'customer-001',
  profile_name: 'Customer Test',
  phone: '0123456789',
  email: 'customer@example.com'
};

const runner = {
  account_id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '0198765432',
  email: 'runner@example.com'
};

const delivery: CustomDeliverySummary = {
  custom_delivery_id: 'CD-1001',
  description: 'Hantar barang ke rumah pelanggan',
  status: 'OPEN',
  customer,
  runner: null,
  quotations_count: 2,
  customer_total: null,
  platform_fee_amount: null,
  expires_at: '2026-12-20T10:00:00.000Z',
  awarded_at: null,
  completed_at: null,
  cancelled_at: null,
  created_at: '2026-12-17T08:00:00.000Z',
  updated_at: '2026-12-17T08:00:00.000Z'
};

const completedDelivery: CustomDeliverySummary = {
  ...delivery,
  custom_delivery_id: 'CD-1002',
  status: 'COMPLETED',
  runner,
  customer_total: 25,
  platform_fee_amount: 5
};

const listResult: CustomDeliveryListResult = {
  custom_deliveries: [delivery, completedDelivery],
  pagination
};

const detail: CustomDeliveryDetail = {
  custom_delivery_id: 'CD-1001',
  source_type: 'CUSTOM_DELIVERY',
  task_class: 'PICKUP_DELIVERY',
  description: 'Hantar barang ke rumah pelanggan',
  status: 'AWARDED',
  customer,
  target_runner: null,
  assigned_runner: runner,
  locations: {
    pickup: {
      address: 'Kampung Tambalang',
      latitude: 6.1,
      longitude: 116.2
    },
    delivery: {
      address: 'Pekan Tuaran',
      latitude: 6.18,
      longitude: 116.23
    }
  },
  winning_quotation_id: 'QUO-1001',
  quotations_count: 2,
  quotations: [
    {
      quotation_id: 'QUO-1001',
      amount: 20,
      currency: 'MYR',
      message: 'Saya boleh hantar hari ini.',
      status: 'ACCEPTED',
      runner,
      expires_at: '2026-12-18T10:00:00.000Z',
      accepted_at: '2026-12-17T09:00:00.000Z',
      withdrawn_at: null,
      created_at: '2026-12-17T08:30:00.000Z'
    }
  ],
  expires_at: '2026-12-20T10:00:00.000Z',
  awarded_at: '2026-12-17T09:00:00.000Z',
  assigned_at: '2026-12-17T09:00:00.000Z',
  started_at: null,
  pickup_arrived_at: null,
  picked_up_at: null,
  drop_arrived_at: null,
  completed_at: null,
  cancelled_at: null,
  has_completion_proof: false,
  platform_fee: {
    rate: 0.2,
    amount: 4
  },
  customer_total: 24,
  created_at: '2026-12-17T08:00:00.000Z',
  updated_at: '2026-12-17T09:00:00.000Z'
};

function mockList(
  result: CustomDeliveryListResult = listResult
) {
  return vi.spyOn(
    adminApi,
    'getCustomDeliveries'
  ).mockResolvedValue(result);
}

function mockDetail(
  result: CustomDeliveryDetail = detail
) {
  return vi.spyOn(
    adminApi,
    'getCustomDeliveryDetail'
  ).mockResolvedValue(result);
}

async function waitForList(): Promise<void> {
  await waitFor(() => {
    expect(
      screen.queryByText('Memuatkan rekod Custom Delivery...')
    ).toBeNull();
  });
}

describe('CustomDeliveriesPage', () => {
  it('memuatkan dan memaparkan senarai Custom Delivery', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Custom Delivery'
      })
    ).toBeTruthy();

    expect(
      await screen.findByRole('cell', {
        name: 'CD-1001'
      })
    ).toBeTruthy();

    expect(screen.getByText('Customer Test')).toBeTruthy();
    expect(screen.getByText('Hantar barang ke rumah pelanggan')).toBeTruthy();
    expect(screen.getByText('OPEN')).toBeTruthy();
    expect(screen.getByText('COMPLETED')).toBeTruthy();

    expect(getDeliveries).toHaveBeenCalledWith({
      search: '',
      status: undefined,
      date_from: '',
      date_to: '',
      page: 1,
      per_page: 25
    });
  });

  it('menghantar carian, status dan julat tarikh kepada API', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.change(
      screen.getByLabelText('Carian'),
      {
        target: {
          value: 'CD-1001'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: {
          value: 'COMPLETED'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Dari Tarikh'),
      {
        target: {
          value: '2026-12-01'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Hingga Tarikh'),
      {
        target: {
          value: '2026-12-17'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cari'
      })
    );

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenLastCalledWith({
        search: 'CD-1001',
        status: 'COMPLETED',
        date_from: '2026-12-01',
        date_to: '2026-12-17',
        page: 1,
        per_page: 25
      });
    });
  });

  it('membuang ruang kosong pada carian sebelum menghantar kepada API', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.change(
      screen.getByLabelText('Carian'),
      {
        target: {
          value: '  CD-1001  '
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cari'
      })
    );

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'CD-1001',
          page: 1
        })
      );
    });
  });

  it('menjalankan carian apabila kekunci Enter ditekan', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    const searchInput = screen.getByLabelText('Carian');

    fireEvent.change(searchInput, {
      target: {
        value: 'Tambalang'
      }
    });

    fireEvent.keyDown(searchInput, {
      key: 'Enter',
      code: 'Enter'
    });

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenLastCalledWith(
        expect.objectContaining({
          search: 'Tambalang',
          page: 1
        })
      );
    });
  });

  it('mereset semua penapis', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.change(
      screen.getByLabelText('Carian'),
      {
        target: {
          value: 'Test Search'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Status'),
      {
        target: {
          value: 'COMPLETED'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Reset'
      })
    );

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenLastCalledWith({
        search: '',
        status: undefined,
        date_from: '',
        date_to: '',
        page: 1,
        per_page: 25
      });
    });

    expect(
      (screen.getByLabelText('Carian') as HTMLInputElement).value
    ).toBe('');

    expect(
      (screen.getByLabelText('Status') as HTMLSelectElement).value
    ).toBe('');
  });

  it('memuatkan halaman seterusnya menggunakan pagination', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Seterusnya'
      })
    );

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 2,
          per_page: 25
        })
      );
    });
  });

  it('memaparkan butiran Custom Delivery dan senarai sebut harga', async () => {
    mockList();
    const getDetail = mockDetail();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Lihat'
      })[0]
    );

    expect(
      await screen.findByRole('heading', {
        name: 'CD-1001'
      })
    ).toBeTruthy();

    expect(screen.getByText('BUTIRAN CUSTOM DELIVERY')).toBeTruthy();
    expect(screen.getByText('Runner Test')).toBeTruthy();
    expect(screen.getByText('QUO-1001')).toBeTruthy();
    expect(screen.getByText('Kampung Tambalang · 6.1 · 116.2')).toBeTruthy();
    expect(screen.getByText('Pekan Tuaran · 6.18 · 116.23')).toBeTruthy();
    expect(screen.getByText('Rekod Lifecycle')).toBeTruthy();
    expect(screen.getByText('Senarai Sebut Harga')).toBeTruthy();
    expect(screen.getByText('Saya boleh hantar hari ini.')).toBeTruthy();

    expect(getDetail).toHaveBeenCalledWith('CD-1001');
  });

  it('kembali ke senarai selepas butiran ditutup', async () => {
    mockList();
    mockDetail();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Lihat'
      })[0]
    );

    await screen.findByRole('heading', {
      name: 'BUTIRAN CUSTOM DELIVERY'
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Kembali ke Senarai'
      })
    );

    expect(
      await screen.findByRole('cell', {
        name: 'CD-1001'
      })
    ).toBeTruthy();
  });

  it('memaparkan keadaan kosong apabila tiada rekod', async () => {
    mockList({
      custom_deliveries: [],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 25,
        total: 0,
        from: null,
        to: null
      }
    });

    render(<CustomDeliveriesPage />);

    expect(
      await screen.findByText('Tiada Custom Delivery ditemui')
    ).toBeTruthy();
  });

  it('memaparkan keadaan kosong apabila tiada sebut harga', async () => {
    mockList();

    mockDetail({
      ...detail,
      quotations: [],
      quotations_count: 0
    });

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Lihat'
      })[0]
    );

    expect(
      await screen.findByText('Tiada sebut harga diterima.')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila senarai gagal dimuatkan', async () => {
    vi.spyOn(
      adminApi,
      'getCustomDeliveries'
    ).mockRejectedValue(
      new Error('Custom Delivery list API failed')
    );

    render(<CustomDeliveriesPage />);

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Custom Delivery list API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila butiran gagal dimuatkan', async () => {
    mockList();

    vi.spyOn(
      adminApi,
      'getCustomDeliveryDetail'
    ).mockRejectedValue(
      new Error('Custom Delivery detail API failed')
    );

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getAllByRole('button', {
        name: 'Lihat'
      })[0]
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Custom Delivery detail API failed')
    ).toBeTruthy();
  });

  it('memuat semula senarai apabila butang Muat Semula ditekan', async () => {
    const getDeliveries = mockList();

    render(<CustomDeliveriesPage />);

    await screen.findByRole('cell', {
      name: 'CD-1001'
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Muat Semula'
      })
    );

    await waitFor(() => {
      expect(getDeliveries).toHaveBeenCalledTimes(2);
    });
  });
});
