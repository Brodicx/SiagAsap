import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { parseReportAttachments } from '../middleware/reportAttachments.mjs';
import { createReport } from '../controllers/reportController.mjs';
import {
    isValidReportImage,
    validateReportDetails,
    MAX_REPORT_ATTACHMENTS,
    MAX_REPORT_ATTACHMENT_SIZE
} from '../utils/reportAttachmentValidation.mjs';

const startUploadServer = async (t) => {
    const app = express();
    app.post('/upload', parseReportAttachments, (req, res) => {
        const invalid = (req.files || []).some((file) => !isValidReportImage(file));
        if (invalid) return res.status(400).json({ success: false });
        return res.json({ success: true, files: req.files.length });
    });

    const server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    t.after(() => new Promise((resolve) => server.close(resolve)));
    return `http://127.0.0.1:${server.address().port}/upload`;
};

const submitFiles = async (url, files) => {
    const body = new FormData();
    for (const file of files) {
        body.append('attachments', new Blob([file.bytes], { type: file.type }), file.name);
    }
    return fetch(url, { method: 'POST', body });
};

test('accepts supported image signatures and rejects mismatched or unsupported files', () => {
    assert.equal(isValidReportImage({
        mimetype: 'image/jpeg',
        buffer: Buffer.from([0xff, 0xd8, 0xff, 0x00])
    }), true);
    assert.equal(isValidReportImage({
        mimetype: 'image/png',
        buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    }), true);
    assert.equal(isValidReportImage({
        mimetype: 'image/webp',
        buffer: Buffer.from('RIFF0000WEBP')
    }), true);
    assert.equal(isValidReportImage({
        mimetype: 'image/png',
        buffer: Buffer.from('not an image')
    }), false);
    assert.equal(isValidReportImage({
        mimetype: 'image/svg+xml',
        buffer: Buffer.from('<svg></svg>')
    }), false);
});

test('keeps report upload limits aligned with the product policy', () => {
    assert.equal(MAX_REPORT_ATTACHMENTS, 5);
    assert.equal(MAX_REPORT_ATTACHMENT_SIZE, 5 * 1024 * 1024);
});

test('rejects a report without at least one photo attachment', async () => {
    const response = {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
    };

    await createReport({
        body: { nama_pelapor: 'Warga', whatsapp: '08123456789', lokasi_deskripsi: 'Jalan Contoh' },
        files: [],
    }, response);

    assert.equal(response.statusCode, 400);
    assert.match(response.body.error, /minimal satu foto/);
});

test('allows reports without GPS and preserves valid zero coordinates', () => {
    const base = { nama_pelapor: 'Warga', whatsapp: '08123456789', lokasi_deskripsi: 'Jalan Contoh' };
    assert.deepEqual(validateReportDetails(base).data, {
        ...base,
        latitude: null,
        longitude: null,
    });
    assert.deepEqual(validateReportDetails({ ...base, latitude: '0', longitude: '0' }).data, {
        ...base,
        latitude: 0,
        longitude: 0,
    });
});

test('rejects incomplete or out-of-range report coordinates', () => {
    const base = { nama_pelapor: 'Warga', whatsapp: '08123456789', lokasi_deskripsi: 'Jalan Contoh' };
    assert.match(validateReportDetails({ ...base, latitude: '-6' }).error, /berpasangan/);
    assert.match(validateReportDetails({ ...base, latitude: '91', longitude: '106' }).error, /tidak valid/);
});

test('parses valid photos and returns clear errors for unsupported, oversized, and excessive uploads', async (t) => {
    const url = await startUploadServer(t);
    const png = {
        name: 'bukti.png',
        type: 'image/png',
        bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    };

    const accepted = await submitFiles(url, [png]);
    assert.equal(accepted.status, 200);
    assert.deepEqual(await accepted.json(), { success: true, files: 1 });

    const unsupported = await submitFiles(url, [{ ...png, name: 'dokumen.pdf', type: 'application/pdf' }]);
    assert.equal(unsupported.status, 400);

    const oversized = await submitFiles(url, [{
        ...png,
        bytes: Buffer.alloc(MAX_REPORT_ATTACHMENT_SIZE + 1),
    }]);
    assert.equal(oversized.status, 413);

    const tooMany = await submitFiles(url, Array.from({ length: MAX_REPORT_ATTACHMENTS + 1 }, (_, index) => ({
        ...png,
        name: `bukti-${index}.png`,
    })));
    assert.equal(tooMany.status, 400);
});
