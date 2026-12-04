
import { useEffect, useState, type FormEvent } from 'react';

import {
    type RunnerCustomDelivery,
    type RunnerCustomDeliveryQuotation,
    type RunnerCustomDeliveryCoordinates,
} from '../api';

import { useRunnerCustomDeliveries } from '../features/custom-delivery/useRunnerCustomDeliveries';

import PaginationControls from '../components/shared/PaginationControls';

type DeliveryView = 'AVAILABLE' | 'ASSIGNED';

interface RequestsPageProps {
    initialView?: DeliveryView;
    showViewTabs?: boolean;
}

function money(value: string | number | null | undefined): string {
    return `RM ${Number(value ?? 0).toFixed(2)}`;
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
        OPEN: 'Menunggu Sebut Harga',
        AWARDED: 'Sebut Harga Diterima',
        ASSIGNED: 'Ditugaskan',
        TO_PICKUP: 'Dalam Perjalanan ke Pickup',
        ARRIVED_PICKUP: 'Tiba di Pickup',
        TO_DROP: 'Barang Telah Diambil',
        ARRIVED_DROP: 'Tiba di Drop',
        COMPLETED: 'Selesai',
        CANCELLED: 'Dibatalkan',
        EXPIRED: 'Tamat Tempoh',
    };

    return labels[status] ?? status;
}

function getCurrentCoordinates(): Promise<RunnerCustomDeliveryCoordinates> {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('Peranti tidak menyokong GPS.'));
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                resolve({
                    latitude: position.coords.latitude,
                    longitude: position.coords.longitude,
                });
            },
            (error) => {
                const messages: Record<number, string> = {
                    1: 'Kebenaran lokasi tidak diberikan. Aktifkan akses lokasi.',
                    2: 'Lokasi GPS tidak dapat dikenal pasti.',
                    3: 'Masa mendapatkan lokasi telah tamat. Cuba semula.',
                };

                reject(
                    new Error(
                        messages[error.code]
                            ?? 'Gagal mendapatkan lokasi GPS.',
                    ),
                );
            },
            {
                enableHighAccuracy: true,
                timeout: 20000,
                maximumAge: 0,
            },
        );
    });
}

function validCoordinates(
    latitude: string | number | null | undefined,
    longitude: string | number | null | undefined,
): boolean {
    if (
        latitude === null || latitude === undefined
        || longitude === null || longitude === undefined
    ) {
        return false;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);

    return Number.isFinite(lat)
        && Number.isFinite(lng)
        && lat >= -90
        && lat <= 90
        && lng >= -180
        && lng <= 180;
}

function calculateDistanceKm(
    first: RunnerCustomDeliveryCoordinates,
    second: RunnerCustomDeliveryCoordinates,
): number {
    const earthRadiusKm = 6371;
    const toRadians = (degrees: number) => degrees * (Math.PI / 180);

    const latitudeDifference = toRadians(
        second.latitude - first.latitude,
    );

    const longitudeDifference = toRadians(
        second.longitude - first.longitude,
    );

    const firstLatitude = toRadians(first.latitude);
    const secondLatitude = toRadians(second.latitude);

    const a =
        Math.sin(latitudeDifference / 2) ** 2
        + Math.cos(firstLatitude)
        * Math.cos(secondLatitude)
        * Math.sin(longitudeDifference / 2) ** 2;

    const centralAngle = 2 * Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a),
    );

    return earthRadiusKm * centralAngle;
}

function formatDistance(distanceKm: number): string {
    if (distanceKm < 1) {
        return `${Math.round(distanceKm * 1000)} m`;
    }

    return `${distanceKm.toFixed(1)} km`;
}

function getLocationCoordinates(
    latitude: string | number,
    longitude: string | number,
): RunnerCustomDeliveryCoordinates {
    return {
        latitude: Number(latitude),
        longitude: Number(longitude),
    };
}

function PickupDropDistance({
    delivery,
}: {
    delivery: RunnerCustomDelivery;
}) {
    const pickup = delivery.pickup_location_snapshot;
    const drop = delivery.delivery_location_snapshot;

    if (
        !validCoordinates(pickup.latitude, pickup.longitude)
        || !validCoordinates(drop.latitude, drop.longitude)
    ) {
        return (
            <p>
                <small>Jarak Pickup ke Drop: Tidak tersedia</small>
            </p>
        );
    }

    const distance = calculateDistanceKm(
        getLocationCoordinates(pickup.latitude, pickup.longitude),
        getLocationCoordinates(drop.latitude, drop.longitude),
    );

    return (
        <p>
            <strong>Jarak Pickup ke Drop:</strong>{' '}
            {formatDistance(distance)}
        </p>
    );
}

