export const MAX_REPORT_ATTACHMENTS = 5;
export const MAX_REPORT_ATTACHMENT_SIZE = 5 * 1024 * 1024;

const supportedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export const isValidReportImage = (file) => {
    const bytes = file.buffer;
    if (!supportedTypes.has(file.mimetype) || !bytes) return false;

    if (file.mimetype === 'image/jpeg') {
        return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    }

    if (file.mimetype === 'image/png') {
        return bytes.length >= 8 &&
            bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    }

    return bytes.length >= 12 &&
        bytes.toString('ascii', 0, 4) === 'RIFF' &&
        bytes.toString('ascii', 8, 12) === 'WEBP';
};

export const validateReportDetails = (body = {}) => {
    const namaPelapor = typeof body.nama_pelapor === 'string' ? body.nama_pelapor.trim() : '';
    const whatsapp = typeof body.whatsapp === 'string' ? body.whatsapp.trim() : '';
    const lokasi = typeof body.lokasi_deskripsi === 'string' ? body.lokasi_deskripsi.trim() : '';
    if (!namaPelapor || namaPelapor.length > 150 || !whatsapp || whatsapp.length > 24 || !lokasi || lokasi.length > 500) {
        return { error: 'Nama, nomor kontak, dan lokasi wajib diisi dengan panjang yang valid.' };
    }

    const hasLatitude = body.latitude != null && String(body.latitude).trim() !== '';
    const hasLongitude = body.longitude != null && String(body.longitude).trim() !== '';
    if (hasLatitude !== hasLongitude) {
        return { error: 'Koordinat latitude dan longitude harus dikirim berpasangan.' };
    }

    const latitude = hasLatitude ? Number(body.latitude) : null;
    const longitude = hasLongitude ? Number(body.longitude) : null;
    if (hasLatitude && (
        !Number.isFinite(latitude) || latitude < -90 || latitude > 90 ||
        !Number.isFinite(longitude) || longitude < -180 || longitude > 180
    )) {
        return { error: 'Koordinat laporan tidak valid.' };
    }

    return {
        data: {
            nama_pelapor: namaPelapor,
            whatsapp,
            lokasi_deskripsi: lokasi,
            latitude,
            longitude,
        },
    };
};
