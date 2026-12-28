import { getSqliteDb } from '../database/sqlite';
import { isMongoConnected, MongoBetModel } from '../database/mongodb';
import { isLegacyDefaultCoupon } from '../constants/legacyDefaultCoupons';

function safeIsoDate(input: any, fallbackToNow = false): string | null {
  if (!input) return fallbackToNow ? new Date().toISOString() : null;
  if (input instanceof Date) {
    return isNaN(input.getTime()) ? (fallbackToNow ? new Date().toISOString() : null) : input.toISOString();
  }
  const str = String(input).trim();
  const d = new Date(str);
  if (!isNaN(d.getTime())) {
    return d.toISOString();
  }
  const match = str.match(/(\d{2})[./-](\d{2})[./-](\d{4})(?:\s*\(?(\d{2}):(\d{2})\)?)?/);
  if (match) {
    const [, day, month, year, hour = '00', min = '00'] = match;
    const parsed = new Date(`${year}-${month}-${day}T${hour}:${min}:00.000Z`);
    if (!isNaN(parsed.getTime())) {
      return parsed.toISOString();
    }
  }
  return fallbackToNow ? new Date().toISOString() : null;
}

function serializeOptionalJson(val: any): string | null {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'string') return val;
  try {
    return JSON.stringify(val);
  } catch {
    return null;
  }
}

function normalizeBetType(raw?: string, itemsCount = 1): 'Simple' | 'Combiné' | 'Système' {
  const s = String(raw || '').trim().toLowerCase();
  if (s.includes('syst')) return 'Système';
  if (s.includes('combin') || itemsCount > 1) return 'Combiné';
  return 'Simple';
}

export interface BetInputItem {
  id?: string;
  bet_id?: string;
  sport_category?: string;
  tournament_name?: string;
  home_team: string;
  away_team: string;
  prediction: string;
  odds: number;
  status?: string;
  final_score?: string | null;
  event_date?: string | Date | null;
  start_date?: string | Date | null;
  match_time?: string | null;
  match_date?: string | null;
  game_category?: string | null;
  badge?: string | null;
  round_code?: string | null;
  poker_result?: any;
  mk_result?: any;
  yahtzee_result?: any;
  indian_poker_result?: any;
}

export interface BetInput {
  id?: string;
  user_id: string;
  ticket_number?: string;
  type?: 'Simple' | 'Combiné' | 'Système' | string;
  odds: number;
  stake: number;
  potential_gains: number;
  actual_gains?: number;
  status?: string;
  start_date?: string | Date | null;
  match_time?: string | null;
  match_date?: string | null;
  game_category?: string | null;
  draw_number?: string | null;
  round_code?: string | null;
  created_at?: string | Date;
  items?: BetInputItem[];
}

export interface FormattedBetItem {
  id: string;
  bet_id: string;
  sport_category: string;
  tournament_name: string;
  home_team: string;
  away_team: string;
  prediction: string;
  odds: number;
  status: string;
  final_score: string | null;
  event_date: string | null;
  start_date: string | null;
  match_time: string | null;
  match_date: string | null;
  game_category: string | null;
  badge: string | null;
  round_code: string | null;
  poker_result: string | null;
  mk_result: string | null;
  yahtzee_result: string | null;
  indian_poker_result: string | null;
}

export interface FormattedBet {
  id: string;
  user_id: string;
  ticket_number: string;
  type: 'Simple' | 'Combiné' | 'Système';
  odds: number;
  stake: number;
  potential_gains: number;
  actual_gains: number;
  status: string;
  start_date: string | null;
  match_time: string | null;
  match_date: string | null;
  game_category: string | null;
  draw_number: string | null;
  round_code: string | null;
  created_at: string;
  items: FormattedBetItem[];
}

function mapSqliteItemRow(it: any): FormattedBetItem {
  return {
    id: String(it.id),
    bet_id: String(it.bet_id),
    sport_category: it.sport_category || 'Football',
    tournament_name: it.tournament_name || '',
    home_team: it.home_team,
    away_team: it.away_team,
    prediction: it.prediction,
    odds: Number(it.odds) || 1.85,
    status: it.status || 'En cours',
    final_score: it.final_score || null,
    event_date: it.event_date || null,
    start_date: it.start_date || null,
    match_time: it.match_time || null,
    match_date: it.match_date || null,
    game_category: it.game_category || null,
    badge: it.badge || null,
    round_code: it.round_code || null,
    poker_result: serializeOptionalJson(it.poker_result),
    mk_result: serializeOptionalJson(it.mk_result),
    yahtzee_result: serializeOptionalJson(it.yahtzee_result),
    indian_poker_result: serializeOptionalJson(it.indian_poker_result),
  };
}

