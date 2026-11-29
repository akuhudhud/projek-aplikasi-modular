
import { useEffect, useRef, useState } from 'react';

import {
  getApiError,
  getMarketplaceRequests,
  getMarketplaceRequestDetail
} from '../../services/adminApi';

import type {
  MarketplaceRequestFilters,
  MarketplaceRequestSummary,
  MarketplaceRequestDetail,
  MarketplaceRequestPagination
} from '../../services/adminMarketplaceRequestApi';

const EMPTY_PAGINATION: MarketplaceRequestPagination = {
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: null,
  to: null
};

const EMPTY_FILTERS: MarketplaceRequestFilters = {
  search: '',
  status: undefined,
  task_class: undefined,
  date_from: '',
  date_to: '',
  page: 1,
  per_page: 25
};

function formatStatus(status: string): string {
  return status.replace(/_/g, ' ');
}

function formatDate(value: string | null): string {
  if (!value) return '—';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString('ms-MY');
}

function formatAmount(
  amount: string | number | null,
  currency = 'MYR'
): string {
  if (amount === null || amount === undefined) return '—';

  const value = Number(amount);

  if (!Number.isFinite(value)) return String(amount);

  return new Intl.NumberFormat('ms-MY', {
    style: 'currency',
    currency
  }).format(value);
}

function formatPersonName(
  person: { profile_name: string } | null
): string {
  return person?.profile_name || 'Tidak diketahui';
}

function formatLocation(value: Record<string, unknown> | null): string {
  if (!value) return 'Tiada maklumat';

  return Object.entries(value)
    .map(([key, item]) => {
      if (
        item === null ||
        item === undefined ||
        typeof item === 'object'
      ) {
        return null;
      }

      return `${key}: ${String(item)}`;
    })
    .filter(Boolean)
    .join(' · ') || 'Maklumat lokasi tersedia';
}

