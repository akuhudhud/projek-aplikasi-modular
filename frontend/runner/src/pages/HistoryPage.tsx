
import type {
    RunnerCustomDelivery,
    RunnerPagination,
} from '../api';

import PaginationControls from '../components/shared/PaginationControls';

interface HistoryPageProps {
    history: RunnerCustomDelivery[];
    pagination: RunnerPagination;
    loading: boolean;
    error: string;
    onRefresh: () => void;
    onPageChange: (page: number) => void;
}

function date(value: string | null): string {
    if (!value) return '-';

    return new Date(value).toLocaleString('ms-MY', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

function statusLabel(status: string): string {
    const labels: Record<string, string> = {
        COMPLETED: 'Selesai',
        CANCELLED: 'Dibatalkan',
        EXPIRED: 'Tamat Tempoh',
    };

    return labels[status] ?? status;
}

export default function HistoryPage({
    history,
    pagination,
    loading,
    error,
    onRefresh,
    onPageChange,
}: HistoryPageProps) {
    return (
        <section className="runner-dashboard__section">
            <div className="runner-dashboard__section-heading">
                <div>
                    <h2>Sejarah Tugasan</h2>
                    <p>
                        Rekod Custom Delivery yang telah selesai,
                        dibatalkan atau tamat tempoh.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onRefresh}
                    disabled={loading}
                >
                    {loading ? 'MEMUAT...' : 'SEGARKAN'}
                </button>
            </div>

            {loading && (
                <p
                    className="runner-dashboard__notice"
                    role="status"
                    aria-live="polite"
                >
                    Memuatkan sejarah...
                </p>
            )}

            {error && (
                <p className="runner-dashboard__alert" role="alert">
                    {error}
                </p>
            )}

            {!loading && !error && history.length === 0 && (
                <div className="runner-dashboard__empty">
                    <h3>Belum Ada Sejarah</h3>
                    <p>
                        Rekod tugasan yang selesai, dibatalkan
                        atau tamat tempoh akan dipaparkan di sini.
                    </p>
                </div>
            )}

            <div className="runner-dashboard__list">
                {history.map((delivery) => (
                    <article
                        className="runner-dashboard__item"
                        key={delivery.custom_delivery_id}
                    >
                        <div className="runner-dashboard__item-top">
                            <strong>Custom Delivery</strong>
                            <span className="runner-dashboard__status">
                                {statusLabel(delivery.status)}
                            </span>
                        </div>

                        <p>{delivery.description}</p>

                        <div className="runner-dashboard__request-location">
                            <strong>Pickup</strong>
                            <span>
                                {delivery.pickup_location_snapshot.address}
                            </span>
                        </div>

                        <div className="runner-dashboard__request-location">
                            <strong>Drop</strong>
                            <span>
                                {delivery.delivery_location_snapshot.address}
                            </span>
                        </div>

                        <p>
                            <small>
                                Tarikh tugasan: {date(delivery.created_at)}
                            </small>
                        </p>

                        {delivery.status === 'COMPLETED' && (
                            <p>
                                <small>
                                    Selesai pada: {date(delivery.completed_at)}
                                </small>
                            </p>
                        )}

                        {delivery.status === 'CANCELLED' && (
                            <p>
                                <small>
                                    Dikemas kini: {date(delivery.updated_at)}
                                </small>
                            </p>
                        )}

                        {delivery.status === 'EXPIRED' && (
                            <p>
                                <small>
                                    Tamat tempoh: {date(delivery.expires_at)}
                                </small>
                            </p>
                        )}
                    </article>
                ))}
            </div>

            <PaginationControls
                currentPage={pagination.current_page}
                lastPage={pagination.last_page}
                total={pagination.total}
                loading={loading}
                onPageChange={onPageChange}
            />
        </section>
    );
}
