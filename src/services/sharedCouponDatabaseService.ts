import { getSqliteDb } from '../database/sqlite';
import {
  isMongoConnected,
  MongoSharedCouponModel,
} from '../database/mongodb';
import { betDatabaseService } from './betDatabaseService';

export type SharedTicketType = 'Simple' | 'Combiné' | 'Système';

export interface SharedCouponRecord {
  code: string;
  created_by_user_id: string | null;
  created_by_username: string | null;
  ticket_type: SharedTicketType;
  stake: number;
  total_odds: number;
  events: any[];
  uses_count: number;
  created_at: string;
  updated_at: string;
}

export interface SaveSharedCouponInput {
  code?: string;
  userId?: string | null;
  username?: string | null;
  ticketType?: string;
  stake?: number;
  totalOdds?: number;
  events: any[];
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function normalizeSharedCouponCode(rawCode?: string | null): string {
  return String(rawCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 16);
}

function generateRandomCode(length = 5): string {
  let out = '';
  for (let i = 0; i < length; i++) {
    out += CODE_ALPHABET.charAt(Math.floor(Math.random() * CODE_ALPHABET.length));
  }
  return out;
}

function normalizeTicketType(raw?: string, eventsCount = 1): SharedTicketType {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('syst') && eventsCount >= 3) return 'Système';
  if (s.includes('combin') || eventsCount > 1) return 'Combiné';
  return 'Simple';
}

function sanitizeEventForSharing(raw: any, idx: number): any {
  const homeTeam =
    typeof raw?.homeTeam === 'string'
      ? { name: raw.homeTeam }
      : {
          name: String(raw?.homeTeam?.name || raw?.home_team || 'Équipe 1'),
          logo: raw?.homeTeam?.logo || undefined,
          shortName: raw?.homeTeam?.shortName || undefined,
        };
  const awayTeam =
    typeof raw?.awayTeam === 'string'
      ? { name: raw.awayTeam }
      : {
          name: String(raw?.awayTeam?.name || raw?.away_team || 'Équipe 2'),
          logo: raw?.awayTeam?.logo || undefined,
          shortName: raw?.awayTeam?.shortName || undefined,
        };

  const parsedOdd = Number(raw?.odd ?? raw?.odds ?? 1.5);
  return {
    id: String(raw?.id || `shared-ev-${idx + 1}`),
    sport: String(raw?.sport || raw?.sport_category || 'Football'),
    league: String(raw?.league || raw?.tournament_name || 'Football'),
    date: String(raw?.date || raw?.event_date || ''),
    startDate: raw?.startDate || raw?.start_date || undefined,
    matchDate: raw?.matchDate || raw?.match_date || undefined,
    matchTime: raw?.matchTime || raw?.match_time || undefined,
    homeTeam,
    awayTeam,
    prediction: String(raw?.prediction || 'Temps réglementaire, 1X2: V1'),
    odd: Number.isFinite(parsedOdd) && parsedOdd > 1 ? parsedOdd : 1.5,
    status: 'Accepté',
    isLive: Boolean(raw?.isLive),
    isFifa: Boolean(raw?.isFifa),
    gameCategory: raw?.gameCategory || raw?.game_category || 'sports',
    badge: raw?.badge || undefined,
    roundCode: raw?.roundCode || raw?.round_code || undefined,
  };
}

function computeDisplayOdds(events: any[], ticketType: SharedTicketType): number {
  if (!events.length) return 1;
  let raw = 1;
  if (ticketType === 'Simple' || events.length === 1) {
    raw = Number(events[0]?.odd) || 1;
  } else if (ticketType === 'Système' && events.length >= 3) {
    let sum = 0;
    let pairs = 0;
    for (let i = 0; i < events.length; i++) {
      for (let j = i + 1; j < events.length; j++) {
        sum += (Number(events[i]?.odd) || 1) * (Number(events[j]?.odd) || 1);
        pairs += 1;
      }
    }
    raw = pairs > 0 ? sum / pairs : 1;
  } else {
    raw = events.reduce((acc, ev) => acc * (Number(ev?.odd) || 1), 1);
  }
  return Math.floor((raw + 1e-12) * 1000) / 1000;
}

