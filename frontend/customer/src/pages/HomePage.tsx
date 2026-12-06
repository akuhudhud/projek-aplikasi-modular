
import type {
    CustomerAccount,
    CustomerTaskItem,
    CustomerOwnMarketplaceRequest,
} from '../api';

import {
    formatCustomerDate,
    formatCustomerRequestStatus,
} from '../customerPresentation';

type HomePageProps = {
    account: CustomerAccount;
    taskTotal: number;
    activeTaskTotal: number;
    ownRequestTotal: number;
    tasks: CustomerTaskItem[];
    ownRequests: CustomerOwnMarketplaceRequest[];
    tasksLoading: boolean;
    tasksError: string;
    ownRequestsLoading: boolean;
    ownRequestsError: string;
    onOpenTask: (item: CustomerTaskItem) => void;
    onNavigateTasks: () => void;
    onNavigateRequests: () => void;
    onNavigateCreate: () => void;
};

const ACTIVE_STATUSES = new Set([
    'OPEN',
    'AWARDED',
    'ASSIGNED',
    'TO_PICKUP',
    'ARRIVED_PICKUP',
    'TO_DROP',
    'ARRIVED_DROP',
]);

export default function HomePage({
    account,
    ownRequests,
    ownRequestsLoading,
    ownRequestsError,
    onNavigateRequests,
    onNavigateCreate,
}: HomePageProps) {
    const activeDeliveries = ownRequests.filter((request) =>
        ACTIVE_STATUSES.has(request.status),
    );

    return (
        <div className="sr-home-page">
            <section className="customer-welcome">
                <p>Halaman Utama Pelanggan</p>
                <h2>Hai, {account.profile_name}</h2>
                <span>Selamat datang ke Super Runner.</span>
            </section>

            <section className="sr-home-page__quick-action">
                <div>
                    <span className="sr-home-page__eyebrow">
                        PERLUKAN BANTUAN?
                    </span>

                    <h2>Custom Delivery</h2>

                    <p>
                        Hantar permintaan penghantaran dan terima
                        quotation daripada Runner.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onNavigateCreate}
                >
                    + Cipta Custom Delivery
                </button>
            </section>

            <section className="customer-summary-grid">
                <article className="customer-summary-card">
                    <span>Custom Delivery Aktif</span>
                    <strong>{activeDeliveries.length}</strong>
                </article>
            </section>

            <section className="customer-panel">
                <div className="customer-section-heading">
                    <div>
                        <h2>Pesanan Aktif</h2>
                        <p>
                            Hanya Custom Delivery yang belum selesai
                            dipaparkan di sini.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onNavigateRequests}
                    >
                        Lihat Semua
                    </button>
                </div>

                {ownRequestsLoading ? (
                    <p>Sedang memuatkan Custom Delivery...</p>
                ) : ownRequestsError ? (
                    <p role="alert">{ownRequestsError}</p>
                ) : activeDeliveries.length === 0 ? (
                    <section className="customer-empty">
                        <h3>Tiada Pesanan Aktif</h3>
                        <p>
                            Custom Delivery yang masih berjalan akan
                            dipaparkan di sini.
                        </p>

                        <button
                            type="button"
                            onClick={onNavigateCreate}
                        >
                            Cipta Custom Delivery
                        </button>
                    </section>
                ) : (
                    <div className="customer-task-list">
                        {activeDeliveries.slice(0, 5).map((delivery) => (
                            <article
                                className="customer-task-card"
                                key={delivery.request_id}
                            >
                                <span className="customer-task-card-top">
                                    CUSTOM DELIVERY
                                </span>

                                <strong>
                                    {delivery.description
                                        || 'Custom Delivery'}
                                </strong>

                                <span>
                                    Status:{' '}
                                    {formatCustomerRequestStatus(
                                        delivery.status,
                                    )}
                                </span>

                                <span>
                                    Dicipta:{' '}
                                    {formatCustomerDate(
                                        delivery.created_at,
                                    )}
                                </span>

                                <button
                                    type="button"
                                    onClick={onNavigateRequests}
                                    aria-label={`Lihat butiran ${delivery.description || 'Custom Delivery'}`}
                                >
                                    Lihat Butiran
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