function DeliveryCard({
    delivery,
    onOpen,
}: {
    delivery: RunnerCustomDelivery;
    onOpen: (id: string) => void;
}) {
    return (
        <article className="runner-dashboard__item">
            <div className="runner-dashboard__item-top">
                <strong>Custom Delivery</strong>
                <span className="runner-dashboard__status runner-dashboard__status--open">
                    {statusLabel(delivery.status)}
                </span>
            </div>

            <p>{delivery.description}</p>

            <div className="runner-dashboard__request-location">
                <strong>Pickup</strong>
                <span>{delivery.pickup_location_snapshot.address}</span>
            </div>

            <div className="runner-dashboard__request-location">
                <strong>Drop</strong>
                <span>{delivery.delivery_location_snapshot.address}</span>
            </div>

            <PickupDropDistance delivery={delivery} />

            <p>
                <small>Dibuka: {date(delivery.created_at)}</small>
            </p>

            {delivery.status === 'OPEN' && (
                <p>
                    <strong>{delivery.quotations_count ?? 0} sebut harga</strong>
                </p>
            )}

            <button
                type="button"
                className="runner-dashboard__primary-action"
                onClick={() => onOpen(delivery.custom_delivery_id)}
            >
                LIHAT BUTIRAN
            </button>
        </article>
    );
}

function QuotationList({
    quotations,
}: {
    quotations: RunnerCustomDeliveryQuotation[];
}) {
    if (quotations.length === 0) {
        return <p>Anda belum menghantar sebut harga.</p>;
    }

    return (
        <div className="runner-dashboard__list">
            {quotations.map((quotation) => (
                <article
                    className="runner-dashboard__item"
                    key={quotation.quotation_id}
                >
                    <strong>{money(quotation.amount)}</strong>
                    <p>Status: {quotation.status}</p>
                    {quotation.message && <p>{quotation.message}</p>}
                    <small>{date(quotation.created_at)}</small>
                </article>
            ))}
        </div>
    );
}

