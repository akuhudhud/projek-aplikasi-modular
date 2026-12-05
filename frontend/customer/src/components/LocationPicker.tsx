
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type FormEvent,
} from 'react';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface CustomerSelectedLocation {
    address: string;
    latitude: number;
    longitude: number;
}

interface LocationPickerProps {
    title: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    disabled?: boolean;
    onLocationChange: (location: CustomerSelectedLocation) => void;
}

interface GeocodingResult {
    lat: string;
    lon: string;
    display_name: string;
}

const DEFAULT_CENTER: L.LatLngExpression = [5.5, 116.5];
const DEFAULT_ZOOM = 6;

let nominatimQueue: Promise<void> = Promise.resolve();
let lastNominatimRequestAt = 0;

async function requestNominatim(url: string): Promise<Response> {
    const request = nominatimQueue.then(async () => {
        const elapsed = Date.now() - lastNominatimRequestAt;
        const delay = Math.max(0, 1000 - elapsed);

        if (delay > 0) {
            await new Promise<void>((resolve) => {
                window.setTimeout(resolve, delay);
            });
        }

        lastNominatimRequestAt = Date.now();

        return fetch(url, {
            headers: {
                Accept: 'application/json',
            },
        });
    });

    nominatimQueue = request.then(
        () => undefined,
        () => undefined,
    );

    return request;
}

function isValidCoordinates(
    latitude: number,
    longitude: number,
): boolean {
    return (
        Number.isFinite(latitude)
        && Number.isFinite(longitude)
        && latitude >= -90
        && latitude <= 90
        && longitude >= -180
        && longitude <= 180
    );
}

