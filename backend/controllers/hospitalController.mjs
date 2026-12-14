const NOMINATIM_DEFAULT_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_REVERSE_DEFAULT_URL = 'https://nominatim.openstreetmap.org/reverse';
const OVERPASS_DEFAULT_URL = 'https://overpass-api.de/api/interpreter';
const SEARCH_RADIUS_METERS = 20000;
const REQUEST_TIMEOUT_MS = 15000;
const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_LIMIT = 100;
const hospitalCache = new Map();
const locationSearchCache = new Map();
let osmRequestQueue = Promise.resolve();
let lastOsmRequestAt = 0;
const reverseGeocodeCache = new Map();

const distanceMeters = (lat1, lon1, lat2, lon2) => {
    const toRadians = (degrees) => degrees * Math.PI / 180;
    const latDelta = toRadians(lat2 - lat1);
    const lonDelta = toRadians(lon2 - lon1);
    const a = Math.sin(latDelta / 2) ** 2 +
        Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
        Math.sin(lonDelta / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(a));
};

export const normalizeHospital = (item) => {
    const latitude = Number(item.lat ?? item.center?.lat);
    const longitude = Number(item.lon ?? item.center?.lon);
    const id = Number(item.osm_id ?? item.id);
    const osmType = item.osm_type ?? item.type;
    const tags = item.tags ?? item.extratags ?? {};

    if (!['node', 'way', 'relation'].includes(osmType) || !Number.isInteger(id) || id < 1 ||
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180 ||
        (item.type !== 'hospital' && tags.amenity !== 'hospital' && tags.healthcare !== 'hospital')) {
        return null;
    }

    const address = item.address ?? {};
    const street = [
        address.house_number || tags['addr:housenumber'],
        address.road || tags['addr:street'],
    ].filter(Boolean).join(' ');
    const addressText = [
        street,
        address.neighbourhood || tags['addr:neighbourhood'],
        address.suburb || tags['addr:suburb'],
        address.city || address.town || address.village || address.municipality ||
            tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
        address.state || tags['addr:state']
    ].filter(Boolean).join(', ');

    return {
        type: 'hospital',
        hospital_id: `${osmType}-${id}`,
        nama: item.name || tags.name || 'Rumah sakit tanpa nama',
        alamat: addressText || item.display_name || 'Alamat tidak tercantum di OpenStreetMap',
        kontak: tags.phone || tags['contact:phone'] || '',
        latitude,
        longitude,
        osm_type: osmType,
        osm_id: id
    };
};

const parseCoordinate = (value, min, max) => {
    if (typeof value !== 'string' || value.trim() === '') return null;
    const coordinate = Number(value);
    return Number.isFinite(coordinate) && coordinate >= min && coordinate <= max ? coordinate : null;
};

const normalizeLocationSearchResult = (item) => {
    const displayName = typeof item?.display_name === 'string' ? item.display_name.trim() : '';
    const latitude = parseCoordinate(String(item?.lat ?? ''), -90, 90);
    const longitude = parseCoordinate(String(item?.lon ?? ''), -180, 180);
    if (!displayName || latitude === null || longitude === null) return null;

    return {
        name: typeof item.name === 'string' && item.name.trim()
            ? item.name.trim()
            : displayName.split(',')[0].trim(),
        display_name: displayName,
        latitude,
        longitude,
    };
};

const normalizeAndSortHospitals = (results, latitude, longitude) => results
    .map(normalizeHospital)
    .filter(hospital => hospital &&
        distanceMeters(latitude, longitude, hospital.latitude, hospital.longitude) <= SEARCH_RADIUS_METERS)
    .sort((a, b) => distanceMeters(latitude, longitude, a.latitude, a.longitude) -
        distanceMeters(latitude, longitude, b.latitude, b.longitude));

const requestOpenStreetMap = (url, options = {}) => {
    const request = osmRequestQueue.then(async () => {
        const delay = Math.max(0, 1000 - (Date.now() - lastOsmRequestAt));
        if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
        lastOsmRequestAt = Date.now();

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
        try {
            const response = await fetch(url, {
                ...options,
                headers: {
                    'Accept': 'application/json',
                    'User-Agent': 'SiagAsap/1.0',
                    ...options.headers,
                },
                signal: controller.signal
            });
            if (!response.ok) throw new Error(`OpenStreetMap returned HTTP ${response.status}`);

            return await response.json();
        } finally {
            clearTimeout(timeout);
        }
    });

    osmRequestQueue = request.then(() => undefined, () => undefined);
    return request;
};

const getHospitalsFromNominatim = async (latitude, longitude) => {
    const latitudeDelta = SEARCH_RADIUS_METERS / 111320;
    const longitudeDelta = Math.min(
        180,
        SEARCH_RADIUS_METERS / (111320 * Math.max(0.01, Math.cos(latitude * Math.PI / 180)))
    );
    const url = new URL(process.env.NOMINATIM_URL || NOMINATIM_DEFAULT_URL);
    url.search = new URLSearchParams({
        format: 'jsonv2',
        amenity: 'hospital',
        viewbox: `${longitude - longitudeDelta},${latitude + latitudeDelta},${longitude + longitudeDelta},${latitude - latitudeDelta}`,
        bounded: '1',
        limit: '50',
        addressdetails: '1',
        extratags: '1',
    }).toString();

    const results = await requestOpenStreetMap(url);
    if (!Array.isArray(results)) throw new Error('Nominatim returned an invalid hospital list');
    return normalizeAndSortHospitals(results, latitude, longitude);
};

