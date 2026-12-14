import test from 'node:test';
import assert from 'node:assert/strict';
import {
    getHospitals,
    getLocationSuggestions,
    getReverseGeocode,
    normalizeHospital
} from '../controllers/hospitalController.mjs';

const makeResponse = () => ({
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
});

test('normalizes a Nominatim hospital result and its contact details', () => {
    const hospital = normalizeHospital({
        osm_type: 'way',
        osm_id: 123,
        lat: '-6.2',
        lon: '106.8',
        category: 'amenity',
        type: 'hospital',
        name: 'RS Contoh',
        address: { road: 'Jalan Sehat', house_number: '10', city: 'Kota Contoh' },
        extratags: { phone: '+62 21 1234', healthcare: 'hospital' }
    });

    assert.deepEqual(hospital, {
        type: 'hospital',
        hospital_id: 'way-123',
        nama: 'RS Contoh',
        alamat: '10 Jalan Sehat, Kota Contoh',
        kontak: '+62 21 1234',
        latitude: -6.2,
        longitude: 106.8,
        osm_type: 'way',
        osm_id: 123
    });
});

test('ignores malformed and non-hospital Nominatim results', () => {
    assert.equal(normalizeHospital({ osm_type: 'way', osm_id: 1, lat: 'invalid', lon: 106, type: 'hospital' }), null);
    assert.equal(normalizeHospital({ osm_type: 'node', osm_id: 2, lat: -6, lon: 106, type: 'pharmacy' }), null);
});

test('queries Overpass for nearby hospitals, filters to 20 km, sorts, and caches', async () => {
    const originalFetch = globalThis.fetch;
    const originalOverpassUrl = process.env.OVERPASS_URL;
    process.env.OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
    let requestCount = 0;
    globalThis.fetch = async (url, options) => {
        requestCount += 1;
        const requestUrl = new URL(url);
        assert.equal(requestUrl.origin, 'https://overpass-api.de');
        assert.equal(requestUrl.pathname, '/api/interpreter');
        assert.equal(options.method, 'POST');
        const query = new URLSearchParams(options.body).get('data');
        assert.match(query, /nwr\(around:20000,-7\.12345,107\.76543\)\["amenity"="hospital"\]/);
        assert.match(query, /nwr\(around:20000,-7\.12345,107\.76543\)\["healthcare"="hospital"\]/);
        assert.match(options.headers['User-Agent'], /SiagAsap/);
        return {
            ok: true,
            json: async () => ({
                elements: [
                    { type: 'node', id: 987, lat: -7.12345, lon: 107.76543, tags: { amenity: 'hospital', name: 'RS Dekat' } },
                    { type: 'way', id: 988, center: { lat: -7.12346, lon: 107.76543 }, tags: { healthcare: 'hospital', name: 'RSUD Majalaya', 'addr:street': 'Jalan Raya Majalaya' } },
                    { type: 'way', id: 989, center: { lat: -7.33, lon: 107.76543 }, tags: { amenity: 'hospital', name: 'RS Terlalu Jauh' } },
                    { type: 'node', id: 990, lat: -7.12345, lon: 107.76543, tags: { amenity: 'pharmacy', name: 'Apotek' } }
                ]
            })
        };
    };

    try {
        const req = { query: { lat: '-7.12345', lng: '107.76543' } };
        const firstResponse = makeResponse();
        await getHospitals(req, firstResponse);
        const cachedResponse = makeResponse();
        await getHospitals(req, cachedResponse);

        assert.deepEqual(firstResponse.body.data.map(hospital => hospital.nama), ['RS Dekat', 'RSUD Majalaya']);
        assert.equal(cachedResponse.body.data[0].hospital_id, 'node-987');
        assert.equal(requestCount, 1);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalOverpassUrl === undefined) delete process.env.OVERPASS_URL;
        else process.env.OVERPASS_URL = originalOverpassUrl;
    }
});

