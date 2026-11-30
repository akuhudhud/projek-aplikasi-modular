
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen
} from '@testing-library/react';

import MarketplaceTasksPage from '../src/features/marketplace-tasks/MarketplaceTasksPage';
import * as adminApi from '../src/services/adminApi';

import type {
  CoreTaskDetail,
  CoreTaskListResult
} from '../src/services/adminCoreTaskApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const listResult: CoreTaskListResult = {
  tasks: [
    {
      task_id: 'TASK-001',
      module_key: 'Marketplace',
      task_type: 'DELIVERY',
      source_type: 'marketplace_request',
      source_id: 'REQ-001',
      status: 'IN_PROGRESS',
      creator: {
        account_id: 'CUS-001',
        profile_name: 'Pelanggan Test'
      },
      runner: {
        account_id: 'RUN-001',
        profile_name: 'Runner Test'
      },
      rating_count: 1,
      assigned_at: '2026-11-29T08:10:00.000Z',
      started_at: '2026-11-29T08:20:00.000Z',
      arrived_at: '2026-11-29T08:30:00.000Z',
      completed_at: null,
      cancelled_at: null,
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

const detailResult: CoreTaskDetail = {
  task_id: 'TASK-001',
  module_key: 'Marketplace',
  task_type: 'DELIVERY',
  source_type: 'marketplace_request',
  source_id: 'REQ-001',
  status: 'IN_PROGRESS',
  creator: {
    account_id: 'CUS-001',
    profile_name: 'Pelanggan Test'
  },
  runner: {
    account_id: 'RUN-001',
    profile_name: 'Runner Test'
  },
  assigned_at: '2026-11-29T08:10:00.000Z',
  started_at: '2026-11-29T08:20:00.000Z',
  arrived_at: '2026-11-29T08:30:00.000Z',
  arrival_latitude: '6.1234567',
  arrival_longitude: '116.1234567',
  completed_at: null,
  cancelled_at: null,
  created_at: '2026-11-29T08:00:00.000Z',
  updated_at: '2026-11-29T08:30:00.000Z',
  marketplace_request: {
    request_id: 'REQ-001',
    description: 'Hantar barang ke Tuaran',
    task_class: 'PICKUP_DELIVERY',
    status: 'OPEN',
    created_at: '2026-11-29T08:00:00.000Z'
  },
  rating: {
    rating_id: 'RAT-001',
    rating: 5,
    review: 'Servis baik.',
    created_at: '2026-11-29T09:00:00.000Z'
  }
};

describe('MarketplaceTasksPage', () => {
  it('memaparkan senarai tugasan daripada API', async () => {
    const getTasks = vi.spyOn(
      adminApi,
      'getCoreTasks'
    ).mockResolvedValue(listResult);

    render(<MarketplaceTasksPage />);

    expect(await screen.findByText('TASK-001')).toBeTruthy();
    expect(screen.getByText('Pelanggan Test')).toBeTruthy();
    expect(screen.getByText('Runner Test')).toBeTruthy();
    expect(screen.getByText('IN PROGRESS')).toBeTruthy();

    expect(
      screen.getByText('Memaparkan 1–1 daripada 30 tugasan.')
    ).toBeTruthy();

    expect(getTasks).toHaveBeenCalledWith(
      expect.objectContaining({
        page: 1,
        per_page: 25
      })
    );
  });

  it('memaparkan keadaan kosong apabila tiada tugasan', async () => {
    vi.spyOn(adminApi, 'getCoreTasks')
      .mockResolvedValue({
        tasks: [],
        pagination: {
          current_page: 1,
          last_page: 1,
          per_page: 25,
          total: 0,
          from: null,
          to: null
        }
      });

    render(<MarketplaceTasksPage />);

    expect(
      await screen.findByText('Tiada tugasan ditemui')
    ).toBeTruthy();
  });

  it('menghantar tapisan carian kepada API', async () => {
    const getTasks = vi.spyOn(
      adminApi,
      'getCoreTasks'
    ).mockResolvedValue(listResult);

    render(<MarketplaceTasksPage />);

    await screen.findByText('TASK-001');

    fireEvent.change(
      screen.getByPlaceholderText(
        'Cari ID tugasan atau ID sumber...'
      ),
      {
        target: { value: 'REQ-001' }
      }
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    expect(getTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        search: 'REQ-001',
        page: 1
      })
    );
  });

  it('menghantar tapisan status, jenis dan tarikh kepada API', async () => {
    const getTasks = vi.spyOn(
      adminApi,
      'getCoreTasks'
    ).mockResolvedValue(listResult);

    render(<MarketplaceTasksPage />);

    await screen.findByText('TASK-001');

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'IN_PROGRESS' }
    });

    fireEvent.change(
      screen.getByPlaceholderText('Contoh: DELIVERY'),
      {
        target: { value: 'DELIVERY' }
      }
    );

    fireEvent.change(screen.getByLabelText('Dari Tarikh'), {
      target: { value: '2026-11-01' }
    });

    fireEvent.change(screen.getByLabelText('Hingga Tarikh'), {
      target: { value: '2026-11-30' }
    });

    fireEvent.click(
      screen.getByRole('button', { name: 'Cari' })
    );

    expect(getTasks).toHaveBeenLastCalledWith(
      expect.objectContaining({
        status: 'IN_PROGRESS',
        task_type: 'DELIVERY',
        date_from: '2026-11-01',
        date_to: '2026-11-30',
        page: 1
      })
    );
  });

  it('memaparkan butiran tugasan, GPS, permintaan dan penilaian', async () => {
    vi.spyOn(adminApi, 'getCoreTasks')
      .mockResolvedValue(listResult);

    const getDetail = vi.spyOn(
      adminApi,
      'getCoreTaskDetail'
    ).mockResolvedValue(detailResult);

    render(<MarketplaceTasksPage />);

    await screen.findByText('TASK-001');

    fireEvent.click(
      screen.getByRole('button', { name: 'Lihat' })
    );

    expect(
      await screen.findByText('6.1234567')
    ).toBeTruthy();

    expect(screen.getByText('116.1234567')).toBeTruthy();
    expect(screen.getByText('Hantar barang ke Tuaran')).toBeTruthy();
    expect(screen.getByText('Servis baik.')).toBeTruthy();
    expect(screen.getByText('5 / 5')).toBeTruthy();

    expect(getDetail).toHaveBeenCalledWith('TASK-001');
  });

  it('kembali ke senarai daripada paparan butiran', async () => {
    vi.spyOn(adminApi, 'getCoreTasks')
      .mockResolvedValue(listResult);

    vi.spyOn(adminApi, 'getCoreTaskDetail')
      .mockResolvedValue(detailResult);

    render(<MarketplaceTasksPage />);

    await screen.findByText('TASK-001');

    fireEvent.click(
      screen.getByRole('button', { name: 'Lihat' })
    );

    await screen.findByText('Servis baik.');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Kembali ke Senarai'
      })
    );

    expect(
      await screen.findByText('Memaparkan 1–1 daripada 30 tugasan.')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila API senarai gagal', async () => {
    vi.spyOn(adminApi, 'getCoreTasks')
      .mockRejectedValue(
        new Error('Marketplace Tasks API failed')
      );

    render(<MarketplaceTasksPage />);

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Marketplace Tasks API failed')
    ).toBeTruthy();
  });

  it('tidak menyediakan tindakan ubah, padam, batal atau muat turun', async () => {
    vi.spyOn(adminApi, 'getCoreTasks')
      .mockResolvedValue(listResult);

    render(<MarketplaceTasksPage />);

    await screen.findByText('TASK-001');

    expect(
      screen.queryByRole('button', {
        name: /ubah|edit|padam|delete|batal|cancel|muat turun|download/i
      })
    ).toBeNull();
  });
});
