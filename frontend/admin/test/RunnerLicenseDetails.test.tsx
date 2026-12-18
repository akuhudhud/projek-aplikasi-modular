
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

import RunnerLicenseDetails from '../src/features/runner-applications/components/RunnerLicenseDetails';
import type { RunnerLicenseVerificationDetail } from '../src/types/admin';

afterEach(() => {
  cleanup();
});

const licenseDetail: RunnerLicenseVerificationDetail = {
  id: 'license-001',
  account_id: 'runner-001',
  profile_name: 'Runner Ujian',
  license_number_masked: '******5678',
  license_type: 'CDL',
  license_class: 'D',
  expires_at: '2027-12-31',
  status: 'PENDING',
  is_current: true,
  mime_type: 'image/jpeg',
  size_bytes: 204800,
  submitted_at: '2026-11-20T10:00:00.000Z',
  reviewed_at: '2026-11-21T10:00:00.000Z'
};

describe('RunnerLicenseDetails', () => {
  it('memaparkan semua maklumat lesen Runner', () => {
    render(<RunnerLicenseDetails detail={licenseDetail} />);

    expect(screen.getByText('******5678')).toBeTruthy();
    expect(screen.getByText('CDL')).toBeTruthy();
    expect(screen.getByText('D')).toBeTruthy();
    expect(screen.getByText('200.0 KB')).toBeTruthy();
  });

  it('memaparkan tarikh penghantaran dan semakan', () => {
    render(<RunnerLicenseDetails detail={licenseDetail} />);

    expect(screen.getByText('20 Nov 2026')).toBeTruthy();
    expect(screen.getByText('21 Nov 2026')).toBeTruthy();
  });

  it('memaparkan tanda sengkang untuk maklumat kosong', () => {
    const emptyDetail: RunnerLicenseVerificationDetail = {
      ...licenseDetail,
      license_number_masked: null,
      license_type: null,
      submitted_at: null,
      reviewed_at: null,
      size_bytes: null
    };

    render(<RunnerLicenseDetails detail={emptyDetail} />);

    expect(screen.getAllByText('—')).toHaveLength(5);
  });

  it('memaparkan saiz dokumen dalam unit byte apabila kurang daripada 1 KB', () => {
    const smallDocument: RunnerLicenseVerificationDetail = {
      ...licenseDetail,
      size_bytes: 512
    };

    render(<RunnerLicenseDetails detail={smallDocument} />);

    expect(screen.getByText('512 B')).toBeTruthy();
  });
});
