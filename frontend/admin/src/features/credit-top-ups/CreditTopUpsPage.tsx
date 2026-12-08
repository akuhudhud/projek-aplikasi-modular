
import { useEffect, useRef, useState } from 'react';

import {
  approveCreditTopUp,
  getApiError,
  getCreditTopUpProof,
  getCreditTopUps,
  rejectCreditTopUp
} from '../../services/adminApi';

import type {
  CreditTopUpRequest,
  CreditTopUpStatus,
  CreditTopUpPagination
} from '../../services/adminCreditTopUpApi';

const EMPTY_PAGINATION: CreditTopUpPagination = {
  current_page: 1,
  last_page: 1,
  per_page: 20,
  total: 0
};

const STATUS_TABS: {
  value: CreditTopUpStatus;
  label: string;
}[] = [
  { value: 'PENDING', label: 'Menunggu Semakan' },
  { value: 'APPROVED', label: 'Diluluskan' },
  { value: 'REJECTED', label: 'Ditolak' },
  { value: 'ALL', label: 'Semua' }
];

interface ProofPreview {
  url: string;
  mimeType: string;
}

function formatDate(value: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('ms-MY');
}

function formatAmount(
  amount: string | number,
  currency: string
): string {
  const value = Number(amount);

  if (!Number.isFinite(value)) return String(amount);

  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency
  }).format(value);
}

function formatStatus(status: string): string {
  switch (status) {
    case 'PENDING':
      return 'Menunggu Semakan';
    case 'APPROVED':
      return 'Diluluskan';
    case 'REJECTED':
      return 'Ditolak';
    default:
      return status;
  }
}

