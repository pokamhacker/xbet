import { Router } from 'express';
import {
  shareCoupon,
  getSharedCoupon,
} from '../controllers/sharedCouponController';

const router = Router();

// Publier / enregistrer un coupon partagé par code
router.post('/share', shareCoupon);
router.post('/', shareCoupon);

// Récupérer un coupon partagé par code (accessible par tout utilisateur)
router.get('/share/:code', getSharedCoupon);
router.get('/:code', getSharedCoupon);

export default router;