export default function MarketplaceRequestsPage() {
  const [requests, setRequests] = useState<MarketplaceRequestSummary[]>([]);
  const [pagination, setPagination] =
    useState<MarketplaceRequestPagination>(EMPTY_PAGINATION);

  const [filters, setFilters] =
    useState<MarketplaceRequestFilters>(EMPTY_FILTERS);

  const [searchInput, setSearchInput] = useState('');

  const [detail, setDetail] =
    useState<MarketplaceRequestDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const requestId = useRef(0);
  const detailRequestId = useRef(0);

  async function loadRequests(
    nextFilters: MarketplaceRequestFilters = filters
  ) {
    const currentRequestId = ++requestId.current;

    setLoading(true);
    setError('');

    try {
      const result = await getMarketplaceRequests(nextFilters);

      if (currentRequestId !== requestId.current) return;

      setRequests(result.requests);
      setPagination(result.pagination);
      setFilters(nextFilters);
    } catch (err) {
      if (currentRequestId === requestId.current) {
        setError(getApiError(err));
      }
    } finally {
      if (currentRequestId === requestId.current) {
        setLoading(false);
      }
    }
  }

  async function openDetail(requestIdValue: string) {
    const currentRequestId = ++detailRequestId.current;

    setDetail(null);
    setDetailLoading(true);
    setError('');

    try {
      const result = await getMarketplaceRequestDetail(requestIdValue);

      if (currentRequestId !== detailRequestId.current) return;

      setDetail(result);
    } catch (err) {
      if (currentRequestId === detailRequestId.current) {
        setError(getApiError(err));
      }
    } finally {
      if (currentRequestId === detailRequestId.current) {
        setDetailLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadRequests(EMPTY_FILTERS);

    return () => {
      requestId.current += 1;
      detailRequestId.current += 1;
    };
    // Initial page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyFilters() {
    const nextFilters: MarketplaceRequestFilters = {
      ...filters,
      search: searchInput.trim(),
      page: 1
    };

    void loadRequests(nextFilters);
  }

  function resetFilters() {
    setSearchInput('');
    void loadRequests(EMPTY_FILTERS);
  }

  function changePage(nextPage: number) {
    void loadRequests({
      ...filters,
      page: nextPage
    });
  }

  function closeDetail() {
    detailRequestId.current += 1;
    setDetail(null);
    setDetailLoading(false);
    setError('');
  }

  return (
    <section className="admin-page">
      <div className="admin-page__heading">
        <div>
          <span className="dashboard-page__eyebrow">
            MARKETPLACE MANAGEMENT
          </span>

          <h2>Permintaan Marketplace</h2>

          <p>
            Pemantauan permintaan pelanggan dan sebut harga Runner.
            Paparan pentadbiran adalah read-only.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          onClick={() => {
            if (detail) {
              void openDetail(detail.request_id);
            } else {
              void loadRequests(filters);
            }
          }}
          disabled={loading || detailLoading}
        >
          Muat Semula
        </button>
      </div>

      {error && (
        <div className="admin-alert admin-alert--error" role="alert">
          {error}
        </div>
      )}

      {detail && (
        <section className="account-detail">
          <div className="admin-page__heading">
            <div>
              <span className="dashboard-page__eyebrow">
                BUTIRAN PERMINTAAN
              </span>

              <h3>{detail.description || 'Permintaan Marketplace'}</h3>

              <p>{detail.request_id}</p>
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
              <small>Status</small>
              <strong>{formatStatus(detail.status)}</strong>
            </div>

            <div>
              <small>Kelas Tugasan</small>
              <strong>{formatStatus(detail.task_class)}</strong>
            </div>

            <div>
              <small>Pelanggan</small>
              <strong>{formatPersonName(detail.customer)}</strong>
            </div>

            <div>
              <small>Runner Sasaran</small>
              <strong>{formatPersonName(detail.target_runner)}</strong>
            </div>

            <div>
              <small>Jumlah Sebut Harga</small>
              <strong>{detail.quotation_summary.count}</strong>
            </div>

            <div>
              <small>Jumlah Nilai Sebut Harga</small>
              <strong>
                {formatAmount(detail.quotation_summary.total_amount)}
              </strong>
            </div>

            <div>
              <small>Dicipta Pada</small>
              <strong>{formatDate(detail.created_at)}</strong>
            </div>

            <div>
              <small>Tarikh Luput</small>
              <strong>{formatDate(detail.expires_at)}</strong>
            </div>

            <div>
              <small>Tarikh Dianugerahkan</small>
              <strong>{formatDate(detail.awarded_at)}</strong>
            </div>

            <div>
              <small>Tarikh Dibatalkan</small>
              <strong>{formatDate(detail.cancelled_at)}</strong>
            </div>
          </div>

          <div>
            <h3>Lokasi dan Maklumat Tugasan</h3>

            <div className="admin-record__details">
              <div>
                <small>Pickup</small>
                <strong>
                  {formatLocation(detail.locations.pickup)}
                </strong>
              </div>

              <div>
                <small>Delivery</small>
                <strong>
                  {formatLocation(detail.locations.delivery)}
                </strong>
              </div>

              <div>
                <small>Maklumat Tugasan</small>
                <strong>
                  {formatLocation(detail.locations.task)}
                </strong>
              </div>
            </div>
          </div>

          <div>
            <h3>Senarai Sebut Harga</h3>

            {detail.quotations.length === 0 ? (
              <div className="admin-state">
                Tiada sebut harga diterima.
              </div>
            ) : (
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>
                    Sebut harga yang diterima bagi permintaan ini
                  </caption>

                  <thead>
                    <tr>
                      <th scope="col">Runner</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tarikh</th>
                      <th scope="col">Tarikh Luput</th>
                    </tr>
                  </thead>

                  <tbody>
                    {detail.quotations.map((quotation) => (
                      <tr key={quotation.quotation_id}>
                        <td>
                          {formatPersonName(quotation.runner)}
                        </td>

                        <td>
                          {formatAmount(
                            quotation.amount,
                            quotation.currency
                          )}
                        </td>

                        <td>
                          <span className="admin-status">
                            {formatStatus(quotation.status)}
                          </span>
                        </td>

                        <td>{formatDate(quotation.created_at)}</td>

                        <td>{formatDate(quotation.expires_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      )}

      {detailLoading && (
        <div className="admin-state" role="status">
          Memuatkan butiran permintaan...
        </div>
      )}

      {!detail && !detailLoading && (
        <>
          <div className="admin-filters">
            <label>
              Carian
              <input
                type="search"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') applyFilters();
                }}
                placeholder="Cari ID atau penerangan..."
              />
            </label>

            <label>
              Status
              <select
                value={filters.status || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    status: event.target.value
                      ? event.target.value as MarketplaceRequestFilters['status']
                      : undefined
                  }));
                }}
              >
                <option value="">Semua Status</option>
                <option value="OPEN">OPEN</option>
                <option value="AWARDED">AWARDED</option>
                <option value="CANCELLED">CANCELLED</option>
                <option value="EXPIRED">EXPIRED</option>
              </select>
            </label>

            <label>
              Kelas Tugasan
              <select
                value={filters.task_class || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    task_class: event.target.value
                      ? event.target.value as MarketplaceRequestFilters['task_class']
                      : undefined
                  }));
                }}
              >
                <option value="">Semua Kelas</option>
                <option value="PICKUP_DELIVERY">PICKUP_DELIVERY</option>
                <option value="NON_DELIVERY">NON_DELIVERY</option>
              </select>
            </label>

            <label>
              Dari Tarikh
              <input
                type="date"
                value={filters.date_from || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    date_from: event.target.value
                  }));
                }}
              />
            </label>

            <label>
              Hingga Tarikh
              <input
                type="date"
                value={filters.date_to || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    date_to: event.target.value
                  }));
                }}
              />
            </label>

            <button
              type="button"
              className="admin-button admin-button--primary"
              onClick={applyFilters}
              disabled={loading}
            >
              Cari
            </button>

            <button
              type="button"
              className="admin-button"
              onClick={resetFilters}
              disabled={loading}
            >
              Reset
            </button>
          </div>

          {loading ? (
            <div className="admin-state" role="status">
              Memuatkan permintaan Marketplace...
            </div>
          ) : requests.length === 0 ? (
            <div className="admin-state" role="status">
              <h3>Tiada permintaan ditemui</h3>
              <p>
                Tiada rekod yang sepadan dengan tapisan semasa.
              </p>
            </div>
          ) : (
            <>
              <p className="admin-page__footnote">
                Memaparkan {pagination.from ?? 0}–{pagination.to ?? 0}
                {' '}daripada {pagination.total} permintaan.
              </p>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>
                    Senarai permintaan Marketplace
                  </caption>

                  <thead>
                    <tr>
                      <th scope="col">ID Permintaan</th>
                      <th scope="col">Tarikh</th>
                      <th scope="col">Pelanggan</th>
                      <th scope="col">Kelas</th>
                      <th scope="col">Penerangan</th>
                      <th scope="col">Sebut Harga</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tindakan</th>
                    </tr>
                  </thead>

                  <tbody>
                    {requests.map((request) => (
                      <tr key={request.request_id}>
                        <td>
                          <strong>{request.request_id}</strong>
                        </td>

                        <td>{formatDate(request.created_at)}</td>

                        <td>
                          {formatPersonName(request.customer)}
                        </td>

                        <td>{formatStatus(request.task_class)}</td>

                        <td>
                          {request.description || '—'}
                        </td>

                        <td>
                          {request.quotation_count}
                        </td>

                        <td>
                          <span className="admin-status">
                            {formatStatus(request.status)}
                          </span>
                        </td>

                        <td>
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            onClick={() => {
                              void openDetail(request.request_id);
                            }}
                          >
                            Lihat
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
                  disabled={
                    loading || pagination.current_page <= 1
                  }
                  onClick={() => changePage(pagination.current_page - 1)}
                >
                  Sebelum
                </button>

                <span className="admin-page__footnote">
                  Halaman {pagination.current_page}
                  {' '}daripada {pagination.last_page}
                </span>

                <button
                  type="button"
                  className="admin-button"
                  disabled={
                    loading ||
                    pagination.current_page >= pagination.last_page
                  }
                  onClick={() => changePage(pagination.current_page + 1)}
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
