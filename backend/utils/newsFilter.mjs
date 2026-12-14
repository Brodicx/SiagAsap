const hasAny = (text, keywords) => keywords.some((keyword) => text.includes(keyword));

const WILDFIRE_CONTEXT = [
    'karhutla',
    'kebakaran hutan',
    'kebakaran lahan',
    'pembakaran lahan',
    'hutan dan lahan',
    'titik api',
    'titik panas',
    'hotspot',
    'gambut',
    'kabut asap',
    'asap karhutla',
    'asap kebakaran',
];

const NEWS_CATEGORIES = [
    {
        id: 'edukasi-regulasi',
        matches: (text) => hasAny(text, [
            'larangan membakar lahan',
            'larangan pembakaran lahan',
            'sanksi pembakaran lahan',
            'sanksi karhutla',
            'status darurat karhutla',
            'lapor titik api',
            'melaporkan titik api',
            'edukasi karhutla',
            'restorasi gambut',
            'pemulihan gambut',
            'memulihkan gambut',
            'pencegahan karhutla',
            'mitigasi karhutla',
        ]) || (
            hasAny(text, ['larangan', 'sanksi', 'status darurat', 'pidana', 'hukuman', 'denda', 'penjara', 'tersangka', 'didakwa', 'vonis', 'peraturan']) &&
            hasAny(text, WILDFIRE_CONTEXT)
        ),
    },
    {
        id: 'asap-kesehatan',
        matches: (text) => hasAny(text, [
            'kabut asap',
            'kualitas udara',
            'ispu',
            'indeks standar pencemar udara',
            'pencemaran udara',
            'polusi udara',
            'asap karhutla',
            'asap kebakaran',
        ]) || (
            hasAny(text, ['masker', 'lansia', 'ibu hamil', 'anak-anak', 'balita', 'ispa', 'gangguan pernapasan', 'kelompok rentan']) &&
            hasAny(text, WILDFIRE_CONTEXT)
        ),
    },
    {
        id: 'penanganan-lapangan',
        matches: (text) => hasAny(text, [
            'pembasahan lahan',
            'pemadaman karhutla',
            'pemadaman kebakaran hutan',
            'patroli karhutla',
            'patroli kebakaran hutan',
            'operasi satgas',
            'satgas karhutla',
            'manggala agni',
            'water bombing',
        ]) || (
            hasAny(text, ['bpbd', 'bnpb', 'patroli', 'pemadaman', 'memadamkan', 'padamkan', 'pembasahan', 'satgas', 'petugas gabungan']) &&
            hasAny(text, WILDFIRE_CONTEXT)
        ),
    },
    {
        id: 'peringatan-cuaca',
        matches: (text) => hasAny(text, [
            'prakiraan musim kemarau',
            'musim kemarau',
            'prakiraan cuaca',
            'peringatan dini cuaca',
            'peringatan cuaca',
            'titik panas',
            'hotspot',
            'titik api',
            'siaga karhutla',
            'potensi karhutla',
            'curah hujan',
            'cuaca ekstrem',
            'kekeringan',
            'karhutla',
        ]) || (
            hasAny(text, ['prakiraan', 'prediksi', 'hujan lebat', 'cuaca ekstrem', 'status siaga', 'siaga', 'curah hujan', 'kekeringan']) &&
            hasAny(text, WILDFIRE_CONTEXT)
        ),
    },
];

export const getNewsCategory = (item) => {
    const text = [
        item.title,
        item.contentSnippet,
        item.content,
        item.description,
    ].filter(Boolean).join(' ').toLocaleLowerCase('id-ID');

    return NEWS_CATEGORIES.find(({ matches }) => matches(text))?.id ?? null;
};

export const isRelevantNews = (item) => getNewsCategory(item) !== null;
