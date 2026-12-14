import express from 'express';
import { getHospitals, getLocationSuggestions, getReverseGeocode } from '../controllers/hospitalController.mjs';

const router = express.Router();
router.get('/search', getLocationSuggestions);
router.get('/reverse', getReverseGeocode);
router.get('/', getHospitals);

export default router;
