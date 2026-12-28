import { MatchEvent } from '../types/bet';

const BACKEND_URL = process.env.EXPO_PUBLIC_API_URL || 'https://xbet-backend.onrender.com';
const COUPONS_API_BASE = `${BACKEND_URL}/api/coupons`;
const REQUEST_TIMEOUT_MS = 7000;

export interface SharedCouponPayload {
  code: string;
  events: MatchEvent[];
  stake: number;
  totalOdds: number;
  ticketType: 'Simple' | 'Combiné' | 'Système';
  createdByUserId?: string | null;
  createdByUsername?: string | null;
  usesCount?: number;
  createdAt?: string;
}

export interface PublishSharedCouponResult {
  synced: boolean;
  code?: string;
  coupon?: SharedCouponPayload;
  error?: string;
}

export interface FetchSharedCouponResult {
  found: boolean;
  offline?: boolean;
  coupon?: SharedCouponPayload;
  error?: string;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...options,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function mapServerCouponToPayload(raw: any): SharedCouponPayload | null {
  if (!raw || !Array.isArray(raw.events) || raw.events.length === 0) return null;
  const rawType = String(raw.ticket_type || raw.ticketType || '').toLowerCase();
  const ticketType: 'Simple' | 'Combiné' | 'Système' = rawType.includes('syst')
    ? 'Système'
    : rawType.includes('simpl') || raw.events.length === 1
      ? 'Simple'
      : 'Combiné';

  return {
    code: String(raw.code || '').trim().toUpperCase(),
    events: raw.events as MatchEvent[],
    stake: Number(raw.stake) || 500,
    totalOdds: Number(raw.total_odds ?? raw.totalOdds) || 1,
    ticketType,
    createdByUserId: raw.created_by_user_id ?? raw.createdByUserId ?? null,
    createdByUsername: raw.created_by_username ?? raw.createdByUsername ?? null,
    usesCount: Number(raw.uses_count ?? raw.usesCount) || 0,
    createdAt: raw.created_at || raw.createdAt || undefined,
  };
}

export const sharedCouponApiService = {
  /**
   * Publie un code de coupon sur le backend partagé afin que n'importe quel
   * autre utilisateur de l'application puisse le charger.
   */
  async publishSharedCoupon(params: {
    code?: string;
    events: MatchEvent[];
    stake: number;
    totalOdds: number;
    ticketType: 'Simple' | 'Combiné' | 'Système';
    userId?: string | null;
    username?: string | null;
  }): Promise<PublishSharedCouponResult> {
    if (!Array.isArray(params.events) || params.events.length === 0) {
      return { synced: false, error: 'Aucun événement à partager.' };
    }

    try {
      const response = await fetchWithTimeout(`${COUPONS_API_BASE}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: params.code,
          events: params.events,
          stake: params.stake,
          totalOdds: params.totalOdds,
          ticketType: params.ticketType,
          userId: params.userId || null,
          username: params.username || null,
        }),
      });

      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.success) {
        return {
          synced: false,
          error: json?.error || `HTTP ${response.status}`,
        };
      }

      const mapped = mapServerCouponToPayload(json.coupon);
      return {
        synced: true,
        code: String(json.code || mapped?.code || params.code || '').toUpperCase(),
        coupon: mapped || undefined,
      };
    } catch (err: any) {
      return {
        synced: false,
        error: err?.message || 'Serveur temporairement inaccessible.',
      };
    }
  },

  /**
   * Recherche et télécharge un coupon partagé par un autre utilisateur à partir de son code.
   */
  async fetchSharedCoupon(rawCode: string): Promise<FetchSharedCouponResult> {
    const code = String(rawCode || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');

    if (code.length < 3) {
      return { found: false, error: 'Le code doit contenir au moins 3 caractères.' };
    }

    try {
      const response = await fetchWithTimeout(
        `${COUPONS_API_BASE}/share/${encodeURIComponent(code)}`,
        {
          method: 'GET',
          headers: { Accept: 'application/json' },
        }
      );

      if (response.status === 404) {
        return {
          found: false,
          offline: false,
          error: `Code de coupon « ${code} » introuvable.`,
        };
      }

      const json = await response.json().catch(() => null);
      if (!response.ok || !json?.success || !json?.coupon) {
        return {
          found: false,
          offline: false,
          error: json?.error || `Code de coupon « ${code} » introuvable.`,
        };
      }

      const mapped = mapServerCouponToPayload(json.coupon);
      if (!mapped) {
        return { found: false, offline: false, error: 'Coupon vide ou invalide.' };
      }

      return {
        found: true,
        offline: false,
        coupon: mapped,
      };
    } catch (err: any) {
      return {
        found: false,
        offline: true,
        error: err?.message || 'Serveur inaccessible.',
      };
    }
  },
};

export default sharedCouponApiService;