function mapMongoBetDoc(b: any): FormattedBet {
  return {
    id: String(b._id),
    user_id: String(b.user_id),
    ticket_number: String(b.ticket_number || b._id),
    type: normalizeBetType(b.type, Array.isArray(b.items) ? b.items.length : 1),
    odds: Number(b.odds) || 1.85,
    stake: Number(b.stake) || 0,
    potential_gains: Number(b.potential_gains) || 0,
    actual_gains: Number(b.actual_gains) || 0,
    status: b.status || 'Accepté',
    start_date: b.start_date || null,
    match_time: b.match_time || null,
    match_date: b.match_date || null,
    game_category: b.game_category || null,
    draw_number: b.draw_number || null,
    round_code: b.round_code || null,
    created_at: b.created_at || new Date().toISOString(),
    items: Array.isArray(b.items) ? b.items.map(mapSqliteItemRow) : [],
  };
}

/**
 * Garantit que user_id existe dans SQLite users avant un INSERT INTO bets
 * afin d'éliminer toute erreur HTTP 500 SQLITE_CONSTRAINT_FOREIGNKEY.
 */
function ensureSqliteUserExists(db: any, rawUserId: string): string {
  const cleanId = String(rawUserId || '').trim();
  if (!cleanId) return 'admin-bookmeker';

  const existingById = db.prepare('SELECT id FROM users WHERE id = ? LIMIT 1').get(cleanId) as
    | { id: string }
    | undefined;
  if (existingById) return existingById.id;

  const existingByName = db
    .prepare('SELECT id FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1')
    .get(cleanId) as { id: string } | undefined;
  if (existingByName) return existingByName.id;

  // Alias admin-default -> admin-bookmeker si présent
  if (cleanId === 'admin-default' || cleanId === 'admin-root') {
    const adminRow = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get() as
      | { id: string }
      | undefined;
    if (adminRow) return adminRow.id;
  }

  // Fallback sûr : créer un profil minimal pour préserver le pari sans erreur FK
  const safeUsername = `${cleanId.toLowerCase().replace(/[^a-z0-9._-]/g, '_')}`;
  db.prepare(`
    INSERT OR IGNORE INTO users (
      id, username, password_hash, role, balance, is_blocked, created_at, updated_at
    ) VALUES (?, ?, 'auto_synced_user', 'USER', 0, 0, datetime('now'), datetime('now'))
  `).run(cleanId, safeUsername);

  const recheck = db.prepare('SELECT id FROM users WHERE id = ? LIMIT 1').get(cleanId) as
    | { id: string }
    | undefined;
  if (recheck) return recheck.id;

  const fallbackAdmin = db.prepare("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").get() as
    | { id: string }
    | undefined;
  return fallbackAdmin?.id || cleanId;
}

