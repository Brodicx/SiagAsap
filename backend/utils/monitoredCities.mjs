export const MONITORED_CITIES = [
    { name: 'PALANGKARAYA', lat: -2.2161, lon: 113.9150, jenis: 'rawan_karhutla' },
    { name: 'PONTIANAK', lat: -0.0227, lon: 109.3323, jenis: 'rawan_karhutla' },
    { name: 'PEKANBARU', lat: 0.5071, lon: 101.4451, jenis: 'rawan_karhutla' },
    { name: 'BANJARBARU', lat: -3.4402, lon: 114.8296, jenis: 'rawan_karhutla' },
    { name: 'JAMBI', lat: -1.6101, lon: 103.6141, jenis: 'rawan_karhutla' },
    { name: 'PALEMBANG', lat: -2.9909, lon: 104.7566, jenis: 'rawan_karhutla' },
    { name: 'BANJARMASIN', lat: -3.3194, lon: 114.5908, jenis: 'rawan_karhutla' },
    { name: 'SAMARINDA', lat: -0.5022, lon: 117.1536, jenis: 'rawan_karhutla' },
    { name: 'TARAKAN', lat: 3.3036, lon: 117.6322, jenis: 'rawan_karhutla' },
    { name: 'SINTANG', lat: -0.0683, lon: 111.4984, jenis: 'rawan_karhutla' },
    { name: 'SAMPIT', lat: -2.5323, lon: 112.9515, jenis: 'rawan_karhutla' },
    { name: 'DUMAI', lat: 1.6671, lon: 101.4482, jenis: 'rawan_karhutla' },
    { name: 'JAKARTA', lat: -6.2088, lon: 106.8456, jenis: 'kota_besar' },
    { name: 'BANDUNG', lat: -6.9147, lon: 107.6098, jenis: 'kota_besar' },
    { name: 'SURABAYA', lat: -7.2504, lon: 112.7688, jenis: 'kota_besar' },
    { name: 'MEDAN', lat: 3.5952, lon: 98.6722, jenis: 'kota_besar' },
    { name: 'MAKASSAR', lat: -5.1477, lon: 119.4327, jenis: 'kota_besar' },
];

export const KARHUTLA_CITIES = MONITORED_CITIES.filter(({ jenis }) => jenis === 'rawan_karhutla');