export default function RequestsPage({
    initialView = 'AVAILABLE',
    showViewTabs = true,
}: RequestsPageProps) {
    const module = useRunnerCustomDeliveries();

    const [view, setView] = useState<DeliveryView>(initialView);
    const [quotationAmount, setQuotationAmount] = useState('');
    const [quotationMessage, setQuotationMessage] = useState('');
    const [proofFile, setProofFile] = useState<File | null>(null);
    const [success, setSuccess] = useState('');
    const [locationLoading, setLocationLoading] = useState(false);
    const [currentCoordinates, setCurrentCoordinates] =
        useState<RunnerCustomDeliveryCoordinates | null>(null);

    useEffect(() => {
        setView(initialView);
    }, [initialView]);

    useEffect(() => {
        void module.loadAvailable(1);
        void module.loadAssigned(1);
    }, []);

    const deliveries = view === 'AVAILABLE'
        ? module.availableDeliveries
        : module.assignedDeliveries;

    const pagination = view === 'AVAILABLE'
        ? module.availablePagination
        : module.assignedPagination;

    const loading = view === 'AVAILABLE'
        ? module.availableLoading
        : module.assignedLoading;

    const refresh = () => {
        if (view === 'AVAILABLE') {
            void module.loadAvailable();
        } else {
            void module.loadAssigned();
        }
    };

    const changePage = (page: number) => {
        if (view === 'AVAILABLE') {
            void module.loadAvailable(page);
        } else {
            void module.loadAssigned(page);
        }
    };

    const openDetail = (id: string) => {
        setSuccess('');
        setQuotationAmount('');
        setQuotationMessage('');
        setProofFile(null);
        setCurrentCoordinates(null);
        void module.loadDetail(id);
    };

    const closeDetail = () => {
        module.clearDetail();
        setSuccess('');
        setProofFile(null);
        setCurrentCoordinates(null);
    };

    const submitQuotation = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        const delivery = module.selectedDelivery?.custom_delivery;
        if (!delivery) return;

        const submitted = await module.submitQuotation(
            delivery.custom_delivery_id,
            quotationAmount,
            quotationMessage,
        );

        if (submitted) {
            setSuccess('Sebut harga berjaya dihantar.');
            setQuotationAmount('');
            setQuotationMessage('');
        }
    };

    const withdrawQuotation = async (quotationId: string) => {
        const delivery = module.selectedDelivery?.custom_delivery;
        if (!delivery) return;

        const withdrawn = await module.withdrawQuotation(
            delivery.custom_delivery_id,
            quotationId,
        );

        if (withdrawn) {
            setSuccess('Sebut harga berjaya ditarik balik.');
        }
    };

    const runAction = async (
        action: () => Promise<boolean>,
        message: string,
    ) => {
        const completed = await action();

        if (completed) {
            setSuccess(message);
        }
    };

    const updateCurrentLocation = async () => {
        setLocationLoading(true);
        setSuccess('');

        try {
            const coordinates = await getCurrentCoordinates();
            setCurrentCoordinates(coordinates);
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : 'Gagal mendapatkan lokasi GPS.';

            window.alert(message);
        } finally {
            setLocationLoading(false);
        }
    };

    const handleArrival = async (
        type: 'PICKUP' | 'DROP',
    ) => {
        const delivery = module.selectedDelivery?.custom_delivery;
        if (!delivery) return;

        setLocationLoading(true);
        setSuccess('');

        try {
            const coordinates = await getCurrentCoordinates();

            setCurrentCoordinates(coordinates);

            const completed = type === 'PICKUP'
                ? await module.arrivePickup(
                    delivery.custom_delivery_id,
                    coordinates,
                )
                : await module.arriveDrop(
                    delivery.custom_delivery_id,
                    coordinates,
                );

            if (completed) {
                setSuccess(
                    type === 'PICKUP'
                        ? 'Ketibaan di Pickup berjaya direkodkan.'
                        : 'Ketibaan di Drop berjaya direkodkan.',
                );
            }
        } catch (error) {
            const message = error instanceof Error
                ? error.message
                : 'Gagal mendapatkan lokasi GPS.';

            window.alert(message);
        } finally {
            setLocationLoading(false);
        }
    };

    const handleComplete = async () => {
        const delivery = module.selectedDelivery?.custom_delivery;

        if (!delivery || !proofFile) {
            window.alert('Sila pilih gambar bukti penghantaran.');
            return;
        }

        const completed = await module.completeDelivery(
            delivery.custom_delivery_id,
            proofFile,
        );

        if (completed) {
            setSuccess('Tugasan berjaya diselesaikan.');
            setProofFile(null);
        }
    };

    const detail = module.selectedDelivery;
    const selected = detail?.custom_delivery;

    const pickup = selected?.pickup_location_snapshot;
    const drop = selected?.delivery_location_snapshot;

    const runnerToPickupDistance = currentCoordinates
        && pickup
        && validCoordinates(pickup.latitude, pickup.longitude)
        ? calculateDistanceKm(
            currentCoordinates,
            getLocationCoordinates(pickup.latitude, pickup.longitude),
        )
        : null;

    return (
        <section className="runner-dashboard__section">
            <div className="runner-dashboard__section-heading">
                <div>
                    <h2>
                        {view === 'AVAILABLE'
                            ? 'Custom Delivery'
                            : 'Tugasan Saya'}
                    </h2>
                    <p>
                        {view === 'AVAILABLE'
                            ? 'Lihat tugasan tersedia dan hantar sebut harga.'
                            : 'Urus tugasan Custom Delivery yang telah diberikan kepada anda.'}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={refresh}
                    disabled={loading}
                >
                    {loading ? 'MEMUAT...' : 'SEGARKAN'}
                </button>
            </div>

            {showViewTabs && (
                <div className="runner-dashboard__section-heading">
                    <button
                        type="button"
                        onClick={() => {
                            closeDetail();
                            setView('AVAILABLE');
                        }}
                        aria-pressed={view === 'AVAILABLE'}
                    >
                        TUGASAN TERSEDIA
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            closeDetail();
                            setView('ASSIGNED');
                        }}
                        aria-pressed={view === 'ASSIGNED'}
                    >
                        TUGASAN SAYA
                    </button>
                </div>
            )}

            {module.error && (
                <p className="runner-dashboard__alert" role="alert">
                    {module.error}
                </p>
            )}

            {success && (
                <p className="runner-dashboard__success" role="status">
                    {success}
                </p>
            )}

            {module.detailLoading && (
                <p className="runner-dashboard__notice" role="status">
                    Memuatkan butiran Custom Delivery...
                </p>
            )}

            {selected && (
                <article className="runner-dashboard__item">
                    <div className="runner-dashboard__item-top">
                        <strong>MAKLUMAT CUSTOM DELIVERY</strong>
                        <span>{statusLabel(selected.status)}</span>
                    </div>

                    <h3>{selected.description}</h3>

                    <div className="runner-dashboard__request-location">
                        <strong>Pickup</strong>
                        <span>{selected.pickup_location_snapshot.address}</span>
                    </div>

                    <div className="runner-dashboard__request-location">
                        <strong>Drop</strong>
                        <span>{selected.delivery_location_snapshot.address}</span>
                    </div>

                    <div className="runner-dashboard__item">
                        <h3>Jarak Perjalanan</h3>

                        <p>
                            <strong>Pickup ke Drop:</strong>{' '}
                            {pickup
                                && drop
                                && validCoordinates(
                                    pickup.latitude,
                                    pickup.longitude,
                                )
                                && validCoordinates(
                                    drop.latitude,
                                    drop.longitude,
                                )
                                ? formatDistance(
                                    calculateDistanceKm(
                                        getLocationCoordinates(
                                            pickup.latitude,
                                            pickup.longitude,
                                        ),
                                        getLocationCoordinates(
                                            drop.latitude,
                                            drop.longitude,
                                        ),
                                    ),
                                )
                                : 'Tidak tersedia'}
                        </p>

                        <p>
                            <strong>Lokasi saya ke Pickup:</strong>{' '}
                            {runnerToPickupDistance !== null
                                ? formatDistance(runnerToPickupDistance)
                                : 'Belum mendapatkan lokasi GPS'}
                        </p>

                        <button
                            type="button"
                            onClick={() => void updateCurrentLocation()}
                            disabled={locationLoading}
                        >
                            {locationLoading
                                ? 'MENDAPATKAN GPS...'
                                : 'KEMASKINI LOKASI GPS SAYA'}
                        </button>
                    </div>

                    <p>Tarikh: {date(selected.created_at)}</p>

                    {selected.status === 'OPEN' && (
                        <>
                            <h3>Hantar Sebut Harga</h3>

                            <form
                                className="runner-dashboard__quotation-form"
                                onSubmit={submitQuotation}
                            >
                                <label htmlFor="custom-quotation-amount">
                                    Harga Quotation (Kos Penghantaran + Upah)
                                    <input
                                        id="custom-quotation-amount"
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        required
                                        value={quotationAmount}
                                        onChange={(event) =>
                                            setQuotationAmount(event.target.value)
                                        }
                                        placeholder="Contoh: 10.00"
                                    />
                                </label>

                                <p>
                                    <small>
                                        Nota: Kos pembelian barang yang perlu
                                        didahulukan oleh Runner tidak termasuk
                                        dalam harga quotation ini.
                                    </small>
                                </p>

                                <label htmlFor="custom-quotation-message">
                                    Catatan (pilihan)
                                    <textarea
                                        id="custom-quotation-message"
                                        value={quotationMessage}
                                        onChange={(event) =>
                                            setQuotationMessage(event.target.value)
                                        }
                                        rows={3}
                                        placeholder="Catatan kepada pelanggan"
                                    />
                                </label>

                                <button
                                    type="submit"
                                    className="runner-dashboard__primary-action"
                                    disabled={module.actionLoading}
                                >
                                    {module.actionLoading
                                        ? 'MENGHANTAR...'
                                        : 'HANTAR SEBUT HARGA'}
                                </button>
                            </form>
                        </>
                    )}

                    {selected.status === 'AWARDED'
                        || selected.status === 'ASSIGNED' ? (
                        <button
                            type="button"
                            className="runner-dashboard__primary-action"
                            disabled={module.actionLoading}
                            onClick={() => void runAction(
                                () => module.startDelivery(
                                    selected.custom_delivery_id,
                                ),
                                'Tugasan dimulakan. Sila bergerak ke Pickup.',
                            )}
                        >
                            {module.actionLoading
                                ? 'MEMPROSES...'
                                : 'MULA TUGASAN'}
                        </button>
                    ) : null}

                    {selected.status === 'TO_PICKUP' && (
                        <button
                            type="button"
                            className="runner-dashboard__primary-action"
                            disabled={module.actionLoading || locationLoading}
                            onClick={() => void handleArrival('PICKUP')}
                        >
                            {locationLoading
                                ? 'MENDAPATKAN GPS...'
                                : 'SAYA TIBA DI PICKUP'}
                        </button>
                    )}

                    {selected.status === 'ARRIVED_PICKUP' && (
                        <button
                            type="button"
                            className="runner-dashboard__primary-action"
                            disabled={module.actionLoading}
                            onClick={() => void runAction(
                                () => module.confirmPickup(
                                    selected.custom_delivery_id,
                                ),
                                'Barang telah diambil. Sila bergerak ke Drop.',
                            )}
                        >
                            {module.actionLoading
                                ? 'MEMPROSES...'
                                : 'SAHKAN BARANG TELAH DIAMBIL'}
                        </button>
                    )}

                    {selected.status === 'TO_DROP' && (
                        <button
                            type="button"
                            className="runner-dashboard__primary-action"
                            disabled={module.actionLoading || locationLoading}
                            onClick={() => void handleArrival('DROP')}
                        >
                            {locationLoading
                                ? 'MENDAPATKAN GPS...'
                                : 'SAYA TIBA DI DROP'}
                        </button>
                    )}

                    {selected.status === 'ARRIVED_DROP' && (
                        <div className="runner-dashboard__quotation-form">
                            <h3>Bukti Penghantaran</h3>
                            <label htmlFor="custom-delivery-proof">
                                Pilih gambar bukti (JPG, PNG atau WebP)
                                <input
                                    id="custom-delivery-proof"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={(event) =>
                                        setProofFile(
                                            event.target.files?.[0] ?? null,
                                        )
                                    }
                                />
                            </label>

                            {proofFile && (
                                <p>
                                    Fail dipilih: {proofFile.name}
                                </p>
                            )}

                            <button
                                type="button"
                                className="runner-dashboard__primary-action"
                                disabled={
                                    module.actionLoading
                                    || !proofFile
                                }
                                onClick={() => void handleComplete()}
                            >
                                {module.actionLoading
                                    ? 'MENGHANTAR...'
                                    : 'SELESAIKAN TUGASAN'}
                            </button>
                        </div>
                    )}

                    {selected.status === 'COMPLETED' && (
                        <p role="status">
                            Tugasan ini telah selesai pada {date(selected.completed_at)}.
                        </p>
                    )}

                    <h3>Sebut Harga Anda</h3>

                    <QuotationList quotations={detail.quotations ?? []} />

                    {detail.quotations
                        .filter((quotation) =>
                            quotation.status === 'SUBMITTED',
                        )
                        .map((quotation) => (
                            <button
                                key={quotation.quotation_id}
                                type="button"
                                disabled={module.actionLoading}
                                onClick={() =>
                                    void withdrawQuotation(
                                        quotation.quotation_id,
                                    )
                                }
                            >
                                TARIK BALIK SEBUT HARGA
                            </button>
                        ))}

                    <button type="button" onClick={closeDetail}>
                        TUTUP BUTIRAN
                    </button>
                </article>
            )}

            {!selected && !module.detailLoading && (
                <>
                    {loading && (
                        <p className="runner-dashboard__notice" role="status">
                            Memuatkan senarai...
                        </p>
                    )}

                    {!loading && deliveries.length === 0 && (
                        <div className="runner-dashboard__empty">
                            <h3>Tiada Custom Delivery</h3>
                            <p>
                                {view === 'AVAILABLE'
                                    ? 'Belum ada tugasan tersedia buat masa ini.'
                                    : 'Tugasan yang diberikan kepada anda akan dipaparkan di sini.'}
                            </p>
                        </div>
                    )}

                    <div className="runner-dashboard__list">
                        {deliveries.map((delivery) => (
                            <DeliveryCard
                                key={delivery.custom_delivery_id}
                                delivery={delivery}
                                onOpen={openDetail}
                            />
                        ))}
                    </div>

                    <PaginationControls
                        currentPage={pagination.current_page}
                        lastPage={pagination.last_page}
                        total={pagination.total}
                        loading={loading}
                        onPageChange={changePage}
                    />
                </>
            )}
        </section>
    );
}
