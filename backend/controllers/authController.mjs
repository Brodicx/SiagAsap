    import db from '../config/db.mjs';
    import {
        createAdminToken,
        getAdminManagerUsername,
        hashAdminPassword,
        isAdminManager,
        isValidAdminPassword,
        normalizeAdminUsername,
        safeStringEqual,
        verifyAdminPassword,
    } from '../utils/adminAuth.mjs';

    const isValidAdminRole = (role) => role === 'admin' || role === 'super_admin';

    export const loginAdmin = async (req, res) => {
        const { ADMIN_USERNAME, ADMIN_PASSWORD, ADMIN_SESSION_SECRET } = process.env;
        if (!ADMIN_SESSION_SECRET || ADMIN_SESSION_SECRET.length < 32) {
        return res.status(503).json({ success: false, error: 'Autentikasi admin belum dikonfigurasi.' });
    }

        const username = normalizeAdminUsername(req.body?.username);
        const password = req.body?.password;
        if (!username || typeof password !== 'string') {
            return res.status(401).json({ success: false, error: 'Nama pengguna atau kata sandi salah.' });
    }

        try {
            let result = await db.query(
                `SELECT admin_id, username, password_hash, role, is_active
                 FROM admin_accounts WHERE username = $1`,
                [username]
            );
            let admin = result.rows[0];

            if (
                !admin &&
                normalizeAdminUsername(ADMIN_USERNAME) === username &&
                typeof ADMIN_PASSWORD === 'string' &&
                ADMIN_PASSWORD.length > 0 &&
                safeStringEqual(password, ADMIN_PASSWORD)
            ) {
                const passwordHash = await hashAdminPassword(ADMIN_PASSWORD);
                await db.query(
                    `INSERT INTO admin_accounts (username, password_hash, role)
                     SELECT $1, $2, 'super_admin'
                     WHERE NOT EXISTS (SELECT 1 FROM admin_accounts)
                     ON CONFLICT (username) DO NOTHING`,
                    [username, passwordHash]
                );
                result = await db.query(
                    `SELECT admin_id, username, password_hash, role, is_active
                     FROM admin_accounts WHERE username = $1`,
                    [username]
                );
                admin = result.rows[0];
            }

            if (!admin || !admin.is_active || !(await verifyAdminPassword(password, admin.password_hash))) {
                return res.status(401).json({ success: false, error: 'Nama pengguna atau kata sandi salah.' });
            }

            return res.json({
                success: true,
                token: createAdminToken(ADMIN_SESSION_SECRET, admin),
                admin: {
                    id: admin.admin_id,
                    username: admin.username,
                    role: admin.role,
                    can_delete_admins: isAdminManager(admin),
                },
                expires_in: 8 * 60 * 60,
            });
        } catch (error) {
            console.error('Gagal memproses login admin:', error);
            return res.status(500).json({ success: false, error: 'Login admin sementara belum dapat diproses.' });
        }
    };

    export const listAdminAccounts = async (req, res) => {
        try {
            const result = await db.query(
                `SELECT admin_id, username, role, is_active, created_at
                 FROM admin_accounts ORDER BY created_at DESC, admin_id DESC`
            );
            return res.json({ success: true, data: result.rows });
        } catch (error) {
            console.error('Gagal mengambil daftar akun admin:', error);
            return res.status(500).json({ success: false, error: 'Daftar akun admin belum dapat dimuat.' });
        }
    };

    export const createAdminAccount = async (req, res) => {
        const username = normalizeAdminUsername(req.body?.username);
        const { password, role = 'admin' } = req.body || {};
        if (!username) {
            return res.status(400).json({ success: false, error: 'Nama pengguna harus 3–64 karakter, diawali huruf atau angka.' });
        }
        if (!isValidAdminPassword(password)) {
            return res.status(400).json({ success: false, error: 'Kata sandi harus 12–128 karakter.' });
        }
        if (!isValidAdminRole(role)) {
            return res.status(400).json({ success: false, error: 'Peran admin tidak valid.' });
        }

        try {
            const passwordHash = await hashAdminPassword(password);
            const result = await db.query(
                `INSERT INTO admin_accounts (username, password_hash, role, created_by)
                 VALUES ($1, $2, $3, $4)
                 RETURNING admin_id, username, role, is_active, created_at`,
                [username, passwordHash, role, req.admin.admin_id]
            );
            return res.status(201).json({ success: true, data: result.rows[0] });
        } catch (error) {
            if (error.code === '23505') {
                return res.status(409).json({ success: false, error: 'Nama pengguna sudah digunakan.' });
            }
            console.error('Gagal membuat akun admin:', error);
            return res.status(500).json({ success: false, error: 'Akun admin belum dapat dibuat.' });
        }
    };

    export const updateAdminAccountStatus = async (req, res) => {
        const adminId = Number(req.params.adminId);
        const isActive = req.body?.is_active;
        if (!Number.isSafeInteger(adminId) || adminId < 1 || typeof isActive !== 'boolean') {
            return res.status(400).json({ success: false, error: 'Permintaan perubahan akun admin tidak valid.' });
        }
        if (!isActive && adminId === req.admin.admin_id) {
            return res.status(400).json({ success: false, error: 'Anda tidak dapat menonaktifkan akun sendiri.' });
        }

        let client;
        try {
            client = await db.connect();
            await client.query('BEGIN');
            await client.query('SELECT pg_advisory_xact_lock(6400197)');
            const currentResult = await client.query(
                `SELECT admin_id, role, is_active FROM admin_accounts
                 WHERE admin_id = $1 FOR UPDATE`,
                [adminId]
            );
            const current = currentResult.rows[0];
            if (!current) {
                await client.query('ROLLBACK');
                return res.status(404).json({ success: false, error: 'Akun admin tidak ditemukan.' });
            }

            if (!isActive && current.role === 'super_admin' && current.is_active) {
                const superAdmins = await client.query(
                    `SELECT admin_id FROM admin_accounts
                     WHERE role = 'super_admin' AND is_active = TRUE
                     ORDER BY admin_id FOR UPDATE`
                );
                if (superAdmins.rows.length <= 1) {
                    await client.query('ROLLBACK');
                    return res.status(409).json({ success: false, error: 'Minimal satu Super Admin harus tetap aktif.' });
                }
            }

            const result = await client.query(
                `UPDATE admin_accounts SET is_active = $2
                 WHERE admin_id = $1
                 RETURNING admin_id, username, role, is_active, created_at`,
                [adminId, isActive]
            );
            await client.query('COMMIT');
            return res.json({ success: true, data: result.rows[0] });
        } catch (error) {
            if (client) {
                await client.query('ROLLBACK').catch((rollbackError) => {
                    console.error('Gagal membatalkan perubahan akun admin:', rollbackError);
                });
            }
            console.error('Gagal mengubah status akun admin:', error);
            return res.status(500).json({ success: false, error: 'Status akun admin belum dapat diubah.' });
        } finally {
            client?.release();
        }
};