function persistBetToSqlite(formatted: FormattedBet): void {
  const db = getSqliteDb();
  const resolvedUserId = ensureSqliteUserExists(db, formatted.user_id);

  // Résoudre tout conflit ticket_number <-> id pour éviter UNIQUE constraint failed: bets.ticket_number
  const existingByTicket = db
    .prepare('SELECT id FROM bets WHERE id = ? OR ticket_number = ? LIMIT 1')
    .get(formatted.id, formatted.ticket_number) as { id: string } | undefined;
  const targetBetId = existingByTicket ? String(existingByTicket.id) : formatted.id;

  const insertBet = db.prepare(`
    INSERT INTO bets (
      id, user_id, ticket_number, type, odds, stake, potential_gains,
      actual_gains, status, start_date, match_time, match_date, game_category,
      draw_number, round_code, created_at, updated_at
    ) VALUES (
      @id, @user_id, @ticket_number, @type, @odds, @stake, @potential_gains,
      @actual_gains, @status, @start_date, @match_time, @match_date, @game_category,
      @draw_number, @round_code, @created_at, datetime('now')
    )
    ON CONFLICT(id) DO UPDATE SET
      user_id = excluded.user_id,
      ticket_number = excluded.ticket_number,
      type = excluded.type,
      odds = excluded.odds,
      stake = excluded.stake,
      potential_gains = excluded.potential_gains,
      actual_gains = excluded.actual_gains,
      status = excluded.status,
      start_date = COALESCE(excluded.start_date, bets.start_date),
      match_time = COALESCE(excluded.match_time, bets.match_time),
      match_date = COALESCE(excluded.match_date, bets.match_date),
      game_category = COALESCE(excluded.game_category, bets.game_category),
      draw_number = COALESCE(excluded.draw_number, bets.draw_number),
      round_code = COALESCE(excluded.round_code, bets.round_code),
      updated_at = datetime('now')
  `);

  const deleteOldItems = db.prepare('DELETE FROM bet_items WHERE bet_id = ?');
  const insertItem = db.prepare(`
    INSERT INTO bet_items (
      id, bet_id, sport_category, tournament_name, home_team, away_team,
      prediction, odds, status, final_score, event_date, start_date,
      match_time, match_date, game_category, badge, round_code,
      poker_result, mk_result, yahtzee_result, indian_poker_result
    ) VALUES (
      @id, @bet_id, @sport_category, @tournament_name, @home_team, @away_team,
      @prediction, @odds, @status, @final_score, @event_date, @start_date,
      @match_time, @match_date, @game_category, @badge, @round_code,
      @poker_result, @mk_result, @yahtzee_result, @indian_poker_result
    )
    ON CONFLICT(id) DO UPDATE SET
      bet_id = excluded.bet_id,
      sport_category = excluded.sport_category,
      tournament_name = excluded.tournament_name,
      home_team = excluded.home_team,
      away_team = excluded.away_team,
      prediction = excluded.prediction,
      odds = excluded.odds,
      status = excluded.status,
      final_score = excluded.final_score,
      event_date = excluded.event_date,
      start_date = COALESCE(excluded.start_date, bet_items.start_date),
      match_time = COALESCE(excluded.match_time, bet_items.match_time),
      match_date = COALESCE(excluded.match_date, bet_items.match_date),
      game_category = COALESCE(excluded.game_category, bet_items.game_category),
      badge = COALESCE(excluded.badge, bet_items.badge),
      round_code = COALESCE(excluded.round_code, bet_items.round_code),
      poker_result = COALESCE(excluded.poker_result, bet_items.poker_result),
      mk_result = COALESCE(excluded.mk_result, bet_items.mk_result),
      yahtzee_result = COALESCE(excluded.yahtzee_result, bet_items.yahtzee_result),
      indian_poker_result = COALESCE(excluded.indian_poker_result, bet_items.indian_poker_result)
  `);

  const saveTransaction = db.transaction(() => {
    insertBet.run({
      id: targetBetId,
      user_id: resolvedUserId,
      ticket_number: formatted.ticket_number,
      type: formatted.type,
      odds: formatted.odds,
      stake: formatted.stake,
      potential_gains: formatted.potential_gains,
      actual_gains: formatted.actual_gains,
      status: formatted.status,
      start_date: formatted.start_date,
      match_time: formatted.match_time,
      match_date: formatted.match_date,
      game_category: formatted.game_category,
      draw_number: formatted.draw_number,
      round_code: formatted.round_code,
      created_at: formatted.created_at,
    });

    deleteOldItems.run(targetBetId);

    for (const item of formatted.items) {
      insertItem.run({
        id: item.id,
        bet_id: targetBetId,
        sport_category: item.sport_category,
        tournament_name: item.tournament_name,
        home_team: item.home_team,
        away_team: item.away_team,
        prediction: item.prediction,
        odds: item.odds,
        status: item.status,
        final_score: item.final_score,
        event_date: item.event_date,
        start_date: item.start_date,
        match_time: item.match_time,
        match_date: item.match_date,
        game_category: item.game_category,
        badge: item.badge,
        round_code: item.round_code,
        poker_result: item.poker_result,
        mk_result: item.mk_result,
        yahtzee_result: item.yahtzee_result,
        indian_poker_result: item.indian_poker_result,
      });
    }
  });

  saveTransaction();
}

