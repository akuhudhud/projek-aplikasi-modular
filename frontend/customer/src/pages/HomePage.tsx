
import type { CustomerAccount } from '../api';

import type {
    CustomerTaskItem,
} from '../features/tasks/useCustomerTasks';

import {
    formatCustomerDate,
    formatCustomerTaskStatus,
} from '../customerPresentation';

type HomePageProps = {
    account: CustomerAccount;
    taskTotal: number;
    activeTaskTotal: number;
    ownRequestTotal: number;
    tasks: CustomerTaskItem[];
    ownRequests: unknown[];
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
    activeTaskTotal,
    tasks,
    tasksLoading,
    tasksError,
    onOpenTask,
    onNavigateTasks,
    onNavigateCreate,
}: HomePageProps) {
    const activeDeliveries = tasks.filter((delivery) =>
        ACTIVE_STATUSES.has(delivery.status),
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
                    <strong>
                        {tasksLoading ? '—' : activeTaskTotal}
                    </strong>
                </article>
            </section>

            <section className="customer-panel">
                <div className="customer-section-heading">
                    <div>
                        <h2>Pesanan Aktif</h2>
                        <p>
                            Hanya Custom Delivery yang belum selesai
                            atau dibatalkan dipaparkan di sini.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onNavigateTasks}
                    >
                        Lihat Semua
                    </button>
                </div>

                {tasksLoading ? (
                    <p>Sedang memuatkan Custom Delivery...</p>
                ) : tasksError ? (
                    <p role="alert">{tasksError}</p>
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
                                key={delivery.custom_delivery_id}
                            >
                                <span className="customer-task-card-top">
                                    CUSTOM DELIVERY
                                </span>

                                <strong>
                                    {delivery.description || 'Custom Delivery'}
                                </strong>

                                <span>
                                    Status:{' '}
                                    {formatCustomerTaskStatus(delivery.status)}
                                </span>

                                <span>
                                    Dicipta:{' '}
                                    {formatCustomerDate(delivery.created_at)}
                                </span>

                                <button
                                    type="button"
                                    onClick={() => onOpenTask(delivery)}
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
