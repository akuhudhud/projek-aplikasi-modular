import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';

import axios from 'axios';

import {
    customerCustomDeliveryApi,
    type CustomerCustomDelivery,
    type CustomerCustomDeliveryDetail,
    type CustomerCustomDeliveryQuotation,
    type CustomerQuotationPreview,
} from './features/custom-delivery/customerCustomDeliveryApi';

import './CustomerRequestQuotations.css';

interface CustomerRequestQuotationsProps {
    requestId: string;
    requestStatus: string;
    autoExpand?: boolean;
    onAwarded: (
        requestId: string,
        result: CustomerCustomDelivery,
    ) => void;
}

function formatDate(value: string | null): string {
    if (!value) {
        return '—';
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return '—';
    }

    return new Intl.DateTimeFormat('ms-MY', {
        dateStyle: 'medium',
        timeStyle: 'short',
    }).format(date);
}

function formatAmount(
    amount: string | number,
    currency = 'MYR',
): string {
    const numericAmount = Number(amount);

    if (!Number.isFinite(numericAmount)) {
        return `${amount} ${currency}`;
    }

    return new Intl.NumberFormat('ms-MY', {
        style: 'currency',
        currency,
    }).format(numericAmount);
}

function getApiErrorMessage(
    error: unknown,
    fallback: string,
): string {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;

        if (
            typeof message === 'string'
            && message.trim() !== ''
        ) {
            return message;
        }
    }

    return fallback;
}

function getRunnerProfileName(
    quotation: CustomerCustomDeliveryQuotation,
): string {
    return quotation.runner_profile?.profile_name?.trim()
        || 'Profil Runner tidak tersedia';
}

function formatQuotationStatus(status: string): string {
    const labels: Record<string, string> = {
        SUBMITTED: 'Dihantar',
        ACCEPTED: 'Diterima',
        NOT_SELECTED: 'Tidak dipilih',
        WITHDRAWN: 'Ditarik balik',
        EXPIRED: 'Tamat tempoh',
    };

    return labels[status] ?? 'Status tidak diketahui';
}

