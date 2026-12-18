
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import RunnerApplicationsTabs from '../src/features/runner-applications/components/RunnerApplicationsTabs';

afterEach(() => {
  cleanup();
});

describe('RunnerApplicationsTabs', () => {
  it('memaparkan kedua-dua tab dengan status aktif yang betul', () => {
    render(
      <RunnerApplicationsTabs
        activeTab="applications"
        onTabChange={vi.fn()}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });
    const directoryTab = screen.getByRole('tab', {
      name: 'Senarai Runner'
    });

    expect(applicationsTab.getAttribute('aria-selected')).toBe('true');
    expect(applicationsTab.getAttribute('tabindex')).toBe('0');
    expect(directoryTab.getAttribute('aria-selected')).toBe('false');
    expect(directoryTab.getAttribute('tabindex')).toBe('-1');
  });

  it('memanggil onTabChange apabila tab diklik', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="applications"
        onTabChange={onTabChange}
      />
    );

    fireEvent.click(
      screen.getByRole('tab', { name: 'Senarai Runner' })
    );

    expect(onTabChange).toHaveBeenCalledWith('directory');
  });

  it('bergerak ke tab seterusnya menggunakan ArrowRight', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="applications"
        onTabChange={onTabChange}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });
    const directoryTab = screen.getByRole('tab', {
      name: 'Senarai Runner'
    });

    applicationsTab.focus();
    fireEvent.keyDown(applicationsTab, { key: 'ArrowRight' });

    expect(document.activeElement).toBe(directoryTab);
    expect(onTabChange).toHaveBeenCalledWith('directory');
  });

  it('bergerak ke tab sebelumnya menggunakan ArrowLeft', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="directory"
        onTabChange={onTabChange}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });
    const directoryTab = screen.getByRole('tab', {
      name: 'Senarai Runner'
    });

    directoryTab.focus();
    fireEvent.keyDown(directoryTab, { key: 'ArrowLeft' });

    expect(document.activeElement).toBe(applicationsTab);
    expect(onTabChange).toHaveBeenCalledWith('applications');
  });

  it('bergerak ke tab pertama menggunakan Home', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="directory"
        onTabChange={onTabChange}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });
    const directoryTab = screen.getByRole('tab', {
      name: 'Senarai Runner'
    });

    directoryTab.focus();
    fireEvent.keyDown(directoryTab, { key: 'Home' });

    expect(document.activeElement).toBe(applicationsTab);
    expect(onTabChange).toHaveBeenCalledWith('applications');
  });

  it('bergerak ke tab terakhir menggunakan End', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="applications"
        onTabChange={onTabChange}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });
    const directoryTab = screen.getByRole('tab', {
      name: 'Senarai Runner'
    });

    applicationsTab.focus();
    fireEvent.keyDown(applicationsTab, { key: 'End' });

    expect(document.activeElement).toBe(directoryTab);
    expect(onTabChange).toHaveBeenCalledWith('directory');
  });

  it('mengekalkan fokus dan tidak menukar tab untuk kekunci lain', () => {
    const onTabChange = vi.fn();

    render(
      <RunnerApplicationsTabs
        activeTab="applications"
        onTabChange={onTabChange}
      />
    );

    const applicationsTab = screen.getByRole('tab', {
      name: 'Permohonan'
    });

    applicationsTab.focus();
    fireEvent.keyDown(applicationsTab, { key: 'Enter' });

    expect(document.activeElement).toBe(applicationsTab);
    expect(onTabChange).not.toHaveBeenCalled();
  });
});
