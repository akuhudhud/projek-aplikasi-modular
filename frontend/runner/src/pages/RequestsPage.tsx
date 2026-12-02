
import { useEffect, useState, type FormEvent } from 'react';

import {
    type RunnerCustomDelivery,
    type RunnerCustomDeliveryQuotation,
    type RunnerCustomDeliveryCoordinates,
} from '../api';

import { useRunnerCustomDeliveries } from '../features/custom-delivery/useRunnerCustomDeliveries';

import PaginationControls from '../components/shared/PaginationControls';

type DeliveryView = 'AVAILABLE' | 'ASSIGNED';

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

export default function RequestsPage() {
    const module = useRunnerCustomDeliveries();

    const [view, setView] = useState<DeliveryView>('AVAILABLE');
    const [quotationAmount, setQuotationAmount] = useState('');
    const [quotationMessage, setQuotationMessage] = useState('');
    const [proofFile, setProofFile] = useState<File | null>(null);
    const [success, setSuccess] = useState('');
    const [locationLoading, setLocationLoading] = useState(false);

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
        void module.loadDetail(id);
    };

    const closeDetail = () => {
        module.clearDetail();
        setSuccess('');
        setProofFile(null);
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

    const handleArrival = async (
        type: 'PICKUP' | 'DROP',
    ) => {
        const delivery = module.selectedDelivery?.custom_delivery;
        if (!delivery) return;

        setLocationLoading(true);
        setSuccess('');

        try {
            const coordinates = await getCurrentCoordinates();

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

    return (
        <section className="runner-dashboard__section">
            <div className="runner-dashboard__section-heading">
                <div>
                    <h2>Custom Delivery</h2>
                    <p>
                        Lihat tugasan tersedia dan tugasan yang telah diberikan.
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

                    <p>Tarikh: {date(selected.created_at)}</p>

                    {selected.status === 'OPEN' && (
                        <>
                            <h3>Hantar Sebut Harga</h3>

                            <form
                                className="runner-dashboard__quotation-form"
                                onSubmit={submitQuotation}
                            >
                                <label htmlFor="custom-quotation-amount">
                                    Nilai sebut harga (RM)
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