export default function CreditTopUpsPage() {
  const [items, setItems] = useState<CreditTopUpRequest[]>([]);
  const [pagination, setPagination] =
    useState<CreditTopUpPagination>(EMPTY_PAGINATION);

  const [activeStatus, setActiveStatus] =
    useState<CreditTopUpStatus>('PENDING');

  const [page, setPage] = useState(1);
  const [selected, setSelected] =
    useState<CreditTopUpRequest | null>(null);

  const [proof, setProof] = useState<ProofPreview | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  const [loading, setLoading] = useState(true);
  const [proofLoading, setProofLoading] = useState(false);
  const [working, setWorking] = useState(false);

  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const requestId = useRef(0);
  const proofRequestId = useRef(0);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;

    return () => {
      mounted.current = false;
      requestId.current += 1;
      proofRequestId.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!proof?.url) return;

    return () => {
      window.URL.revokeObjectURL(proof.url);
    };
  }, [proof?.url]);

  async function loadTopUps(
    nextPage = page,
    nextStatus = activeStatus
  ) {
    const currentRequest = ++requestId.current;

    setLoading(true);
    setError('');

    try {
      const result = await getCreditTopUps({
        status: nextStatus,
        page: nextPage,
        per_page: 20
      });

      if (
        !mounted.current ||
        currentRequest !== requestId.current
      ) {
        return;
      }

      setItems(result.items);
      setPagination(result.pagination);
      setPage(result.pagination.current_page);
    } catch (err) {
      if (
        mounted.current &&
        currentRequest === requestId.current
      ) {
        setError(getApiError(err));
      }
    } finally {
      if (
        mounted.current &&
        currentRequest === requestId.current
      ) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadTopUps(1, 'PENDING');
    // Initial queue.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function changeStatus(status: CreditTopUpStatus) {
    setActiveStatus(status);
    setPage(1);
    setSelected(null);
    setProof(null);
    setRejectionReason('');
    setMessage('');
    setError('');

    void loadTopUps(1, status);
  }

  async function openProof(item: CreditTopUpRequest) {
    const currentRequest = ++proofRequestId.current;

    setSelected(item);
    setProof(null);
    setProofLoading(true);
    setError('');

    try {
      const blob = await getCreditTopUpProof(item.top_up_id);

      if (
        !mounted.current ||
        currentRequest !== proofRequestId.current
      ) {
        return;
      }

      const url = window.URL.createObjectURL(blob);

      setProof({
        url,
        mimeType: blob.type.toLowerCase()
      });
    } catch (err) {
      if (
        mounted.current &&
        currentRequest === proofRequestId.current
      ) {
        setError(getApiError(err));
      }
    } finally {
      if (
        mounted.current &&
        currentRequest === proofRequestId.current
      ) {
        setProofLoading(false);
      }
    }
  }

  function closeDetail() {
    proofRequestId.current += 1;
    setSelected(null);
    setProof(null);
    setProofLoading(false);
    setRejectionReason('');
    setError('');
  }

  async function handleApprove() {
    if (!selected || selected.status !== 'PENDING' || working) {
      return;
    }

    const confirmed = window.confirm(
      `Luluskan Top Up ${selected.reference_code} sebanyak ${
        formatAmount(selected.amount, selected.currency)
      }?`
    );

    if (!confirmed) return;

    setWorking(true);
    setError('');
    setMessage('');

    try {
      await approveCreditTopUp(selected.top_up_id);

      if (!mounted.current) return;

      setMessage('Top Up berjaya diluluskan. Credit telah dikreditkan kepada Runner.');

      closeDetail();
      await loadTopUps(page, activeStatus);
    } catch (err) {
      if (mounted.current) {
        setError(getApiError(err));
      }
    } finally {
      if (mounted.current) {
        setWorking(false);
      }
    }
  }

  async function handleReject() {
    if (!selected || selected.status !== 'PENDING' || working) {
      return;
    }

    const reason = rejectionReason.trim();

    if (reason.length < 3) {
      setError('Alasan penolakan wajib diisi sekurang-kurangnya 3 aksara.');
      return;
    }

    setWorking(true);
    setError('');
    setMessage('');

    try {
      await rejectCreditTopUp(selected.top_up_id, reason);

      if (!mounted.current) return;

      setMessage('Permohonan Top Up telah ditolak.');

      closeDetail();
      await loadTopUps(page, activeStatus);
    } catch (err) {
      if (mounted.current) {
        setError(getApiError(err));
      }
    } finally {
      if (mounted.current) {
        setWorking(false);
      }
    }
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <div>
          <span className="dashboard-page__eyebrow">
            PENGURUSAN KEWANGAN RUNNER
          </span>
          <h2>Top Up Credit</h2>
          <p>
            Semak bukti pembayaran dan urus permohonan tambah nilai Credit Runner.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          disabled={loading || working}
          onClick={() => void loadTopUps(page, activeStatus)}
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

      <div className="admin-tabs" aria-label="Tapisan status Top Up">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            className={`admin-tab ${
              activeStatus === tab.value ? 'admin-tab--active' : ''
            }`}
            aria-pressed={activeStatus === tab.value}
            disabled={loading || working}
            onClick={() => changeStatus(tab.value)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {selected ? (
        <section className="account-detail">
          <div className="admin-page__heading">
            <div>
              <span className="dashboard-page__eyebrow">
                BUTIRAN PERMOHONAN TOP UP
              </span>
              <h3>{selected.reference_code}</h3>
              <p>{formatStatus(selected.status)}</p>
            </div>

            <button
              type="button"
              className="admin-button"
              onClick={closeDetail}
            >
              Kembali ke Senarai
            </button>
          </div>

          <div className="admin-record__details">
            <div>
              <small>Nama Runner</small>
              <strong>
                {selected.account?.profile_name || 'Tidak diketahui'}
              </strong>
            </div>

            <div>
              <small>Nombor Telefon</small>
              <strong>{selected.account?.phone || '—'}</strong>
            </div>

            <div>
              <small>E-mel</small>
              <strong>{selected.account?.email || '—'}</strong>
            </div>

            <div>
              <small>Jumlah Top Up</small>
              <strong>
                {formatAmount(selected.amount, selected.currency)}
              </strong>
            </div>

            <div>
              <small>Kaedah Pembayaran</small>
              <strong>{selected.payment_method}</strong>
            </div>

            <div>
              <small>Rujukan Pembayaran</small>
              <strong>{selected.payment_reference || '—'}</strong>
            </div>

            <div>
              <small>Tarikh Permohonan</small>
              <strong>{formatDate(selected.created_at)}</strong>
            </div>

            <div>
              <small>Tarikh Semakan</small>
              <strong>{formatDate(selected.reviewed_at)}</strong>
            </div>

            <div>
              <small>Disemak Oleh</small>
              <strong>{selected.reviewer?.profile_name || '—'}</strong>
            </div>

            {selected.rejection_reason && (
              <div>
                <small>Alasan Penolakan</small>
                <strong>{selected.rejection_reason}</strong>
              </div>
            )}
          </div>

          <div>
            <h3>Bukti Pembayaran</h3>

            {proofLoading && (
              <div className="admin-state" role="status">
                Memuatkan bukti pembayaran...
              </div>
            )}

            {!proofLoading && !proof && (
              <button
                type="button"
                className="admin-button"
                onClick={() => void openProof(selected)}
              >
                Papar Bukti Pembayaran
              </button>
            )}

            {proof && proof.mimeType.startsWith('image/') && (
              <div>
                <img
                  src={proof.url}
                  alt="Bukti pembayaran Top Up"
                  style={{
                    display: 'block',
                    maxWidth: '100%',
                    maxHeight: '600px',
                    objectFit: 'contain'
                  }}
                />
              </div>
            )}

            {proof && proof.mimeType === 'application/pdf' && (
              <iframe
                title="Bukti pembayaran Top Up PDF"
                src={proof.url}
                style={{
                  width: '100%',
                  height: '600px',
                  border: '1px solid #ccc'
                }}
              />
            )}

            {proof &&
              !proof.mimeType.startsWith('image/') &&
              proof.mimeType !== 'application/pdf' && (
                <div className="admin-alert admin-alert--error">
                  Format bukti pembayaran tidak dapat dipaparkan.
                </div>
              )}
          </div>

          {selected.status === 'PENDING' && (
            <div>
              <h3>Tindakan Semakan</h3>

              <label>
                Alasan Penolakan
                <textarea
                  value={rejectionReason}
                  onChange={(event) =>
                    setRejectionReason(event.target.value)
                  }
                  rows={4}
                  maxLength={1000}
                  placeholder="Wajib diisi jika permohonan ditolak."
                  disabled={working}
                />
              </label>

              <div className="admin-record__actions">
                <button
                  type="button"
                  className="admin-button admin-button--primary"
                  disabled={working}
                  onClick={() => void handleApprove()}
                >
                  {working ? 'Memproses...' : 'Luluskan Top Up'}
                </button>

                <button
                  type="button"
                  className="admin-button"
                  disabled={working}
                  onClick={() => void handleReject()}
                >
                  {working ? 'Memproses...' : 'Tolak Permohonan'}
                </button>
              </div>
            </div>
          )}
        </section>
      ) : (
        <>
          {loading ? (
            <div className="admin-state" role="status">
              Memuatkan permohonan Top Up...
            </div>
          ) : items.length === 0 ? (
            <div className="admin-state" role="status">
              <h3>Tiada permohonan Top Up</h3>
              <p>Tiada rekod untuk status yang dipilih.</p>
            </div>
          ) : (
            <>
              <p className="admin-page__footnote">
                Jumlah rekod: {pagination.total}
              </p>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>Senarai permohonan Top Up Credit</caption>
                  <thead>
                    <tr>
                      <th>Rujukan</th>
                      <th>Runner</th>
                      <th>Telefon</th>
                      <th>Jumlah</th>
                      <th>Rujukan Pembayaran</th>
                      <th>Tarikh</th>
                      <th>Status</th>
                      <th>Tindakan</th>
                    </tr>
                  </thead>

                  <tbody>
                    {items.map((item) => (
                      <tr key={item.top_up_id}>
                        <td>
                          <strong>{item.reference_code}</strong>
                        </td>
                        <td>
                          {item.account?.profile_name || 'Tidak diketahui'}
                        </td>
                        <td>{item.account?.phone || '—'}</td>
                        <td>
                          {formatAmount(item.amount, item.currency)}
                        </td>
                        <td>{item.payment_reference || '—'}</td>
                        <td>{formatDate(item.created_at)}</td>
                        <td>
                          <span className="admin-status">
                            {formatStatus(item.status)}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            onClick={() => void openProof(item)}
                          >
                            Semak
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="admin-record__actions">
                <button
                  type="button"
                  className="admin-button"
                  disabled={loading || page <= 1}
                  onClick={() => void loadTopUps(page - 1)}
                >
                  Sebelum
                </button>

                <span className="admin-page__footnote">
                  Halaman {pagination.current_page} daripada {pagination.last_page}
                </span>

                <button
                  type="button"
                  className="admin-button"
                  disabled={loading || page >= pagination.last_page}
                  onClick={() => void loadTopUps(page + 1)}
                >
                  Seterusnya
                </button>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