export const deleteAdminAccount = async (req, res) => {
    const adminId = Number(req.params.adminId);
    if (!Number.isSafeInteger(adminId) || adminId < 1) {
        return res.status(400).json({ success: false, error: 'Permintaan penghapusan akun admin tidak valid.' });
    }
    if (adminId === req.admin.admin_id) {
        return res.status(400).json({ success: false, error: 'Anda tidak dapat menghapus akun sendiri.' });
    }

    let client;
    try {
        client = await db.connect();
        await client.query('BEGIN');
        await client.query('SELECT pg_advisory_xact_lock(6400197)');
        const accountResult = await client.query(
            `SELECT admin_id, username, role FROM admin_accounts
             WHERE admin_id = $1 FOR UPDATE`,
            [adminId]
        );
        const account = accountResult.rows[0];
        if (!account) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, error: 'Akun admin tidak ditemukan.' });
        }
        if (account.username === getAdminManagerUsername()) {
            await client.query('ROLLBACK');
            return res.status(409).json({ success: false, error: 'Akun Super Admin pengelola tidak dapat dihapus.' });
        }

        const result = await client.query(
            `DELETE FROM admin_accounts
             WHERE admin_id = $1
             RETURNING admin_id, username, role`,
            [adminId]
        );
        await client.query('COMMIT');
        return res.json({ success: true, data: result.rows[0] });
    } catch (error) {
        if (client) {
            await client.query('ROLLBACK').catch((rollbackError) => {
                console.error('Gagal membatalkan penghapusan akun admin:', rollbackError);
            });
        }
        console.error('Gagal menghapus akun admin:', error);
        return res.status(500).json({ success: false, error: 'Akun admin belum dapat dihapus.' });
    } finally {
        client?.release();
    }
};
