import { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { formatLocalDateTime } from '../utils/time';
import { StateMessage } from './ui';

const NEWS_CATEGORIES = [
    { id: 'peringatan-cuaca', title: 'Peringatan dini dan cuaca' },
    { id: 'asap-kesehatan', title: 'Kabut asap dan kesehatan' },
    { id: 'penanganan-lapangan', title: 'Kegiatan penanganan lapangan' },
    { id: 'edukasi-regulasi', title: 'Edukasi dan regulasi' },
];

const formatDate = (value, timeZone) => {
    if (!value) return '';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : formatLocalDateTime(date, timeZone);
};

function NewsItem({ news, timeZone }) {
    const [imageAvailable, setImageAvailable] = useState(Boolean(news.image));
    const sourceName = news.source?.name || 'Sumber tidak diketahui';

    return (
        <li>
            <a href={news.url} target="_blank" rel="noopener noreferrer" className="group grid grid-cols-[96px_minmax(0,1fr)] items-start gap-4 py-4 sm:grid-cols-[132px_minmax(0,1fr)] md:grid-cols-[180px_minmax(0,1fr)] md:gap-6">
                {imageAvailable ? (
                    <img
                        src={news.image}
                        alt={`Foto berita: ${news.title}`}
                        width="360"
                        height="203"
                        loading="lazy"
                        decoding="async"
                        onError={() => setImageAvailable(false)}
                        className="aspect-video w-full rounded-control border border-line bg-canvas object-cover"
                    />
                ) : (
                    <span className="flex aspect-video w-full items-center justify-center rounded-control border border-line bg-canvas px-2 text-center text-xs text-muted">
                        Foto tidak tersedia
                    </span>
                )}
                <span className="min-w-0">
                    <span className="block text-sm font-semibold text-muted">{sourceName}</span>
                    <span className="mt-1 flex items-start gap-1.5 text-lg font-semibold leading-snug group-hover:text-brand">
                        {news.title}
                        <ArrowUpRight size={18} className="mt-1 shrink-0" aria-hidden="true" />
                    </span>
                    {news.pubDate && <span className="mt-1 block text-sm text-muted">{formatDate(news.pubDate, timeZone)}</span>}
                    {news.description && <span className="mt-1 block text-[15px] text-muted line-clamp-2">{news.description}</span>}
                </span>
            </a>
        </li>
    );
}

export default function NewsSection({ newsList, isLoading, hasError, onRetry, timeZone = 'Asia/Jakarta' }) {
    const categories = NEWS_CATEGORIES
        .map((category) => ({
            ...category,
            articles: (newsList || []).filter((news) => news.category === category.id),
        }))
        .filter((category) => category.articles.length > 0);

    return (
        <section id="berita" aria-labelledby="h-berita" className="scroll-mt-24">
            <h2 id="h-berita" className="text-2xl font-semibold">Berita terkini</h2>
            <p className="mt-1 text-[15px] text-muted">Berita RSS Antara News (termasuk Warta Bumi), Republika, CNN Indonesia, Tempo, dan Mongabay Indonesia dikelompokkan menurut topik. Judul dan ringkasan milik penerbit; buka tautan untuk membaca selengkapnya.</p>
            {isLoading ? (
                <StateMessage kind="loading" title="Memuat berita karhutla" />
            ) : hasError ? (
                <StateMessage kind="error" title="Berita belum dapat dimuat" action={<button type="button" onClick={onRetry} className="btn-line">Coba lagi</button>}>
                    Periksa koneksi, lalu coba muat ulang berita.
                </StateMessage>
            ) : categories.length === 0 ? (
                <StateMessage kind="empty" title="Belum ada artikel relevan dari Antara News atau Republika." />
            ) : (
                <div className="mt-6 space-y-6">
                    {categories.map((category) => (
                        <div key={category.id}>
                            <h3 className="text-lg font-semibold">{category.title}</h3>
                            <ul className="mt-2 divide-y divide-line border-y border-line">
                                {category.articles.map((news) => <NewsItem key={news.url || news.title} news={news} timeZone={timeZone} />)}
                            </ul>
                        </div>
                    ))}
                </div>
            )}
        </section>
    );
}