class BetDatabaseService {
  /**
   * Créer et persister un nouveau pari avec ses éléments (MongoDB + miroir SQLite)
   */
  async createBet(data: BetInput): Promise<FormattedBet> {
    const betId = String(
      data.id || `bet_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`
    ).trim();
    const ticketNumber = String(
      data.ticket_number || data.id || '95' + Math.floor(100000000 + Math.random() * 900000000)
    ).trim();
    const createdAt = safeIsoDate(data.created_at, true)!;

    let findExistingItemOwner: any = null;
    try {
      const sqliteDbForCheck = getSqliteDb();
      findExistingItemOwner = sqliteDbForCheck.prepare('SELECT bet_id FROM bet_items WHERE id = ?');
    } catch (_) {}

    const usedIdsInThisBet = new Set<string>();

    const items: FormattedBetItem[] = (data.items || []).map((it, idx) => {
      const fallbackId = `item_${betId}_${idx + 1}_${Math.random().toString(36).substring(2, 7)}`;
      const rawId = it.id ? String(it.id).trim() : '';
      const isGenericPlaceholder =
        !rawId || ['1', '2', '3', '4', '5', 'item-01', 'item-1'].includes(rawId);

      let canKeepRawId = !isGenericPlaceholder && !usedIdsInThisBet.has(rawId);
      if (canKeepRawId && findExistingItemOwner && !rawId.includes(betId)) {
        try {
          const ownerRow = findExistingItemOwner.get(rawId) as { bet_id: string } | undefined;
          if (ownerRow && String(ownerRow.bet_id) !== String(betId)) {
            canKeepRawId = false;
          }
        } catch (_) {}
      }

      const cleanId = canKeepRawId ? rawId : fallbackId;
      usedIdsInThisBet.add(cleanId);

      return {
        id: cleanId,
        bet_id: betId,
        sport_category: it.sport_category || 'Football',
        tournament_name: it.tournament_name || 'Matchs amicaux',
        home_team: it.home_team || 'Équipe 1',
        away_team: it.away_team || 'Équipe 2',
        prediction: it.prediction || 'V1',
        odds: Number(it.odds) || 1.85,
        status: it.status || 'En cours',
        final_score: it.final_score || null,
        event_date: safeIsoDate(it.event_date, false),
        start_date: safeIsoDate(it.start_date, false),
        match_time: it.match_time || null,
        match_date: it.match_date || null,
        game_category: it.game_category || null,
        badge: it.badge || null,
        round_code: it.round_code || null,
        poker_result: serializeOptionalJson(it.poker_result),
        mk_result: serializeOptionalJson(it.mk_result),
        yahtzee_result: serializeOptionalJson(it.yahtzee_result),
        indian_poker_result: serializeOptionalJson(it.indian_poker_result),
      };
    });

    const parsedOdds = Number.isFinite(Number(data.odds)) && Number(data.odds) > 0 ? Number(data.odds) : 1.85;
    const parsedStake = Number.isFinite(Number(data.stake)) && Number(data.stake) >= 0 ? Number(data.stake) : 0;
    const parsedPot =
      Number.isFinite(Number(data.potential_gains)) && Number(data.potential_gains) >= 0
        ? Number(data.potential_gains)
        : Math.round(parsedStake * parsedOdds);

    const formatted: FormattedBet = {
      id: betId,
      user_id: String(data.user_id),
      ticket_number: ticketNumber,
      type: normalizeBetType(data.type, items.length),
      odds: parsedOdds,
      stake: parsedStake,
      potential_gains: parsedPot,
      actual_gains: Number(data.actual_gains) || 0,
      status: data.status || 'Accepté',
      start_date: safeIsoDate(data.start_date, false),
      match_time: data.match_time || null,
      match_date: data.match_date || null,
      game_category: data.game_category || null,
      draw_number: data.draw_number || null,
      round_code: data.round_code || null,
      created_at: createdAt,
      items,
    };

    if (isMongoConnected()) {
      await MongoBetModel.findOneAndUpdate(
        { _id: formatted.id },
        {
          $set: {
            user_id: formatted.user_id,
            ticket_number: formatted.ticket_number,
            type: formatted.type,
            odds: formatted.odds,
            stake: formatted.stake,
            potential_gains: formatted.potential_gains,
            actual_gains: formatted.actual_gains,
            status: formatted.status,
            start_date: formatted.start_date,
            match_time: formatted.match_time,
            match_date: formatted.match_date,
            game_category: formatted.game_category,
            draw_number: formatted.draw_number,
            round_code: formatted.round_code,
            created_at: formatted.created_at,
            items: formatted.items,
          },
        },
        { upsert: true }
      );
      try {
        persistBetToSqlite(formatted);
      } catch (_) {}
      return formatted;
    }

    persistBetToSqlite(formatted);
    return formatted;
  }

