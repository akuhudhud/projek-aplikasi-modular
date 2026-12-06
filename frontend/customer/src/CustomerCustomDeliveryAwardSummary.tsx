
import {
    useEffect,
    useRef,
    useState,
} from 'react';

import axios from 'axios';

import {
    customerCustomDeliveryApi,
    type CustomerCustomDeliveryDetail,
} from './features/custom-delivery/customerCustomDeliveryApi';

import './CustomerRequestQuotations.css';

type Props = {
    requestId: string;
    requestStatus: string;
};

const AWARDED_STATUSES = new Set([
    'AWARDED',
    'ASSIGNED',
    'TO_PICKUP',
    'ARRIVED_PICKUP',
    'TO_DROP',
    'ARRIVED_DROP',
    'COMPLETED',
]);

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

function getErrorMessage(error: unknown): string {
    if (axios.isAxiosError(error)) {
        const message = error.response?.data?.message;

        if (
            typeof message === 'string'
            && message.trim() !== ''
        ) {
            return message;
        }
    }

    return 'Tidak berjaya memuatkan butiran bayaran.';
}

export default function CustomerCustomDeliveryAwardSummary({
    requestId,
    requestStatus,
}: Props) {
    const requestIdRef = useRef(requestId);

    const [expanded, setExpanded] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const [detail, setDetail] =
        useState<CustomerCustomDeliveryDetail | null>(null);

    const [loadedRequestId, setLoadedRequestId] =
        useState<string | null>(null);

    requestIdRef.current = requestId;

    useEffect(() => {
        setExpanded(false);
        setLoading(false);
        setError('');
        setDetail(null);
        setLoadedRequestId(null);
    }, [requestId]);

    if (!AWARDED_STATUSES.has(requestStatus)) {
        return null;
    }

    async function loadDetails(): Promise<void> {
        const targetId = requestId;

        setLoading(true);
        setError('');

        try {
            const result = await customerCustomDeliveryApi.get(
                targetId,
            );

            if (requestIdRef.current !== targetId) {
                return;
            }

            if (
                result.custom_delivery.custom_delivery_id !== targetId
            ) {
                throw new Error('ID Custom Delivery tidak sepadan.');
            }

            setDetail(result);
            setLoadedRequestId(targetId);
        } catch (requestError: unknown) {
            if (requestIdRef.current === targetId) {
                setError(getErrorMessage(requestError));
            }
        } finally {
            if (requestIdRef.current === targetId) {
                setLoading(false);
            }
        }
    }

    function toggleDetails(): void {
        if (expanded) {
            setExpanded(false);
            return;
        }

        setExpanded(true);

        if (loadedRequestId !== requestId || !detail) {
            void loadDetails();
        }
    }

    const visibleDetail =
        loadedRequestId === requestId ? detail : null;

    const delivery = visibleDetail?.custom_delivery;

    const winningQuotation = visibleDetail?.quotations.find(
        (quotation) =>
            quotation.quotation_id === delivery?.winning_quotation_id,
    ) ?? visibleDetail?.quotations.find(
        (quotation) => quotation.status === 'ACCEPTED',
    );

    const hasFinancialSnapshot = Boolean(
        delivery
        && (
            delivery.platform_fee_amount !== null
            || delivery.customer_total !== null
        ),
    );

    return (
        <section className="customer-quotation-section">
            <button
                type="button"
                disabled={loading}
                aria-expanded={expanded}
                onClick={toggleDetails}
            >
                {loading
                    ? 'Memuatkan butiran bayaran...'
                    : expanded
                        ? 'Tutup Butiran Bayaran'
                        : 'Lihat Butiran Bayaran'}
            </button>

            {error && (
                <div>
                    <p role="alert">{error}</p>
                    <button
                        type="button"
                        disabled={loading}
                        onClick={() => void loadDetails()}
                    >
                        Cuba Semula
                    </button>
                </div>
            )}

            {expanded && visibleDetail && delivery && (
                <div className="customer-quotation-list">
                    <h4>Butiran Bayaran Custom Delivery</h4>

                    <article className="customer-quotation-card">
                        {winningQuotation && (
                            <>
                                <div>
                                    <span>Runner Dipilih</span>
                                    <strong className="customer-quotation-runner">
                                        {winningQuotation.runner_profile
                                            ?.profile_name
                                            || 'Profil Runner tidak tersedia'}
                                    </strong>
                                </div>

                                <div className="customer-quotation-card-header">
                                    <span>Harga Quotation</span>
                                    <strong>
                                        {formatAmount(
                                            winningQuotation.amount,
                                            winningQuotation.currency,
                                        )}
                                    </strong>
                                </div>
                            </>
                        )}

                        {hasFinancialSnapshot ? (
                            <>
                                <div className="customer-quotation-card-header">
                                    <span>
                                        Platform Fee
                                        {delivery.platform_fee_rate !== null
                                            ? ` (${delivery.platform_fee_rate}%)`
                                            : ''}
                                    </span>

                                    <strong>
                                        {delivery.platform_fee_amount !== null
                                            ? formatAmount(
                                                delivery.platform_fee_amount,
                                            )
                                            : '—'}
                                    </strong>
                                </div>

                                <div className="customer-quotation-card-header">
                                    <strong>Jumlah Bayaran</strong>

                                    <strong>
                                        {delivery.customer_total !== null
                                            ? formatAmount(
                                                delivery.customer_total,
                                            )
                                            : '—'}
                                    </strong>
                                </div>
                            </>
                        ) : (
                            <p>
                                Maklumat pecahan bayaran belum tersedia.
                            </p>
                        )}

                        <p className="customer-quotation-accepted">
                            Ini ialah rekod Custom Delivery yang sama
                            selepas Runner dipilih. Butiran bayaran
                            dipaparkan berdasarkan rekod sistem.
                        </p>
                    </article>
                </div>
            )}
        </section>
    );
}
