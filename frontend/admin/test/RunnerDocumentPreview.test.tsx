

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import RunnerDocumentPreview from '../src/features/runner-applications/components/RunnerDocumentPreview';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('RunnerDocumentPreview', () => {
  it('memaparkan dokumen imej', () => {
    render(
      <RunnerDocumentPreview
        url="https://example.com/license.jpg"
        mimeType="image/jpeg"
        onClose={() => undefined}
      />
    );

    const image = screen.getByRole('img', {
      name: 'Dokumen lesen Runner'
    });

    expect(image.getAttribute('src')).toBe(
      'https://example.com/license.jpg'
    );
  });

  it('memaparkan dokumen PDF dengan toolbar tersembunyi', () => {
    render(
      <RunnerDocumentPreview
        url="https://example.com/license.pdf"
        mimeType="application/pdf"
        onClose={() => undefined}
      />
    );

    const frame = screen.getByTitle(
      'Paparan dokumen lesen Runner'
    );

    expect(frame.getAttribute('src')).toBe(
      'https://example.com/license.pdf#toolbar=0&navpanes=0'
    );
  });

  it('memaparkan amaran untuk format dokumen tidak disokong', () => {
    render(
      <RunnerDocumentPreview
        url="https://example.com/license.docx"
        mimeType="application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        onClose={() => undefined}
      />
    );

    expect(screen.getByRole('alert').textContent).toBe(
      'Format dokumen ini tidak disokong untuk paparan.'
    );

    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByTitle('Paparan dokumen lesen Runner')).toBeNull();
  });

  it('memanggil onClose apabila butang tutup ditekan', () => {
    const onClose = vi.fn();

    render(
      <RunnerDocumentPreview
        url="https://example.com/license.jpg"
        mimeType="image/jpeg"
        onClose={onClose}
      />
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Tutup Paparan' })
    );

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
