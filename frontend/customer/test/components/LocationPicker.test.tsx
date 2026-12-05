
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

const leafletMocks = vi.hoisted(() => {
    const mapInstance = {
        setView: vi.fn(),
        on: vi.fn(),
        off: vi.fn(),
        remove: vi.fn(),
        invalidateSize: vi.fn(),
    };

    const markerInstance = {
        addTo: vi.fn(),
        setLatLng: vi.fn(),
    };

    const tileLayerInstance = {
        addTo: vi.fn(),
    };

    markerInstance.addTo.mockReturnValue(markerInstance);
    tileLayerInstance.addTo.mockReturnValue(tileLayerInstance);

    return {
        mapInstance,
        markerInstance,
        tileLayerInstance,
        createMap: vi.fn(() => mapInstance),
        createMarker: vi.fn(() => markerInstance),
        createTileLayer: vi.fn(() => tileLayerInstance),
    };
});

vi.mock('leaflet', () => ({
    default: {
        map: leafletMocks.createMap,
        circleMarker: leafletMocks.createMarker,
        tileLayer: leafletMocks.createTileLayer,
    },
}));

import LocationPicker from '../../src/components/LocationPicker';

class ResizeObserverMock {
    observe = vi.fn();

    disconnect = vi.fn();

    unobserve = vi.fn();

    constructor(_callback: ResizeObserverCallback) {}
}

function renderLocationPicker(
    overrides: Partial<React.ComponentProps<typeof LocationPicker>> = {},
) {
    const onLocationChange = vi.fn();

    const props: React.ComponentProps<typeof LocationPicker> = {
        title: 'Lokasi Pickup',
        address: '',
        latitude: 6.176,
        longitude: 116.235,
        disabled: false,
        onLocationChange,
        ...overrides,
    };

    return {
        ...render(<LocationPicker {...props} />),
        props,
        onLocationChange,
    };
}

describe('LocationPicker', () => {
    afterEach(() => {
        cleanup();
        vi.unstubAllGlobals();
        vi.clearAllMocks();
    });

    it('commits a manually entered address with the selected coordinates', () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);

        const { onLocationChange } = renderLocationPicker();

        fireEvent.change(
            screen.getByRole('searchbox', {
                name: 'Cari alamat atau nama tempat',
            }),
            {
                target: {
                    value: 'Kampung Tambalang, Tuaran, Sabah',
                },
            },
        );

        fireEvent.click(
            screen.getByRole('button', {
                name: 'Gunakan alamat manual',
            }),
        );

        expect(onLocationChange).toHaveBeenCalledWith({
            address: 'Kampung Tambalang, Tuaran, Sabah',
            latitude: 6.176,
            longitude: 116.235,
        });
    });

    it('does not allow a manual address before coordinates are selected', () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);

        const { onLocationChange } = renderLocationPicker({
            latitude: null,
            longitude: null,
        });

        expect(
            screen.getByRole('button', {
                name: 'Gunakan alamat manual',
            }),
        ).toBeDisabled();

        expect(onLocationChange).not.toHaveBeenCalled();
    });

    it('resets the search input when the parent clears the address', () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);

        const { rerender, props } = renderLocationPicker({
            address: 'Pekan Tuaran, Sabah',
        });

        const searchInput = screen.getByRole('searchbox', {
            name: 'Cari alamat atau nama tempat',
        });

        expect(searchInput).toHaveValue('Pekan Tuaran, Sabah');

        rerender(
            <LocationPicker
                {...props}
                address=""
                latitude={null}
                longitude={null}
            />,
        );

        expect(searchInput).toHaveValue('');
    });

    it('disables manual address selection while the form is disabled', () => {
        vi.stubGlobal('ResizeObserver', ResizeObserverMock);

        renderLocationPicker({
            disabled: true,
        });

        expect(
            screen.getByRole('button', {
                name: 'Gunakan alamat manual',
            }),
        ).toBeDisabled();
    });
});