export const getHospitals = async (req, res) => {
    const latitude = parseCoordinate(req.query.lat, -90, 90);
    const longitude = parseCoordinate(req.query.lng, -180, 180);

    if (latitude === null || longitude === null) {
        return res.status(400).json({ success: false, error: 'Koordinat latitude dan longitude wajib valid.' });
    }

    const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    const cached = hospitalCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return res.json({ success: true, data: cached.data, meta: { source: cached.source } });
    }
    hospitalCache.delete(cacheKey);

    const query = `
        [out:json][timeout:10];
        (
            nwr(around:${SEARCH_RADIUS_METERS},${latitude},${longitude})["amenity"="hospital"];
            nwr(around:${SEARCH_RADIUS_METERS},${latitude},${longitude})["healthcare"="hospital"];
        );
        out center tags;
    `;

    try {
        const results = await requestOpenStreetMap(
            process.env.OVERPASS_URL || OVERPASS_DEFAULT_URL,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({ data: query }).toString(),
            }
        );
        if (!Array.isArray(results?.elements)) throw new Error('Overpass returned an invalid hospital list');
        const data = normalizeAndSortHospitals(results.elements, latitude, longitude);

        if (hospitalCache.size >= CACHE_LIMIT) {
            hospitalCache.delete(hospitalCache.keys().next().value);
        }
        hospitalCache.set(cacheKey, { data, source: 'overpass', expiresAt: Date.now() + CACHE_TTL_MS });

        return res.json({ success: true, data, meta: { source: 'overpass' } });
    } catch (overpassError) {
        console.warn('Overpass gagal; mencoba fallback pencarian rumah sakit Nominatim:', overpassError);
        try {
            const data = await getHospitalsFromNominatim(latitude, longitude);
            if (hospitalCache.size >= CACHE_LIMIT) {
                hospitalCache.delete(hospitalCache.keys().next().value);
            }
            hospitalCache.set(cacheKey, { data, source: 'nominatim-fallback', expiresAt: Date.now() + CACHE_TTL_MS });
            return res.json({ success: true, data, meta: { source: 'nominatim-fallback' } });
        } catch (nominatimError) {
            console.error('Pencarian rumah sakit Overpass dan Nominatim gagal:', { overpassError, nominatimError });
            return res.status(502).json({
                success: false,
                error: 'Pencarian rumah sakit sementara tidak merespons. Coba lagi nanti; posko manual tetap tersedia.',
                details: `Overpass: ${overpassError.message}; Nominatim: ${nominatimError.message}`,
            });
        }
    }
};

export const getLocationSuggestions = async (req, res) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 3 || query.length > 120) {
        return res.status(400).json({ success: false, error: 'Masukkan 3 sampai 120 karakter untuk mencari tempat.' });
    }

    const cacheKey = query.toLocaleLowerCase('id-ID');
    const cached = locationSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return res.json({ success: true, data: cached.data });
    }
    locationSearchCache.delete(cacheKey);

    const url = new URL(process.env.NOMINATIM_URL || NOMINATIM_DEFAULT_URL);
    url.search = new URLSearchParams({
        format: 'jsonv2',
        q: query,
        countrycodes: 'id',
        limit: '5',
        addressdetails: '1',
    }).toString();

    try {
        const results = await requestOpenStreetMap(url);
        if (!Array.isArray(results)) throw new Error('Nominatim returned an invalid location list');
        const data = results.map(normalizeLocationSearchResult).filter(Boolean);

        if (locationSearchCache.size >= CACHE_LIMIT) {
            locationSearchCache.delete(locationSearchCache.keys().next().value);
        }
        locationSearchCache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
        return res.json({ success: true, data });
    } catch (error) {
        console.error('Gagal mencari tempat dari OpenStreetMap Nominatim:', error);
        return res.status(502).json({
            success: false,
            error: 'Saran tempat belum dapat dimuat. Tulis alamat lengkap atau pilih titik pada peta.',
        });
    }
};

export const getReverseGeocode = async (req, res) => {
    const latitude = parseCoordinate(req.query.lat, -90, 90);
    const longitude = parseCoordinate(req.query.lng, -180, 180);

    if (latitude === null || longitude === null) {
        return res.status(400).json({ success: false, error: 'Koordinat latitude dan longitude wajib valid.' });
    }

    const cacheKey = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    const cached = reverseGeocodeCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
        return res.json({ success: true, data: cached.data });
    }
    reverseGeocodeCache.delete(cacheKey);

    const url = new URL(process.env.NOMINATIM_REVERSE_URL || NOMINATIM_REVERSE_DEFAULT_URL);
    url.search = new URLSearchParams({
        format: 'jsonv2',
        lat: String(latitude),
        lon: String(longitude),
        zoom: '18',
        addressdetails: '1',
    }).toString();

    try {
        const result = await requestOpenStreetMap(url);
        if (typeof result?.display_name !== 'string' || !result.display_name.trim()) {
            return res.status(404).json({ success: false, error: 'Alamat untuk titik ini belum ditemukan.' });
        }

        const data = { display_name: result.display_name };
        if (reverseGeocodeCache.size >= CACHE_LIMIT) {
            reverseGeocodeCache.delete(reverseGeocodeCache.keys().next().value);
        }
        reverseGeocodeCache.set(cacheKey, { data, expiresAt: Date.now() + CACHE_TTL_MS });
        return res.json({ success: true, data });
    } catch (error) {
        console.error('Gagal mencari alamat dari OpenStreetMap Nominatim:', error);
        return res.status(502).json({
            success: false,
            error: 'Alamat otomatis belum dapat dimuat. Koordinat lokasi tetap tersimpan.',
        });
    }
};
