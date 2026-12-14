import express from 'express';
import {
    createAdminAccount,
    deleteAdminAccount,
    listAdminAccounts,
    loginAdmin,
    updateAdminAccountStatus,
} from '../controllers/authController.mjs';
import { requireAdmin, requireAdminManager, requireSuperAdmin } from '../middleware/requireAdmin.mjs';

const router = express.Router();
router.post('/login', loginAdmin);
router.get('/admins', requireAdmin, requireSuperAdmin, listAdminAccounts);
router.post('/admins', requireAdmin, requireSuperAdmin, createAdminAccount);
router.patch('/admins/:adminId/status', requireAdmin, requireSuperAdmin, updateAdminAccountStatus);
router.delete('/admins/:adminId', requireAdmin, requireAdminManager, deleteAdminAccount);

export default router;
