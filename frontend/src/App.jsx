import { useState, useEffect } from 'react';
import './App.css';

import Navbar from './components/Navbar';
import IspuSection from './components/IspuSection';
import ReportSection from './components/ReportSection';
import PoskoSection from './components/PoskoSection';
import NewsSection from './components/NewsSection';
import SiteFooter from './components/SiteFooter';
import ReportSummary from './components/ReportSummary';
import { LocateFixed, ArrowDown, ArrowLeft } from 'lucide-react';
import AdminLogin from './components/AdminLogin';
import SatgasDashboard from './components/SatgasDashboard';

import { calculateDistance } from './utils/helpers';
import {
    fetchAllInitialData, fetchIspuByCity, fetchPoskoByCity,
    fetchIspuByCoords, fetchPoskoByCoords, fetchHospitalsByCoords, sendReport,
    updateReportStatusApi, deleteReportApi, loginAdminApi, fetchAdminReports
} from './services/api';

export default function App() {
    const [currentView, setCurrentView] = useState('user');
    const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
    const [adminToken, setAdminToken] = useState('');
    const [adminUser, setAdminUser] = useState(null);
    const [isAdminLoggingIn, setIsAdminLoggingIn] = useState(false);
    const [isAdminReportsLoading, setIsAdminReportsLoading] = useState(false);
    const [adminReportsError, setAdminReportsError] = useState(false);
    const [showAllFacilities, setShowAllFacilities] = useState(false);

    const [ispuList, setIspuList] = useState([]);
    const [reportsList, setReportsList] = useState([]);
    const [poskoList, setPoskoList] = useState([]);
    const [hospitalList, setHospitalList] = useState([]);
    const [hospitalError, setHospitalError] = useState('');
    const [hospitalSource, setHospitalSource] = useState('');
    const [isHospitalLoading, setIsHospitalLoading] = useState(false);
    const [newsList, setNewsList] = useState([]);
    const [newsError, setNewsError] = useState(false);
    const [topIspuList, setTopIspuList] = useState([]);
    const [cityCounts, setCityCounts] = useState({});
    const [reportSummary, setReportSummary] = useState(null);
    const [reportSummaryError, setReportSummaryError] = useState(false);

    const [searchIspu, setSearchIspu] = useState('');
    const [isSearching, setIsSearching] = useState(false);
    const [headerLocation, setHeaderLocation] = useState('Seluruh Wilayah');
    const [userCoords, setUserCoords] = useState(null);
    const [gpsLocation, setGpsLocation] = useState(null);
    const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
    const [timeZone, setTimeZone] = useState('Asia/Jakarta');

    const [adminEmail, setAdminEmail] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [loginError, setLoginError] = useState('');

    const [nama, setNama] = useState('');
    const [whatsapp, setWhatsapp] = useState('');
    const [lokasi, setLokasi] = useState('');
    const [attachments, setAttachments] = useState([]);
    const [reportLat, setReportLat] = useState(null);
    const [reportLng, setReportLng] = useState(null);

    const [isLoading, setIsLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [fetchedAt, setFetchedAt] = useState(null);
    const [geoError, setGeoError] = useState('');
    const [lastQuery, setLastQuery] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [reportStatus, setReportStatus] = useState(null);

    const fetchData = async () => {
        try {
            const data = await fetchAllInitialData();
            setFetchedAt(new Date());
            setIspuList(data.ispu);
            setPoskoList(data.posko);
            setNewsList(data.news);
            setNewsError(data.newsError);
            setTopIspuList(data.topIspu);
            setCityCounts(data.cityCounts);
            setReportSummary(data.reportSummary);
            setReportSummaryError(data.reportSummaryError);
        } catch (err) {
            console.error('Gagal mengambil data:', err);
            setLoadError(true);
            setNewsError(true);
            setReportSummaryError(true);
        } finally {
            setIsLoading(false);
        }
    };

    const refetch = () => {
        setIsLoading(true);
        setLoadError(false);
        return fetchData();
    };

    const loadHospitals = async (coords) => {
        setHospitalError('');
        setHospitalSource('');
        if (!coords) {
            setHospitalList([]);
            setHospitalSource('');
            setIsHospitalLoading(false);
            return;
        }

        setIsHospitalLoading(true);
        try {
            const result = await fetchHospitalsByCoords(coords.lat, coords.lng);
            if (!result.success || !Array.isArray(result.data)) throw new Error(result.error || 'Gagal memuat rumah sakit.');
            setHospitalList(result.data);
            setHospitalSource(result.meta?.source || 'overpass');
        } catch (err) {
            console.error('Gagal mengambil rumah sakit:', err);
            setHospitalList([]);
            setHospitalSource('');
            setHospitalError(err instanceof Error ? err.message : 'Layanan pencarian rumah sakit tidak merespons. Coba lagi nanti.');
        } finally {
            setIsHospitalLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const sortedFacilities = [...poskoList, ...hospitalList].map(p => {
        const distance = userCoords ? calculateDistance(userCoords.lat, userCoords.lng, p.latitude, p.longitude) : null;
        return { ...p, distance };
    }).sort((a, b) => {
        if (a.distance != null && b.distance != null) return a.distance - b.distance;
        if (a.distance != null) return -1;
        if (b.distance != null) return 1;
        return 0;
    });

    const handleSearchIspu = async (e) => {
        e.preventDefault();
        setShowAllFacilities(false);
        setGeoError('');
        setLastQuery(searchIspu.trim());
        if (!searchIspu.trim()) {
            setLastQuery('');
            setHeaderLocation('Seluruh Wilayah');
            setUserCoords(null);
            setTimeZone('Asia/Jakarta');
            await loadHospitals(null);
            fetchData();
            setIsSearching(false);
            return;
        }

        setIsSearching(true);
        setHeaderLocation(searchIspu.toUpperCase());
        setHospitalList([]);
        setHospitalError('');

        try {
            const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${searchIspu}&count=1&language=id`).then(r => r.json());
            let coords = null;
            if (geoRes.results && geoRes.results.length > 0) {
                coords = { lat: geoRes.results[0].latitude, lng: geoRes.results[0].longitude };
                setUserCoords(coords);
                setTimeZone(geoRes.results[0].timezone || 'Asia/Jakarta');
            } else {
                setUserCoords(null);
                setTimeZone('Asia/Jakarta');
            }
            const hospitalRequest = loadHospitals(coords);

            const resIspu = await fetchIspuByCity(searchIspu);
            if (resIspu.success) { setIspuList(resIspu.data); setFetchedAt(new Date()); setLoadError(false); }

            const resPosko = coords
                ? await fetchPoskoByCoords(coords.lat, coords.lng)
                : await fetchPoskoByCity(searchIspu);
            if (resPosko.success) setPoskoList(resPosko.data.length > 0 ? resPosko.data : []);
            await hospitalRequest;
        } catch (err) {
            console.error("Gagal mencari kota:", err);
            setIspuList([]);
            setLoadError(true);
        } finally {
            setIsSearching(false);
        }
    };

    const loadDataForLocation = async (coords, locationName, headerName = locationName) => {
        setShowAllFacilities(false);
        setGeoError('');
        setLastQuery(locationName);
        setHeaderLocation(headerName);
        setUserCoords(coords);
        setSearchIspu('');
        setIspuList([]);
        setPoskoList([]);
        setHospitalList([]);
        setHospitalError('');
        setLoadError(false);
        setIsSearching(true);
        const hospitalRequest = loadHospitals(coords);

        try {
            const resIspu = await fetchIspuByCoords(coords.lat, coords.lng);
            if (!resIspu.success || !Array.isArray(resIspu.data)) {
                throw new Error(resIspu.error || 'Data kualitas udara untuk lokasi ini belum dapat dimuat.');
            }
            setIspuList(resIspu.data.map((item) => ({ ...item, nama_stasiun: locationName })));
            setFetchedAt(new Date());
            setTimeZone(resIspu.data[0]?.zona_waktu || 'Asia/Jakarta');
            setLoadError(false);

            const resPosko = await fetchPoskoByCoords(coords.lat, coords.lng);
            if (resPosko.success && Array.isArray(resPosko.data)) setPoskoList(resPosko.data);
            await hospitalRequest;
        } catch (err) {
            console.error('Gagal mengambil data untuk lokasi:', err);
            setIspuList([]);
            setLoadError(true);
            setGeoError('Data kualitas udara untuk lokasi ini belum dapat dimuat. Coba lagi nanti.');
        } finally {
            setIsSearching(false);
        }
    };

    const handleSelectedLocation = (coords, address) => {
        const addressParts = address.split(',').map((part) => part.trim()).filter(Boolean);
        const locationName = addressParts.slice(0, 2).join(', ') || 'Lokasi pilihan';
        const headerName = (addressParts[0] || 'Lokasi pilihan').toUpperCase();
        loadDataForLocation(coords, locationName, headerName);
    };

    const handleMyLocation = () => {
        if (!navigator.geolocation) return setGeoError('Browser ini tidak mendukung lokasi. Cari dengan nama kota atau pilih titik di peta.');
        setGeoError('');
        setIsSearching(true);
        navigator.geolocation.getCurrentPosition(({ coords }) => {
            setIsSearching(false);
            setGpsLocation({
                lat: coords.latitude,
                lng: coords.longitude,
                accuracy: coords.accuracy,
            });
            setIsLocationPickerOpen(true);
            document.getElementById('kualitas-udara')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, () => {
            setGeoError('Lokasi tidak dapat dibaca, mungkin izin ditolak. Cari dengan nama kota sebagai gantinya.');
            setIsSearching(false);
        }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
    };

    const handleSubmitReport = async (e) => {
        e.preventDefault();
        if (isSubmitting) return;
        setIsSubmitting(true);
        setReportStatus(null);
        try {
            const data = await sendReport({ nama_pelapor: nama, whatsapp, lokasi_deskripsi: lokasi, latitude: reportLat, longitude: reportLng, attachments });
            if (data.success) {
                setReportStatus({ type: 'success', message: 'Laporan diterima server dan diteruskan ke petugas untuk diverifikasi.' });
                setNama(''); setWhatsapp(''); setLokasi(''); setReportLat(null); setReportLng(null); setAttachments([]);
                fetchData();
            } else {
                setReportStatus({ type: 'error', message: 'Server menolak laporan. Data yang Anda isi masih tersimpan, silakan coba kirim lagi.' });
            }
        } catch (err) {
            console.error('Gagal mengirim laporan:', err);
            setReportStatus({ type: 'error', message: 'Laporan belum terkirim karena koneksi gagal. Data yang Anda isi masih tersimpan, silakan coba lagi.' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const loadAdminReports = async (token = adminToken) => {
        if (!token) return;
        setIsAdminReportsLoading(true);
        setAdminReportsError(false);
        try {
            const result = await fetchAdminReports(token);
            if (!result.success || !Array.isArray(result.data)) {
                throw new Error(result.error || 'Gagal memuat laporan admin.');
            }
            setReportsList(result.data);
        } catch (err) {
            console.error('Gagal mengambil laporan admin:', err);
            setReportsList([]);
            setAdminReportsError(true);
        } finally {
            setIsAdminReportsLoading(false);
        }
    };

    const handleLoginSubmit = async (e) => {
        e.preventDefault();
        if (isAdminLoggingIn) return;
        setIsAdminLoggingIn(true);
        setLoginError('');
        try {
            const result = await loginAdminApi(adminEmail, adminPassword);
            if (!result.success || !result.token || !result.admin?.id || !['admin', 'super_admin'].includes(result.admin.role)) {
                setLoginError(result.error || 'Login admin gagal.');
                return;
            }
            setAdminToken(result.token);
            setAdminUser(result.admin);
            setIsAdminLoggedIn(true);
            setCurrentView('admin');
            setAdminEmail('');
            setAdminPassword('');
            await loadAdminReports(result.token);
        } catch (err) {
            console.error('Gagal masuk admin:', err);
            setLoginError('Layanan login admin belum dapat diakses. Coba lagi.');
        } finally {
            setIsAdminLoggingIn(false);
        }
    };

    const handleLogout = () => {
        setIsAdminLoggedIn(false);
        setAdminToken('');
        setAdminUser(null);
        setReportsList([]);
        setAdminReportsError(false);
        setCurrentView('user');
    };

    const handleUpdateStatus = async (id, newStatus) => {
        try {
            const result = await updateReportStatusApi(id, newStatus, adminToken);
            if (!result.success) throw new Error(result.error || 'Gagal memperbarui status.');
            await loadAdminReports();
        } catch (err) { console.error('Gagal update:', err); }
    };

    const handleDeleteReport = async (id) => {
        if (!window.confirm('Hapus laporan?')) return;
        try {
            const result = await deleteReportApi(id, adminToken);
            if (!result.success) throw new Error(result.error || 'Gagal menghapus laporan.');
            await loadAdminReports();
        } catch (err) { console.error('Gagal hapus:', err); }
    };

    return (
        <div className="min-h-screen bg-canvas font-sans text-ink">
            <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:bg-surface focus:px-4 focus:py-3 focus:text-ink">
                Lewati navigasi
            </a>
            <Navbar
                currentView={currentView}
                setCurrentView={setCurrentView}
                headerLocation={headerLocation === 'Seluruh Wilayah' ? 'Kota pantauan' : headerLocation.charAt(0) + headerLocation.slice(1).toLowerCase()}
                isAdminLoggedIn={isAdminLoggedIn}
                handleLogout={handleLogout}
            />

            <main id="main-content" className="mx-auto max-w-[1200px] px-4 py-8 md:px-6 md:py-10">
                {currentView === 'user' && (
                    <div className="space-y-10">
                        <header className="hero-intro max-w-3xl">
                            <h1 className="hero-intro__title text-balance text-3xl font-bold leading-tight tracking-tight md:text-4xl">Udara, titik api, dan fasilitas kesehatan di sekitar Anda</h1>
                            <p className="hero-intro__copy mt-3 text-base text-muted md:text-lg">Lihat estimasi kualitas udara, kirim laporan titik api, serta temukan rumah sakit dan posko medis di wilayah pilihan.</p>
                            <div className="hero-intro__actions mt-5 flex flex-wrap gap-3">
                                <button onClick={handleMyLocation} disabled={isSearching} className="btn-ink"><LocateFixed size={18} aria-hidden="true" />Cek udara di lokasi saya</button>
                                <a href="#posko" className="btn-line"><ArrowDown size={18} aria-hidden="true" />Cari fasilitas kesehatan</a>
                            </div>
                        </header>

                        <ReportSummary
                            summary={reportSummary}
                            isLoading={isLoading}
                            hasError={reportSummaryError}
                            onRetry={refetch}
                            onReport={() => { setCurrentView('report'); window.scrollTo(0, 0); }}
                            timeZone={timeZone}
                        />

                        <IspuSection
                            ispuList={ispuList}
                            topIspuList={topIspuList}
                            searchIspu={searchIspu}
                            setSearchIspu={setSearchIspu}
                            handleSearchIspu={handleSearchIspu}
                            handleMyLocation={handleMyLocation}
                            onLocationSelected={handleSelectedLocation}
                            gpsLocation={gpsLocation}
                            isLocationPickerOpen={isLocationPickerOpen}
                            setIsLocationPickerOpen={setIsLocationPickerOpen}
                            isSearching={isSearching}
                            isLoading={isLoading}
                            loadError={loadError}
                            onRetry={refetch}
                            fetchedAt={fetchedAt}
                            timeZone={timeZone}
                            geoError={geoError}
                            lastQuery={lastQuery}
                            isDefaultView={headerLocation === 'Seluruh Wilayah'}
                            cityCounts={cityCounts}
                        />

                        <PoskoSection
                            sortedFacilities={sortedFacilities}
                            showAllFacilities={showAllFacilities}
                            setShowAllFacilities={setShowAllFacilities}
                            userCoords={userCoords}
                            headerLocation={headerLocation}
                            isLoading={isLoading}
                            isHospitalLoading={isHospitalLoading}
                            hospitalError={hospitalError}
                            hospitalSource={hospitalSource}
                            onRetryHospitals={() => loadHospitals(userCoords)}
                            onUseLocation={handleMyLocation}
                            geoError={geoError}
                        />

                        <NewsSection
                            newsList={newsList}
                            isLoading={isLoading}
                            hasError={newsError}
                            onRetry={refetch}
                            timeZone={timeZone}
                        />
                    </div>
                )}

                {currentView === 'report' && (
                    <div className="mx-auto max-w-2xl">
                        <button
                            type="button"
                            onClick={() => { setCurrentView('user'); window.scrollTo(0, 0); }}
                            className="btn-line mb-4"
                        >
                            <ArrowLeft size={18} aria-hidden="true" />Kembali ke beranda
                        </button>
                        <ReportSection
                            nama={nama} setNama={setNama}
                            whatsapp={whatsapp} setWhatsapp={setWhatsapp}
                            lokasi={lokasi} setLokasi={setLokasi}
                            attachments={attachments} setAttachments={setAttachments}
                            reportLat={reportLat} reportLng={reportLng}
                            onLocationSelected={({ lat, lng }) => { setReportLat(lat); setReportLng(lng); }}
                            handleSubmitReport={handleSubmitReport}
                            isSubmitting={isSubmitting}
                            reportStatus={reportStatus}
                        />
                    </div>
                )}

                {currentView === 'login' && (
                    <AdminLogin
                        adminEmail={adminEmail} setAdminEmail={setAdminEmail}
                        adminPassword={adminPassword} setAdminPassword={setAdminPassword}
                        loginError={loginError} handleLoginSubmit={handleLoginSubmit} isSubmitting={isAdminLoggingIn}
                    />
                )}

                {currentView === 'admin' && isAdminLoggedIn && (
                    <SatgasDashboard
                        reportsList={reportsList}
                        adminToken={adminToken}
                        adminUser={adminUser}
                        handleUpdateStatus={handleUpdateStatus}
                        handleDeleteReport={handleDeleteReport}
                        isLoading={isAdminReportsLoading}
                        loadError={adminReportsError}
                        onRetry={loadAdminReports}
                        timeZone={timeZone}
                    />
                )}
            </main>
            <SiteFooter />
        </div>
    );
}