  /**
   * Récupérer tous les paris d'un utilisateur donné
   */
  async getBetsByUserId(userId: string): Promise<FormattedBet[]> {
    if (isMongoConnected()) {
      const docs = await MongoBetModel.find({ user_id: String(userId) })
        .sort({ created_at: -1 })
        .lean();
      return docs
        .filter((b: any) => !isLegacyDefaultCoupon({ id: b._id, ticket_number: b.ticket_number, user_id: b.user_id }))
        .map(mapMongoBetDoc);
    }

    const db = getSqliteDb();
    const betsRows = (
      db
        .prepare('SELECT * FROM bets WHERE user_id = ? ORDER BY created_at DESC')
        .all(String(userId)) as any[]
    ).filter((b) => !isLegacyDefaultCoupon(b));

    if (!betsRows || betsRows.length === 0) {
      return [];
    }

    const getItemsStmt = db.prepare('SELECT * FROM bet_items WHERE bet_id = ?');

    return betsRows.map((b) => {
      const itemRows = getItemsStmt.all(b.id) as any[];
      return {
        id: b.id,
        user_id: b.user_id,
        ticket_number: b.ticket_number,
        type: normalizeBetType(b.type, itemRows.length),
        odds: Number(b.odds),
        stake: Number(b.stake),
        potential_gains: Number(b.potential_gains),
        actual_gains: Number(b.actual_gains) || 0,
        status: b.status,
        start_date: b.start_date || null,
        match_time: b.match_time || null,
        match_date: b.match_date || null,
        game_category: b.game_category || null,
        draw_number: b.draw_number || null,
        round_code: b.round_code || null,
        created_at: b.created_at,
        items: itemRows.map(mapSqliteItemRow),
      };
    });
  }

  /**
   * Récupérer TOUS les paris (pour sauvegarde / export admin)
   */
  async getAllBets(): Promise<FormattedBet[]> {
    if (isMongoConnected()) {
      const docs = await MongoBetModel.find().sort({ created_at: -1 }).lean();
      return docs
        .filter((b: any) => !isLegacyDefaultCoupon({ id: b._id, ticket_number: b.ticket_number, user_id: b.user_id }))
        .map(mapMongoBetDoc);
    }

    const db = getSqliteDb();
    const betsRows = (
      db.prepare('SELECT * FROM bets ORDER BY created_at DESC').all() as any[]
    ).filter((b) => !isLegacyDefaultCoupon(b));

    const getItemsStmt = db.prepare('SELECT * FROM bet_items WHERE bet_id = ?');
    return betsRows.map((b) => {
      const itemRows = getItemsStmt.all(b.id) as any[];
      return {
        id: b.id,
        user_id: b.user_id,
        ticket_number: b.ticket_number,
        type: normalizeBetType(b.type, itemRows.length),
        odds: Number(b.odds),
        stake: Number(b.stake),
        potential_gains: Number(b.potential_gains),
        actual_gains: Number(b.actual_gains) || 0,
        status: b.status,
        start_date: b.start_date || null,
        match_time: b.match_time || null,
        match_date: b.match_date || null,
        game_category: b.game_category || null,
        draw_number: b.draw_number || null,
        round_code: b.round_code || null,
        created_at: b.created_at,
        items: itemRows.map(mapSqliteItemRow),
      };
    });
  }

  /**
   * Récupérer un pari par son ID ou son numéro de ticket
   */
  async getBetById(idOrTicketNumber: string): Promise<FormattedBet | null> {
    if (isMongoConnected()) {
      const q = String(idOrTicketNumber);
      const b: any = await MongoBetModel.findOne({ $or: [{ _id: q }, { ticket_number: q }] }).lean();
      if (!b) return null;
      return mapMongoBetDoc(b);
    }

    const db = getSqliteDb();
    const b = db
      .prepare('SELECT * FROM bets WHERE id = ? OR ticket_number = ? LIMIT 1')
      .get(String(idOrTicketNumber), String(idOrTicketNumber)) as any;

    if (!b) return null;

    const itemRows = db.prepare('SELECT * FROM bet_items WHERE bet_id = ?').all(b.id) as any[];

    return {
      id: b.id,
      user_id: b.user_id,
      ticket_number: b.ticket_number,
      type: normalizeBetType(b.type, itemRows.length),
      odds: Number(b.odds),
      stake: Number(b.stake),
      potential_gains: Number(b.potential_gains),
      actual_gains: Number(b.actual_gains) || 0,
      status: b.status,
      start_date: b.start_date || null,
      match_time: b.match_time || null,
      match_date: b.match_date || null,
      game_category: b.game_category || null,
      draw_number: b.draw_number || null,
      round_code: b.round_code || null,
      created_at: b.created_at,
      items: itemRows.map(mapSqliteItemRow),
    };
  }

