import db from '../config/db.mjs';
import { isValidReportImage, validateReportDetails } from '../utils/reportAttachmentValidation.mjs';

export const getReports = async (req, res) => {
    try {
        const query = `
            SELECT r.report_id, u_pelapor.nama AS nama_pelapor, r.whatsapp, r.lokasi_deskripsi,
                   r.latitude, r.longitude,
                   r.kepekatan_asap, r.status_penanganan, r.tgl_lapor,
                   COALESCE((
                       SELECT json_agg(json_build_object(
                           'attachment_id', a.attachment_id,
                           'file_name', a.file_name
                       ) ORDER BY a.attachment_id)
                       FROM report_attachments a
                       WHERE a.report_id = r.report_id
                   ), '[]'::json) AS attachments
            FROM reports_kebakaran r
            JOIN users u_pelapor ON r.user_id = u_pelapor.user_id
            ORDER BY r.tgl_lapor DESC;
        `;
        const result = await db.query(query);
        res.json({ success: true, data: result.rows });
    } catch (err) {
        console.log("🔥 ERROR DARI VPS:", err);
        res.status(500).json({ success: false, error: err.message });
    }
};

export const getPublicReportSummary = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                COUNT(*) FILTER (
                    WHERE tgl_lapor >= CURRENT_TIMESTAMP - INTERVAL '24 hours'
                ) AS reports_last_24h,
                COUNT(*) FILTER (
                    WHERE status_penanganan IN ('Diverifikasi', 'Proses Pemadaman')
                ) AS active_reports,
                COUNT(*) FILTER (
                    WHERE status_penanganan = 'Padam'
                ) AS handled_reports,
                MAX(tgl_lapor) AS last_report_at
            FROM reports_kebakaran
            WHERE status_penanganan IN ('Diverifikasi', 'Proses Pemadaman', 'Padam');
        `);
        const summary = result.rows[0];

        res.json({
            success: true,
            data: {
                reports_last_24h: Number(summary.reports_last_24h),
                active_reports: Number(summary.active_reports),
                handled_reports: Number(summary.handled_reports),
                last_report_at: summary.last_report_at,
            },
        });
    } catch (err) {
        console.error('Gagal mengambil ringkasan laporan publik:', err);
        res.status(500).json({ success: false, error: 'Ringkasan laporan belum dapat dimuat.' });
    }
};

export const createReport = async (req, res) => {
    const validation = validateReportDetails(req.body);
    if (validation.error) {
        return res.status(400).json({ success: false, error: validation.error });
    }
    const { nama_pelapor, whatsapp, lokasi_deskripsi, latitude, longitude } = validation.data;
    const attachments = req.files ?? [];
    if (attachments.length === 0) {
        return res.status(400).json({ success: false, error: 'Lampirkan minimal satu foto untuk mengirim laporan.' });
    }
    if (attachments.some((file) => !isValidReportImage(file))) {
        return res.status(400).json({ success: false, error: 'Lampiran harus berupa foto JPG, PNG, atau WebP yang valid.' });
    }

    let client;
    try {
        client = await db.connect();
        await client.query('BEGIN');

        const emailGuest = `guest_${Date.now()}@mail.com`;
        const userResult = await client.query(
            `INSERT INTO users (nama, email, password, role) VALUES ($1, $2, '123', 'Warga') RETURNING user_id`,
            [nama_pelapor || 'Anonim', emailGuest]
        );
        const newUserId = userResult.rows[0].user_id;

        const reportResult = await client.query(
            `INSERT INTO reports_kebakaran (user_id, whatsapp, lokasi_deskripsi, latitude, longitude)
             VALUES ($1, $2, $3, $4, $5) RETURNING report_id`,
            [newUserId, whatsapp, lokasi_deskripsi, latitude, longitude]
        );
        const reportId = reportResult.rows[0].report_id;

        for (const file of attachments) {
            const fileName = file.originalname.replace(/[\u0000-\u001f\u007f]/g, '').split(/[\\/]/).pop().slice(0, 255) || 'lampiran';
            await client.query(
                `INSERT INTO report_attachments (report_id, file_name, content_type, file_data)
                 VALUES ($1, $2, $3, $4)`,
                [reportId, fileName, file.mimetype, file.buffer]
            );
        }

        await client.query('COMMIT');
        return res.status(201).json({ success: true, message: 'Laporan berhasil terkirim!' });
    } catch (err) {
        if (client) {
            try {
                await client.query('ROLLBACK');
            } catch (rollbackError) {
                console.error('Gagal membatalkan transaksi laporan:', rollbackError);
            }
        }
        console.error('Gagal menyimpan laporan:', err);
        return res.status(500).json({ success: false, error: 'Laporan belum dapat disimpan.' });
    } finally {
        client?.release();
    }
};

export const getReportAttachment = async (req, res) => {
    const reportId = Number(req.params.id);
    const attachmentId = Number(req.params.attachmentId);
    if (!Number.isInteger(reportId) || reportId < 1 || !Number.isInteger(attachmentId) || attachmentId < 1) {
        return res.status(400).json({ success: false, error: 'ID laporan atau lampiran tidak valid.' });
    }

    try {
        const result = await db.query(
            `SELECT file_data, content_type
             FROM report_attachments
             WHERE report_id = $1 AND attachment_id = $2`,
            [reportId, attachmentId]
        );
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, error: 'Lampiran tidak ditemukan.' });
        }

        res.set({
            'Content-Type': result.rows[0].content_type,
            'Content-Disposition': `inline; filename="lampiran-${attachmentId}"`,
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
        });
        return res.send(result.rows[0].file_data);
    } catch (err) {
        console.error('Gagal mengambil lampiran laporan:', err);
        return res.status(500).json({ success: false, error: 'Lampiran belum dapat dimuat.' });
    }
};

export const updateReportStatus = async (req, res) => {
    const { id } = req.params;
    const { status_penanganan } = req.body;
    try {
        await db.query(`UPDATE reports_kebakaran SET status_penanganan = $1 WHERE report_id = $2`, [status_penanganan, id]);
        res.json({ success: true, message: 'Status berhasil diperbarui!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};

export const deleteReport = async (req, res) => {
    const { id } = req.params;
    try {
        await db.query(`DELETE FROM reports_kebakaran WHERE report_id = $1`, [id]);
        res.json({ success: true, message: 'Laporan berhasil dihapus!' });
    } catch (err) {
        res.status(500).json({ success: false, error: err.message });
    }
};