test('queues uncached searches at no more than one request per second', async () => {
    const originalFetch = globalThis.fetch;
    const requestTimes = [];
    globalThis.fetch = async () => {
        requestTimes.push(Date.now());
        return { ok: true, json: async () => ({ elements: [] }) };
    };

    try {
        await Promise.all([
            getHospitals({ query: { lat: '1.12345', lng: '1.12345' } }, makeResponse()),
            getHospitals({ query: { lat: '2.12345', lng: '2.12345' } }, makeResponse())
        ]);
        assert.equal(requestTimes.length, 2);
        assert.ok(requestTimes[1] - requestTimes[0] >= 950);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('falls back to Nominatim and still sorts its results when Overpass returns an error', async () => {
    const originalFetch = globalThis.fetch;
    const originalConsoleWarn = console.warn;
    const originalOverpassUrl = process.env.OVERPASS_URL;
    process.env.OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
    const requests = [];
    console.warn = () => {};
    globalThis.fetch = async (url) => {
        const requestUrl = new URL(url);
        requests.push(requestUrl);
        if (requestUrl.hostname === 'overpass-api.de') {
            throw new DOMException('The operation was aborted', 'AbortError');
        }
        assert.equal(requestUrl.hostname, 'nominatim.openstreetmap.org');
        assert.equal(requestUrl.searchParams.get('amenity'), 'hospital');
        assert.equal(requestUrl.searchParams.get('bounded'), '1');
        assert.equal(requestUrl.searchParams.get('limit'), '50');
        return {
            ok: true,
            json: async () => [
                { osm_type: 'node', osm_id: 992, lat: '-6.999', lon: '107.88', type: 'hospital', name: 'RS Lebih Jauh' },
                { osm_type: 'way', osm_id: 993, lat: '-6.99001', lon: '107.88', type: 'hospital', name: 'RSUD Majalaya' },
            ],
        };
    };

    try {
        const response = makeResponse();
        await getHospitals({ query: { lat: '-6.99', lng: '107.88' } }, response);

        assert.equal(response.body.success, true);
        assert.equal(response.body.meta.source, 'nominatim-fallback');
        assert.deepEqual(response.body.data.map(hospital => hospital.nama), ['RSUD Majalaya', 'RS Lebih Jauh']);
        assert.equal(requests.length, 2);

        const cachedResponse = makeResponse();
        await getHospitals({ query: { lat: '-6.99', lng: '107.88' } }, cachedResponse);
        assert.equal(cachedResponse.body.meta.source, 'nominatim-fallback');
        assert.equal(requests.length, 2);
    } finally {
        globalThis.fetch = originalFetch;
        console.warn = originalConsoleWarn;
        if (originalOverpassUrl === undefined) delete process.env.OVERPASS_URL;
        else process.env.OVERPASS_URL = originalOverpassUrl;
    }
});

test('rejects invalid coordinates without querying OpenStreetMap', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
        throw new Error('Fetch must not run for invalid coordinates');
    };
    const response = makeResponse();

    try {
        await getHospitals({ query: { lat: '91', lng: '107' } }, response);
        assert.equal(response.statusCode, 400);
        assert.equal(response.body.success, false);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('returns a useful error when Overpass is unavailable', async () => {
    const originalFetch = globalThis.fetch;
    const originalConsoleError = console.error;
    const originalConsoleWarn = console.warn;
    let requestCount = 0;
    globalThis.fetch = async () => {
        requestCount += 1;
        return { ok: false, status: 503 };
    };
    console.error = () => {};
    console.warn = () => {};
    const response = makeResponse();

    try {
        await getHospitals({ query: { lat: '-8.12345', lng: '114.12345' } }, response);
        assert.equal(response.statusCode, 502);
        assert.match(response.body.error, /posko manual tetap tersedia/);
        assert.match(response.body.details, /Overpass: OpenStreetMap returned HTTP 503; Nominatim: OpenStreetMap returned HTTP 503/);
        assert.equal(requestCount, 2);
    } finally {
        globalThis.fetch = originalFetch;
        console.error = originalConsoleError;
        console.warn = originalConsoleWarn;
    }
});

test('searches and caches place suggestions, filtering invalid results', async () => {
    const originalFetch = globalThis.fetch;
    const originalSearchUrl = process.env.NOMINATIM_URL;
    let requestCount = 0;
    process.env.NOMINATIM_URL = 'https://nominatim.openstreetmap.org/search';
    globalThis.fetch = async (url, options) => {
        requestCount += 1;
        const requestUrl = new URL(url);
        assert.equal(requestUrl.pathname, '/search');
        assert.equal(requestUrl.searchParams.get('q'), 'rumah sakit welas asih');
        assert.equal(requestUrl.searchParams.get('countrycodes'), 'id');
        assert.equal(requestUrl.searchParams.get('limit'), '5');
        assert.match(options.headers['User-Agent'], /SiagAsap/);
        return {
            ok: true,
            json: async () => [
                {
                    name: 'Rumah Sakit Welas Asih',
                    display_name: 'Rumah Sakit Welas Asih, Bandung, Indonesia',
                    lat: '-7.0123',
                    lon: '107.5432',
                },
                { display_name: 'Hasil tanpa koordinat', lat: 'invalid', lon: '107.5' },
            ],
        };
    };

    try {
        const req = { query: { q: 'rumah sakit welas asih' } };
        const firstResponse = makeResponse();
        await getLocationSuggestions(req, firstResponse);
        const cachedResponse = makeResponse();
        await getLocationSuggestions(req, cachedResponse);

        assert.deepEqual(firstResponse.body, {
            success: true,
            data: [{
                name: 'Rumah Sakit Welas Asih',
                display_name: 'Rumah Sakit Welas Asih, Bandung, Indonesia',
                latitude: -7.0123,
                longitude: 107.5432,
            }],
        });
        assert.deepEqual(cachedResponse.body, firstResponse.body);
        assert.equal(requestCount, 1);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalSearchUrl === undefined) delete process.env.NOMINATIM_URL;
        else process.env.NOMINATIM_URL = originalSearchUrl;
    }
});

test('rejects short place searches without querying Nominatim', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
        throw new Error('Invalid search input must not reach Nominatim');
    };

    try {
        const response = makeResponse();
        await getLocationSuggestions({ query: { q: 'ab' } }, response);
        assert.equal(response.statusCode, 400);
        assert.match(response.body.error, /3 sampai 120 karakter/);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test('reverse geocodes selected coordinates and caches the address', async () => {
    const originalFetch = globalThis.fetch;
    const originalReverseUrl = process.env.NOMINATIM_REVERSE_URL;
    let requestCount = 0;
    process.env.NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
    globalThis.fetch = async (url, options) => {
        requestCount += 1;
        const requestUrl = new URL(url);
        assert.equal(requestUrl.pathname, '/reverse');
        assert.equal(requestUrl.searchParams.get('lat'), '-6.2');
        assert.equal(requestUrl.searchParams.get('lon'), '106.8');
        assert.equal(requestUrl.searchParams.get('format'), 'jsonv2');
        assert.match(options.headers['User-Agent'], /SiagAsap/);
        return { ok: true, json: async () => ({ display_name: 'Jalan Contoh, Kota Contoh' }) };
    };

    try {
        const req = { query: { lat: '-6.2', lng: '106.8' } };
        const firstResponse = makeResponse();
        await getReverseGeocode(req, firstResponse);
        const cachedResponse = makeResponse();
        await getReverseGeocode(req, cachedResponse);

        assert.deepEqual(firstResponse.body, {
            success: true,
            data: { display_name: 'Jalan Contoh, Kota Contoh' }
        });
        assert.deepEqual(cachedResponse.body, firstResponse.body);
        assert.equal(requestCount, 1);
    } finally {
        globalThis.fetch = originalFetch;
        if (originalReverseUrl === undefined) delete process.env.NOMINATIM_REVERSE_URL;
        else process.env.NOMINATIM_REVERSE_URL = originalReverseUrl;
    }
});

test('rejects invalid reverse-geocoding coordinates without a provider request', async () => {
    const originalFetch = globalThis.fetch;
    let requestCount = 0;
    globalThis.fetch = async () => {
        requestCount += 1;
        throw new Error('Invalid coordinates must not be sent.');
    };

    try {
        const response = makeResponse();
        await getReverseGeocode({ query: { lat: '91', lng: '106' } }, response);
        assert.equal(response.statusCode, 400);
        assert.equal(response.body.success, false);
        assert.equal(requestCount, 0);
    } finally {
        globalThis.fetch = originalFetch;
    }
});
