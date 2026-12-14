
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';

import PlatformFeePage from '../src/features/platform-fee/PlatformFeePage';

import * as platformFeeApi from '../src/services/adminPlatformFeeApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const currentSetting: platformFeeApi.PlatformFeeSetting = {
  fee_rate: '20.0000',
  updated_by_account_id: 'admin-001',
  updated_at: '2026-12-08T10:00:00.000Z'
};

const updatedSetting: platformFeeApi.PlatformFeeSetting = {
  fee_rate: '15.5000',
  updated_by_account_id: 'admin-001',
  updated_at: '2026-12-09T10:00:00.000Z'
};

const historyItem: platformFeeApi.PlatformFeeHistoryItem = {
  history_id: 'fee-history-001',
  previous_rate: '20.0000',
  new_rate: '15.5000',
  changed_by_account_id: 'admin-001',
  reason: 'Pelarasan kadar operasi.',
  changed_at: '2026-12-09T10:00:00.000Z',
  changed_by: {
    id: 'admin-001',
    profile_name: 'Root Admin',
    role: 'ROOT_SUPER_ADMIN'
  }
};

describe('PlatformFeePage', () => {
  it('memaparkan kadar semasa dan sejarah perubahan', async () => {
    const getSetting = vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    const getHistory = vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([historyItem]);

    render(<PlatformFeePage canManage={true} />);

    expect(
      await screen.findByText('20%')
    ).toBeTruthy();

    expect(screen.getByText('Sejarah Perubahan')).toBeTruthy();
    expect(screen.getByText('15.5%')).toBeTruthy();
    expect(screen.getByText('Root Admin')).toBeTruthy();
    expect(screen.getByText('Pelarasan kadar operasi.')).toBeTruthy();

    expect(getSetting).toHaveBeenCalledTimes(1);
    expect(getHistory).toHaveBeenCalledWith(50);
  });

  it('memaparkan keadaan kosong apabila tiada sejarah perubahan', async () => {
    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={true} />);

    expect(
      await screen.findByText('20%')
    ).toBeTruthy();

    expect(
      screen.getByText('Tiada sejarah perubahan.')
    ).toBeTruthy();
  });

  it('tidak memaparkan borang kemas kini kepada admin tanpa permission', async () => {
    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={false} />);

    expect(
      await screen.findByText('20%')
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Akaun ini hanya mempunyai kebenaran melihat tetapan.'
      )
    ).toBeTruthy();

    expect(
      screen.queryByLabelText('Kadar Platform Fee (%)')
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Simpan Kadar'
      })
    ).toBeNull();
  });

  it('mengemas kini kadar Platform Fee selepas pengesahan', async () => {
    const getSetting = vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    )
      .mockResolvedValueOnce(currentSetting)
      .mockResolvedValueOnce(updatedSetting);

    const getHistory = vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    )
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([historyItem]);

    const updateFee = vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    ).mockResolvedValue(updatedSetting);

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.change(
      screen.getByLabelText('Kadar Platform Fee (%)'),
      {
        target: {
          value: '15.5'
        }
      }
    );

    fireEvent.change(
      screen.getByLabelText('Alasan Perubahan'),
      {
        target: {
          value: '  Pelarasan kadar operasi.  '
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    await waitFor(() => {
      expect(updateFee).toHaveBeenCalledWith(
        '15.5',
        '  Pelarasan kadar operasi.  '
      );
    });

    expect(window.confirm).toHaveBeenCalled();

    expect(
      await screen.findByText(
        'Platform Fee berjaya dikemas kini.'
      )
    ).toBeTruthy();

    await waitFor(() => {
      expect(getSetting).toHaveBeenCalledTimes(2);
      expect(getHistory).toHaveBeenCalledTimes(2);
    });

    expect(
      await screen.findByText('15.5%')
    ).toBeTruthy();
  });

  it('menolak kadar melebihi 100 peratus', async () => {
    const updateFee = vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    );

    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.change(
      screen.getByLabelText('Kadar Platform Fee (%)'),
      {
        target: {
          value: '100.5'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Platform Fee mestilah antara 0% hingga 100%.'
      )
    ).toBeTruthy();

    expect(updateFee).not.toHaveBeenCalled();
  });

  it('menolak kadar melebihi empat tempat perpuluhan', async () => {
    const updateFee = vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    );

    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.change(
      screen.getByLabelText('Kadar Platform Fee (%)'),
      {
        target: {
          value: '15.12345'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    expect(
      await screen.findByText(
        'Masukkan kadar yang sah sehingga 4 tempat perpuluhan.'
      )
    ).toBeTruthy();

    expect(updateFee).not.toHaveBeenCalled();
  });

  it('tidak menghantar perubahan apabila kadar sama dengan kadar semasa', async () => {
    const updateFee = vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    );

    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    expect(
      await screen.findByText(
        'Kadar baharu sama dengan kadar semasa.'
      )
    ).toBeTruthy();

    expect(updateFee).not.toHaveBeenCalled();
  });

  it('membatalkan perubahan apabila admin tidak mengesahkan', async () => {
    const updateFee = vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    );

    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    vi.spyOn(window, 'confirm').mockReturnValue(false);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.change(
      screen.getByLabelText('Kadar Platform Fee (%)'),
      {
        target: {
          value: '15'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    expect(window.confirm).toHaveBeenCalled();
    expect(updateFee).not.toHaveBeenCalled();
  });

  it('memaparkan ralat apabila API gagal memuatkan tetapan', async () => {
    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockRejectedValue(
      new Error('Platform Fee API failed')
    );

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    render(<PlatformFeePage canManage={true} />);

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Platform Fee API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila kemas kini API gagal', async () => {
    vi.spyOn(
      platformFeeApi,
      'getPlatformFee'
    ).mockResolvedValue(currentSetting);

    vi.spyOn(
      platformFeeApi,
      'getPlatformFeeHistory'
    ).mockResolvedValue([]);

    vi.spyOn(
      platformFeeApi,
      'updatePlatformFee'
    ).mockRejectedValue(
      new Error('Platform Fee update failed')
    );

    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<PlatformFeePage canManage={true} />);

    await screen.findByText('20%');

    fireEvent.change(
      screen.getByLabelText('Kadar Platform Fee (%)'),
      {
        target: {
          value: '15'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Simpan Kadar'
      })
    );

    expect(
      await screen.findByText('Platform Fee update failed')
    ).toBeTruthy();
  });
});
