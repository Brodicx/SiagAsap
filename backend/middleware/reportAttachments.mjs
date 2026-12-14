import multer from 'multer';
import { MAX_REPORT_ATTACHMENTS, MAX_REPORT_ATTACHMENT_SIZE } from '../utils/reportAttachmentValidation.mjs';

const supportedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_REPORT_ATTACHMENT_SIZE,
        files: MAX_REPORT_ATTACHMENTS,
        fields: 6,
        parts: 12,
    },
    fileFilter(req, file, callback) {
        if (!supportedTypes.has(file.mimetype)) {
            const error = new Error('Gunakan foto JPG, PNG, atau WebP.');
            error.code = 'UNSUPPORTED_REPORT_IMAGE';
            return callback(error);
        }
        return callback(null, true);
    },
});

export const parseReportAttachments = (req, res, next) => {
    upload.array('attachments', MAX_REPORT_ATTACHMENTS)(req, res, (error) => {
        if (!error) return next();

        if (!(error instanceof multer.MulterError) && error.code !== 'UNSUPPORTED_REPORT_IMAGE') {
            return next(error);
        }

        const tooLarge = error.code === 'LIMIT_FILE_SIZE';
        const tooMany = error.code === 'LIMIT_FILE_COUNT' || error.code === 'LIMIT_UNEXPECTED_FILE';
        return res.status(tooLarge ? 413 : 400).json({
            success: false,
            error: tooLarge
                ? 'Ukuran setiap foto maksimal 5 MB.'
                : tooMany
                    ? 'Lampiran dibatasi hingga 5 foto.'
                    : error.message,
        });
    });
};
