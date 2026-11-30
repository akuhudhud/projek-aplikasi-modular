
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  getRunnerLicenseDocument: vi.fn(),
  getRunnerLicenseVerification: vi.fn(),
  getApiError: vi.fn()
}));

vi.mock('../../../src/services/adminApi', () => ({
  getRunnerLicenseDocument: mocks.getRunnerLicenseDocument,
  getRunnerLicenseVerification: mocks.getRunnerLicenseVerification,
  getApiError: mocks.getApiError
}));

import useRunnerLicense from '../../../src/features/runner-applications/hooks/useRunnerLicense';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;

  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  return { promise, resolve, reject };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  vi.clearAllMocks();

  vi.stubGlobal('URL', {
    createObjectURL: vi.fn(() => 'blob:runner-document'),
    revokeObjectURL: vi.fn()
  });
});

describe('useRunnerLicense document preview', () => {
  it('does not display a document after the pending request is closed', async () => {
    const pending = deferred<Blob>();

    mocks.getRunnerLicenseDocument.mockReturnValue(pending.promise);

    const { result } = renderHook(() =>
      useRunnerLicense({ canReview: true })
    );

    act(() => {
      void result.current.showLicenseDocument('runner-A');
    });

    expect(result.current.documentLoadingId).toBe('runner-A');

    act(() => {
      result.current.clearDocumentPreview();
    });

    expect(result.current.documentLoadingId).toBe('');

    await act(async () => {
      pending.resolve(new Blob(['runner A document'], {
        type: 'application/pdf'
      }));

      await pending.promise;
    });

    expect(result.current.documentPreview).toBeNull();
    expect(result.current.documentLoadingId).toBe('');
  });

  it('does not allow an older runner document response to replace the newer runner preview', async () => {
    const firstRequest = deferred<Blob>();
    const secondRequest = deferred<Blob>();

    mocks.getRunnerLicenseDocument.mockImplementation(
      (accountId: string) => {
        return accountId === 'runner-A'
          ? firstRequest.promise
          : secondRequest.promise;
      }
    );

    const { result } = renderHook(() =>
      useRunnerLicense({ canReview: true })
    );

    act(() => {
      void result.current.showLicenseDocument('runner-A');
    });

    act(() => {
      result.current.clearDocumentPreview();
    });

    act(() => {
      void result.current.showLicenseDocument('runner-B');
    });

    await act(async () => {
      firstRequest.resolve(new Blob(['runner A'], {
        type: 'application/pdf'
      }));

      await firstRequest.promise;
    });

    expect(result.current.documentPreview).toBeNull();

    await act(async () => {
      secondRequest.resolve(new Blob(['runner B'], {
        type: 'application/pdf'
      }));

      await secondRequest.promise;
    });

    expect(result.current.documentPreview).toEqual({
      accountId: 'runner-B',
      url: 'blob:runner-document',
      mimeType: 'application/pdf'
    });

    expect(result.current.documentLoadingId).toBe('');
  });

  it('does not load documents without review permission', async () => {
    const { result } = renderHook(() =>
      useRunnerLicense({ canReview: false })
    );

    await act(async () => {
      await result.current.showLicenseDocument('runner-A');
    });

    expect(mocks.getRunnerLicenseDocument).not.toHaveBeenCalled();
    expect(result.current.documentPreview).toBeNull();
  });
});
