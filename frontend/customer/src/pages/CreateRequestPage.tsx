
import React from 'react';

import LocationPicker, {
    type CustomerSelectedLocation,
} from '../components/LocationPicker';

export type CustomerTaskClass =
    | 'PICKUP_DELIVERY'
    | 'NON_DELIVERY';

type CreateRequestPageProps = {
    taskClass: CustomerTaskClass;
    description: string;

    pickupAddress: string;
    pickupLatitude: number | null;
    pickupLongitude: number | null;
    pickupContact: string;
    pickupPhone: string;

    deliveryAddress: string;
    deliveryLatitude: number | null;
    deliveryLongitude: number | null;
    deliveryContact: string;
    deliveryPhone: string;

    taskAddress: string;
    taskContact: string;
    taskPhone: string;

    expiresAt: string;

    requestLoading: boolean;
    requestSuccess: string;
    error: string | null;

    runnerSlug?: string | null;
    hasInvalidRunnerSlug: boolean;

    onTaskClassChange: (value: CustomerTaskClass) => void;
    onDescriptionChange: (value: string) => void;

    onPickupLocationChange: (
        location: CustomerSelectedLocation,
    ) => void;
    onPickupContactChange: (value: string) => void;
    onPickupPhoneChange: (value: string) => void;

    onDeliveryLocationChange: (
        location: CustomerSelectedLocation,
    ) => void;
    onDeliveryContactChange: (value: string) => void;
    onDeliveryPhoneChange: (value: string) => void;

    onTaskAddressChange: (value: string) => void;
    onTaskContactChange: (value: string) => void;
    onTaskPhoneChange: (value: string) => void;

    onExpiresAtChange: (value: string) => void;
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
};

type LocationFieldsProps = {
    title: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    contact: string;
    phone: string;
    disabled: boolean;
    onLocationChange: (
        location: CustomerSelectedLocation,
    ) => void;
    onContactChange: (value: string) => void;
    onPhoneChange: (value: string) => void;
};

function LocationFields({
    title,
    address,
    latitude,
    longitude,
    contact,
    phone,
    disabled,
    onLocationChange,
    onContactChange,
    onPhoneChange,
}: LocationFieldsProps) {
    return (
        <fieldset className="customer-request-location">
            <legend>{title}</legend>

            <div>
                <label>Alamat / Lokasi</label>

                <LocationPicker
                    value={{
                        address,
                        latitude,
                        longitude,
                    }}
                    disabled={disabled}
                    onLocationChange={onLocationChange}
                />
            </div>

            <div>
                <label>
                    Nama Orang untuk Dihubungi (Pilihan)
                    <input
                        type="text"
                        value={contact}
                        onChange={(event) =>
                            onContactChange(event.target.value)
                        }
                        maxLength={150}
                        disabled={disabled}
                    />
                </label>
            </div>

            <div>
                <label>
                    Nombor Telefon (Pilihan)
                    <input
                        type="tel"
                        value={phone}
                        onChange={(event) =>
                            onPhoneChange(event.target.value)
                        }
                        maxLength={30}
                        disabled={disabled}
                    />
                </label>
            </div>
        </fieldset>
    );
}

export default function CreateRequestPage({
    taskClass,
    description,
    pickupAddress,
    pickupLatitude,
    pickupLongitude,
    pickupContact,
    pickupPhone,
    deliveryAddress,
    deliveryLatitude,
    deliveryLongitude,
    deliveryContact,
    deliveryPhone,
    taskAddress,
    taskContact,
    taskPhone,
    expiresAt,
    requestLoading,
    requestSuccess,
    error,
    runnerSlug,
    hasInvalidRunnerSlug,
    onTaskClassChange,
    onDescriptionChange,
    onPickupLocationChange,
    onPickupContactChange,
    onPickupPhoneChange,
    onDeliveryLocationChange,
    onDeliveryContactChange,
    onDeliveryPhoneChange,
    onTaskAddressChange,
    onTaskContactChange,
    onTaskPhoneChange,
    onExpiresAtChange,
    onSubmit,
}: CreateRequestPageProps) {
    const minimumExpiry = new Date(
        Date.now() +
            60000 -
            new Date().getTimezoneOffset() * 60000,
    )
        .toISOString()
        .slice(0, 16);

    const maximumExpiry = new Date(
        Date.now() +
            24 * 60 * 60 * 1000 -
            10 * 60 * 1000 -
            new Date().getTimezoneOffset() * 60000,
    )
        .toISOString()
        .slice(0, 16);

    const runnerDescription =
        'Nyatakan tugasan penghantaran yang anda perlukan. Permintaan ini akan dihantar khusus kepada Runner daripada profil yang anda pilih.';

    return (
        <div className="sr-create-request-page">
            <section className="customer-panel">
                <div className="customer-section-heading">
                    <div>
                        <h2>Custom Delivery</h2>

                        <p>
                            {runnerSlug && !hasInvalidRunnerSlug
                                ? runnerDescription
                                : 'Nyatakan tugasan penghantaran yang anda perlukan. Runner yang layak boleh menghantar sebut harga.'}
                        </p>
                    </div>
                </div>

                {requestSuccess && (
                    <p
                        className="customer-request-success"
                        role="status"
                    >
                        {requestSuccess}
                    </p>
                )}

                <form onSubmit={onSubmit}>
                    <div>
                        <label htmlFor="request-description">
                            Penerangan Tugasan
                        </label>

                        <textarea
                            id="request-description"
                            value={description}
                            onChange={(event) =>
                                onDescriptionChange(event.target.value)
                            }
                            required
                            maxLength={10000}
                            rows={5}
                            disabled={requestLoading}
                            placeholder="Terangkan barang atau tugasan penghantaran yang anda perlukan..."
                        />
                    </div>

                    <LocationFields
                        title="Lokasi Pickup"
                        address={pickupAddress}
                        latitude={pickupLatitude}
                        longitude={pickupLongitude}
                        contact={pickupContact}
                        phone={pickupPhone}
                        disabled={requestLoading}
                        onLocationChange={onPickupLocationChange}
                        onContactChange={onPickupContactChange}
                        onPhoneChange={onPickupPhoneChange}
                    />

                    <LocationFields
                        title="Lokasi Drop"
                        address={deliveryAddress}
                        latitude={deliveryLatitude}
                        longitude={deliveryLongitude}
                        contact={deliveryContact}
                        phone={deliveryPhone}
                        disabled={requestLoading}
                        onLocationChange={onDeliveryLocationChange}
                        onContactChange={onDeliveryContactChange}
                        onPhoneChange={onDeliveryPhoneChange}
                    />

                    <div>
                        <label htmlFor="request-expiry">
                            Tarikh dan Masa Tamat Permintaan
                        </label>

                        <input
                            id="request-expiry"
                            type="datetime-local"
                            value={expiresAt}
                            onChange={(event) =>
                                onExpiresAtChange(event.target.value)
                            }
                            min={minimumExpiry}
                            max={maximumExpiry}
                            required
                            disabled={requestLoading}
                        />

                        <small>
                            Permintaan mesti tamat dalam tempoh maksimum
                            24 jam.
                        </small>
                    </div>

                    {error && (
                        <p role="alert">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={requestLoading}
                    >
                        {requestLoading
                            ? 'Sedang menghantar permintaan...'
                            : 'Hantar Permintaan'}
                    </button>
                </form>
            </section>
        </div>
    );
}
