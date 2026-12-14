import { useEffect, useState } from 'react';
import {
    createAdminAccountApi,
    deleteAdminAccountApi,
    fetchAdminAccounts,
    updateAdminAccountStatusApi,
} from '../services/api';
import { StateMessage } from './ui';

const roleLabel = (role) => role === 'super_admin' ? 'Super Admin' : 'Admin';

export default function AdminManagement({ adminToken, currentAdminId, canDeleteAdmins }) {
    const [admins, setAdmins] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [updatingId, setUpdatingId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('admin');
    const [isCreating, setIsCreating] = useState(false);

    useEffect(() => {
        let isCurrent = true;
        fetchAdminAccounts(adminToken)
            .then((data) => {
                if (isCurrent) setAdmins(data);
            })
            .catch((requestError) => {
                if (isCurrent) setError(requestError.message);
            })
            .finally(() => {
                if (isCurrent) setIsLoading(false);
            });
        return () => { isCurrent = false; };
    }, [adminToken]);

    const handleCreate = async (event) => {
        event.preventDefault();
        if (isCreating) return;
        setIsCreating(true);
        setError('');
        setNotice('');
        try {
            await createAdminAccountApi({ username, password, role }, adminToken);
            setUsername('');
            setPassword('');
            setRole('admin');
            setNotice('Akun admin berhasil dibuat.');
            setIsLoading(true);
            setAdmins(await fetchAdminAccounts(adminToken));
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setIsLoading(false);
            setIsCreating(false);
        }
    };

    const handleToggleStatus = async (admin) => {
        setUpdatingId(admin.admin_id);
        setError('');
        setNotice('');
        try {
            const updated = await updateAdminAccountStatusApi(admin.admin_id, !admin.is_active, adminToken);
            setAdmins((current) => current.map((item) => item.admin_id === updated.admin_id ? updated : item));
            setNotice(`Akun ${updated.username} sekarang ${updated.is_active ? 'aktif' : 'nonaktif'}.`);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setUpdatingId(null);
        }
    };

    const handleDelete = async (admin) => {
        if (deletingId !== null || updatingId !== null) return;
        const confirmed = window.confirm(
            `Hapus akun ${admin.username} secara permanen? Akun ini tidak dapat digunakan untuk login lagi.`
        );
        if (!confirmed) return;

        setDeletingId(admin.admin_id);
        setError('');
        setNotice('');
        try {
            await deleteAdminAccountApi(admin.admin_id, adminToken);
            setAdmins((current) => current.filter((item) => item.admin_id !== admin.admin_id));
            setNotice(`Akun ${admin.username} berhasil dihapus.`);
        } catch (requestError) {
            setError(requestError.message);
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <div className="space-y-6">
            <section className="card-panel" aria-labelledby="admin-accounts-title">
                <h2 id="admin-accounts-title" className="section-title mb-1">Akun admin</h2>
                <p className="text-sm text-muted">Super Admin dapat membuat akun dan mengubah statusnya. Hanya Super Admin pengelola yang dapat menghapus akun.</p>
                {error && <p role="alert" className="mt-4 rounded-control bg-[#FBE0E0] p-3 text-sm font-medium text-[#8A1212]">{error}</p>}
                {notice && <p role="status" className="mt-4 rounded-control bg-emerald-50 p-3 text-sm font-medium text-emerald-900">{notice}</p>}

                <div className="mt-4">
                    {isLoading ? (
                        <StateMessage kind="loading" title="Memuat akun admin" />
                    ) : error && admins.length === 0 ? (
                        <StateMessage
                            kind="error"
                            title="Daftar akun belum dapat dimuat"
                            action={<button type="button" onClick={() => {
                                setError('');
                                setIsLoading(true);
                                fetchAdminAccounts(adminToken)
                                    .then(setAdmins)
                                    .catch((requestError) => setError(requestError.message))
                                    .finally(() => setIsLoading(false));
                            }} className="btn-line">Coba lagi</button>}
                        >
                            Periksa koneksi, lalu coba muat ulang daftar akun.
                        </StateMessage>
                    ) : admins.length === 0 ? (
                        <StateMessage kind="empty" title="Belum ada akun admin">
                            Buat akun petugas melalui formulir di bawah.
                        </StateMessage>
                    ) : (
                        <ul className="divide-y divide-line border-y border-line">
                            {admins.map((admin) => (
                                <li key={admin.admin_id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                                    <div className="min-w-0">
                                        <p className="break-all font-semibold text-ink">{admin.username}</p>
                                        <p className="mt-1 text-sm text-muted">
                                            {roleLabel(admin.role)} · {admin.is_active ? 'Aktif' : 'Nonaktif'}
                                            {canDeleteAdmins && admin.admin_id === currentAdminId && ' · Pengelola utama'}
                                        </p>
                                    </div>
                                    <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
                                        <button
                                            type="button"
                                            onClick={() => handleToggleStatus(admin)}
                                            disabled={updatingId !== null || deletingId !== null || (admin.admin_id === currentAdminId && admin.is_active)}
                                            aria-label={`${admin.is_active ? 'Nonaktifkan' : 'Aktifkan'} akun ${admin.username}`}
                                            className="btn-line w-full sm:w-auto"
                                        >
                                            {updatingId === admin.admin_id
                                                ? 'Menyimpan'
                                                : admin.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                        </button>
                                        {canDeleteAdmins && admin.admin_id !== currentAdminId && (
                                            <button
                                                type="button"
                                                onClick={() => handleDelete(admin)}
                                                disabled={updatingId !== null || deletingId !== null}
                                                aria-label={`Hapus akun ${admin.username}`}
                                                className="btn-line w-full text-rose-700 hover:bg-rose-50 active:bg-rose-100 sm:w-auto"
                                            >
                                                {deletingId === admin.admin_id ? 'Menghapus' : 'Hapus'}
                                            </button>
                                        )}
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </div>
            </section>

            <section className="card-panel" aria-labelledby="create-admin-title">
                <h2 id="create-admin-title" className="section-title mb-1">Buat akun admin</h2>
                <p className="text-sm text-muted">Akun baru dapat digunakan setelah dibuat. Tidak ada pendaftaran admin publik.</p>
                <form onSubmit={handleCreate} className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="new-admin-username" className="field-label cursor-pointer">Nama pengguna</label>
                        <input
                            id="new-admin-username"
                            type="text"
                            required
                            minLength={3}
                            maxLength={64}
                            pattern="[A-Za-z0-9][A-Za-z0-9._@+-]{2,63}"
                            autoComplete="off"
                            value={username}
                            onChange={(event) => setUsername(event.target.value)}
                            className="field"
                            aria-describedby="new-admin-username-hint"
                        />
                        <p id="new-admin-username-hint" className="field-hint">3–64 karakter, tanpa spasi.</p>
                    </div>
                    <div>
                        <label htmlFor="new-admin-password" className="field-label cursor-pointer">Kata sandi sementara</label>
                        <input
                            id="new-admin-password"
                            type="password"
                            required
                            minLength={12}
                            maxLength={128}
                            autoComplete="new-password"
                            value={password}
                            onChange={(event) => setPassword(event.target.value)}
                            className="field"
                        />
                        <p className="field-hint">Gunakan 12–128 karakter.</p>
                    </div>
                    <div>
                        <label htmlFor="new-admin-role" className="field-label cursor-pointer">Peran</label>
                        <select
                            id="new-admin-role"
                            value={role}
                            onChange={(event) => setRole(event.target.value)}
                            className="field cursor-pointer"
                        >
                            <option value="admin">Admin</option>
                            <option value="super_admin">Super Admin</option>
                        </select>
                    </div>
                    <div className="flex items-end">
                        <button type="submit" className="btn-ink w-full sm:w-auto" disabled={isCreating}>
                            {isCreating ? 'Membuat akun' : 'Buat akun'}
                        </button>
                    </div>
                </form>
            </section>
        </div>
    );
}
