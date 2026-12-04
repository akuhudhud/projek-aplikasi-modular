
import {
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    cleanup,
    fireEvent,
    render,
    screen,
} from '@testing-library/react';

const axiosMocks = vi.hoisted(() => ({
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    requestUse: vi.fn(),
    responseUse: vi.fn(),
}));

vi.mock('axios', () => ({
    default: {
        create: vi.fn(() => ({
            get: axiosMocks.get,
            post: axiosMocks.post,
            put: axiosMocks.put,
            delete: axiosMocks.delete,
            interceptors: {
                request: {
                    use: axiosMocks.requestUse,
                },
                response: {
                    use: axiosMocks.responseUse,
                },
            },
        })),
        isAxiosError: vi.fn(() => false),
    },
}));

vi.mock('../../src/components/LocationPicker', () => ({
    default: ({
        title,
        address,
        disabled,
        onLocationChange,
    }: {
        title: string;
        address: string;
        disabled?: boolean;
        onLocationChange: (location: {
            address: string;
            latitude: number;
            longitude: number;
        }) => void;
    }) => (
        <div>
            <h3>{title}</h3>
            <textarea
                aria-label={`${title} alamat`}
                value={address}
                disabled={disabled}
                onChange={(event) =>
                    onLocationChange({
                        address: event.target.value,
                        latitude: 6.176,
                        longitude: 116.235,
                    })
                }
            />
        </div>
    ),
}));

import CreateRequestPage from '../../src/pages/CreateRequestPage';

function renderPage(
    overrides: Partial<React.ComponentProps<typeof CreateRequestPage>> = {},
) {
    const props: React.ComponentProps<typeof CreateRequestPage> = {
        taskClass: 'PICKUP_DELIVERY',
        description: '',

        pickupAddress: '',
        pickupLatitude: null,
        pickupLongitude: null,
        pickupContact: '',
        pickupPhone: '',

        deliveryAddress: '',
        deliveryLatitude: null,
        deliveryLongitude: null,
        deliveryContact: '',
        deliveryPhone: '',

        taskAddress: '',
        taskContact: '',
        taskPhone: '',

        expiresAt: '2026-12-04T10:00',

        requestLoading: false,
        requestSuccess: '',
        error: null,

        runnerSlug: null,
        hasInvalidRunnerSlug: false,

        onTaskClassChange: vi.fn(),
        onDescriptionChange: vi.fn(),

        onPickupLocationChange: vi.fn(),
        onPickupContactChange: vi.fn(),
        onPickupPhoneChange: vi.fn(),

        onDeliveryLocationChange: vi.fn(),
        onDeliveryContactChange: vi.fn(),
        onDeliveryPhoneChange: vi.fn(),

        onTaskAddressChange: vi.fn(),
        onTaskContactChange: vi.fn(),
        onTaskPhoneChange: vi.fn(),

        onExpiresAtChange: vi.fn(),
        onSubmit: vi.fn((event) => event.preventDefault()),

        ...overrides,
    };

    return {
        ...render(<CreateRequestPage {...props} />),
        props,
    };
}

