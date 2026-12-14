    import { createAdminToken, safeStringEqual } from '../utils/adminAuth.mjs';

export const loginAdmin = (req, res) => {
    const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;
    if (!ADMIN_USERNAME || !ADMIN_PASSWORD || !ADMIN_SESSION_SECRET || ADMIN_SESSION_SECRET.length < 32) {
        return res.status(503).json({ success: false, error: 'Autentikasi admin belum dikonfigurasi.' });
    }

    const { username, password } = req.body || {};
    if (!safeStringEqual(username, ADMIN_USERNAME) || !safeStringEqual(password, ADMIN_PASSWORD)) {
        return res.status(401).json({ success: false, error: 'Nama pengguna atau kata sandi salah.' });
    }

    return res.json({
        success: true,
        token: createAdminToken(ADMIN_SESSION_SECRET),
        expires_in: 8 * 60 * 60,
    });
};
