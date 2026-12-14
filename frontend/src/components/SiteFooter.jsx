export default function SiteFooter() {
    return (
        <footer className="mt-12 border-t border-line bg-surface">
            <div className="mx-auto grid max-w-[1200px] gap-6 px-4 py-8 text-sm text-muted md:grid-cols-[1.2fr_1fr_1fr] md:px-6">
                <div>
                    <p className="text-base font-semibold text-ink">SiagAsap</p>
                    <p className="mt-1 max-w-md">Informasi kualitas udara, pelaporan titik api, rumah sakit, dan posko medis untuk penanganan kebakaran hutan dan lahan.</p>
                </div>
                <div>
                    <p className="font-semibold text-ink">Sumber dan batasan data</p>
                    <p className="mt-1">Estimasi ISPU berasal dari model Open-Meteo, bukan data resmi KLHK atau BMKG. Rumah sakit dirujuk dari OpenStreetMap. Untuk keputusan darurat, ikuti arahan BPBD setempat.</p>
                    <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                        <li><a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">Open-Meteo</a></li>
                        <li><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">OpenStreetMap</a></li>
                    </ul>
                </div>
                <div>
                    <p className="font-semibold text-ink">Kontak darurat</p>
                    <p className="mt-1">Nomor darurat dan tautan BPBD belum ditampilkan karena rujukan resmi belum terverifikasi.</p>
                    <p className="mt-2">Waktu mengikuti zona lokasi pantauan: WIB, WITA, atau WIT.</p>
                </div>
            </div>
        </footer>
    );
}
