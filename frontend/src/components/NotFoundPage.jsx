import SiteFooter from './SiteFooter';

export default function NotFoundPage() {
    return (
        <div className="flex min-h-screen flex-col bg-canvas">
            <header className="border-b border-line bg-surface">
                <div className="mx-auto flex min-h-16 max-w-[1200px] items-center justify-between gap-4 px-4 md:px-6">
                    <a href="/" aria-label="SiagAsap, ke beranda" className="inline-flex min-h-11 items-center">
                        <img src="/logo-siagasap.png" alt="SiagAsap" width="154" height="44" />
                    </a>
                    <nav aria-label="Navigasi utama">
                        <a href="/" className="btn-line">Beranda</a>
                    </nav>
                </div>
            </header>
            <main id="main-content" className="mx-auto flex w-full max-w-[1200px] grow flex-col justify-center px-4 py-16 md:px-6">
                <p aria-hidden="true" className="text-6xl font-black leading-none text-brand sm:text-8xl">404</p>
                <h1 className="mt-5 text-3xl font-bold text-ink sm:text-4xl">Halaman tidak ditemukan</h1>
                <p className="mt-3 max-w-xl text-base text-muted">Alamat yang Anda buka mungkin berubah atau tidak tersedia.</p>
                <a href="/" className="btn-ink mt-6 w-fit">Kembali ke beranda</a>
            </main>
            <SiteFooter />
        </div>
    );
}
