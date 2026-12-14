const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/+$/, '');

export const fetchAllInitialData = async () => {
    const [resIspu, resPosko, resNews, resTopIspu, resReportSummary] = await Promise.all([
        fetch(`${API_URL}/ispu`).then(r => r.json()),
        fetch(`${API_URL}/posko`).then(r => r.json()),
        fetch(`${API_URL}/news`).then(r => r.json()).catch(() => ({ success: false, data: [] })),
        fetch(`${API_URL}/ispu/top`).then(r => r.json()),
        fetch(`${API_URL}/reports/summary`).then(r => r.json()).catch(() => ({ success: false, data: null }))
    ]);

    return {
        ispu: resIspu?.success ? resIspu.data : [],
        posko: resPosko?.success ? resPosko.data : [],
        news: resNews?.success ? resNews.data : [],
        newsError: !resNews?.success,
        topIspu: resTopIspu?.success ? resTopIspu.data : [],
        cityCounts: resTopIspu?.meta ?? {},
        reportSummary: resReportSummary?.success ? resReportSummary.data : null,
        reportSummaryError: !resReportSummary?.success,
    };
};

export const loginAdminApi = (username, password) => fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
}).then(r => r.json());

export const fetchAdminReports = (token) => fetch(`${API_URL}/reports`, {
    headers: { Authorization: `Bearer ${token}` }
}).then(r => r.json());

const adminAccountsRequest = async (path, token, options = {}) => {
    const response = await fetch(`${API_URL}/auth/admins${path}`, {
        ...options,
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            ...options.headers,
        },
    });
    const result = await response.json();
    if (!response.ok || !result.success) {
        throw new Error(result.error || 'Permintaan akun admin belum dapat diproses.');
    }
    return result.data;
};

export const fetchAdminAccounts = async (token) => {
    const accounts = await adminAccountsRequest('', token);
    if (!Array.isArray(accounts)) throw new Error('Daftar akun admin memiliki format yang tidak valid.');
    return accounts;
};
export const createAdminAccountApi = (account, token) => adminAccountsRequest('', token, {
    method: 'POST',
    body: JSON.stringify(account),
});
export const updateAdminAccountStatusApi = (adminId, is_active, token) => adminAccountsRequest(`/${adminId}/status`, token, {
    method: 'PATCH',
    body: JSON.stringify({ is_active }),
});
export const deleteAdminAccountApi = (adminId, token) => adminAccountsRequest(`/${adminId}`, token, {
    method: 'DELETE',
});

export const fetchIspuByCity = (city) => fetch(`${API_URL}/ispu?city=${city}`).then(r => r.json());
export const fetchPoskoByCity = (city) => fetch(`${API_URL}/posko?city=${city}`).then(r => r.json());
export const fetchIspuByCoords = (lat, lng) => fetch(`${API_URL}/ispu?lat=${lat}&lng=${lng}`).then(r => r.json());
export const fetchPoskoByCoords = (lat, lng) => fetch(`${API_URL}/posko?lat=${lat}&lng=${lng}`).then(r => r.json());
export const fetchHospitalsByCoords = (lat, lng) =>
    fetch(`${API_URL}/hospitals?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`).then(r => r.json());

export const searchLocations = async (query) => {
    const response = await fetch(`${API_URL}/hospitals/search?q=${encodeURIComponent(query)}`);
    const result = await response.json();
    if (!response.ok || !result.success || !Array.isArray(result.data)) {
        throw new Error(result.error || 'Saran tempat belum dapat dimuat.');
    }
    return result.data;
};

export const reverseGeocode = async (lat, lng) => {
    const response = await fetch(
        `${API_URL}/hospitals/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`
    );
    const result = await response.json();
    if (!response.ok || !result.success || !result.data?.display_name) {
        throw new Error(result.error || 'Alamat untuk titik ini belum dapat ditemukan.');
    }
    return result.data.display_name;
};

export const sendReport = (data) => {
    const body = new FormData();
    Object.entries(data).forEach(([key, value]) => {
        if (key === 'attachments') {
            value.forEach((file) => body.append(key, file, file.name));
        } else if (value != null) {
            body.append(key, value);
        }
    });

    return fetch(`${API_URL}/reports`, { method: 'POST', body }).then(r => r.json());
};

export const fetchReportAttachment = async (reportId, attachmentId, token) => {
    const response = await fetch(`${API_URL}/reports/${reportId}/attachments/${attachmentId}`, {
        headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('Lampiran belum dapat dimuat.');
    return response.blob();
};

export const updateReportStatusApi = (id, newStatus, token) => fetch(`${API_URL}/reports/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ status_penanganan: newStatus })
}).then(r => r.json());

export const deleteReportApi = (id, token) => fetch(`${API_URL}/reports/${id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` }
}).then(r => r.json());