function mapSqliteRow(row: any): SharedCouponRecord | null {
  if (!row) return null;
  let parsedEvents: any[] = [];
  try {
    parsedEvents = JSON.parse(row.events_json || '[]');
    if (!Array.isArray(parsedEvents)) parsedEvents = [];
  } catch {
    parsedEvents = [];
  }
  return {
    code: String(row.code),
    created_by_user_id: row.created_by_user_id ?? null,
    created_by_username: row.created_by_username ?? null,
    ticket_type: normalizeTicketType(row.ticket_type, parsedEvents.length),
    stake: Number(row.stake) || 500,
    total_odds: Number(row.total_odds) || computeDisplayOdds(parsedEvents, 'Combiné'),
    events: parsedEvents,
    uses_count: Number(row.uses_count) || 0,
    created_at: String(row.created_at || new Date().toISOString()),
    updated_at: String(row.updated_at || new Date().toISOString()),
  };
}

function mapMongoDoc(doc: any): SharedCouponRecord | null {
  if (!doc) return null;
  const events = Array.isArray(doc.events) ? doc.events : [];
  return {
    code: String(doc.code || doc._id),
    created_by_user_id: doc.created_by_user_id ?? null,
    created_by_username: doc.created_by_username ?? null,
    ticket_type: normalizeTicketType(doc.ticket_type, events.length),
    stake: Number(doc.stake) || 500,
    total_odds: Number(doc.total_odds) || computeDisplayOdds(events, 'Combiné'),
    events,
    uses_count: Number(doc.uses_count) || 0,
    created_at: doc.createdAt ? new Date(doc.createdAt).toISOString() : new Date().toISOString(),
    updated_at: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : new Date().toISOString(),
  };
}