export default function LocationPicker({
    title,
    address,
    latitude,
    longitude,
    disabled = false,
    onLocationChange,
}: LocationPickerProps) {
    const mapElementRef = useRef<HTMLDivElement | null>(null);
    const mapRef = useRef<L.Map | null>(null);
    const markerRef = useRef<L.CircleMarker | null>(null);

    const callbackRef = useRef(onLocationChange);
    const addressRef = useRef(address);
    const disabledRef = useRef(disabled);
    const reverseRequestRef = useRef(0);

    const [search, setSearch] = useState(address);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState('');
    const [results, setResults] = useState<GeocodingResult[]>([]);

    useEffect(() => {
        callbackRef.current = onLocationChange;
    }, [onLocationChange]);

    useEffect(() => {
        addressRef.current = address;
        setSearch(address);
    }, [address]);

    useEffect(() => {
        disabledRef.current = disabled;
    }, [disabled]);

    const updateMarker = useCallback((
        lat: number,
        lng: number,
    ) => {
        const map = mapRef.current;

        if (!map) {
            return;
        }

        if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
        } else {
            markerRef.current = L.circleMarker([lat, lng], {
                radius: 9,
                color: '#ffffff',
                weight: 3,
                fillColor: '#eab308',
                fillOpacity: 1,
            }).addTo(map);
        }

        map.setView([lat, lng], 16);
    }, []);

    const selectResult = useCallback((
        result: GeocodingResult,
    ) => {
        const lat = Number(result.lat);
        const lng = Number(result.lon);

        if (!isValidCoordinates(lat, lng)) {
            setError('Koordinat lokasi tidak sah.');
            return;
        }

        const selectedAddress = result.display_name.trim();

        if (!selectedAddress) {
            setError('Alamat lokasi tidak sah.');
            return;
        }

        updateMarker(lat, lng);

        addressRef.current = selectedAddress;

        callbackRef.current({
            address: selectedAddress,
            latitude: lat,
            longitude: lng,
        });

        setSearch(selectedAddress);
        setResults([]);
        setError('');
    }, [updateMarker]);

    const handleUseManualAddress = useCallback(() => {
        if (disabledRef.current) {
            return;
        }

        const selectedAddress = search.trim();

        if (!selectedAddress) {
            setError('Masukkan alamat manual terlebih dahulu.');
            return;
        }

        if (
            latitude === null
            || longitude === null
            || !isValidCoordinates(latitude, longitude)
        ) {
            setError(
                'Pilih pin lokasi pada peta sebelum menggunakan alamat manual.',
            );
            return;
        }

        addressRef.current = selectedAddress;

        callbackRef.current({
            address: selectedAddress,
            latitude,
            longitude,
        });

        setSearch(selectedAddress);
        setResults([]);
        setError('');
    }, [search, latitude, longitude]);

    useEffect(() => {
        if (!mapElementRef.current || mapRef.current) {
            return;
        }

        const hasInitialCoordinates =
            latitude !== null
            && longitude !== null
            && isValidCoordinates(latitude, longitude);

        const initialCenter: L.LatLngExpression =
            hasInitialCoordinates
                ? [latitude, longitude]
                : DEFAULT_CENTER;

        const map = L.map(mapElementRef.current, {
            center: initialCenter,
            zoom: hasInitialCoordinates ? 16 : DEFAULT_ZOOM,
            zoomControl: true,
        });

        L.tileLayer(
            'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
            {
                attribution:
                    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
                maxZoom: 19,
            },
        ).addTo(map);

        mapRef.current = map;

        if (hasInitialCoordinates) {
            markerRef.current = L.circleMarker(
                [latitude, longitude],
                {
                    radius: 9,
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#eab308',
                    fillOpacity: 1,
                },
            ).addTo(map);
        }

        const handleMapClick = async (
            event: L.LeafletMouseEvent,
        ) => {
            if (disabledRef.current) {
                return;
            }

            const lat = event.latlng.lat;
            const lng = event.latlng.lng;

            if (!isValidCoordinates(lat, lng)) {
                setError('Koordinat lokasi tidak sah.');
                return;
            }

            const requestId = ++reverseRequestRef.current;

            updateMarker(lat, lng);
            setError('');
            setResults([]);

            callbackRef.current({
                address: addressRef.current.trim(),
                latitude: lat,
                longitude: lng,
            });

            try {
                const params = new URLSearchParams({
                    format: 'jsonv2',
                    lat: String(lat),
                    lon: String(lng),
                });

                const response = await requestNominatim(
                    `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
                );

                if (!response.ok) {
                    throw new Error('Alamat tidak dapat dikenal pasti.');
                }

                const result = await response.json() as {
                    display_name?: string;
                };

                if (
                    requestId !== reverseRequestRef.current
                    || disabledRef.current
                ) {
                    return;
                }

                const selectedAddress =
                    result.display_name?.trim()
                    || addressRef.current.trim();

                addressRef.current = selectedAddress;

                callbackRef.current({
                    address: selectedAddress,
                    latitude: lat,
                    longitude: lng,
                });

                setSearch(selectedAddress);
            } catch {
                if (requestId !== reverseRequestRef.current) {
                    return;
                }

                setError(
                    'Pin lokasi disimpan. Masukkan alamat secara manual jika perlu.',
                );
            }
        };

        map.on('click', handleMapClick);

        const resizeObserver = new ResizeObserver(() => {
            map.invalidateSize();
        });

        resizeObserver.observe(mapElementRef.current);

        return () => {
            resizeObserver.disconnect();
            map.off('click', handleMapClick);
            map.remove();

            mapRef.current = null;
            markerRef.current = null;
        };
    }, [latitude, longitude, updateMarker]);

    useEffect(() => {
        if (
            latitude !== null
            && longitude !== null
            && isValidCoordinates(latitude, longitude)
        ) {
            updateMarker(latitude, longitude);
        }
    }, [latitude, longitude, updateMarker]);

    const searchLocation = useCallback(async () => {
        const query = search.trim();

        if (!query) {
            setError('Masukkan alamat atau nama lokasi.');
            return;
        }

        setSearching(true);
        setError('');
        setResults([]);

        try {
            const params = new URLSearchParams({
                format: 'jsonv2',
                q: query,
                countrycodes: 'my',
                limit: '5',
                addressdetails: '1',
            });

            const response = await requestNominatim(
                `https://nominatim.openstreetmap.org/search?${params.toString()}`,
            );

            if (!response.ok) {
                throw new Error('Carian lokasi gagal.');
            }

            const data = await response.json() as GeocodingResult[];

            if (!Array.isArray(data) || data.length === 0) {
                setError(
                    'Lokasi tidak dijumpai. Pilih pin pada peta dan gunakan alamat manual.',
                );
                return;
            }

            setResults(data);

            if (data.length === 1) {
                selectResult(data[0]);
            }
        } catch {
            setError(
                'Tidak berjaya mencari lokasi. Pilih pin pada peta dan gunakan alamat manual.',
            );
        } finally {
            setSearching(false);
        }
    }, [search, selectResult]);

    const handleSearchSubmit = (
        event: FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        if (!disabled && !searching) {
            void searchLocation();
        }
    };

    const hasValidCoordinates =
        latitude !== null
        && longitude !== null
        && isValidCoordinates(latitude, longitude);

    return (
        <section className="customer-location-picker">
            <h3>{title}</h3>

            <form
                className="customer-location-picker__search"
                onSubmit={handleSearchSubmit}
            >
                <label>
                    Cari alamat atau nama tempat

                    <input
                        type="search"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Contoh: Pekan Tuaran, Sabah"
                        maxLength={500}
                        disabled={disabled || searching}
                    />
                </label>

                <button
                    type="submit"
                    disabled={disabled || searching}
                >
                    {searching ? 'Mencari...' : 'Cari Lokasi'}
                </button>
            </form>

            <button
                type="button"
                className="customer-location-picker__manual-button"
                disabled={disabled || searching || !hasValidCoordinates}
                onClick={handleUseManualAddress}
            >
                Gunakan alamat manual
            </button>

            <p className="customer-location-picker__hint">
                Jika alamat tidak ditemui, pilih pin pada peta,
                masukkan alamat sendiri dan tekan “Gunakan alamat manual”.
            </p>

            {results.length > 0 && (
                <div className="customer-location-picker__results">
                    {results.map((result, index) => (
                        <button
                            key={`${result.lat}-${result.lon}-${index}`}
                            type="button"
                            disabled={disabled}
                            onClick={() => selectResult(result)}
                        >
                            {result.display_name}
                        </button>
                    ))}
                </div>
            )}

            {error && (
                <p
                    className="customer-location-picker__error"
                    role="alert"
                >
                    {error}
                </p>
            )}

            <div
                ref={mapElementRef}
                className="customer-location-picker__map"
                aria-label={`Peta ${title}`}
            />

            {hasValidCoordinates && (
                <div className="customer-location-picker__coordinates">
                    <span>Lokasi dipilih</span>
                    <strong>
                        {latitude.toFixed(6)}, {longitude.toFixed(6)}
                    </strong>
                </div>
            )}
        </section>
    );
}