  /**
   * Mettre à jour le statut global d'un pari et ses gains réels
   */
  async updateBetStatus(
    betId: string,
    status: string,
    actualGains?: number
  ): Promise<FormattedBet | null> {
    const existing = await this.getBetById(betId);
    if (!existing) return null;

    const newActualGains = actualGains !== undefined ? Number(actualGains) : existing.actual_gains;

    if (isMongoConnected()) {
      await MongoBetModel.updateOne(
        { $or: [{ _id: betId }, { ticket_number: betId }] },
        { $set: { status, actual_gains: newActualGains } }
      );
      try {
        const db = getSqliteDb();
        db.prepare(
          "UPDATE bets SET status = ?, actual_gains = ?, updated_at = datetime('now') WHERE id = ? OR ticket_number = ?"
        ).run(status, newActualGains, betId, betId);
      } catch (_) {}
      return this.getBetById(betId);
    }

    const db = getSqliteDb();

    db.prepare(`
      UPDATE bets SET
        status = ?,
        actual_gains = ?,
        updated_at = datetime('now')
      WHERE id = ? OR ticket_number = ?
    `).run(status, newActualGains, betId, betId);

    return this.getBetById(betId);
  }

  /**
   * Mettre à jour le score, le pronostic, la cote et le statut d'un match (bet_item)
   * Fonctionne aussi bien pour un événement en cours que pour un événement déjà terminé.
   */
  async updateBetItemScore(
    betId: string,
    itemId: string,
    finalScore: string,
    itemStatus: string,
    newBetStatus?: string,
    extra?: {
      prediction?: string;
      odds?: number;
      betOdds?: number;
      potentialGains?: number;
      actualGains?: number;
      itemIndex?: number;
      homeTeam?: string;
      awayTeam?: string;
    }
  ): Promise<FormattedBet | null> {
    const bet = await this.getBetById(betId);
    if (!bet) return null;

    let matchedItem = bet.items.find((it) => String(it.id) === String(itemId));
    if (
      !matchedItem &&
      typeof extra?.itemIndex === 'number' &&
      Number.isInteger(extra.itemIndex) &&
      extra.itemIndex >= 0 &&
      extra.itemIndex < bet.items.length
    ) {
      matchedItem = bet.items[extra.itemIndex];
    }
    if (!matchedItem) {
      const idxMatch = /^ev-(\d+)$/i.exec(String(itemId || ''));
      if (idxMatch) {
        const parsedIdx = Number(idxMatch[1]);
        if (parsedIdx >= 0 && parsedIdx < bet.items.length) {
          matchedItem = bet.items[parsedIdx];
        }
      }
    }
    if (!matchedItem && extra?.homeTeam && extra?.awayTeam) {
      const hNorm = extra.homeTeam.trim().toLowerCase();
      const aNorm = extra.awayTeam.trim().toLowerCase();
      matchedItem = bet.items.find(
        (it) =>
          String(it.home_team || '').trim().toLowerCase() === hNorm &&
          String(it.away_team || '').trim().toLowerCase() === aNorm
      );
    }
    if (!matchedItem && bet.items.length === 1) {
      matchedItem = bet.items[0];
    }
    const resolvedItemId = matchedItem ? matchedItem.id : itemId;

    const cleanPrediction =
      typeof extra?.prediction === 'string' && extra.prediction.trim().length > 0
        ? extra.prediction.trim()
        : undefined;
    const cleanItemOdds =
      typeof extra?.odds === 'number' && Number.isFinite(extra.odds) && extra.odds >= 1.01
        ? extra.odds
        : undefined;
    const cleanBetOdds =
      typeof extra?.betOdds === 'number' && Number.isFinite(extra.betOdds) && extra.betOdds >= 1
        ? extra.betOdds
        : undefined;
    const cleanPotentialGains =
      typeof extra?.potentialGains === 'number' && Number.isFinite(extra.potentialGains) && extra.potentialGains >= 0
        ? extra.potentialGains
        : undefined;
    const cleanActualGains =
      typeof extra?.actualGains === 'number' && Number.isFinite(extra.actualGains) && extra.actualGains >= 0
        ? extra.actualGains
        : undefined;

    if (isMongoConnected()) {
      const updatedItems = bet.items.map((it) =>
        it.id === resolvedItemId
          ? {
              ...it,
              final_score: finalScore,
              status: itemStatus,
              ...(cleanPrediction !== undefined ? { prediction: cleanPrediction } : {}),
              ...(cleanItemOdds !== undefined ? { odds: cleanItemOdds } : {}),
            }
          : it
      );
      const updateSet: Record<string, any> = { items: updatedItems };
      if (cleanBetOdds !== undefined) updateSet.odds = cleanBetOdds;
      if (cleanPotentialGains !== undefined) updateSet.potential_gains = cleanPotentialGains;
      if (newBetStatus) {
        updateSet.status = newBetStatus;
        updateSet.actual_gains =
          cleanActualGains !== undefined
            ? cleanActualGains
            : newBetStatus === 'Payé' || newBetStatus === 'Gagné'
              ? cleanPotentialGains ?? bet.potential_gains
              : bet.actual_gains;
      } else if (cleanActualGains !== undefined) {
        updateSet.actual_gains = cleanActualGains;
      }
      await MongoBetModel.updateOne({ _id: bet.id }, { $set: updateSet });
      const refreshed = await this.getBetById(bet.id);
      if (refreshed) {
        try {
          persistBetToSqlite(refreshed);
        } catch (_) {}
      }
      return refreshed;
    }

    const db = getSqliteDb();

    const updateTx = db.transaction(() => {
      db.prepare(`
        UPDATE bet_items SET
          final_score = ?,
          status = ?,
          prediction = COALESCE(?, prediction),
          odds = COALESCE(?, odds)
        WHERE id = ? AND bet_id = ?
      `).run(
        finalScore,
        itemStatus,
        cleanPrediction ?? null,
        cleanItemOdds ?? null,
        resolvedItemId,
        bet.id
      );

      if (
        newBetStatus ||
        cleanBetOdds !== undefined ||
        cleanPotentialGains !== undefined ||
        cleanActualGains !== undefined
      ) {
        const nextStatus = newBetStatus || bet.status;
        const nextBetOdds = cleanBetOdds ?? bet.odds;
        const nextPotential = cleanPotentialGains ?? bet.potential_gains;
        const nextActual =
          cleanActualGains !== undefined
            ? cleanActualGains
            : nextStatus === 'Payé' || nextStatus === 'Gagné'
              ? nextPotential
              : bet.actual_gains;

        db.prepare(`
          UPDATE bets SET
            status = ?,
            odds = ?,
            potential_gains = ?,
            actual_gains = ?,
            updated_at = datetime('now')
          WHERE id = ?
        `).run(nextStatus, nextBetOdds, nextPotential, nextActual, bet.id);
      }
    });

    updateTx();
    return this.getBetById(bet.id);
  }

  /**
   * Supprimer un ticket de pari
   */
  async deleteBet(betId: string): Promise<boolean> {
    if (isMongoConnected()) {
      const res = await MongoBetModel.deleteOne({ $or: [{ _id: betId }, { ticket_number: betId }] });
      try {
        const db = getSqliteDb();
        db.prepare('DELETE FROM bets WHERE id = ? OR ticket_number = ?').run(betId, betId);
      } catch (_) {}
      return res.deletedCount > 0;
    }

    const db = getSqliteDb();
    const result = db.prepare('DELETE FROM bets WHERE id = ? OR ticket_number = ?').run(betId, betId);
    return result.changes > 0;
  }

  /**
   * Synchronisation en lot (bulk sync) pour un utilisateur
   */
  async syncUserBets(userId: string, incomingBets: BetInput[]): Promise<FormattedBet[]> {
    for (const b of incomingBets) {
      if (isLegacyDefaultCoupon(b)) continue;
      await this.createBet({ ...b, user_id: userId });
    }
    return this.getBetsByUserId(userId);
  }
}

export const betDatabaseService = new BetDatabaseService();
export default betDatabaseService;
