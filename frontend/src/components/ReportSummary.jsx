import { StateMessage } from './ui';
import { formatLocalDateTime } from '../utils/time';

export default function ReportSummary({ summary, isLoading, hasError, onRetry, onReport, timeZone }) {
    const hasReports = summary && summary.last_report_at;

    return (
        <section className="panel p-5 md:p-6" aria-labelledby="h-ringkasan-titik-api">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h2 id="h-ringkasan-titik-api" className="text-xl font-semibold">Ringkasan laporan titik api</h2>
                    <p className="mt-1 text-sm text-muted">Data hanya mencakup laporan yang sudah diverifikasi petugas.</p>
                </div>
                <button type="button" onClick={onReport} className="btn-brand">Laporkan titik api</button>
            </div>

            {isLoading ? (
                <StateMessage kind="loading" title="Memuat ringkasan laporan" />
            ) : hasError ? (
                <StateMessage
                    kind="error"
                    title="Ringkasan laporan belum dapat dimuat"
                    action={<button type="button" onClick={onRetry} className="btn-line">Coba lagi</button>}
                >
                    Tidak ada data pelapor yang ditampilkan di ringkasan publik.
                </StateMessage>
            ) : !hasReports ? (
                <StateMessage
                    kind="empty"
                    title="Belum ada laporan titik api yang terverifikasi"
                    action={<button type="button" onClick={onReport} className="btn-line">Kirim laporan titik api</button>}
                >
                    Laporan akan dihitung setelah petugas memverifikasinya.
                </StateMessage>
            ) : (
                <>
                    <dl className="mt-5 grid gap-4 border-t border-line pt-4 sm:grid-cols-3">
                        <div>
                            <dt className="text-sm text-muted">Terverifikasi dalam 24 jam</dt>
                            <dd className="mt-1 text-3xl font-bold tabular-nums">{summary.reports_last_24h}</dd>
                        </div>
                        <div>
                            <dt className="text-sm text-muted">Aktif ditangani</dt>
                            <dd className="mt-1 text-3xl font-bold tabular-nums">{summary.active_reports}</dd>
                        </div>
                        <div>
                            <dt className="text-sm text-muted">Selesai ditangani</dt>
                            <dd className="mt-1 text-3xl font-bold tabular-nums">{summary.handled_reports}</dd>
                        </div>
                    </dl>
                    <p className="mt-4 border-t border-line pt-3 text-sm text-muted">
                        Laporan terakhir yang diverifikasi: {formatLocalDateTime(summary.last_report_at, timeZone)}.
                    </p>
                </>
            )}
        </section>
    );
}
