
import { useCallback, useEffect, useState } from 'react';

import {
    runnerCreditApi,
    type RunnerCreditBalance,
    type RunnerCreditTopUp,
} from '../api/creditApi';

function formatMoney(
    amount: string | number,
    currency = 'MYR',
): string {
    return new Intl.NumberFormat('ms-MY', {
        style: 'currency',
        currency,
    }).format(Number(amount));
}

function formatDate(value: string | null): string {
    if (!value) return '-';

    return new Date(value).toLocaleString('ms-MY', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

function statusLabel(status: string): string {
    const labels: Record<string, string> = {
        PENDING: 'Menunggu Semakan',
        APPROVED: 'Diluluskan',
        REJECTED: 'Ditolak',
    };

    return labels[status] ?? status;
}

export default function CreditPage() {
    const [balance, setBalance] =
        useState<RunnerCreditBalance | null>(null);

    const [topUps, setTopUps] =
        useState<RunnerCreditTopUp[]>([]);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    const [amount, setAmount] = useState('');
    const [paymentReference, setPaymentReference] =
        useState('');
    const [proof, setProof] = useState<File | null>(null);

    const loadCredit = useCallback(async () => {
        setLoading(true);
        setError('');

        try {
            const [balanceResult, topUpResult] =
                await Promise.all([
                    runnerCreditApi.getBalance(),
                    runnerCreditApi.getTopUps(),
                ]);

            setBalance(balanceResult);
            setTopUps(topUpResult.items);
        } catch {
            setError(
                'Tidak berjaya mendapatkan maklumat Credit. Sila cuba semula.',
            );
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadCredit();
    }, [loadCredit]);

    async function handleSubmit(
        event: React.FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        setError('');
        setSuccess('');

        if (!proof) {
            setError('Sila pilih bukti pembayaran.');
            return;
        }

        const numericAmount = Number(amount);

        if (
            !Number.isFinite(numericAmount)
            || numericAmount <= 0
            || !/^\d{1,10}(?:\.\d{1,2})?$/.test(amount)
        ) {
            setError('Jumlah Top Up tidak sah.');
            return;
        }

        const allowedTypes = [
            'image/jpeg',
            'image/png',
            'application/pdf',
        ];

        if (!allowedTypes.includes(proof.type)) {
            setError(
                'Bukti pembayaran mestilah JPG, PNG atau PDF.',
            );
            return;
        }

        if (proof.size > 5 * 1024 * 1024) {
            setError('Saiz bukti pembayaran tidak boleh melebihi 5MB.');
            return;
        }

        setSubmitting(true);

        try {
            await runnerCreditApi.submitTopUp({
                amount,
                payment_reference: paymentReference.trim(),
                proof,
            });

            setAmount('');
            setPaymentReference('');
            setProof(null);

            const fileInput = document.getElementById(
                'runner-credit-proof',
            ) as HTMLInputElement | null;

            if (fileInput) {
                fileInput.value = '';
            }

            setSuccess(
                'Permohonan Top Up berjaya dihantar. Menunggu semakan Admin.',
            );

            await loadCredit();
        } catch (submitError) {
            if (
                typeof submitError === 'object'
                && submitError !== null
                && 'response' in submitError
            ) {
                const response = (
                    submitError as {
                        response?: {
                            data?: { message?: string };
                        };
                    }
                ).response;

                setError(
                    response?.data?.message
                    ?? 'Permohonan Top Up gagal dihantar.',
                );
            } else {
                setError('Permohonan Top Up gagal dihantar.');
            }
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <section className="runner-dashboard__section">
            <div className="runner-dashboard__section-heading">
                <div>
                    <h2>Credit Runner</h2>
                    <p>
                        Urus baki Credit dan permohonan tambah nilai.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void loadCredit()}
                    disabled={loading}
                >
                    {loading ? 'MEMUAT...' : 'SEGARKAN'}
                </button>
            </div>

            {error && (
                <p className="runner-dashboard__alert" role="alert">
                    {error}
                </p>
            )}

            {success && (
                <p className="runner-dashboard__success" role="status">
                    {success}
                </p>
            )}

            <article className="runner-dashboard__item">
                <h3>Baki Credit Semasa</h3>

                {loading ? (
                    <p>Memuatkan baki Credit...</p>
                ) : balance ? (
                    <>
                        <strong
                            style={{
                                display: 'block',
                                fontSize: '32px',
                                marginBottom: '10px',
                            }}
                        >
                            {formatMoney(
                                balance.balance,
                                balance.currency,
                            )}
                        </strong>

                        <p>
                            Status wallet: {balance.status}
                        </p>

                        <p>
                            {balance.can_access_tasks
                                ? 'Baki Credit mencukupi untuk mengakses tugasan.'
                                : 'Baki Credit tidak mencukupi. Tambah nilai untuk mengakses tugasan baharu dan menghantar Quotation.'}
                        </p>
                    </>
                ) : (
                    <p>Maklumat Credit tidak tersedia.</p>
                )}
            </article>

            <form
                className="runner-dashboard__quotation-form"
                onSubmit={handleSubmit}
            >
                <h3>Permohonan Top Up</h3>

                <label>
                    Jumlah Top Up (RM)
                    <input
                        type="number"
                        min="0.01"
                        max="9999999999.99"
                        step="0.01"
                        value={amount}
                        onChange={(event) =>
                            setAmount(event.target.value)
                        }
                        placeholder="Contoh: 50.00"
                        required
                    />
                </label>

                <label>
                    Rujukan Pembayaran
                    <input
                        type="text"
                        maxLength={100}
                        value={paymentReference}
                        onChange={(event) =>
                            setPaymentReference(event.target.value)
                        }
                        placeholder="Nombor rujukan transaksi bank"
                    />
                </label>

                <label>
                    Bukti Pembayaran
                    <input
                        id="runner-credit-proof"
                        type="file"
                        accept=".jpg,.jpeg,.png,.pdf"
                        onChange={(event) =>
                            setProof(
                                event.target.files?.[0] ?? null,
                            )
                        }
                        required
                    />
                    <small>
                        Format JPG, PNG atau PDF. Saiz maksimum 5MB.
                    </small>
                </label>

                <p>
                    Credit hanya akan dikemaskini selepas Admin
                    meluluskan permohonan Top Up.
                </p>

                <button
                    className="runner-dashboard__primary-action"
                    type="submit"
                    disabled={submitting}
                >
                    {submitting
                        ? 'SEDANG MENGHANTAR...'
                        : 'HANTAR PERMOHONAN TOP UP'}
                </button>
            </form>

            <div style={{ marginTop: '28px' }}>
                <h3>Sejarah Permohonan Top Up</h3>

                {loading && (
                    <p className="runner-dashboard__notice">
                        Memuatkan sejarah...
                    </p>
                )}

                {!loading && topUps.length === 0 && (
                    <div className="runner-dashboard__empty">
                        <h3>Belum Ada Permohonan</h3>
                        <p>
                            Permohonan Top Up anda akan dipaparkan
                            di sini.
                        </p>
                    </div>
                )}

                <div className="runner-dashboard__list">
                    {topUps.map((topUp) => (
                        <article
                            className="runner-dashboard__item"
                            key={topUp.top_up_id}
                        >
                            <div className="runner-dashboard__item-top">
                                <strong>
                                    {formatMoney(
                                        topUp.amount,
                                        topUp.currency,
                                    )}
                                </strong>

                                <span className="runner-dashboard__status">
                                    {statusLabel(topUp.status)}
                                </span>
                            </div>

                            <p>
                                No. Rujukan: {topUp.reference_code}
                            </p>

                            {topUp.payment_reference && (
                                <p>
                                    Rujukan pembayaran: {topUp.payment_reference}
                                </p>
                            )}

                            <p>
                                Tarikh permohonan: {formatDate(topUp.created_at)}
                            </p>

                            {topUp.reviewed_at && (
                                <p>
                                    Tarikh semakan: {formatDate(topUp.reviewed_at)}
                                </p>
                            )}

                            {topUp.rejection_reason && (
                                <p className="runner-dashboard__alert">
                                    Sebab penolakan: {topUp.rejection_reason}
                                </p>
                            )}
                        </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
