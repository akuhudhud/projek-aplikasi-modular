
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor
} from '@testing-library/react';

import CreditTopUpsPage from '../src/features/credit-top-ups/CreditTopUpsPage';
import * as adminApi from '../src/services/adminApi';
import type {
  CreditTopUpRequest,
  CreditTopUpListResult
} from '../src/services/adminCreditTopUpApi';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const runner = {
  id: 'runner-001',
  profile_name: 'Runner Test',
  phone: '0123456789',
  email: 'runner@example.com'
};

const reviewer = {
  id: 'admin-001',
  profile_name: 'Admin Test'
};

const pendingTopUp: CreditTopUpRequest = {
  top_up_id: 'topup-001',
  account_id: 'runner-001',
  wallet_id: 'wallet-001',
  reference_code: 'TOPUP-2026-001',
  amount: 50,
  currency: 'MYR',
  payment_method: 'BANK_TRANSFER',
  payment_reference: 'BANK-REF-001',
  status: 'PENDING',
  rejection_reason: null,
  reviewed_by_account_id: null,
  reviewed_at: null,
  created_at: '2026-12-17T08:00:00.000Z',
  updated_at: '2026-12-17T08:00:00.000Z',
  account: runner,
  reviewer: null
};

const approvedTopUp: CreditTopUpRequest = {
  ...pendingTopUp,
  top_up_id: 'topup-002',
  reference_code: 'TOPUP-2026-002',
  status: 'APPROVED',
  reviewed_by_account_id: 'admin-001',
  reviewed_at: '2026-12-17T09:00:00.000Z',
  reviewer
};

const rejectedTopUp: CreditTopUpRequest = {
  ...pendingTopUp,
  top_up_id: 'topup-003',
  reference_code: 'TOPUP-2026-003',
  status: 'REJECTED',
  rejection_reason: 'Bukti pembayaran tidak sah.',
  reviewed_by_account_id: 'admin-001',
  reviewed_at: '2026-12-17T09:00:00.000Z',
  reviewer
};

const pagination = {
  current_page: 1,
  last_page: 2,
  per_page: 20,
  total: 21
};

const listResult: CreditTopUpListResult = {
  items: [pendingTopUp],
  pagination
};

function mockList(
  result: CreditTopUpListResult = listResult
) {
  return vi.spyOn(
    adminApi,
    'getCreditTopUps'
  ).mockResolvedValue(result);
}

function mockProof() {
  vi.spyOn(
    adminApi,
    'getCreditTopUpProof'
  ).mockResolvedValue(
    new Blob(['payment proof'], {
      type: 'image/png'
    })
  );

  vi.spyOn(
    window.URL,
    'createObjectURL'
  ).mockReturnValue('blob:payment-proof');
}