describe('CreateRequestPage - Custom Delivery', () => {
    afterEach(() => {
        cleanup();
        vi.clearAllMocks();
    });

    it('displays the Custom Delivery heading', () => {
        renderPage();

        expect(
            screen.getByRole('heading', {
                name: 'Custom Delivery',
            }),
        ).toBeTruthy();
    });

    it('displays the general runner quotation description', () => {
        renderPage();

        expect(
            screen.getByText(
                'Nyatakan tugasan penghantaran yang anda perlukan. Runner yang layak boleh menghantar sebut harga.',
            ),
        ).toBeTruthy();
    });

    it('displays the selected runner description', () => {
        renderPage({
            runnerSlug: 'runner-nazim',
            hasInvalidRunnerSlug: false,
        });

        expect(
            screen.getByText(
                'Nyatakan tugasan penghantaran yang anda perlukan. Permintaan ini akan dihantar khusus kepada Runner daripada profil yang anda pilih.',
            ),
        ).toBeTruthy();
    });

    it('uses the general description when runner slug is invalid', () => {
        renderPage({
            runnerSlug: 'runner-tidak-sah',
            hasInvalidRunnerSlug: true,
        });

        expect(
            screen.getByText(
                'Nyatakan tugasan penghantaran yang anda perlukan. Runner yang layak boleh menghantar sebut harga.',
            ),
        ).toBeTruthy();
    });

    it('displays the description field', () => {
        renderPage();

        expect(
            screen.getByLabelText('Penerangan Tugasan'),
        ).toBeTruthy();
    });

    it('calls description callback when description changes', () => {
        const { props } = renderPage();

        fireEvent.change(
            screen.getByLabelText('Penerangan Tugasan'),
            {
                target: {
                    value: 'Hantar dokumen ke pejabat.',
                },
            },
        );

        expect(props.onDescriptionChange).toHaveBeenCalledWith(
            'Hantar dokumen ke pejabat.',
        );
    });

    it('displays pickup and drop locations', () => {
        renderPage();

        expect(
            screen.getByText('Lokasi Pickup'),
        ).toBeTruthy();

        expect(
            screen.getByText('Lokasi Drop'),
        ).toBeTruthy();
    });

    it('calls pickup location callback', () => {
        const { props } = renderPage();

        fireEvent.change(
            screen.getByLabelText('Lokasi Pickup alamat'),
            {
                target: {
                    value: 'Pekan Tuaran',
                },
            },
        );

        expect(props.onPickupLocationChange).toHaveBeenCalledWith({
            address: 'Pekan Tuaran',
            latitude: 6.176,
            longitude: 116.235,
        });
    });

    it('calls delivery location callback', () => {
        const { props } = renderPage();

        fireEvent.change(
            screen.getByLabelText('Lokasi Drop alamat'),
            {
                target: {
                    value: 'Pekan Tamparuli',
                },
            },
        );

        expect(props.onDeliveryLocationChange).toHaveBeenCalledWith({
            address: 'Pekan Tamparuli',
            latitude: 6.176,
            longitude: 116.235,
        });
    });

    it('calls pickup contact callback', () => {
        const { props } = renderPage();

        const pickupSection = screen
            .getByText('Lokasi Pickup')
            .closest('fieldset');

        expect(pickupSection).toBeTruthy();

        const inputs = pickupSection!.querySelectorAll('input');

        fireEvent.change(inputs[0], {
            target: {
                value: 'Ali',
            },
        });

        expect(props.onPickupContactChange).toHaveBeenCalledWith('Ali');
    });

    it('calls pickup phone callback', () => {
        const { props } = renderPage();

        const pickupSection = screen
            .getByText('Lokasi Pickup')
            .closest('fieldset');

        expect(pickupSection).toBeTruthy();

        const inputs = pickupSection!.querySelectorAll('input');

        fireEvent.change(inputs[1], {
            target: {
                value: '0123456789',
            },
        });

        expect(props.onPickupPhoneChange).toHaveBeenCalledWith(
            '0123456789',
        );
    });

    it('calls delivery contact callback', () => {
        const { props } = renderPage();

        const deliverySection = screen
            .getByText('Lokasi Drop')
            .closest('fieldset');

        expect(deliverySection).toBeTruthy();

        const inputs = deliverySection!.querySelectorAll('input');

        fireEvent.change(inputs[0], {
            target: {
                value: 'Abu',
            },
        });

        expect(props.onDeliveryContactChange).toHaveBeenCalledWith('Abu');
    });

    it('calls delivery phone callback', () => {
        const { props } = renderPage();

        const deliverySection = screen
            .getByText('Lokasi Drop')
            .closest('fieldset');

        expect(deliverySection).toBeTruthy();

        const inputs = deliverySection!.querySelectorAll('input');

        fireEvent.change(inputs[1], {
            target: {
                value: '0191234567',
            },
        });

        expect(props.onDeliveryPhoneChange).toHaveBeenCalledWith(
            '0191234567',
        );
    });

    it('calls expiry callback when date changes', () => {
        const { props } = renderPage();

        fireEvent.change(
            screen.getByLabelText(
                'Tarikh dan Masa Tamat Permintaan',
            ),
            {
                target: {
                    value: '2026-12-04T12:00',
                },
            },
        );

        expect(props.onExpiresAtChange).toHaveBeenCalledWith(
            '2026-12-04T12:00',
        );
    });

    it('displays success message', () => {
        renderPage({
            requestSuccess: 'Custom Delivery berjaya dihantar.',
        });

        expect(
            screen.getByRole('status'),
        ).toHaveTextContent('Custom Delivery berjaya dihantar.');
    });

    it('displays error message', () => {
        renderPage({
            error: 'Custom Delivery gagal dihantar.',
        });

        expect(
            screen.getByRole('alert'),
        ).toHaveTextContent('Custom Delivery gagal dihantar.');
    });

    it('submits the form', () => {
        const { props } = renderPage();

        fireEvent.submit(
            screen.getByRole('button', {
                name: 'Hantar Permintaan',
            }).closest('form')!,
        );

        expect(props.onSubmit).toHaveBeenCalledTimes(1);
    });

    it('disables form controls while loading', () => {
        renderPage({
            requestLoading: true,
        });

        expect(
            screen.getByLabelText('Penerangan Tugasan'),
        ).toBeDisabled();

        expect(
            screen.getByLabelText('Lokasi Pickup alamat'),
        ).toBeDisabled();

        expect(
            screen.getByRole('button', {
                name: 'Sedang menghantar permintaan...',
            }),
        ).toBeDisabled();
    });

    it('displays the 24-hour expiry guidance', () => {
        renderPage();

        expect(
            screen.getByText(
                'Permintaan mesti tamat dalam tempoh maksimum 24 jam.',
            ),
        ).toBeTruthy();
    });
});
