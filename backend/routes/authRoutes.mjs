import express from 'express';
import { loginAdmin } from '../controllers/authController.mjs';

const router = express.Router();
router.post('/login', loginAdmin);

export default router;
