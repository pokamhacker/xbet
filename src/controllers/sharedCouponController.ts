import { Request, Response } from 'express';
import {
  sharedCouponDatabaseService,
  normalizeSharedCouponCode,
} from '../services/sharedCouponDatabaseService';

/**
 * 1. Enregistrer / publier un coupon partagé accessible par tous les utilisateurs
 * Route : POST /api/coupons/share
 */
export async function shareCoupon(req: Request, res: Response): Promise<void> {
  try {
    const {
      code,
      events,
      stake,
      totalOdds,
      total_odds,
      ticketType,
      ticket_type,
      userId,
      user_id,
      username,
    } = req.body || {};

    if (!Array.isArray(events) || events.length === 0) {
      res.status(400).json({
        success: false,
        error: 'Le coupon doit contenir au moins un événement pour être partagé.',
      });
      return;
    }

    const saved = await sharedCouponDatabaseService.saveSharedCoupon({
      code,
      events,
      stake: Number(stake) || 500,
      totalOdds: Number(totalOdds ?? total_odds) || undefined,
      ticketType: ticketType || ticket_type,
      userId: userId || user_id || (req as any).user?.id || null,
      username: username || (req as any).user?.username || null,
    });

    res.status(201).json({
      success: true,
      code: saved.code,
      coupon: saved,
    });
  } catch (error: any) {
    console.error('[SharedCouponController] Erreur partage coupon :', error);
    res.status(500).json({
      success: false,
      error: error?.message || 'Erreur lors de la sauvegarde du coupon partagé.',
    });
  }
}

/**
 * 2. Charger un coupon partagé par son code (accessible à tout utilisateur de l'app)
 * Route : GET /api/coupons/share/:code
 */
export async function getSharedCoupon(req: Request, res: Response): Promise<void> {
  try {
    const rawCode = String(req.params.code || '');
    const normalized = normalizeSharedCouponCode(rawCode);

    if (normalized.length < 3) {
      res.status(400).json({
        success: false,
        error: 'Le code du coupon doit contenir au moins 3 caractères.',
      });
      return;
    }

    const coupon = await sharedCouponDatabaseService.getSharedCouponByCode(normalized);

    if (!coupon) {
      res.status(404).json({
        success: false,
        error: `Code de coupon « ${normalized} » introuvable ou expiré.`,
      });
      return;
    }

    res.status(200).json({
      success: true,
      code: coupon.code,
      coupon,
    });
  } catch (error: any) {
    console.error('[SharedCouponController] Erreur chargement coupon partagé :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors du chargement du coupon partagé.',
    });
  }
}