export default function CustomerRequestQuotations({
    requestId,
    requestStatus,
    autoExpand = false,
    onAwarded,
}: CustomerRequestQuotationsProps) {
    const requestIdRef = useRef(requestId);

    const [expanded, setExpanded] = useState(false);
    const [loading, setLoading] = useState(false);

    const [detail, setDetail] =
        useState<CustomerCustomDeliveryDetail | null>(null);

    const [loadedRequestId, setLoadedRequestId] =
        useState<string | null>(null);

    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const [awardingQuotationId, setAwardingQuotationId] =
        useState<string | null>(null);

    const [preview, setPreview] =
        useState<CustomerQuotationPreview | null>(null);

    requestIdRef.current = requestId;

    useEffect(() => {
        setExpanded(false);
        setLoading(false);
        setDetail(null);
        setLoadedRequestId(null);
        setError('');
        setNotice('');
        setAwardingQuotationId(null);
        setPreview(null);
    }, [requestId]);

    const loadQuotations = useCallback(async () => {
        const targetId = requestId;

        setLoading(true);
        setError('');
        setNotice('');

        try {
            const result = await customerCustomDeliveryApi.get(
                targetId,
            );

            if (requestIdRef.current !== targetId) {
                return;
            }

            setDetail(result);
            setLoadedRequestId(targetId);
            setExpanded(true);
        } catch (requestError: unknown) {
            if (requestIdRef.current !== targetId) {
                return;
            }

            setError(
                getApiErrorMessage(
                    requestError,
                    'Tidak berjaya memuatkan sebut harga.',
                ),
            );
        } finally {
            if (requestIdRef.current === targetId) {
                setLoading(false);
            }
        }
    }, [requestId]);

    useEffect(() => {
        if (autoExpand) {
            void loadQuotations();
        }
    }, [autoExpand, loadQuotations]);

    async function handleAwardQuotation(
        quotation: CustomerCustomDeliveryQuotation,
    ): Promise<void> {
        const targetId = requestId;

        const currentDetail =
            loadedRequestId === targetId ? detail : null;

        const currentStatus =
            currentDetail?.custom_delivery.status ?? requestStatus;

        if (currentStatus !== 'OPEN') {
            setError(
                'Custom Delivery ini tidak lagi menerima pilihan Runner.',
            );
            return;
        }

        if (
            !currentDetail
            || currentDetail.custom_delivery.custom_delivery_id !== targetId
        ) {
            setError(
                'Sila muat semula senarai sebut harga sebelum memilih Runner.',
            );
            return;
        }

        const selectedQuotation = currentDetail.quotations.find(
            (item) => item.quotation_id === quotation.quotation_id,
        );

        if (
            !selectedQuotation
            || selectedQuotation.status !== 'SUBMITTED'
        ) {
            setError(
                'Sebut harga ini tidak lagi tersedia untuk dipilih.',
            );
            return;
        }

        if (awardingQuotationId !== null) {
            return;
        }

        setAwardingQuotationId(selectedQuotation.quotation_id);
        setError('');
        setNotice('');
        setPreview(null);

        try {
            const price = await customerCustomDeliveryApi.previewQuotation(
                targetId,
                selectedQuotation.quotation_id,
            );

            if (requestIdRef.current !== targetId) {
                return;
            }

            setPreview(price);

            const confirmed = window.confirm(
                `Pengesahan pilihan Runner\n\n`
                + `Runner: ${getRunnerProfileName(selectedQuotation)}\n`
                + `Harga Quotation: ${formatAmount(price.quotation_amount)}\n`
                + `Platform Fee (${price.platform_fee_rate}%): `
                + `${formatAmount(price.platform_fee)}\n`
                + `JUMLAH BAYARAN: ${formatAmount(price.customer_total)}\n\n`
                + `Adakah anda bersetuju dengan jumlah ini?`,
            );

            if (!confirmed) {
                setAwardingQuotationId(null);
                return;
            }

            const awarded = await customerCustomDeliveryApi.awardQuotation(
                targetId,
                selectedQuotation.quotation_id,
                price.platform_fee_rate,
            );

            if (requestIdRef.current !== targetId) {
                return;
            }

            setNotice(
                'Runner berjaya dipilih. Custom Delivery yang sama akan diteruskan sehingga selesai.',
            );

            onAwarded(targetId, awarded);

            const refreshed = await customerCustomDeliveryApi.get(
                targetId,
            );

            if (requestIdRef.current === targetId) {
                setDetail(refreshed);
                setLoadedRequestId(targetId);
                setPreview(null);
            }
        } catch (requestError: unknown) {
            if (requestIdRef.current === targetId) {
                setError(
                    getApiErrorMessage(
                        requestError,
                        'Tidak berjaya memilih Runner. Sila cuba semula.',
                    ),
                );
            }
        } finally {
            if (requestIdRef.current === targetId) {
                setAwardingQuotationId(null);
            }
        }
    }

    const visibleDetail =
        loadedRequestId === requestId ? detail : null;

    return (
        <section className="customer-quotation-section">
            <button
                type="button"
                disabled={loading || awardingQuotationId !== null}
                onClick={() => {
                    if (expanded) {
                        setExpanded(false);
                        return;
                    }

                    void loadQuotations();
                }}
            >
                {loading
                    ? 'Sedang memuatkan sebut harga...'
                    : expanded
                        ? 'Tutup Senarai Sebut Harga'
                        : 'Lihat Sebut Harga'}
            </button>

            {error && (
                <p role="alert">{error}</p>
            )}

            {notice && (
                <p role="status">{notice}</p>
            )}

            {preview && (
                <div className="customer-quotation-preview">
                    <h4>Pecahan Harga</h4>

                    <div>
                        <span>Harga Quotation</span>
                        <strong>
                            {formatAmount(preview.quotation_amount)}
                        </strong>
                    </div>

                    <div>
                        <span>
                            Platform Fee ({preview.platform_fee_rate}%)
                        </span>
                        <strong>
                            {formatAmount(preview.platform_fee)}
                        </strong>
                    </div>

                    <div className="customer-quotation-preview__total">
                        <span>Jumlah Bayaran</span>
                        <strong>
                            {formatAmount(preview.customer_total)}
                        </strong>
                    </div>
                </div>
            )}

            {expanded && visibleDetail && (
                <div className="customer-quotation-list">
                    <h4>Sebut Harga daripada Runner</h4>

                    {visibleDetail.quotations.length === 0 ? (
                        <p className="customer-quotation-empty">
                            Belum ada Runner menghantar sebut harga.
                        </p>
                    ) : (
                        visibleDetail.quotations.map((quotation) => {
                            const canAward =
                                visibleDetail.custom_delivery.status === 'OPEN'
                                && quotation.status === 'SUBMITTED';

                            return (
                                <article
                                    className="customer-quotation-card"
                                    key={quotation.quotation_id}
                                >
                                    <div className="customer-quotation-card-header">
                                        <strong>
                                            {formatAmount(
                                                quotation.amount,
                                                quotation.currency,
                                            )}
                                        </strong>

                                        <span
                                            className={
                                                `customer-quotation-status `
                                                + `status-${quotation.status.toLowerCase()}`
                                            }
                                        >
                                            {formatQuotationStatus(
                                                quotation.status,
                                            )}
                                        </span>
                                    </div>

                                    <div className="customer-quotation-runner-profile">
                                        <strong className="customer-quotation-runner">
                                            {getRunnerProfileName(quotation)}
                                        </strong>
                                    </div>

                                    {quotation.message && (
                                        <p className="customer-quotation-message">
                                            {quotation.message}
                                        </p>
                                    )}

                                    <div className="customer-quotation-dates">
                                        <small>
                                            Dihantar: {formatDate(quotation.created_at)}
                                        </small>

                                        {quotation.expires_at && (
                                            <small>
                                                Tamat: {formatDate(quotation.expires_at)}
                                            </small>
                                        )}
                                    </div>

                                    {canAward && (
                                        <button
                                            className="customer-quotation-award-button"
                                            type="button"
                                            disabled={awardingQuotationId !== null}
                                            onClick={() => {
                                                void handleAwardQuotation(quotation);
                                            }}
                                        >
                                            {awardingQuotationId === quotation.quotation_id
                                                ? 'Sedang memproses...'
                                                : 'Pilih Runner Ini'}
                                        </button>
                                    )}

                                    {quotation.status === 'ACCEPTED' && (
                                        <p
                                            className="customer-quotation-accepted"
                                            role="status"
                                        >
                                            Sebut harga ini telah dipilih.
                                        </p>
                                    )}
                                </article>
                            );
                        })
                    )}
                </div>
            )}
        </section>
    );
}
