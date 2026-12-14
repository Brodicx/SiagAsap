import express from 'express';
import {
    createAdminAccount,
    listAdminAccounts,
    loginAdmin,
    updateAdminAccountStatus,
} from '../controllers/authController.mjs';
import { requireAdmin, requireSuperAdmin } from '../middleware/requireAdmin.mjs';

const router = express.Router();
router.post('/login', loginAdmin);
router.get('/admins', requireAdmin, requireSuperAdmin, listAdminAccounts);
router.post('/admins', requireAdmin, requireSuperAdmin, createAdminAccount);
router.patch('/admins/:adminId/status', requireAdmin, requireSuperAdmin, updateAdminAccountStatus);

export default router;
