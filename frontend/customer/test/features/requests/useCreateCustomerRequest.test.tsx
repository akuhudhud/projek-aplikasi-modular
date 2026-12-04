
import {
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    act,
    cleanup,
    renderHook,
} from '@testing-library/react';

const { createDeliveryMock } = vi.hoisted(() => ({
    createDeliveryMock: vi.fn(),
}));

vi.mock('axios', () => ({
    default: {
        isAxiosError: vi.fn(() => false),
    },
}));

vi.mock(
    '../../../src/features/custom-delivery/customerCustomDeliveryApi',
    () => ({
        customerCustomDeliveryApi: {
            create: createDeliveryMock,
        },
    }),
);

import {
    useCreateCustomerRequest,
} from '../../../src/features/requests/useCreateCustomerRequest';

function futureExpiry(minutes = 60): string {
    const date = new Date(Date.now() + minutes * 60 * 1000);
    const offset = date.getTimezoneOffset() * 60000;

    return new Date(date.getTime() - offset)
        .toISOString()
        .slice(0, 16);
}

function submitEvent() {
    return {
        preventDefault: vi.fn(),
    } as unknown as React.FormEvent<HTMLFormElement>;
}

describe('useCreateCustomerRequest - Custom Delivery', () => {
    beforeEach(() => {
        vi.clearAllMocks();

        createDeliveryMock.mockResolvedValue({
            custom_delivery_id: 'delivery-test-id',
        });
    });

    afterEach(() => {
        cleanup();
    });

    it('rejects an invalid Runner profile link', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: true,
            }),
        );

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).not.toHaveBeenCalled();

        expect(result.current.error).toBe(
            'Pautan profil Runner tidak sah. Sila buka semula pautan yang diberikan oleh Runner.',
        );
    });

    it('rejects an empty description', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: false,
            }),
        );

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).not.toHaveBeenCalled();

        expect(result.current.error).toBe(
            'Sila masukkan penerangan penghantaran.',
        );
    });

    it('rejects an expired request', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: false,
            }),
        );

        act(() => {
            result.current.setDescription('Hantar dokumen.');
            result.current.setExpiresAt(
                new Date(Date.now() - 60 * 1000)
                    .toISOString()
                    .slice(0, 16),
            );
        });

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).not.toHaveBeenCalled();

        expect(result.current.error).toBe(
            'Tarikh tamat mesti selepas masa sekarang dan tidak melebihi 24 jam.',
        );
    });

    it('rejects missing pickup coordinates', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: false,
            }),
        );

        act(() => {
            result.current.setDescription('Hantar parcel.');
            result.current.setExpiresAt(futureExpiry());
        });

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).not.toHaveBeenCalled();

        expect(result.current.error).toBe(
            'Sila pilih lokasi Pickup pada peta.',
        );
    });

    it('creates Custom Delivery with pickup and delivery locations', async () => {
        const onCreated = vi.fn();

        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: false,
                onCreated,
            }),
        );

        act(() => {
            result.current.setDescription(
                '  Hantar parcel kepada pelanggan.  ',
            );

            result.current.setPickupAddress('  Pekan Tuaran  ');
            result.current.setPickupLatitude(6.176);
            result.current.setPickupLongitude(116.235);
            result.current.setPickupContact('  Ali  ');
            result.current.setPickupPhone('  0123456789  ');

            result.current.setDeliveryAddress('  Kampung Tambalang  ');
            result.current.setDeliveryLatitude(6.150);
            result.current.setDeliveryLongitude(116.220);
            result.current.setDeliveryContact('  Abu  ');
            result.current.setDeliveryPhone('  0198765432  ');

            result.current.setExpiresAt(futureExpiry());
        });

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).toHaveBeenCalledTimes(1);

        expect(createDeliveryMock).toHaveBeenCalledWith(
            expect.objectContaining({
                description: 'Hantar parcel kepada pelanggan.',

                pickup_location_snapshot: {
                    address: 'Pekan Tuaran',
                    latitude: 6.176,
                    longitude: 116.235,
                    contact_name: 'Ali',
                    phone: '0123456789',
                },

                delivery_location_snapshot: {
                    address: 'Kampung Tambalang',
                    latitude: 6.150,
                    longitude: 116.220,
                    contact_name: 'Abu',
                    phone: '0198765432',
                },
            }),
        );

        expect(onCreated).toHaveBeenCalledTimes(1);

        expect(result.current.success).toBe(
            'Custom Delivery berjaya dihantar. Tunggu sebut harga daripada Runner.',
        );
    });

    it('targets the selected Runner profile', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: 'runner-nazim',
                hasInvalidRunnerSlug: false,
            }),
        );

        act(() => {
            result.current.setDescription('Hantar parcel.');
            result.current.setPickupAddress('Pekan Tuaran');
            result.current.setPickupLatitude(6.176);
            result.current.setPickupLongitude(116.235);
            result.current.setDeliveryAddress('Kampung Tambalang');
            result.current.setDeliveryLatitude(6.150);
            result.current.setDeliveryLongitude(116.220);
            result.current.setExpiresAt(futureExpiry());
        });

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(createDeliveryMock).toHaveBeenCalledWith(
            expect.objectContaining({
                target_runner_slug: 'runner-nazim',
            }),
        );
    });

    it('resets the form after successful submission', async () => {
        const { result } = renderHook(() =>
            useCreateCustomerRequest({
                runnerSlug: '',
                hasInvalidRunnerSlug: false,
            }),
        );

        act(() => {
            result.current.setDescription('Permintaan ujian.');
            result.current.setPickupAddress('Pekan Tuaran');
            result.current.setPickupLatitude(6.176);
            result.current.setPickupLongitude(116.235);
            result.current.setDeliveryAddress('Kampung Tambalang');
            result.current.setDeliveryLatitude(6.150);
            result.current.setDeliveryLongitude(116.220);
            result.current.setExpiresAt(futureExpiry());
        });

        await act(async () => {
            await result.current.submit(submitEvent());
        });

        expect(result.current.description).toBe('');
        expect(result.current.pickupAddress).toBe('');
        expect(result.current.deliveryAddress).toBe('');
        expect(result.current.loading).toBe(false);
    });
});
