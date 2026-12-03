import { useEffect, useRef, useState } from 'react';

import {
  getApiError,
  getCustomDeliveries,
  getCustomDeliveryDetail
} from '../../services/adminApi';

import type {
  CustomDeliveryFilters,
  CustomDeliveryStatus,
  FeeDebitStatus,
  CustomDeliverySummary,
  CustomDeliveryDetail,
  CustomDeliveryPagination
} from '../../services/adminCustomDeliveryApi';

const EMPTY_PAGINATION: CustomDeliveryPagination = {
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: null,
  to: null
};

const EMPTY_FILTERS: CustomDeliveryFilters = {
  search: '',
  status: undefined,
  fee_debit_status: undefined,
  date_from: '',
  date_to: '',
  page: 1,
  per_page: 25
};

const DELIVERY_STATUSES: CustomDeliveryStatus[] = [
  'OPEN',
  'AWARDED',
  'ASSIGNED',
  'TO_PICKUP',
  'ARRIVED_PICKUP',
  'TO_DROP',
  'ARRIVED_DROP',
  'COMPLETED',
  'CANCELLED',
  'EXPIRED'
];

function formatStatus(value: string): string {
  return value.replace(/_/g, ' ');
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

function formatPerson(
  person: { profile_name: string } | null
): string {
  return person?.profile_name || 'Tidak diketahui';
}

function formatLocation(
  value: Record<string, unknown> | null
): string {
  if (!value) return 'Tiada maklumat';

  return Object.values(value)
    .filter(
      (item) =>
        item !== null &&
        item !== undefined &&
        typeof item !== 'object'
    )
    .map(String)
    .join(' · ') || 'Maklumat lokasi tersedia';
}

function formatRate(value: string | number | null): string {
  if (value === null || value === undefined) return '—';

  const rate = Number(value);

  if (!Number.isFinite(rate)) return String(value);

  return `${(rate * 100).toFixed(2)}%`;
}

export default function CustomDeliveriesPage() {
  const [deliveries, setDeliveries] = useState<CustomDeliverySummary[]>([]);
  const [pagination, setPagination] =
    useState<CustomDeliveryPagination>(EMPTY_PAGINATION);
  const [filters, setFilters] =
    useState<CustomDeliveryFilters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [detail, setDetail] =
    useState<CustomDeliveryDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const requestId = useRef(0);
  const detailRequestId = useRef(0);

  async function loadDeliveries(
    nextFilters: CustomDeliveryFilters = filters
  ) {
    const currentRequestId = ++requestId.current;

    setLoading(true);
    setError('');

    try {
      const result = await getCustomDeliveries(nextFilters);

      if (currentRequestId !== requestId.current) return;

      setDeliveries(result.custom_deliveries);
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

  async function openDetail(customDeliveryId: string) {
    const currentRequestId = ++detailRequestId.current;

    setDetail(null);
    setDetailLoading(true);
    setError('');

    try {
      const result = await getCustomDeliveryDetail(customDeliveryId);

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
    void loadDeliveries(EMPTY_FILTERS);

    return () => {
      requestId.current += 1;
      detailRequestId.current += 1;
    };
    // Initial page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyFilters() {
    void loadDeliveries({
      ...filters,
      search: searchInput.trim(),
      page: 1
    });
  }

  function resetFilters() {
    setSearchInput('');
    void loadDeliveries(EMPTY_FILTERS);
  }

  function changePage(page: number) {
    void loadDeliveries({
      ...filters,
      page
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
            OPERASI PENGHANTARAN
          </span>
          <h2>Custom Delivery</h2>
          <p>
            Pemantauan permintaan pelanggan, sebut harga Runner,
            status penghantaran dan potongan Platform Fee.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          onClick={() => {
            if (detail) {
              void openDetail(detail.custom_delivery_id);
            } else {
              void loadDeliveries(filters);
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
                BUTIRAN CUSTOM DELIVERY
              </span>
              <h3>{detail.custom_delivery_id}</h3>
              <p>{detail.description || 'Tiada penerangan'}</p>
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
              <small>Pelanggan</small>
              <strong>{formatPerson(detail.customer)}</strong>
            </div>
            <div>
              <small>Runner Sasaran</small>
              <strong>{formatPerson(detail.target_runner)}</strong>
            </div>
            <div>
              <small>Runner Ditugaskan</small>
              <strong>{formatPerson(detail.assigned_runner)}</strong>
            </div>
            <div>
              <small>Kelas Tugasan</small>
              <strong>{formatStatus(detail.task_class)}</strong>
            </div>
            <div>
              <small>Jenis Sumber</small>
              <strong>{detail.source_type || '—'}</strong>
            </div>
            <div>
              <small>Jumlah Sebut Harga</small>
              <strong>{detail.quotations_count}</strong>
            </div>
            <div>
              <small>ID Sebut Harga Pemenang</small>
              <strong>{detail.winning_quotation_id || '—'}</strong>
            </div>
            <div>
              <small>Jumlah Pelanggan</small>
              <strong>{formatAmount(detail.customer_total)}</strong>
            </div>
            <div>
              <small>Bukti Penyelesaian</small>
              <strong>
                {detail.has_completion_proof ? 'Ada' : 'Tiada'}
              </strong>
            </div>
            <div>
              <small>Dicipta Pada</small>
              <strong>{formatDate(detail.created_at)}</strong>
            </div>
            <div>
              <small>Kemaskini Terakhir</small>
              <strong>{formatDate(detail.updated_at)}</strong>
            </div>
          </div>

          <div>
            <h3>Platform Fee dan Credit Runner</h3>

            <div className="admin-record__details">
              <div>
                <small>Kadar Platform Fee</small>
                <strong>{formatRate(detail.platform_fee.rate)}</strong>
              </div>
              <div>
                <small>Jumlah Platform Fee</small>
                <strong>
                  {formatAmount(detail.platform_fee.amount)}
                </strong>
              </div>
              <div>
                <small>Status Potongan Credit</small>
                <strong>
                  {formatStatus(detail.platform_fee.debit_status)}
                </strong>
              </div>
              <div>
                <small>Tarikh Potongan</small>
                <strong>
                  {formatDate(detail.platform_fee.debited_at)}
                </strong>
              </div>
            </div>
          </div>

          <div>
            <h3>Lokasi Penghantaran</h3>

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
            </div>
          </div>

          <div>
            <h3>Rekod Lifecycle</h3>

            <div className="admin-record__details">
              <div>
                <small>Dicipta</small>
                <strong>{formatDate(detail.created_at)}</strong>
              </div>
              <div>
                <small>Tarikh Luput</small>
                <strong>{formatDate(detail.expires_at)}</strong>
              </div>
              <div>
                <small>Dianugerahkan</small>
                <strong>{formatDate(detail.awarded_at)}</strong>
              </div>
              <div>
                <small>Ditugaskan</small>
                <strong>{formatDate(detail.assigned_at)}</strong>
              </div>
              <div>
                <small>Mula Tugasan</small>
                <strong>{formatDate(detail.started_at)}</strong>
              </div>
              <div>
                <small>Tiba di Pickup</small>
                <strong>{formatDate(detail.pickup_arrived_at)}</strong>
              </div>
              <div>
                <small>Barang Diambil</small>
                <strong>{formatDate(detail.picked_up_at)}</strong>
              </div>
              <div>
                <small>Tiba di Drop</small>
                <strong>{formatDate(detail.drop_arrived_at)}</strong>
              </div>
              <div>
                <small>Selesai</small>
                <strong>{formatDate(detail.completed_at)}</strong>
              </div>
              <div>
                <small>Dibatalkan</small>
                <strong>{formatDate(detail.cancelled_at)}</strong>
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
                    Semua sebut harga bagi Custom Delivery ini
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Runner</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Mesej</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tarikh</th>
                      <th scope="col">Tarikh Luput</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detail.quotations.map((quotation) => (
                      <tr key={quotation.quotation_id}>
                        <td>{formatPerson(quotation.runner)}</td>
                        <td>
                          {formatAmount(
                            quotation.amount,
                            quotation.currency
                          )}
                        </td>
                        <td>{quotation.message || '—'}</td>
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
          Memuatkan butiran Custom Delivery...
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
                placeholder="Cari ID, penerangan atau pelanggan..."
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
                      ? event.target.value as CustomDeliveryStatus
                      : undefined
                  }));
                }}
              >
                <option value="">Semua Status</option>
                {DELIVERY_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Status Potongan Fee
              <select
                value={filters.fee_debit_status || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    fee_debit_status: event.target.value
                      ? event.target.value as FeeDebitStatus
                      : undefined
                  }));
                }}
              >
                <option value="">Semua Status</option>
                <option value="NOT_DUE">NOT DUE</option>
                <option value="PENDING">PENDING</option>
                <option value="DEBITED">DEBITED</option>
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
              Memuatkan rekod Custom Delivery...
            </div>
          ) : deliveries.length === 0 ? (
            <div className="admin-state" role="status">
              <h3>Tiada Custom Delivery ditemui</h3>
              <p>
                Tiada rekod yang sepadan dengan tapisan semasa.
              </p>
            </div>
          ) : (
            <>
              <p className="admin-page__footnote">
                Memaparkan {pagination.from ?? 0}–{pagination.to ?? 0}
                {' '}daripada {pagination.total} rekod.
              </p>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>Senarai Custom Delivery</caption>
                  <thead>
                    <tr>
                      <th scope="col">ID</th>
                      <th scope="col">Tarikh</th>
                      <th scope="col">Pelanggan</th>
                      <th scope="col">Runner</th>
                      <th scope="col">Penerangan</th>
                      <th scope="col">Jumlah</th>
                      <th scope="col">Platform Fee</th>
                      <th scope="col">Potongan</th>
                      <th scope="col">Status</th>
                      <th scope="col">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.map((delivery) => (
                      <tr key={delivery.custom_delivery_id}>
                        <td>
                          <strong>{delivery.custom_delivery_id}</strong>
                        </td>
                        <td>{formatDate(delivery.created_at)}</td>
                        <td>{formatPerson(delivery.customer)}</td>
                        <td>{formatPerson(delivery.runner)}</td>
                        <td>{delivery.description || '—'}</td>
                        <td>{formatAmount(delivery.customer_total)}</td>
                        <td>
                          {formatAmount(delivery.platform_fee_amount)}
                        </td>
                        <td>
                          <span className="admin-status">
                            {formatStatus(delivery.fee_debit_status)}
                          </span>
                        </td>
                        <td>
                          <span className="admin-status">
                            {formatStatus(delivery.status)}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            onClick={() => {
                              void openDetail(delivery.custom_delivery_id);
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
                  disabled={loading || pagination.current_page <= 1}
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
