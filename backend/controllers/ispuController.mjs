import { fetchOpenMeteoCalculated, calculateIspu, getKategoriUdara } from '../utils/ispuHelper.mjs';
import { KARHUTLA_CITIES, MONITORED_CITIES } from '../utils/monitoredCities.mjs';

export const getIspu = async (req, res) => {
    try {
        const { city, lat, lng } = req.query;
        const ispuRealTime = [];

        if (lat && lng) {
            const result = await fetchOpenMeteoCalculated(lat, lng, 'LOKASI ANDA (GPS)');
            if (result) ispuRealTime.push(result);
        } else if (city) {
            const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${city}&count=1&language=id`;
            const geoRes = await fetch(geoUrl);
            const geoData = await geoRes.json();
            if (geoData.results && geoData.results.length > 0) {
                const lokasi = geoData.results[0];
                const result = await fetchOpenMeteoCalculated(lokasi.latitude, lokasi.longitude, lokasi.name.toUpperCase());
                if (result) ispuRealTime.push(result);
            }
        } else {
            const shuffledCities = [...KARHUTLA_CITIES].sort(() => 0.5 - Math.random()).slice(0, 4);
            for (const c of shuffledCities) {
                const result = await fetchOpenMeteoCalculated(c.lat, c.lon, c.name);
                if (result) ispuRealTime.push({ ...result, jenis: c.jenis });
            }
        }
        res.json({
            success: true,
            data: ispuRealTime,
            meta: { totalCities: KARHUTLA_CITIES.length },
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

export const getTopIspu = async (req, res) => {
    try {
        const promises = MONITORED_CITIES.map(async (c) => {
            const response = await fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${c.lat}&longitude=${c.lon}&current=pm2_5`);
            const data = await response.json();
            if (data.current && data.current.pm2_5 !== null) {
                const ispuVal = calculateIspu(data.current.pm2_5);
                return {
                    nama_stasiun: c.name,
                    ispu_index: ispuVal,
                    kategori_udara: getKategoriUdara(ispuVal),
                    jenis: c.jenis,
                };
            }
            return null;
        });

        let results = await Promise.all(promises);
        results = results.filter(r => r !== null);
        results.sort((a, b) => b.ispu_index - a.ispu_index);

        const totalKarhutlaCities = MONITORED_CITIES.filter(({ jenis }) => jenis === 'rawan_karhutla').length;
        res.json({
            success: true,
            data: results,
            meta: { totalCities: MONITORED_CITIES.length, totalKarhutlaCities },
        });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};