import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CircleCheck, Loader2, MapPin, Search } from 'lucide-react';
import { reverseGeocode, searchLocations } from '../services/api';

export default function AirLocationPicker({ onLocationSelected, isBusy, gpsLocation, isOpen, onOpenChange }) {
    const [mapStatus, setMapStatus] = useState('loading');
    const [query, setQuery] = useState('');
    const [suggestions, setSuggestions] = useState([]);
    const [isSearchOpen, setIsSearchOpen] = useState(false);
    const [isSearchingLocations, setIsSearchingLocations] = useState(false);
    const [searchError, setSearchError] = useState('');
    const [locationError, setLocationError] = useState('');
    const [addressStatus, setAddressStatus] = useState('');
    const [isResolvingAddress, setIsResolvingAddress] = useState(false);
    const [selectedPoint, setSelectedPoint] = useState(null);
    const [selectedAddress, setSelectedAddress] = useState('');
    const mapElement = useRef(null);
    const mapInstance = useRef(null);
    const addressTimer = useRef(null);
    const addressRequest = useRef(0);
    const selectPoint = useRef(null);
    const setMarkerPosition = useRef(null);
    const appliedGpsLocation = useRef(null);

    useEffect(() => {
        const searchQuery = query.trim();
        if (!isOpen || searchQuery.length < 3) return;

        let isCurrentRequest = true;
        const timer = setTimeout(async () => {
            setIsSearchingLocations(true);
            try {
                const results = await searchLocations(searchQuery);
                if (!isCurrentRequest) return;
                setSuggestions(results);
                setSearchError('');
            } catch (error) {
                if (!isCurrentRequest) return;
                console.error('Gagal mencari lokasi kualitas udara:', error);
                setSuggestions([]);
                setSearchError(error.message);
            } finally {
                if (isCurrentRequest) setIsSearchingLocations(false);
            }
        }, 500);

        return () => {
            isCurrentRequest = false;
            clearTimeout(timer);
        };
    }, [isOpen, query]);

    useEffect(() => {
        if (!isOpen) return undefined;

        const map = L.map(mapElement.current, {
            center: [-2.5, 118],
            zoom: 4,
            scrollWheelZoom: false,
            keyboard: true,
        });
        const tiles = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        });
        tiles.on('load', () => setMapStatus('ready'));
        tiles.on('tileerror', () => setMapStatus('error'));
        tiles.addTo(map);

        let marker = null;
        const moveMarker = (point) => {
            const latLng = L.latLng(point.lat, point.lng);
            if (marker) {
                marker.setLatLng(latLng);
                return;
            }

            marker = L.marker(latLng, {
                draggable: true,
                keyboard: true,
                title: 'Titik pilihan, dapat digeser',
                alt: 'Penanda lokasi pilihan',
            }).addTo(map);
            marker.on('dragend', () => select(pointFromLatLng(marker.getLatLng())));
        };
        const select = (point, address = '') => {
            const lat = Number(point.lat);
            const lng = Number(point.lng);
            if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

            const requestId = ++addressRequest.current;
            clearTimeout(addressTimer.current);
            setSelectedPoint({ lat, lng });
            setLocationError('');
            setQuery('');
            setSuggestions([]);
            setSearchError('');
            setIsSearchOpen(false);
            if (address) {
                setSelectedAddress(address);
                setAddressStatus('Lokasi dipilih dari saran OpenStreetMap.');
                setIsResolvingAddress(false);
                return;
            }

            setSelectedAddress('');
            setAddressStatus('Mencari alamat untuk titik yang dipilih…');
            setIsResolvingAddress(true);
            addressTimer.current = setTimeout(async () => {
                try {
                    const result = await reverseGeocode(lat, lng);
                    if (requestId !== addressRequest.current) return;
                    setSelectedAddress(result);
                    setAddressStatus('Alamat ditemukan dari OpenStreetMap.');
                } catch (error) {
                    if (requestId !== addressRequest.current) return;
                    console.error('Gagal mencari alamat lokasi kualitas udara:', error);
                    setAddressStatus('');
                    setLocationError(`${error.message} Titik tetap dapat dipilih menggunakan koordinat.`);
                } finally {
                    if (requestId === addressRequest.current) setIsResolvingAddress(false);
                }
            }, 350);
        };

        const pointFromLatLng = (latLng) => ({ lat: latLng.lat, lng: latLng.lng });
        selectPoint.current = select;
        setMarkerPosition.current = moveMarker;
        map.on('click', ({ latlng }) => {
            const point = pointFromLatLng(latlng);
            moveMarker(point);
            select(point);
        });
        mapInstance.current = map;

        return () => {
            clearTimeout(addressTimer.current);
            addressRequest.current += 1;
            map.remove();
            mapInstance.current = null;
            selectPoint.current = null;
            setMarkerPosition.current = null;
        };
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen || !gpsLocation || !mapInstance.current || appliedGpsLocation.current === gpsLocation) return;
        const point = { lat: gpsLocation.lat, lng: gpsLocation.lng };
        mapInstance.current.setView([point.lat, point.lng], 16);
        setMarkerPosition.current?.(point);
        selectPoint.current?.(point);
        appliedGpsLocation.current = gpsLocation;
    }, [gpsLocation, isOpen]);

    const handleSelectPlace = (place) => {
        const point = { lat: Number(place.latitude), lng: Number(place.longitude) };
        mapInstance.current?.setView([point.lat, point.lng], 16);
        setMarkerPosition.current?.(point);
        selectPoint.current?.(point, place.display_name);
    };

    const handleQueryChange = (event) => {
        const nextQuery = event.target.value;
        setQuery(nextQuery);
        setSuggestions([]);
        setSearchError('');
        setSelectedPoint(null);
        setSelectedAddress('');
        setAddressStatus('');
        setIsResolvingAddress(false);
        setLocationError('');
        setIsSearchOpen(nextQuery.trim().length >= 3);
    };

    const handleConfirm = () => {
        if (!selectedPoint || isBusy || isResolvingAddress) return;
        const label = selectedAddress || 'Lokasi pilihan';
        onLocationSelected(selectedPoint, label);
        onOpenChange(false);
        setSelectedPoint(null);
        setSelectedAddress('');
        setAddressStatus('');
        setIsResolvingAddress(false);
        setQuery('');
    };

    const handleToggle = () => {
        if (isBusy) return;
        if (!isOpen) setMapStatus('loading');
        onOpenChange(!isOpen);
        setSelectedPoint(null);
        setSelectedAddress('');
        setAddressStatus('');
        setIsResolvingAddress(false);
        setLocationError('');
        setQuery('');
        setSuggestions([]);
        setSearchError('');
        setIsSearchOpen(false);
    };

    const handleSearchBlur = (event) => {
        if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
            setIsSearchOpen(false);
        }
    };

    const handleSelectMapCenter = () => {
        const point = mapInstance.current?.getCenter();
        if (!point) return;
        const selected = { lat: point.lat, lng: point.lng };
        setMarkerPosition.current?.(selected);
        selectPoint.current?.(selected);
    };

    return (
        <div className="mt-3">
            <button
                type="button"
                onClick={handleToggle}
                className="btn-line"
                disabled={isBusy}
                aria-expanded={isOpen}
                aria-controls="air-location-picker"
            >
                <MapPin size={18} aria-hidden="true" />
                {isOpen ? 'Tutup pemilih lokasi' : 'Pilih lokasi di peta'}
            </button>

            {isOpen && (
                <div id="air-location-picker" className="mt-4 rounded-control border border-line bg-surface p-4 md:p-5">
                    <h3 className="text-base font-semibold">Pilih lokasi kualitas udara</h3>
                    <p className="mt-1 text-sm text-muted">
                        {selectedPoint?.lat === gpsLocation?.lat &&
                        selectedPoint?.lng === gpsLocation?.lng &&
                        gpsLocation?.accuracy != null
                            ? `GPS memperkirakan akurasi sekitar ±${Math.round(gpsLocation.accuracy)} m. Periksa dan geser penanda bila perlu.`
                            : 'Cari nama tempat, klik peta, atau geser penanda untuk menentukan titik.'}
                    </p>

                    <div className="relative z-10 mt-3">
                        <label htmlFor="air-location-search" className="field-label">Cari tempat</label>
                        <input
                            id="air-location-search"
                            type="search"
                            value={query}
                            onChange={handleQueryChange}
                            onFocus={() => {
                                if (query.trim().length >= 3) setIsSearchOpen(true);
                            }}
                            onBlur={handleSearchBlur}
                            className="field"
                            placeholder="Contoh: Pontianak"
                            autoComplete="off"
                            aria-describedby="air-location-search-hint"
                        />
                        {isSearchOpen && query.trim().length >= 3 && (
                            <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-control border border-line bg-surface shadow-lg">
                                {isSearchingLocations ? (
                                    <p role="status" className="px-3 py-3 text-sm text-muted">Mencari tempat di OpenStreetMap…</p>
                                ) : searchError ? (
                                    <p role="alert" className="px-3 py-3 text-sm text-danger">{searchError}</p>
                                ) : suggestions.length === 0 ? (
                                    <p role="status" className="px-3 py-3 text-sm text-muted">Tempat belum ditemukan. Coba kata kunci lain.</p>
                                ) : (
                                    <>
                                        <ul aria-label="Saran tempat" className="divide-y divide-line">
                                            {suggestions.map((place, index) => (
                                                <li key={`${place.latitude},${place.longitude}-${index}`}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSelectPlace(place)}
                                                        className="min-h-12 w-full px-3 py-2 text-left hover:bg-canvas focus-visible:bg-canvas"
                                                    >
                                                        <span className="block font-semibold text-ink">{place.name}</span>
                                                        <span className="block break-words text-sm text-muted">{place.display_name}</span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                        <p className="border-t border-line px-3 py-2 text-xs text-muted">
                                            Hasil dari <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">OpenStreetMap</a>
                                        </p>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                    <p id="air-location-search-hint" className="field-hint">Ketik minimal 3 karakter untuk melihat saran tempat.</p>

                    <div
                        ref={mapElement}
                        className="location-picker-map relative z-0 mt-3 h-72 w-full rounded-control border border-slate-300 md:h-80"
                        role="region"
                        aria-label="Peta pemilih lokasi kualitas udara"
                        aria-describedby="air-location-map-hint"
                    />
                    <p id="air-location-map-hint" className="field-hint">
                        Klik peta untuk memilih titik. Untuk keyboard, fokuskan peta, geser dengan tombol panah, lalu pilih titik tengah peta.
                    </p>
                    {mapStatus === 'loading' && <p role="status" className="field-hint">Memuat peta OpenStreetMap…</p>}
                    {mapStatus === 'error' && <p role="alert" className="field-hint text-danger">Peta belum dapat dimuat. Anda masih bisa memilih tempat dari saran pencarian.</p>}

                    <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={handleSelectMapCenter} className="btn-line">
                            <MapPin size={18} aria-hidden="true" />Pilih titik tengah peta
                        </button>
                    </div>
                    <p className="field-hint" aria-live="polite">
                        {selectedPoint
                            ? <><span className="inline-flex items-center gap-1.5 font-medium text-ok"><CircleCheck size={16} aria-hidden="true" />Titik terpilih: {selectedPoint.lat.toFixed(5)}, {selectedPoint.lng.toFixed(5)}</span>{addressStatus && <> {addressStatus}</>}</>
                            : 'Belum ada titik yang dipilih.'}
                    </p>
                    {locationError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{locationError}</p>}
                    <button
                        type="button"
                        onClick={handleConfirm}
                        className="btn-brand mt-3 w-full sm:w-auto"
                        disabled={!selectedPoint || isBusy || isResolvingAddress}
                    >
                        {isBusy ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Search size={18} aria-hidden="true" />}
                        {isBusy ? 'Memuat data lokasi' : 'Cek udara dan fasilitas di lokasi ini'}
                    </button>
                </div>
            )}
        </div>
    );
}
