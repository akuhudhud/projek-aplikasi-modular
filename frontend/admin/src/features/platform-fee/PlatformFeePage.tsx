
import { useCallback, useEffect, useState } from 'react';

import { getApiError } from '../../services/adminApiClient';
import {
  getPlatformFee,
  getPlatformFeeHistory,
  updatePlatformFee
} from '../../services/adminPlatformFeeApi';

import type {
  PlatformFeeHistoryItem,
  PlatformFeeSetting
} from '../../services/adminPlatformFeeApi';

interface PlatformFeePageProps {
  canManage: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('ms-MY');
}

function formatRate(value: string | null): string {
  if (value === null) return 'Belum ditetapkan';

  return `${Number(value).toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}%`;
}

export default function PlatformFeePage({
  canManage
}: PlatformFeePageProps) {
  const [setting, setSetting] = useState<PlatformFeeSetting | null>(null);
  const [history, setHistory] = useState<PlatformFeeHistoryItem[]>([]);

  const [feeRate, setFeeRate] = useState('');
  const [reason, setReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');

    try {
      const [currentSetting, historyItems] = await Promise.all([
        getPlatformFee(),
        getPlatformFeeHistory(50)
      ]);

      setSetting(currentSetting);
      setFeeRate(currentSetting.fee_rate);
      setHistory(historyItems);
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!canManage || saving) return;

    const normalizedRate = feeRate.trim();

    if (!/^\d{1,3}(?:\.\d{1,4})?$/.test(normalizedRate)) {
      setError('Masukkan kadar yang sah sehingga 4 tempat perpuluhan.');
      return;
    }

    const numericRate = Number(normalizedRate);

    if (!Number.isFinite(numericRate) || numericRate < 0 || numericRate > 100) {
      setError('Platform Fee mestilah antara 0% hingga 100%.');
      return;
    }

    if (setting && Number(setting.fee_rate) === numericRate) {
      setError('Kadar baharu sama dengan kadar semasa.');
      return;
    }

    const confirmed = window.confirm(
      `Sahkan perubahan Platform Fee kepada ${numericRate}%?`
    );

    if (!confirmed) return;

    setSaving(true);
    setError('');
    setMessage('');

    try {
      await updatePlatformFee(normalizedRate, reason);

      setMessage('Platform Fee berjaya dikemas kini.');
      setReason('');

      await loadData();
    } catch (err) {
      setError(getApiError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <div>
          <span className="dashboard-page__eyebrow">
            PENGURUSAN KEWANGAN
          </span>
          <h2>Platform Fee</h2>
          <p>
            Tetapkan kadar Platform Fee yang digunakan untuk Award
            Custom Delivery seterusnya.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          disabled={loading || saving}
          onClick={() => void loadData()}
        >
          Muat Semula
        </button>
      </div>

      {error && (
        <div className="admin-alert admin-alert--error" role="alert">
          {error}
        </div>
      )}

      {message && (
        <div className="admin-alert admin-alert--success" role="status">
          {message}
        </div>
      )}

      {loading ? (
        <div className="admin-state" role="status">
          Memuatkan tetapan Platform Fee...
        </div>
      ) : (
        <>
          <section className="account-detail">
            <span className="dashboard-page__eyebrow">
              KADAR SEMASA
            </span>

            <h3 style={{ fontSize: '2rem', margin: '12px 0' }}>
              {setting ? formatRate(setting.fee_rate) : '—'}
            </h3>

            <p>
              Kemaskini terakhir: {formatDate(setting?.updated_at ?? null)}
            </p>

            {canManage ? (
              <form onSubmit={handleSubmit}>
                <h3>Kemas Kini Platform Fee</h3>

                <label>
                  Kadar Platform Fee (%)
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.0001"
                    required
                    value={feeRate}
                    onChange={(event) => setFeeRate(event.target.value)}
                    disabled={saving}
                    placeholder="Contoh: 20"
                  />
                </label>

                <label>
                  Alasan Perubahan
                  <textarea
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    rows={3}
                    maxLength={1000}
                    disabled={saving}
                    placeholder="Nyatakan sebab perubahan kadar (pilihan)."
                  />
                </label>

                <div className="admin-record__actions">
                  <button
                    type="submit"
                    className="admin-button admin-button--primary"
                    disabled={saving}
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Kadar'}
                  </button>

                  <button
                    type="button"
                    className="admin-button"
                    disabled={saving}
                    onClick={() => {
                      setFeeRate(setting?.fee_rate ?? '');
                      setReason('');
                      setError('');
                    }}
                  >
                    Reset
                  </button>
                </div>
              </form>
            ) : (
              <p>
                Akaun ini hanya mempunyai kebenaran melihat tetapan.
              </p>
            )}
          </section>

          <section>
            <div className="admin-page__heading">
              <div>
                <h3>Sejarah Perubahan</h3>
                <p>Rekod perubahan kadar Platform Fee.</p>
              </div>
            </div>

            {history.length === 0 ? (
              <div className="admin-state">
                Tiada sejarah perubahan.
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>Sejarah kadar Platform Fee</caption>
                  <thead>
                    <tr>
                      <th>Tarikh</th>
                      <th>Kadar Sebelum</th>
                      <th>Kadar Baharu</th>
                      <th>Pentadbir</th>
                      <th>Alasan</th>
                    </tr>
                  </thead>

                  <tbody>
                    {history.map((item) => (
                      <tr key={item.history_id}>
                        <td>{formatDate(item.changed_at)}</td>
                        <td>{formatRate(item.previous_rate)}</td>
                        <td>
                          <strong>{formatRate(item.new_rate)}</strong>
                        </td>
                        <td>
                          {item.changed_by?.profile_name ?? 'Sistem'}
                        </td>
                        <td>{item.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </section>
  );
}
