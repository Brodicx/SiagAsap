import express from 'express';
import { getReports, getPublicReportSummary, createReport, getReportAttachment, updateReportStatus, deleteReport } from '../controllers/reportController.mjs';
import { requireAdmin } from '../middleware/requireAdmin.mjs';
import { parseReportAttachments } from '../middleware/reportAttachments.mjs';

const router = express.Router();
router.get('/summary', getPublicReportSummary);
router.post('/', parseReportAttachments, createReport);
router.use(requireAdmin);
router.get('/', getReports);
router.get('/:id/attachments/:attachmentId', getReportAttachment);
router.put('/:id', updateReportStatus);
router.delete('/:id', deleteReport);

export default router;