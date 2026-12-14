import db from '../config/db.mjs';
import { getAdminManagerUsername, getAdminTokenClaims } from '../utils/adminAuth.mjs';

export const requireAdmin = async (req, res, next) => {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret || secret.length < 32) {
        return res.status(503).json({ success: false, error: 'Autentikasi admin belum dikonfigurasi.' });
    }

    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    const claims = getAdminTokenClaims(token, secret);
    if (!claims) {
        return res.status(401).json({ success: false, error: 'Sesi admin tidak valid atau sudah berakhir.' });
    }

    try {
        const result = await db.query(
            `SELECT admin_id, username, role, is_active
             FROM admin_accounts WHERE admin_id = $1`,
            [claims.sub]
        );
        const admin = result.rows[0];
        if (!admin || !admin.is_active) {
            return res.status(401).json({ success: false, error: 'Sesi admin tidak valid atau sudah berakhir.' });
        }
        req.admin = admin;
        return next();
    } catch (error) {
        console.error('Gagal memverifikasi sesi admin:', error);
        return res.status(503).json({ success: false, error: 'Sesi admin sementara belum dapat diverifikasi.' });
    }
};

export const requireAdminManager = (req, res, next) => {
    const managerUsername = getAdminManagerUsername();
    if (!managerUsername) {
        return res.status(503).json({ success: false, error: 'Konfigurasi pengelola akun admin tidak valid.' });
    }
    if (req.admin?.role !== 'super_admin' || req.admin.username !== managerUsername) {
        return res.status(403).json({ success: false, error: 'Hanya Super Admin pengelola yang dapat menghapus akun.' });
    }
    return next();
};

export const requireSuperAdmin = (req, res, next) => {
    if (req.admin?.role !== 'super_admin') {
        return res.status(403).json({ success: false, error: 'Akses ini hanya tersedia untuk Super Admin.' });
    }
    return next();
};