function upsertSqliteCache(record: SharedCouponRecord): void {
  try {
    const db = getSqliteDb();
    db.prepare(`
      INSERT OR REPLACE INTO shared_coupons (
        code, created_by_user_id, created_by_username, ticket_type,
        stake, total_odds, events_json, uses_count, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      record.code,
      record.created_by_user_id,
      record.created_by_username,
      record.ticket_type,
      record.stake,
      record.total_odds,
      JSON.stringify(record.events),
      record.uses_count,
      record.created_at,
      record.updated_at
    );
  } catch (err) {
    console.warn('[SharedCouponDB] Avertissement cache SQLite :', err);
  }
}

export const sharedCouponDatabaseService = {
  /**
   * Génère un code unique libre (5 caractères alphanumériques majuscules).
   */
  async generateUniqueCode(): Promise<string> {
    const db = getSqliteDb();
    for (let attempt = 0; attempt < 25; attempt++) {
      const candidate = generateRandomCode(5);
      const localExists = db
        .prepare('SELECT 1 FROM shared_coupons WHERE code = ?')
        .get(candidate);
      if (localExists) continue;

      if (isMongoConnected()) {
        try {
          const mongoExists = await MongoSharedCouponModel.exists({ _id: candidate });
          if (mongoExists) continue;
        } catch {
          // ignore and accept candidate
        }
      }
      return candidate;
    }
    return generateRandomCode(6);
  },

  /**
   * Enregistre ou met à jour un coupon partagé accessible par TOUS les utilisateurs de l'app.
   */
  async saveSharedCoupon(input: SaveSharedCouponInput): Promise<SharedCouponRecord> {
    const rawEvents = Array.isArray(input.events) ? input.events.slice(0, 50) : [];
    if (rawEvents.length === 0) {
      throw new Error('Un coupon partagé doit contenir au moins un événement.');
    }

    const sanitizedEvents = rawEvents.map((ev, idx) => sanitizeEventForSharing(ev, idx));
    const ticketType = normalizeTicketType(input.ticketType, sanitizedEvents.length);
    const parsedStake = Number(input.stake);
    const stake = Number.isFinite(parsedStake) && parsedStake > 0 ? parsedStake : 500;
    const parsedOdds = Number(input.totalOdds);
    const totalOdds =
      Number.isFinite(parsedOdds) && parsedOdds > 0
        ? Math.floor((parsedOdds + 1e-12) * 1000) / 1000
        : computeDisplayOdds(sanitizedEvents, ticketType);

    const requestedCode = normalizeSharedCouponCode(input.code);
    const finalCode =
      requestedCode.length >= 3 ? requestedCode : await this.generateUniqueCode();

    const nowIso = new Date().toISOString();
    const record: SharedCouponRecord = {
      code: finalCode,
      created_by_user_id: input.userId ? String(input.userId) : null,
      created_by_username: input.username ? String(input.username) : null,
      ticket_type: ticketType,
      stake,
      total_odds: totalOdds,
      events: sanitizedEvents,
      uses_count: 0,
      created_at: nowIso,
      updated_at: nowIso,
    };

    // 1. Persistance SQLite locale (toujours active)
    upsertSqliteCache(record);

    // 2. Persistance Cloud MongoDB Atlas (partagée entre tous les utilisateurs et redéploiements)
    if (isMongoConnected()) {
      try {
        await MongoSharedCouponModel.findOneAndUpdate(
          { _id: finalCode },
          {
            $set: {
              _id: finalCode,
              code: finalCode,
              created_by_user_id: record.created_by_user_id,
              created_by_username: record.created_by_username,
              ticket_type: record.ticket_type,
              stake: record.stake,
              total_odds: record.total_odds,
              events: record.events,
            },
            $setOnInsert: {
              uses_count: 0,
            },
          },
          { upsert: true, new: true }
        );
      } catch (err) {
        console.error('[SharedCouponDB] Erreur écriture MongoDB :', err);
      }
    }

    return record;
  },

  /**
   * Récupère un coupon partagé par son code (accessible par n'importe quel utilisateur).
   * Incrémente le compteur d'utilisations (uses_count).
   */
  async getSharedCouponByCode(rawCode: string): Promise<SharedCouponRecord | null> {
    const code = normalizeSharedCouponCode(rawCode);
    if (code.length < 3) return null;

    // 1. Priorité MongoDB Atlas (source de vérité cloud multi-utilisateurs)
    if (isMongoConnected()) {
      try {
        const doc = await MongoSharedCouponModel.findOneAndUpdate(
          { _id: code },
          { $inc: { uses_count: 1 } },
          { new: true }
        ).lean();
        if (doc) {
          const mapped = mapMongoDoc(doc);
          if (mapped && mapped.events.length > 0) {
            upsertSqliteCache(mapped);
            return mapped;
          }
        }
      } catch (err) {
        console.error('[SharedCouponDB] Erreur lecture MongoDB :', err);
      }
    }

    // 2. Lecture SQLite
    try {
      const db = getSqliteDb();
      const row = db
        .prepare('SELECT * FROM shared_coupons WHERE code = ?')
        .get(code) as any;
      if (row) {
        try {
          db.prepare(
            "UPDATE shared_coupons SET uses_count = uses_count + 1, updated_at = datetime('now') WHERE code = ?"
          ).run(code);
        } catch {
          // noop
        }
        const mapped = mapSqliteRow({ ...row, uses_count: (Number(row.uses_count) || 0) + 1 });
        if (mapped && mapped.events.length > 0) {
          return mapped;
        }
      }
    } catch (err) {
      console.error('[SharedCouponDB] Erreur lecture SQLite :', err);
    }

    // 3. Repli intelligent : si le code correspond à un numéro de ticket existant en base (bets)
    try {
      const existingBet = await betDatabaseService.getBetById(code);
      if (existingBet && Array.isArray(existingBet.items) && existingBet.items.length > 0) {
        const eventsFromBet = existingBet.items.map((item, idx) =>
          sanitizeEventForSharing(
            {
              id: item.id,
              sport: item.sport_category,
              league: item.tournament_name,
              date: item.event_date || existingBet.created_at,
              homeTeam: { name: item.home_team },
              awayTeam: { name: item.away_team },
              prediction: item.prediction,
              odd: item.odds,
            },
            idx
          )
        );
        return {
          code,
          created_by_user_id: existingBet.user_id || null,
          created_by_username: null,
          ticket_type: normalizeTicketType(existingBet.type, eventsFromBet.length),
          stake: Number(existingBet.stake) || 500,
          total_odds: Number(existingBet.odds) || computeDisplayOdds(eventsFromBet, 'Combiné'),
          events: eventsFromBet,
          uses_count: 1,
          created_at: String(existingBet.created_at || new Date().toISOString()),
          updated_at: new Date().toISOString(),
        };
      }
    } catch {
      // ignore fallback errors
    }

    return null;
  },
};

export default sharedCouponDatabaseService;
