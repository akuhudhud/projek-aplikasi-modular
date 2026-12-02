
import {
    useCallback,
    useEffect,
    useRef,
    useState,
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

    const [search, setSearch] = useState(address);
    const [searching, setSearching] = useState(false);
    const [error, setError] = useState('');
    const [results, setResults] = useState<GeocodingResult[]>([]);

    useEffect(() => {
        callbackRef.current = onLocationChange;
    }, [onLocationChange]);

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

    useEffect(() => {
        if (!mapElementRef.current || mapRef.current) {
            return;
        }

        const initialCenter: L.LatLngExpression =
            latitude !== null && longitude !== null
                ? [latitude, longitude]
                : DEFAULT_CENTER;

        const map = L.map(mapElementRef.current, {
            center: initialCenter,
            zoom: latitude !== null && longitude !== null
                ? 16
                : DEFAULT_ZOOM,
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

        if (latitude !== null && longitude !== null) {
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

        map.on('click', async (event: L.LeafletMouseEvent) => {
            if (disabled) {
                return;
            }

            const lat = event.latlng.lat;
            const lng = event.latlng.lng;

            updateMarker(lat, lng);
            setError('');
            setResults([]);

            try {
                const params = new URLSearchParams({
                    format: 'jsonv2',
                    lat: String(lat),
                    lon: String(lng),
                });

                const response = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
                    {
                        headers: {
                            Accept: 'application/json',
                        },
                    },
                );

                if (!response.ok) {
                    throw new Error('Alamat tidak dapat dikenal pasti.');
                }

                const result = await response.json() as {
                    display_name?: string;
                };

                const selectedAddress =
                    result.display_name?.trim() || address.trim();

                callbackRef.current({
                    address: selectedAddress,
                    latitude: lat,
                    longitude: lng,
                });

                setSearch(selectedAddress);
            } catch {
                callbackRef.current({
                    address: address.trim(),
                    latitude: lat,
                    longitude: lng,
                });

                setError(
                    'Pin disimpan. Sila masukkan alamat secara manual.',
                );
            }
        });

        return () => {
            map.off();
            map.remove();
            mapRef.current = null;
            markerRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (latitude !== null && longitude !== null) {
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

            const response = await fetch(
                `https://nominatim.openstreetmap.org/search?${params.toString()}`,
                {
                    headers: {
                        Accept: 'application/json',
                    },
                },
            );

            if (!response.ok) {
                throw new Error('Carian lokasi gagal.');
            }

            const data = await response.json() as GeocodingResult[];

            if (!Array.isArray(data) || data.length === 0) {
                setError('Lokasi tidak dijumpai. Cuba alamat yang lebih lengkap.');
                return;
            }

            setResults(data);

            if (data.length === 1) {
                selectResult(data[0]);
            }
        } catch {
            setError(
                'Tidak berjaya mencari lokasi. Sila cuba semula.',
            );
        } finally {
            setSearching(false);
        }
    }, [search]);

    const selectResult = useCallback((
        result: GeocodingResult,
    ) => {
        const lat = Number(result.lat);
        const lng = Number(result.lon);

        if (
            !Number.isFinite(lat)
            || !Number.isFinite(lng)
            || lat < -90
            || lat > 90
            || lng < -180
            || lng > 180
        ) {
            setError('Koordinat lokasi tidak sah.');
            return;
        }

        const selectedAddress = result.display_name.trim();

        updateMarker(lat, lng);

        callbackRef.current({
            address: selectedAddress,
            latitude: lat,
            longitude: lng,
        });

        setSearch(selectedAddress);
        setResults([]);
        setError('');
    }, [updateMarker]);

    const handleSearchSubmit = (
        event: React.FormEvent<HTMLFormElement>,
    ) => {
        event.preventDefault();

        if (!disabled && !searching) {
            void searchLocation();
        }
    };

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

            <p className="customer-location-picker__hint">
                Pilih hasil carian atau tekan pada peta untuk
                menetapkan pin lokasi yang tepat.
            </p>

            <div
                ref={mapElementRef}
                className="customer-location-picker__map"
                aria-label={`Peta ${title}`}
            />

            {latitude !== null && longitude !== null && (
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
