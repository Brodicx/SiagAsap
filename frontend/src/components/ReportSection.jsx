import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Loader2, CircleCheck, CircleAlert, Send, X, MapPin } from 'lucide-react';
import { reverseGeocode, searchLocations } from '../services/api';

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

export default function ReportSection({
    nama, setNama, whatsapp, setWhatsapp, lokasi, setLokasi, attachments, setAttachments,
    reportLat, reportLng, onLocationSelected, handleSubmitReport, isSubmitting, reportStatus,
}) {
    const hasAttachment = attachments.length > 0; // [EDIT-1] penanda foto sudah dilampirkan
    const [attachmentError, setAttachmentError] = useState('');
    const [mapStatus, setMapStatus] = useState('loading');
    const [isFindingDeviceLocation, setIsFindingDeviceLocation] = useState(false);
    const [locationError, setLocationError] = useState('');
    const [addressStatus, setAddressStatus] = useState('');
    const [locationSearchQuery, setLocationSearchQuery] = useState('');
    const [locationSuggestions, setLocationSuggestions] = useState([]);
    const [isLocationSearchOpen, setIsLocationSearchOpen] = useState(false);
    const [isSearchingLocations, setIsSearchingLocations] = useState(false);
    const [locationSearchError, setLocationSearchError] = useState('');
    const mapElement = useRef(null);
    const mapInstance = useRef(null);
    const marker = useRef(null);
    const addressTimer = useRef(null);
    const addressRequest = useRef(0);
    const onLocationSelectedRef = useRef(onLocationSelected);
    const selectPoint = useRef(null);
    const setMarkerPosition = useRef(null);

    useEffect(() => {
        onLocationSelectedRef.current = onLocationSelected;
    }, [onLocationSelected]);

    useEffect(() => {
        const query = locationSearchQuery.trim();
        if (query.length < 3) return;

        let isCurrentRequest = true;
        const timer = setTimeout(async () => {
            setIsSearchingLocations(true);
            try {
                const results = await searchLocations(query);
                if (!isCurrentRequest) return;
                setLocationSuggestions(results);
                setLocationSearchError('');
            } catch (error) {
                if (!isCurrentRequest) return;
                console.error('Gagal mencari saran lokasi:', error);
                setLocationSuggestions([]);
                setLocationSearchError(error.message);
            } finally {
                if (isCurrentRequest) setIsSearchingLocations(false);
            }
        }, 500);

        return () => {
            isCurrentRequest = false;
            clearTimeout(timer);
        };
    }, [locationSearchQuery]);

    useEffect(() => {
        selectPoint.current = (point, selectedAddress = '') => {
            const lat = Number(point.lat);
            const lng = Number(point.lng);
            const requestId = ++addressRequest.current;
            clearTimeout(addressTimer.current);
            setLocationError('');
            setLocationSearchQuery('');
            setLocationSuggestions([]);
            setLocationSearchError('');
            setIsSearchingLocations(false);
            setIsLocationSearchOpen(false);
            onLocationSelectedRef.current({ lat, lng });
            if (selectedAddress) {
                setLokasi(selectedAddress);
                setAddressStatus('Lokasi dipilih dari saran tempat.');
                return;
            }

            setLokasi('');
            setAddressStatus('Mencari alamat untuk titik yang dipilih…');
            addressTimer.current = setTimeout(async () => {
                try {
                    const address = await reverseGeocode(lat, lng);
                    if (requestId !== addressRequest.current) return;
                    setLokasi(address);
                    setAddressStatus('Alamat terisi dari OpenStreetMap. Periksa dan sesuaikan bila perlu.');
                } catch (error) {
                    if (requestId !== addressRequest.current) return;
                    console.error('Gagal mencari alamat laporan:', error);
                    setAddressStatus('');
                    setLocationError(`${error.message} Tulis alamat atau patokan secara manual.`);
                }
            }, 350);
        };
    }, [setLokasi]);

    useEffect(() => {
        setMarkerPosition.current = (point) => {
            const latLng = L.latLng(point.lat, point.lng);
            if (marker.current) {
                marker.current.setLatLng(latLng);
                return;
            }

            marker.current = L.marker(latLng, {
                draggable: true,
                keyboard: true,
                title: 'Titik kejadian, dapat digeser',
                alt: 'Penanda lokasi kejadian',
            }).addTo(mapInstance.current);
            marker.current.on('dragend', () => selectPoint.current(marker.current.getLatLng()));
        };
    }, []);

    useEffect(() => {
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
        map.on('click', (event) => {
            setMarkerPosition.current(event.latlng);
            selectPoint.current(event.latlng);
        });
        mapInstance.current = map;

        return () => {
            clearTimeout(addressTimer.current);
            addressRequest.current += 1;
            map.remove();
            mapInstance.current = null;
            marker.current = null;
        };
    }, []);

    useEffect(() => {
        if (!mapInstance.current) return;
        if (reportLat == null || reportLng == null) {
            marker.current?.remove();
            marker.current = null;
            return;
        }
        const point = [reportLat, reportLng];
        if (marker.current) marker.current.setLatLng(point);
    }, [reportLat, reportLng]);

    const placePoint = (point, zoom = 16, selectedAddress = '') => {
        const map = mapInstance.current;
        if (!map) return;
        const latLng = L.latLng(point.lat, point.lng);
        map.setView(latLng, zoom);
        setMarkerPosition.current(latLng);
        selectPoint.current(latLng, selectedAddress);
    };

    const handleLocationChange = (event) => {
        const query = event.target.value;
        setLokasi(query);
        setLocationSearchQuery(query);
        setLocationSuggestions([]);
        setLocationSearchError('');
        setIsSearchingLocations(false);
        setIsLocationSearchOpen(query.trim().length >= 3);
    };

    const handleSelectLocation = (place) => {
        setLocationSearchQuery('');
        setLocationSuggestions([]);
        setLocationSearchError('');
        setIsSearchingLocations(false);
        setIsLocationSearchOpen(false);
        placePoint(
            { lat: place.latitude, lng: place.longitude },
            16,
            place.display_name
        );
    };

    const handleLocationBlur = (event) => {
        if (!event.currentTarget.parentElement?.contains(event.relatedTarget)) {
            setIsLocationSearchOpen(false);
        }
    };

    const handleUseDeviceLocation = () => {
        setLocationError('');
        if (!navigator.geolocation) {
            setLocationError('Perangkat ini tidak mendukung lokasi otomatis. Pilih titik di peta atau tulis alamat.');
            return;
        }
        setIsFindingDeviceLocation(true);
        navigator.geolocation.getCurrentPosition(
            ({ coords }) => {
                setIsFindingDeviceLocation(false);
                placePoint({ lat: coords.latitude, lng: coords.longitude });
            },
            () => {
                setIsFindingDeviceLocation(false);
                setLocationError('Lokasi perangkat tidak dapat dibaca. Pilih titik di peta atau tulis alamat.');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
        );
    };

    const handleSelectMapCenter = () => {
        const point = mapInstance.current?.getCenter();
        if (point) {
            setMarkerPosition.current(point);
            selectPoint.current(point);
        }
    };

    const handleAttachmentChange = (event) => {
        const selected = Array.from(event.target.files || []);
        event.target.value = '';
        if (selected.some((file) => !ACCEPTED_IMAGE_TYPES.has(file.type))) {
            setAttachmentError('Pilih foto berformat JPG, PNG, atau WebP.');
            return;
        }
        if (selected.some((file) => file.size > MAX_ATTACHMENT_SIZE)) {
            setAttachmentError('Ukuran maksimal setiap foto 5 MB.');
            return;
        }
        if (selected.some((file) => file.size === 0)) {
            setAttachmentError('Pilih foto yang tidak kosong.');
            return;
        }
        if (attachments.length + selected.length > MAX_ATTACHMENTS) {
            setAttachmentError('Lampiran dapat berisi hingga 5 foto.');
            return;
        }

        setAttachmentError('');
        setAttachments([...attachments, ...selected]);
    };

    return (
        <section id="lapor" aria-labelledby="h-lapor" className="panel scroll-mt-24 border-t-4 border-t-brand p-5 md:p-6">
            <h1 id="h-lapor" className="text-2xl font-semibold">Lapor titik api</h1>
            {/* [EDIT-2] teks pengantar: foto wajib */}
            <p className="mt-1 text-[15px] text-muted">Isi kontak dan lokasi kejadian. Foto kejadian wajib dilampirkan. Laporan akan diverifikasi petugas.</p>

            <form onSubmit={handleSubmitReport} className="mt-5 space-y-4" noValidate={false}>
                <div>
                    <label htmlFor="lap-nama" className="field-label">Nama pelapor</label>
                    <input id="lap-nama" type="text" required value={nama} onChange={(e) => setNama(e.target.value)} className="field" autoComplete="name" />
                </div>
                <div>
                    <label htmlFor="lap-whatsapp" className="field-label">Nomor WhatsApp atau telepon</label>
                    <input
                        id="lap-whatsapp"
                        type="tel"
                        required
                        value={whatsapp}
                        onChange={(e) => setWhatsapp(e.target.value)}
                        className="field"
                        autoComplete="tel"
                        inputMode="tel"
                        maxLength={24}
                        pattern={'(?=(?:\\D*\\d){8,})\\+?(?:\\d| |\\.|\\(|\\)|-){7,23}'}
                        aria-describedby="lap-whatsapp-hint"
                    />
                    <p id="lap-whatsapp-hint" className="field-hint">Petugas menggunakan nomor ini untuk mengonfirmasi laporan. Masukkan minimal 8 angka; spasi dan tanda hubung boleh.</p>
                </div>
                <div>
                    <label htmlFor="lap-lokasi" className="field-label">Lokasi kejadian</label>
                    <div
                        ref={mapElement}
                        className="location-picker-map h-72 w-full rounded-control border border-slate-300 md:h-80"
                        role="region"
                        aria-label="Peta pemilih titik kejadian"
                        aria-describedby="lap-peta-hint"
                    />
                    <p id="lap-peta-hint" className="field-hint">
                        Klik peta untuk memilih titik atau geser penanda. Untuk keyboard, fokuskan peta, geser dengan tombol panah, lalu pilih titik tengah peta.
                    </p>
                    {mapStatus === 'loading' && <p role="status" className="field-hint">Memuat peta OpenStreetMap…</p>}
                    {mapStatus === 'error' && <p role="alert" className="field-hint text-danger">Peta belum dapat dimuat. Anda masih bisa mengisi alamat kejadian secara manual.</p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={handleUseDeviceLocation} className="btn-line" disabled={isFindingDeviceLocation}>
                            {isFindingDeviceLocation ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <LocateFixed size={18} aria-hidden="true" />}
                            {isFindingDeviceLocation ? 'Mencari lokasi' : 'Gunakan lokasi saya'}
                        </button>
                        <button type="button" onClick={handleSelectMapCenter} className="btn-line">
                            <MapPin size={18} aria-hidden="true" />Pilih titik tengah peta
                        </button>
                    </div>
                    <div className="relative">
                        <input
                            id="lap-lokasi"
                            type="text"
                            required
                            value={lokasi}
                            onChange={handleLocationChange}
                            onFocus={() => {
                                if (locationSearchQuery.trim().length >= 3) setIsLocationSearchOpen(true);
                            }}
                            onBlur={handleLocationBlur}
                            className="field"
                            placeholder="Alamat atau nama tempat"
                            autoComplete="off"
                            aria-describedby="lap-lokasi-hint lap-lokasi-cari-hint"
                        />
                        {isLocationSearchOpen && locationSearchQuery.trim().length >= 3 && (
                            <div className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-control border border-line bg-surface shadow-lg">
                                {isSearchingLocations ? (
                                    <p role="status" className="px-3 py-3 text-sm text-muted">Mencari tempat di OpenStreetMap…</p>
                                ) : locationSearchError ? (
                                    <p role="alert" className="px-3 py-3 text-sm text-danger">{locationSearchError}</p>
                                ) : locationSuggestions.length === 0 ? (
                                    <p role="status" className="px-3 py-3 text-sm text-muted">Tempat belum ditemukan. Coba kata kunci lain atau isi alamat manual.</p>
                                ) : (
                                    <>
                                        <ul aria-label="Saran tempat" className="divide-y divide-line">
                                            {locationSuggestions.map((place, index) => (
                                                <li key={`${place.latitude},${place.longitude}-${index}`}>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleSelectLocation(place)}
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
                    <p id="lap-lokasi-cari-hint" className="field-hint">Ketik minimal 3 karakter untuk melihat saran tempat, lalu pilih hasil untuk memperbarui titik peta.</p>
                    <p id="lap-lokasi-hint" className="field-hint" aria-live="polite">
                        {reportLat != null && reportLng != null
                            ? <><span className="inline-flex items-center gap-1.5 font-medium text-ok"><CircleCheck size={16} aria-hidden="true" />Titik tersimpan: {Number(reportLat).toFixed(5)}, {Number(reportLng).toFixed(5)}</span>{addressStatus && <> {addressStatus}</>}</>
                            : 'Pilih titik pada peta atau isi alamat/patokan kejadian secara manual.'}
                    </p>
                    {locationError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{locationError}</p>}
                </div>
                <div>
                    {/* [EDIT-3] label ditambah penanda wajib */}
                    <label htmlFor="lap-lampiran" className="field-label">Lampiran foto (wajib)</label>
                    <div className="field relative flex cursor-pointer items-center gap-3 focus-within:ring-2 focus-within:ring-brand">
                        <input
                            id="lap-lampiran"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            aria-required="true" /* [EDIT-4] */
                            onChange={handleAttachmentChange}
                            className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0"
                            aria-describedby="lap-lampiran-hint"
                        />
                        <span aria-hidden="true" className="inline-flex min-h-9 shrink-0 items-center rounded-control bg-brand-tint px-3 py-1 font-semibold text-brand">
                            Pilih foto
                        </span>
                        <span aria-live="polite" className="min-w-0 break-all text-sm text-muted">
                            {attachments.length > 0
                                ? attachments.map((file) => file.name).join(', ')
                                : 'Belum ada foto dipilih'}
                        </span>
                    </div>
                    {/* [EDIT-5] teks bantuan: minimal 1 foto */}
                    <p id="lap-lampiran-hint" className="field-hint">
                        Minimal 1 foto, maksimal 5 foto, 5 MB per foto. Foto membantu petugas menilai kondisi lokasi. Jangan mengambil risiko untuk membuat foto.
                    </p>
                    {attachmentError && <p role="alert" className="mt-2 text-sm font-medium text-danger">{attachmentError}</p>}
                    {attachments.length > 0 && (
                        <ul className="mt-3 divide-y divide-line rounded-control border border-line">
                            {attachments.map((file, index) => (
                                <li key={`${file.name}-${file.size}-${index}`} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                                    <span className="min-w-0 break-all">{file.name} <span className="text-muted">({(file.size / (1024 * 1024)).toFixed(1)} MB)</span></span>
                                    <button
                                        type="button"
                                        onClick={() => setAttachments(attachments.filter((_, fileIndex) => fileIndex !== index))}
                                        className="btn-line shrink-0"
                                        aria-label={`Hapus lampiran ${file.name}`}
                                        disabled={isSubmitting}
                                    >
                                        <X size={16} aria-hidden="true" />
                                        Hapus
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                {/* [EDIT-6] tombol nonaktif tanpa foto, disertai petunjuk */}
                <button type="submit" className="btn-brand w-full" disabled={isSubmitting || !nama.trim() || !lokasi.trim() || !hasAttachment}>
                    {isSubmitting ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                    {isSubmitting ? 'Mengirim laporan' : 'Kirim laporan'}
                </button>
                {!hasAttachment && (
                    <p className="field-hint" aria-live="polite">Lampirkan minimal 1 foto untuk mengirim laporan.</p>
                )}

                <div aria-live="polite">
                    {reportStatus && (
                        <p role={reportStatus.type === 'error' ? 'alert' : 'status'} className={`flex items-start gap-2 rounded-control p-3 text-sm font-medium ${reportStatus.type === 'error' ? 'bg-[#FBE0E0] text-[#8A1212]' : 'bg-[#E3F4EA] text-[#14532D]'}`}>
                            {reportStatus.type === 'error' ? <CircleAlert size={18} className="mt-0.5 shrink-0" aria-hidden="true" /> : <CircleCheck size={18} className="mt-0.5 shrink-0" aria-hidden="true" />}
                            {reportStatus.message}
                        </p>
                    )}
                </div>
            </form>
        </section>
    );
}