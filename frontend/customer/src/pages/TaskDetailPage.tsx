
import {
    useEffect,
    useState,
} from 'react';

import type { FormEvent } from 'react';

import type {
    CustomerTaskRatingPayload,
} from '../api';

import type {
    CustomerTaskDetailItem,
} from '../features/tasks/useCustomerTasks';

import {
    LocationSnapshotPanel,
    formatCustomerDate,
    formatCustomerTaskStatus,
} from '../customerPresentation';

type TaskDetailPageProps = {
    item: CustomerTaskDetailItem;
    onBack: () => void;
    onSubmitRating: (
        payload: CustomerTaskRatingPayload,
    ) => Promise<void>;
    ratingSaving: boolean;
    ratingError: string;
    ratingMessage: string;
};

function ratingLabel(rating: number): string {
    const labels: Record<number, string> = {
        1: 'Sangat Tidak Memuaskan',
        2: 'Tidak Memuaskan',
        3: 'Sederhana',
        4: 'Memuaskan',
        5: 'Sangat Memuaskan',
    };

    return labels[rating] ?? '';
}

export default function TaskDetailPage({
    item,
    onBack,
    onSubmitRating,
    ratingSaving,
    ratingError,
    ratingMessage,
}: TaskDetailPageProps) {
    const [selectedRating, setSelectedRating] = useState(
        item.rating?.rating ?? 5,
    );

    const [review, setReview] = useState(
        item.rating?.review ?? '',
    );

    useEffect(() => {
        setSelectedRating(item.rating?.rating ?? 5);
        setReview(item.rating?.review ?? '');
    }, [item.rating]);

    const taskIsCompleted = item.status === 'COMPLETED';

    async function handleRatingSubmit(
        event: FormEvent<HTMLFormElement>,
    ) {
        event.preventDefault();

        await onSubmitRating({
            rating: selectedRating,
            review: review.trim() || null,
        });
    }

    return (
        <div className="sr-task-detail-page">
            <section className="customer-panel">
                <button
                    className="customer-back-button"
                    type="button"
                    onClick={onBack}
                >
                    ← Kembali ke senarai
                </button>

                <div className="customer-section-heading">
                    <div>
                        <p className="customer-task-class">
                            CUSTOM DELIVERY
                        </p>
                        <h2>Butiran Custom Delivery</h2>
                    </div>
                </div>

                <h3>{item.description}</h3>

                <dl className="customer-detail-list">
                    <div>
                        <dt>ID Custom Delivery</dt>
                        <dd>{item.custom_delivery_id}</dd>
                    </div>

                    <div>
                        <dt>Status</dt>
                        <dd>{formatCustomerTaskStatus(item.status)}</dd>
                    </div>

                    <div>
                        <dt>Dicipta</dt>
                        <dd>{formatCustomerDate(item.created_at)}</dd>
                    </div>

                    <div>
                        <dt>Quotation diterima</dt>
                        <dd>{formatCustomerDate(item.awarded_at)}</dd>
                    </div>

                    <div>
                        <dt>Runner ditugaskan</dt>
                        <dd>{formatCustomerDate(item.assigned_at)}</dd>
                    </div>

                    <div>
                        <dt>Tugasan bermula</dt>
                        <dd>{formatCustomerDate(item.started_at)}</dd>
                    </div>

                    <div>
                        <dt>Tiba di lokasi pickup</dt>
                        <dd>{formatCustomerDate(item.pickup_arrived_at)}</dd>
                    </div>

                    <div>
                        <dt>Barang diambil</dt>
                        <dd>{formatCustomerDate(item.picked_up_at)}</dd>
                    </div>

                    <div>
                        <dt>Tiba di lokasi penghantaran</dt>
                        <dd>{formatCustomerDate(item.drop_arrived_at)}</dd>
                    </div>

                    <div>
                        <dt>Selesai</dt>
                        <dd>{formatCustomerDate(item.completed_at)}</dd>
                    </div>
                </dl>

                <div className="customer-location-grid">
                    <LocationSnapshotPanel
                        title="Lokasi Pengambilan"
                        snapshot={{
                            address: item.pickup_location_snapshot.address,
                            contact_name: item.pickup_location_snapshot.contact_name,
                            phone: item.pickup_location_snapshot.phone,
                        }}
                    />

                    <LocationSnapshotPanel
                        title="Lokasi Penghantaran"
                        snapshot={{
                            address: item.delivery_location_snapshot.address,
                            contact_name: item.delivery_location_snapshot.contact_name,
                            phone: item.delivery_location_snapshot.phone,
                        }}
                    />
                </div>

                {item.winning_quotation_id && (
                    <section className="customer-panel">
                        <h3>Ringkasan Bayaran</h3>

                        <dl className="customer-detail-list">
                            <div>
                                <dt>Kadar Platform Fee</dt>
                                <dd>
                                    {item.platform_fee_rate ?? '—'}%
                                </dd>
                            </div>

                            <div>
                                <dt>Platform Fee</dt>
                                <dd>
                                    RM {item.platform_fee_amount ?? '—'}
                                </dd>
                            </div>

                            <div>
                                <dt>Jumlah Bayaran</dt>
                                <dd>
                                    RM {item.customer_total ?? '—'}
                                </dd>
                            </div>
                        </dl>
                    </section>
                )}

                {taskIsCompleted && (
                    <section
                        className="customer-rating-section"
                        aria-labelledby="customer-rating-title"
                    >
                        <div className="customer-section-heading">
                            <div>
                                <p className="customer-task-class">
                                    PENILAIAN RUNNER
                                </p>

                                <h2 id="customer-rating-title">
                                    {item.rating
                                        ? 'Kemaskini Penilaian'
                                        : 'Nilai Pengalaman Anda'}
                                </h2>
                            </div>
                        </div>

                        <p>
                            Berikan penilaian berdasarkan pengalaman
                            anda dengan Runner untuk Custom Delivery ini.
                        </p>

                        <form
                            onSubmit={handleRatingSubmit}
                            className="customer-rating-form"
                        >
                            <fieldset
                                className="customer-rating-stars"
                                disabled={ratingSaving}
                            >
                                <legend>Penilaian bintang</legend>

                                <div
                                    role="radiogroup"
                                    aria-label="Pilih penilaian satu hingga lima bintang"
                                >
                                    {[1, 2, 3, 4, 5].map((value) => (
                                        <button
                                            key={value}
                                            type="button"
                                            role="radio"
                                            aria-checked={
                                                selectedRating === value
                                            }
                                            aria-label={`${value} bintang`}
                                            className={
                                                selectedRating >= value
                                                    ? 'customer-rating-star is-selected'
                                                    : 'customer-rating-star'
                                            }
                                            disabled={ratingSaving}
                                            onClick={() =>
                                                setSelectedRating(value)
                                            }
                                        >
                                            ★
                                        </button>
                                    ))}
                                </div>

                                <p aria-live="polite">
                                    {ratingLabel(selectedRating)}
                                </p>
                            </fieldset>

                            <label
                                htmlFor="customer-runner-review"
                                className="customer-form-label"
                            >
                                Ulasan (Pilihan)
                            </label>

                            <textarea
                                id="customer-runner-review"
                                className="customer-form-input"
                                rows={4}
                                maxLength={5000}
                                placeholder="Kongsikan pengalaman anda dengan Runner..."
                                value={review}
                                onChange={(event) =>
                                    setReview(event.target.value)
                                }
                                disabled={ratingSaving}
                            />

                            <p className="customer-form-hint">
                                Ulasan tidak wajib. Maksimum 5,000 aksara.
                            </p>

                            {ratingError && (
                                <p role="alert" className="customer-form-error">
                                    {ratingError}
                                </p>
                            )}

                            {ratingMessage && (
                                <p
                                    role="status"
                                    className="customer-form-success"
                                >
                                    {ratingMessage}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="customer-primary-button"
                                disabled={ratingSaving}
                            >
                                {ratingSaving
                                    ? 'Menyimpan...'
                                    : item.rating
                                        ? 'Kemaskini Penilaian'
                                        : 'Hantar Penilaian'}
                            </button>
                        </form>

                        {item.rating && (
                            <p className="customer-rating-note">
                                Penilaian ini boleh dikemaskini tetapi
                                tidak boleh dipadam.
                            </p>
                        )}
                    </section>
                )}
            </section>
        </div>
    );
}
