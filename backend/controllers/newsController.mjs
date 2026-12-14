import Parser from 'rss-parser';
import { getNewsCategory } from '../utils/newsFilter.mjs';

const parser = new Parser();
const publishedAt = (value) => {
    const timestamp = Date.parse(value || '');
    return Number.isNaN(timestamp) ? 0 : timestamp;
};

const MAX_DESCRIPTION_LENGTH = 180;

export const formatNewsDescription = (item, sourceName) => {
    let description = String(item.contentSnippet || item.description || item.content || '')
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;|&#160;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&hellip;|&#8230;/gi, '...')
        .replace(/\s+/g, ' ')
        .trim();

    if (sourceName === 'Mongabay Indonesia') {
        description = description
            .replace(/\s*(?:The post\b[\s\S]*?appeared first on Mongabay(?:\.co\.id)?\.?|This article was originally published on\b[\s\S]*)\s*$/i, '')
            .trim();
    }

    if (!description) return 'Klik untuk membaca detail berita.';
    if (description.length <= MAX_DESCRIPTION_LENGTH) return description;

    const excerpt = description.slice(0, MAX_DESCRIPTION_LENGTH - 3);
    const wordBoundary = excerpt.lastIndexOf(' ');
    const end = wordBoundary >= 130 ? wordBoundary : excerpt.length;
    return `${excerpt.slice(0, end).trimEnd()}...`;
};

export const getNews = async (req, res) => {
    try {
        const feedSources = [
            { url: 'https://www.antaranews.com/rss/terkini.xml', sourceName: 'Antara News' },
            { url: 'https://www.antaranews.com/rss/warta-bumi.xml', sourceName: 'Antara Warta Bumi' },
            { url: 'https://www.republika.co.id/rss/nusantara', sourceName: 'Republika' },
            { url: 'https://www.cnnindonesia.com/nasional/rss', sourceName: 'CNN Indonesia' },
            { url: 'https://rss.tempo.co/nasional', sourceName: 'Tempo' },
            { url: 'https://mongabay.co.id/feed/', sourceName: 'Mongabay Indonesia' },
        ];

        const results = await Promise.all(feedSources.map(async ({ url, sourceName }) => {
            try {
                const feed = await parser.parseURL(url);
                return { sourceName, items: feed.items || [] };
            } catch (error) {
                console.error(`Gagal mengambil feed RSS ${sourceName}:`, error);
                return null;
            }
        }));
        if (results.every((feed) => feed === null)) {
            return res.status(502).json({ success: false, error: 'Sumber berita belum dapat diakses.' });
        }

        const allArticles = results.flatMap((feed) => (
            feed ? feed.items.map((item) => ({ ...item, sourceName: feed.sourceName })) : []
        ));

        const sortedArticles = allArticles
            .map((item) => ({ ...item, newsCategory: getNewsCategory(item) }))
            .filter((item) => item.newsCategory && item.title && item.link)
            .sort((a, b) => publishedAt(b.pubDate) - publishedAt(a.pubDate));
        const seenLinks = new Set();
        const categoryCounts = new Map();
        const finalArticles = sortedArticles.filter((item) => {
            if (seenLinks.has(item.link)) return false;
            seenLinks.add(item.link);
            const count = categoryCounts.get(item.newsCategory) || 0;
            if (count >= 3) return false;
            categoryCounts.set(item.newsCategory, count + 1);
            return true;
        });

        // Format data agar sesuai dengan Frontend
        const formattedData = finalArticles.map(item => ({
            title: item.title,
            description: formatNewsDescription(item, item.sourceName),
            url: item.link,
            image: item.enclosure?.url || null,
            pubDate: item.pubDate || null,
            category: item.newsCategory,
            source: { name: item.sourceName || 'BERITA TERKINI' }
        }));

        return res.json({ success: true, data: formattedData });
    } catch (err) {
        console.error("🔥 ERROR MULTI-RSS NEWS:", err.message);
        return res.status(502).json({ success: false, error: 'Sumber berita belum dapat diakses.' });
    }
};