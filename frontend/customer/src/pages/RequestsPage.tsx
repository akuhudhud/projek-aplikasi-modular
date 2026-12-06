
import type {
    CustomerOwnMarketplaceRequest,
} from '../api';

import type {
    CustomerCustomDelivery,
} from '../features/custom-delivery/customerCustomDeliveryApi';

import CustomerRequestQuotations from '../CustomerRequestQuotations';
import CustomerCustomDeliveryAwardSummary from '../CustomerCustomDeliveryAwardSummary';

import {
    LocationSnapshotPanel,
    formatCustomerDate,
} from '../customerPresentation';

type RequestsPageProps = {
    requests: CustomerOwnMarketplaceRequest[];
    focusedRequest?: CustomerOwnMarketplaceRequest | null;
    focusedRequestLoading?: boolean;
    focusedRequestError?: string;
    currentPage: number;
    lastPage: number;
    total: number;
    loading: boolean;
    error: string;
    cancellingRequestId: string | null;
    actionMessage: string;
    actionError: string;
    onCancel: (requestId: string) => void;
    onPageChange: (page: number) => void;
    onQuotationAwarded: (
        requestId: string,
        result: CustomerCustomDelivery,
    ) => void;
};

function statusLabel(status: string): string {
    const labels: Record<string, string> = {
        OPEN: 'Menunggu Quotation',
        AWARDED: 'Runner Dipilih',
        ASSIGNED: 'Runner Ditugaskan',
        TO_PICKUP: 'Runner Menuju Pickup',
        ARRIVED_PICKUP: 'Runner Tiba di Pickup',
        TO_DROP: 'Dalam Penghantaran',
        ARRIVED_DROP: 'Runner Tiba di Drop',
        COMPLETED: 'Selesai',
        CANCELLED: 'Dibatalkan',
        EXPIRED: 'Tamat Tempoh',
    };

    return labels[status] ?? status.replace(/_/g, ' ');
}

export default function RequestsPage({
    requests,
    focusedRequest = null,
    focusedRequestLoading = false,
    focusedRequestError = '',
    currentPage,
    lastPage,
    total,
    loading,
    error,
    actionMessage,
    actionError,
    onPageChange,
    onQuotationAwarded,
}: RequestsPageProps) {
    const visibleRequests = focusedRequest
        ? [
            focusedRequest,
            ...requests.filter(
                (request) =>
                    request.request_id !== focusedRequest.request_id,
            ),
        ]
        : requests;

    return (
        <div className="sr-requests-page">
            <section className="customer-panel">
                <div className="customer-section-heading">
                    <div>
                        <h2>Custom Delivery Saya</h2>
                        <p>Jumlah rekod: {total}</p>
                    </div>
                </div>

                {focusedRequestLoading && (
                    <p role="status">
                        Memuatkan Custom Delivery daripada notifikasi...
                    </p>
                )}

                {focusedRequestError && (
                    <p role="alert">{focusedRequestError}</p>
                )}

                {actionMessage && (
                    <p
                        className="customer-request-success"
                        role="status"
                    >
                        {actionMessage}
                    </p>
                )}

                {actionError && (
                    <p role="alert">{actionError}</p>
                )}

                {loading && !focusedRequest ? (
                    <p>Memuatkan senarai Custom Delivery...</p>
                ) : error && !focusedRequest ? (
                    <p role="alert">{error}</p>
                ) : visibleRequests.length === 0 ? (
                    <section className="customer-empty">
                        <h3>Tiada Custom Delivery</h3>
                        <p>
                            Custom Delivery yang anda cipta akan
                            dipaparkan di sini.
                        </p>
                    </section>
                ) : (
                    <>
                        <div className="customer-task-list">
                            {visibleRequests.map((request) => (
                                <article
                                    className={
                                        focusedRequest?.request_id === request.request_id
                                            ? 'customer-task-card customer-task-card-notification-target'
                                            : 'customer-task-card'
                                    }
                                    key={request.request_id}
                                >
                                    <span className="customer-task-card-top">
                                        CUSTOM DELIVERY
                                    </span>

                                    <strong>{request.description}</strong>

                                    <span>
                                        Status: {statusLabel(request.status)}
                                    </span>

                                    <span>
                                        Tarikh luput:{' '}
                                        {formatCustomerDate(request.expires_at)}
                                    </span>

                                    <span>
                                        Dicipta:{' '}
                                        {formatCustomerDate(request.created_at)}
                                    </span>

                                    <div className="customer-location-grid">
                                        <LocationSnapshotPanel
                                            title="Lokasi Pickup"
                                            snapshot={
                                                request.pickup_location_snapshot
                                            }
                                        />

                                        <LocationSnapshotPanel
                                            title="Lokasi Drop"
                                            snapshot={
                                                request.delivery_location_snapshot
                                            }
                                        />
                                    </div>

                                    {request.status === 'OPEN' && (
                                        <CustomerRequestQuotations
                                            requestId={request.request_id}
                                            requestStatus={request.status}
                                            onAwarded={onQuotationAwarded}
                                        />
                                    )}

                                    <CustomerCustomDeliveryAwardSummary
                                        requestId={request.request_id}
                                        requestStatus={request.status}
                                    />
                                </article>
                            ))}
                        </div>

                        {lastPage > 1 && (
                            <div className="customer-pagination">
                                <button
                                    type="button"
                                    disabled={currentPage <= 1 || loading}
                                    onClick={() =>
                                        onPageChange(currentPage - 1)
                                    }
                                >
                                    Sebelum
                                </button>

                                <span>
                                    Halaman {currentPage} daripada {lastPage}
                                </span>

                                <button
                                    type="button"
                                    disabled={
                                        currentPage >= lastPage || loading
                                    }
                                    onClick={() =>
                                        onPageChange(currentPage + 1)
                                    }
                                >
                                    Seterusnya
                                </button>
                            </div>
                        )}
                    </>
                )}
            </section>
        </div>
    );
}