describe('CreditTopUpsPage', () => {
  it('memuatkan senarai Top Up dengan status PENDING secara lalai', async () => {
    const getTopUps = mockList();

    render(<CreditTopUpsPage />);

    expect(
      await screen.findByRole('heading', {
        name: 'Top Up Credit'
      })
    ).toBeTruthy();

    expect(
      await screen.findByText('TOPUP-2026-001')
    ).toBeTruthy();

    expect(screen.getByText('Runner Test')).toBeTruthy();
    expect(screen.getByText('BANK-REF-001')).toBeTruthy();

    expect(getTopUps).toHaveBeenCalledWith({
      status: 'PENDING',
      page: 1,
      per_page: 20
    });
  });

  it('menukar penapis status kepada APPROVED', async () => {
    const getTopUps = mockList({
      items: [approvedTopUp],
      pagination
    });

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Diluluskan'
      })
    );

    expect(
      await screen.findByText('TOPUP-2026-002')
    ).toBeTruthy();

    await waitFor(() => {
      expect(getTopUps).toHaveBeenLastCalledWith({
        status: 'APPROVED',
        page: 1,
        per_page: 20
      });
    });
  });

  it('menukar penapis kepada semua status', async () => {
    const getTopUps = mockList();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semua'
      })
    );

    await waitFor(() => {
      expect(getTopUps).toHaveBeenLastCalledWith({
        status: 'ALL',
        page: 1,
        per_page: 20
      });
    });
  });

  it('memaparkan keadaan kosong apabila tiada permohonan', async () => {
    mockList({
      items: [],
      pagination: {
        current_page: 1,
        last_page: 1,
        per_page: 20,
        total: 0
      }
    });

    render(<CreditTopUpsPage />);

    expect(
      await screen.findByText('Tiada permohonan Top Up')
    ).toBeTruthy();

    expect(
      screen.getByText('Tiada rekod untuk status yang dipilih.')
    ).toBeTruthy();
  });

  it('memuatkan halaman seterusnya menggunakan pagination', async () => {
    const getTopUps = mockList();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Seterusnya'
      })
    );

    await waitFor(() => {
      expect(getTopUps).toHaveBeenLastCalledWith({
        status: 'PENDING',
        page: 2,
        per_page: 20
      });
    });
  });

  it('memaparkan butiran permohonan dan maklumat Runner', async () => {
    mockList();
    mockProof();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: 'TOPUP-2026-001'
      })
    ).toBeTruthy();

    expect(screen.getByText('BUTIRAN PERMOHONAN TOP UP')).toBeTruthy();
    expect(screen.getByText('Runner Test')).toBeTruthy();
    expect(screen.getByText('0123456789')).toBeTruthy();
    expect(screen.getByText('BANK_TRANSFER')).toBeTruthy();
    expect(screen.getByText('BANK-REF-001')).toBeTruthy();

    expect(
      screen.getByRole('button', {
        name: 'Kembali ke Senarai'
      })
    ).toBeTruthy();

    expect(
      adminApi.getCreditTopUpProof
    ).toHaveBeenCalledWith('topup-001');
  });

  it('memaparkan bukti pembayaran dalam bentuk imej', async () => {
    mockList();
    mockProof();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    expect(
      await screen.findByRole('img', {
        name: 'Bukti pembayaran Top Up'
      })
    ).toBeTruthy();
  });

  it('kembali ke senarai selepas butiran ditutup', async () => {
    mockList();
    mockProof();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    await screen.findByRole('heading', {
      name: 'TOPUP-2026-001'
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Kembali ke Senarai'
      })
    );

    expect(
      await screen.findByText('TOPUP-2026-001')
    ).toBeTruthy();
  });

  it('meluluskan permohonan Top Up selepas pengesahan', async () => {
    const getTopUps = mockList();
    mockProof();

    const approve = vi.spyOn(
      adminApi,
      'approveCreditTopUp'
    ).mockResolvedValue(undefined);

    vi.spyOn(
      window,
      'confirm'
    ).mockReturnValue(true);

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Luluskan Top Up'
      })
    );

    await waitFor(() => {
      expect(approve).toHaveBeenCalledWith('topup-001');
    });

    expect(
      await screen.findByRole('status')
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Top Up berjaya diluluskan. Credit telah dikreditkan kepada Runner.'
      )
    ).toBeTruthy();

    expect(getTopUps).toHaveBeenCalledTimes(2);
  });

  it('tidak meluluskan permohonan jika pengesahan dibatalkan', async () => {
    mockList();
    mockProof();

    const approve = vi.spyOn(
      adminApi,
      'approveCreditTopUp'
    ).mockResolvedValue(undefined);

    vi.spyOn(
      window,
      'confirm'
    ).mockReturnValue(false);

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Luluskan Top Up'
      })
    );

    expect(approve).not.toHaveBeenCalled();
  });

  it('menolak permohonan apabila alasan penolakan sah', async () => {
    mockList();
    mockProof();

    const reject = vi.spyOn(
      adminApi,
      'rejectCreditTopUp'
    ).mockResolvedValue(undefined);

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.change(
      await screen.findByPlaceholderText(
        'Wajib diisi jika permohonan ditolak.'
      ),
      {
        target: {
          value: 'Bukti pembayaran tidak sah.'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tolak Permohonan'
      })
    );

    await waitFor(() => {
      expect(reject).toHaveBeenCalledWith(
        'topup-001',
        'Bukti pembayaran tidak sah.'
      );
    });

    expect(
      await screen.findByText(
        'Permohonan Top Up telah ditolak.'
      )
    ).toBeTruthy();
  });

  it('tidak menolak permohonan jika alasan kurang daripada 3 aksara', async () => {
    mockList();
    mockProof();

    const reject = vi.spyOn(
      adminApi,
      'rejectCreditTopUp'
    ).mockResolvedValue(undefined);

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.change(
      await screen.findByPlaceholderText(
        'Wajib diisi jika permohonan ditolak.'
      ),
      {
        target: {
          value: 'ab'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tolak Permohonan'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText(
        'Alasan penolakan wajib diisi sekurang-kurangnya 3 aksara.'
      )
    ).toBeTruthy();

    expect(reject).not.toHaveBeenCalled();
  });

  it('memaparkan ralat apabila senarai Top Up gagal dimuatkan', async () => {
    vi.spyOn(
      adminApi,
      'getCreditTopUps'
    ).mockRejectedValue(
      new Error('Credit Top Up API failed')
    );

    render(<CreditTopUpsPage />);

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Credit Top Up API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila bukti pembayaran gagal dimuatkan', async () => {
    mockList();

    vi.spyOn(
      adminApi,
      'getCreditTopUpProof'
    ).mockRejectedValue(
      new Error('Payment proof API failed')
    );

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Payment proof API failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila kelulusan Top Up gagal', async () => {
    mockList();
    mockProof();

    vi.spyOn(
      adminApi,
      'approveCreditTopUp'
    ).mockRejectedValue(
      new Error('Top Up approval failed')
    );

    vi.spyOn(
      window,
      'confirm'
    ).mockReturnValue(true);

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Luluskan Top Up'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Top Up approval failed')
    ).toBeTruthy();
  });

  it('memaparkan ralat apabila penolakan Top Up gagal', async () => {
    mockList();
    mockProof();

    vi.spyOn(
      adminApi,
      'rejectCreditTopUp'
    ).mockRejectedValue(
      new Error('Top Up rejection failed')
    );

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Semak'
      })
    );

    fireEvent.change(
      await screen.findByPlaceholderText(
        'Wajib diisi jika permohonan ditolak.'
      ),
      {
        target: {
          value: 'Bukti pembayaran tidak sah.'
        }
      }
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Tolak Permohonan'
      })
    );

    expect(
      await screen.findByRole('alert')
    ).toBeTruthy();

    expect(
      screen.getByText('Top Up rejection failed')
    ).toBeTruthy();
  });

  it('memuat semula senarai apabila butang Muat Semula ditekan', async () => {
    const getTopUps = mockList();

    render(<CreditTopUpsPage />);

    await screen.findByText('TOPUP-2026-001');

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Muat Semula'
      })
    );

    await waitFor(() => {
      expect(getTopUps).toHaveBeenCalledTimes(2);
    });
  });
});
