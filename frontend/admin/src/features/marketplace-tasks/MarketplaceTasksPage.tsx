
import { useEffect, useRef, useState } from 'react';

import {
  getApiError,
  getCoreTasks,
  getCoreTaskDetail
} from '../../services/adminApi';

import type {
  CoreTaskFilters,
  CoreTaskStatus,
  CoreTaskSummary,
  CoreTaskDetail,
  CoreTaskPagination
} from '../../services/adminCoreTaskApi';

const EMPTY_PAGINATION: CoreTaskPagination = {
  current_page: 1,
  last_page: 1,
  per_page: 25,
  total: 0,
  from: null,
  to: null
};

const EMPTY_FILTERS: CoreTaskFilters = {
  search: '',
  status: undefined,
  task_type: '',
  date_from: '',
  date_to: '',
  page: 1,
  per_page: 25
};

const TASK_STATUSES: CoreTaskStatus[] = [
  'OPEN',
  'ASSIGNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED'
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

function formatPerson(
  person: { profile_name: string | null } | null
): string {
  return person?.profile_name || 'Tidak diketahui';
}

function formatCoordinate(value: string | null): string {
  if (value === null || value === undefined) return '—';

  const number = Number(value);

  return Number.isFinite(number) ? number.toFixed(7) : value;
}

export default function MarketplaceTasksPage() {
  const [tasks, setTasks] = useState<CoreTaskSummary[]>([]);
  const [pagination, setPagination] =
    useState<CoreTaskPagination>(EMPTY_PAGINATION);
  const [filters, setFilters] =
    useState<CoreTaskFilters>(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [detail, setDetail] = useState<CoreTaskDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');

  const requestId = useRef(0);
  const detailRequestId = useRef(0);

  async function loadTasks(
    nextFilters: CoreTaskFilters = filters
  ) {
    const currentRequestId = ++requestId.current;

    setLoading(true);
    setError('');

    try {
      const result = await getCoreTasks(nextFilters);

      if (currentRequestId !== requestId.current) return;

      setTasks(result.tasks);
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

  async function openDetail(taskId: string) {
    const currentRequestId = ++detailRequestId.current;

    setDetail(null);
    setDetailLoading(true);
    setError('');

    try {
      const result = await getCoreTaskDetail(taskId);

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
    void loadTasks(EMPTY_FILTERS);

    return () => {
      requestId.current += 1;
      detailRequestId.current += 1;
    };
    // Initial page load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyFilters() {
    void loadTasks({
      ...filters,
      search: searchInput.trim(),
      page: 1
    });
  }

  function resetFilters() {
    setSearchInput('');
    void loadTasks(EMPTY_FILTERS);
  }

  function changePage(page: number) {
    void loadTasks({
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
            MARKETPLACE MANAGEMENT
          </span>
          <h2>Pemantauan Tugasan Marketplace</h2>
          <p>
            Pantau status tugasan, pergerakan Runner dan rekod
            penyelesaian. Paparan pentadbiran adalah read-only.
          </p>
        </div>

        <button
          type="button"
          className="admin-button"
          onClick={() => {
            if (detail) {
              void openDetail(detail.task_id);
            } else {
              void loadTasks(filters);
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
                BUTIRAN TUGASAN
              </span>
              <h3>{detail.task_id}</h3>
              <p>{detail.task_type}</p>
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
              <small>ID Tugasan</small>
              <strong>{detail.task_id}</strong>
            </div>
            <div>
              <small>Status</small>
              <strong>{formatStatus(detail.status)}</strong>
            </div>
            <div>
              <small>Jenis Tugasan</small>
              <strong>{detail.task_type}</strong>
            </div>
            <div>
              <small>Modul</small>
              <strong>{detail.module_key}</strong>
            </div>
            <div>
              <small>ID Sumber</small>
              <strong>{detail.source_id}</strong>
            </div>
            <div>
              <small>Pencipta Tugasan</small>
              <strong>{formatPerson(detail.creator)}</strong>
            </div>
            <div>
              <small>Runner Ditugaskan</small>
              <strong>{formatPerson(detail.runner)}</strong>
            </div>
            <div>
              <small>Dicipta Pada</small>
              <strong>{formatDate(detail.created_at)}</strong>
            </div>
          </div>

          <div>
            <h3>Rekod Lifecycle</h3>

            <div className="admin-record__details">
              <div>
                <small>Ditugaskan Pada</small>
                <strong>{formatDate(detail.assigned_at)}</strong>
              </div>
              <div>
                <small>Mula Tugasan</small>
                <strong>{formatDate(detail.started_at)}</strong>
              </div>
              <div>
                <small>Ketibaan Runner</small>
                <strong>{formatDate(detail.arrived_at)}</strong>
              </div>
              <div>
                <small>Tugasan Selesai</small>
                <strong>{formatDate(detail.completed_at)}</strong>
              </div>
              <div>
                <small>Tugasan Dibatalkan</small>
                <strong>{formatDate(detail.cancelled_at)}</strong>
              </div>
              <div>
                <small>Kemaskini Terakhir</small>
                <strong>{formatDate(detail.updated_at)}</strong>
              </div>
            </div>
          </div>

          <div>
            <h3>Rekod GPS Ketibaan</h3>

            <div className="admin-record__details">
              <div>
                <small>Latitude</small>
                <strong>
                  {formatCoordinate(detail.arrival_latitude)}
                </strong>
              </div>
              <div>
                <small>Longitude</small>
                <strong>
                  {formatCoordinate(detail.arrival_longitude)}
                </strong>
              </div>
            </div>
          </div>

          <div>
            <h3>Permintaan Marketplace Berkaitan</h3>

            {detail.marketplace_request ? (
              <div className="admin-record__details">
                <div>
                  <small>ID Permintaan</small>
                  <strong>
                    {detail.marketplace_request.request_id}
                  </strong>
                </div>
                <div>
                  <small>Kelas Tugasan</small>
                  <strong>
                    {formatStatus(detail.marketplace_request.task_class)}
                  </strong>
                </div>
                <div>
                  <small>Status Permintaan</small>
                  <strong>
                    {formatStatus(detail.marketplace_request.status)}
                  </strong>
                </div>
                <div>
                  <small>Tarikh Permintaan</small>
                  <strong>
                    {formatDate(detail.marketplace_request.created_at)}
                  </strong>
                </div>
                <div>
                  <small>Penerangan</small>
                  <strong>
                    {detail.marketplace_request.description || '—'}
                  </strong>
                </div>
              </div>
            ) : (
              <div className="admin-state">
                Rekod permintaan asal tidak ditemui.
              </div>
            )}
          </div>

          <div>
            <h3>Penilaian Pelanggan</h3>

            {detail.rating ? (
              <div className="admin-record__details">
                <div>
                  <small>Rating</small>
                  <strong>{detail.rating.rating} / 5</strong>
                </div>
                <div>
                  <small>Ulasan</small>
                  <strong>{detail.rating.review || 'Tiada ulasan'}</strong>
                </div>
                <div>
                  <small>Tarikh Penilaian</small>
                  <strong>{formatDate(detail.rating.created_at)}</strong>
                </div>
              </div>
            ) : (
              <div className="admin-state">
                Tiada penilaian pelanggan direkodkan.
              </div>
            )}
          </div>
        </section>
      )}

      {detailLoading && (
        <div className="admin-state" role="status">
          Memuatkan butiran tugasan...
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
                placeholder="Cari ID tugasan atau ID sumber..."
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
                      ? event.target.value as CoreTaskStatus
                      : undefined
                  }));
                }}
              >
                <option value="">Semua Status</option>
                {TASK_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Jenis Tugasan
              <input
                type="text"
                value={filters.task_type || ''}
                onChange={(event) => {
                  setFilters((current) => ({
                    ...current,
                    task_type: event.target.value
                  }));
                }}
                placeholder="Contoh: DELIVERY"
              />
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
              Memuatkan tugasan Marketplace...
            </div>
          ) : tasks.length === 0 ? (
            <div className="admin-state" role="status">
              <h3>Tiada tugasan ditemui</h3>
              <p>
                Tiada rekod yang sepadan dengan tapisan semasa.
              </p>
            </div>
          ) : (
            <>
              <p className="admin-page__footnote">
                Memaparkan {pagination.from ?? 0}–{pagination.to ?? 0}
                {' '}daripada {pagination.total} tugasan.
              </p>

              <div className="admin-table-wrap">
                <table className="admin-table">
                  <caption>Senarai tugasan Marketplace</caption>
                  <thead>
                    <tr>
                      <th scope="col">ID Tugasan</th>
                      <th scope="col">Tarikh</th>
                      <th scope="col">Jenis</th>
                      <th scope="col">Pencipta</th>
                      <th scope="col">Runner</th>
                      <th scope="col">Status</th>
                      <th scope="col">Rating</th>
                      <th scope="col">Tindakan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tasks.map((task) => (
                      <tr key={task.task_id}>
                        <td>
                          <strong>{task.task_id}</strong>
                        </td>
                        <td>{formatDate(task.created_at)}</td>
                        <td>{task.task_type}</td>
                        <td>{formatPerson(task.creator)}</td>
                        <td>{formatPerson(task.runner)}</td>
                        <td>
                          <span className="admin-status">
                            {formatStatus(task.status)}
                          </span>
                        </td>
                        <td>{task.rating_count}</td>
                        <td>
                          <button
                            type="button"
                            className="admin-button admin-button--small"
                            onClick={() => {
                              void openDetail(task.task_id);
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
                  onClick={() =>
                    changePage(pagination.current_page - 1)
                  }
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
                  onClick={() =>
                    changePage(pagination.current_page + 1)
                  }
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
