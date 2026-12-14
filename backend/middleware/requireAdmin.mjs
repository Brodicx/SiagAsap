import { verifyAdminToken } from '../utils/adminAuth.mjs';

export const requireAdmin = (req, res, next) => {
    const secret = process.env.ADMIN_SESSION_SECRET;
    if (!secret) {
        return res.status(503).json({ success: false, error: 'Autentikasi admin belum dikonfigurasi.' });
    }

    const authorization = req.get('authorization') || '';
    const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
    if (!verifyAdminToken(token, secret)) {
        return res.status(401).json({ success: false, error: 'Sesi admin tidak valid atau sudah berakhir.' });
    }

    next();
};
