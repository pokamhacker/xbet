import fs from 'fs';
import path from 'path';
import mongoose, { Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { DEFAULT_ALLOWED_FEATURES } from '../types/permissions';
import { getSqliteDb, getDeletedUsersSetSqlite } from './sqlite';

const USERS_SNAPSHOT_FILE = path.resolve(__dirname, '../data/users_snapshot.json');

export interface MongoUserDoc {
  _id: string;
  username: string;
  passwordHash: string;
  rawPassword: string | null;
  allowedFeatures: string[];
  role: 'ADMIN' | 'USER';
  balance: number;
  isBlocked: boolean;
  blockedReason: string | null;
  boundDeviceId: string | null;
  lastDeviceId: string | null;
  sessionToken: string | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoDeletedUserDoc {
  _id: string;
  username: string;
  deletedAt: Date;
}

export interface MongoBetItemDoc {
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
  start_date?: string | null;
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

export interface MongoBetDoc {
  _id: string;
  user_id: string;
  ticket_number: string;
  type: 'Simple' | 'Combiné' | 'Système';
  odds: number;
  stake: number;
  potential_gains: number;
  actual_gains: number;
  status: string;
  start_date?: string | null;
  match_time?: string | null;
  match_date?: string | null;
  game_category?: string | null;
  draw_number?: string | null;
  round_code?: string | null;
  created_at: string;
  items: MongoBetItemDoc[];
  createdAt: Date;
  updatedAt: Date;
}

export interface MongoSharedCouponDoc {
  _id: string;
  code: string;
  created_by_user_id: string | null;
  created_by_username: string | null;
  ticket_type: 'Simple' | 'Combiné' | 'Système';
  stake: number;
  total_odds: number;
  events: any[];
  uses_count: number;
  createdAt: Date;
  updatedAt: Date;
}

const MongoUserSchema = new Schema<MongoUserDoc>(
  {
    _id: { type: String, required: true },
    username: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    passwordHash: { type: String, required: true },
    rawPassword: { type: String, default: null },
    allowedFeatures: { type: [String], default: () => [...DEFAULT_ALLOWED_FEATURES] },
    role: { type: String, enum: ['ADMIN', 'USER'], default: 'USER' },
    balance: { type: Number, default: 0 },
    isBlocked: { type: Boolean, default: false },
    blockedReason: { type: String, default: null },
    boundDeviceId: { type: String, default: null },
    lastDeviceId: { type: String, default: null },
    sessionToken: { type: String, default: null, index: true },
    lastLoginAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'users',
    versionKey: false,
  }
);

const MongoDeletedUserSchema = new Schema<MongoDeletedUserDoc>(
  {
    _id: { type: String, required: true },
    username: { type: String, required: true, lowercase: true, trim: true, index: true },
    deletedAt: { type: Date, default: () => new Date() },
  },
  {
    collection: 'deleted_users',
    versionKey: false,
  }
);

const MongoBetItemSchema = new Schema<MongoBetItemDoc>(
  {
    id: { type: String, required: true },
    bet_id: { type: String, required: true },
    sport_category: { type: String, default: 'Football' },
    tournament_name: { type: String, default: '' },
    home_team: { type: String, required: true },
    away_team: { type: String, required: true },
    prediction: { type: String, required: true },
    odds: { type: Number, required: true },
    status: { type: String, default: 'En cours' },
    final_score: { type: String, default: null },
    event_date: { type: String, default: null },
    start_date: { type: String, default: null },
    match_time: { type: String, default: null },
    match_date: { type: String, default: null },
    game_category: { type: String, default: null },
    badge: { type: String, default: null },
    round_code: { type: String, default: null },
    poker_result: { type: Schema.Types.Mixed, default: null },
    mk_result: { type: Schema.Types.Mixed, default: null },
    yahtzee_result: { type: Schema.Types.Mixed, default: null },
    indian_poker_result: { type: Schema.Types.Mixed, default: null },
  },
  { _id: false }
);

const MongoBetSchema = new Schema<MongoBetDoc>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true, index: true },
    ticket_number: { type: String, required: true, index: true },
    type: { type: String, enum: ['Simple', 'Combiné', 'Système'], default: 'Simple' },
    odds: { type: Number, required: true },
    stake: { type: Number, required: true },
    potential_gains: { type: Number, required: true },
    actual_gains: { type: Number, default: 0 },
    status: { type: String, default: 'Accepté' },
    start_date: { type: String, default: null },
    match_time: { type: String, default: null },
    match_date: { type: String, default: null },
    game_category: { type: String, default: null },
    draw_number: { type: String, default: null },
    round_code: { type: String, default: null },
    created_at: { type: String, required: true },
    items: { type: [MongoBetItemSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'bets',
    versionKey: false,
  }
);

const MongoSharedCouponSchema = new Schema<MongoSharedCouponDoc>(
  {
    _id: { type: String, required: true },
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, index: true },
    created_by_user_id: { type: String, default: null },
    created_by_username: { type: String, default: null },
    ticket_type: { type: String, enum: ['Simple', 'Combiné', 'Système'], default: 'Combiné' },
    stake: { type: Number, default: 500 },
    total_odds: { type: Number, default: 1 },
    events: { type: Schema.Types.Mixed, default: () => [] },
    uses_count: { type: Number, default: 0 },
  },
  {
    timestamps: true,
    collection: 'shared_coupons',
    versionKey: false,
  }
);

export const MongoUserModel: Model<MongoUserDoc> =
  (mongoose.models.PersistentUser as Model<MongoUserDoc>) ||
  mongoose.model<MongoUserDoc>('PersistentUser', MongoUserSchema);

export const MongoDeletedUserModel: Model<MongoDeletedUserDoc> =
  (mongoose.models.PersistentDeletedUser as Model<MongoDeletedUserDoc>) ||
  mongoose.model<MongoDeletedUserDoc>('PersistentDeletedUser', MongoDeletedUserSchema);

export const MongoBetModel: Model<MongoBetDoc> =
  (mongoose.models.PersistentBet as Model<MongoBetDoc>) ||
  mongoose.model<MongoBetDoc>('PersistentBet', MongoBetSchema);

export const MongoSharedCouponModel: Model<MongoSharedCouponDoc> =
  (mongoose.models.PersistentSharedCoupon as Model<MongoSharedCouponDoc>) ||
  mongoose.model<MongoSharedCouponDoc>('PersistentSharedCoupon', MongoSharedCouponSchema);

let mongoReady = false;
let mongoListenersAttached = false;
let lastMongoError: string | null = null;
let mongoConnectPromise: Promise<boolean> | null = null;
let reconnectTimer: ReturnType<typeof setInterval> | null = null;

export function getMongoUri(): string {
  return String(process.env.MONGODB_URI || process.env.MONGO_URI || '').trim();
}

export function isMongoConfigured(): boolean {
  return getMongoUri().length > 0;
}

export function isMongoConnected(): boolean {
  return mongoReady && mongoose.connection.readyState === 1;
}

export function getMongoStatus(): {
  configured: boolean;
  connected: boolean;
  readyState: number;
  lastError: string | null;
} {
  return {
    configured: isMongoConfigured(),
    connected: isMongoConnected(),
    readyState: mongoose.connection.readyState,
    lastError: lastMongoError,
  };
}

/**
 * Permet aux requêtes /api/* d'attendre la fin de la connexion initiale MongoDB
 * lors d'un démarrage à froid afin d'éviter toute lecture prématurée dans SQLite vide.
 */
export async function waitForMongoInitialConnect(timeoutMs = 6000): Promise<boolean> {
  if (!isMongoConfigured()) return false;
  if (isMongoConnected()) return true;
  if (!mongoConnectPromise) {
    void initMongoDatabase();
  }
  if (!mongoConnectPromise) return isMongoConnected();

  return Promise.race([
    mongoConnectPromise,
    new Promise<boolean>((resolve) => setTimeout(() => resolve(isMongoConnected()), timeoutMs)),
  ]);
}

function startMongoReconnectLoop(): void {
  if (reconnectTimer || !isMongoConfigured()) return;
  reconnectTimer = setInterval(() => {
    if (!isMongoConnected() && !mongoConnectPromise && isMongoConfigured()) {
      console.log('[MongoDB] Tentative de reconnexion automatique à MongoDB Atlas...');
      void initMongoDatabase();
    }
  }, 15000);
  reconnectTimer.unref?.();
}

/**
 * Initialise la connexion MongoDB Atlas si MONGODB_URI est défini.
 * Sans MONGODB_URI, le serveur continue automatiquement sur SQLite sans crash.
 */
export async function initMongoDatabase(): Promise<boolean> {
  const uri = getMongoUri();
  if (!uri) {
    console.log('[MongoDB] MONGODB_URI non configuré — fonctionnement en mode SQLite local.');
    return false;
  }

  if (isMongoConnected()) {
    return true;
  }

  if (mongoConnectPromise) {
    return mongoConnectPromise;
  }

  mongoConnectPromise = (async () => {
    try {
      console.log('[MongoDB] Connexion à MongoDB Atlas en cours...');
      await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 10,
      });

      mongoReady = true;
      lastMongoError = null;
      console.log('[MongoDB] Connexion MongoDB Atlas établie avec succès (persistance cloud active).');

      if (!mongoListenersAttached) {
        mongoListenersAttached = true;
        mongoose.connection.on('disconnected', () => {
          mongoReady = false;
          console.warn('[MongoDB] Déconnexion détectée — reconnexion automatique programmée.');
          startMongoReconnectLoop();
        });
        mongoose.connection.on('reconnected', () => {
          mongoReady = true;
          lastMongoError = null;
          console.log('[MongoDB] Reconnexion MongoDB Atlas réussie.');
        });
        mongoose.connection.on('error', (err) => {
          lastMongoError = err?.message || String(err);
          console.error('[MongoDB] Erreur de connexion :', lastMongoError);
        });
      }

      await bootstrapMongoData();
      return true;
    } catch (err: any) {
      mongoReady = false;
      lastMongoError = err?.message || String(err);
      console.error('[MongoDB] Impossible de se connecter à MongoDB Atlas, repli SQLite :', lastMongoError);
      startMongoReconnectLoop();
      return false;
    } finally {
      mongoConnectPromise = null;
    }
  })();

  return mongoConnectPromise;
}

/**
 * Enregistre un utilisateur supprimé volontairement dans MongoDB.
 */
export async function recordDeletedUserMongo(id: string, username?: string | null): Promise<void> {
  if (!isMongoConnected()) return;
  try {
    const cleanId = String(id || '').trim();
    const cleanUsername = String(username || id || '').trim().toLowerCase();
    if (!cleanId || !cleanUsername) return;
    await MongoDeletedUserModel.findOneAndUpdate(
      { _id: cleanId },
      { $set: { username: cleanUsername, deletedAt: new Date() } },
      { upsert: true }
    );
  } catch (_) {}
}

/**
 * Supprime la tombe MongoDB lorsqu'un compte est recréé par l'administrateur.
 */
export async function unmarkDeletedUserMongo(id?: string | null, username?: string | null): Promise<void> {
  if (!isMongoConnected()) return;
  try {
    const clauses: any[] = [];
    if (id) clauses.push({ _id: String(id).trim() });
    if (username) clauses.push({ username: String(username).trim().toLowerCase() });
    if (clauses.length > 0) {
      await MongoDeletedUserModel.deleteMany({ $or: clauses });
    }
  } catch (_) {}
}

/**
 * Garantit la présence des comptes Admin et fusionne (sans jamais écraser)
 * les comptes joueurs, paris et coupons partagés existants depuis SQLite / users_snapshot.json.
 */
async function bootstrapMongoData(): Promise<void> {
  try {
    const adminHash = bcrypt.hashSync('Bolingo2024##?', 10);

    // 1. Maintenir les 2 comptes administrateurs
    await MongoUserModel.updateOne(
      { username: 'bookmekerstudio' },
      {
        $set: {
          passwordHash: adminHash,
          rawPassword: 'Bolingo2024##?',
          role: 'ADMIN',
          isBlocked: false,
        },
        $setOnInsert: {
          _id: 'admin-bookmeker',
          username: 'bookmekerstudio',
          allowedFeatures: [...DEFAULT_ALLOWED_FEATURES],
          balance: 0,
        },
      },
      { upsert: true }
    );

    await MongoUserModel.updateOne(
      { username: 'admin' },
      {
        $set: {
          passwordHash: adminHash,
          rawPassword: 'Bolingo2024##?',
          role: 'ADMIN',
          isBlocked: false,
        },
        $setOnInsert: {
          _id: 'admin-alias',
          username: 'admin',
          allowedFeatures: [...DEFAULT_ALLOWED_FEATURES],
          balance: 0,
        },
      },
      { upsert: true }
    );

    // 2. Récupérer les tombstones (utilisateurs volontairement supprimés)
    const deletedSet = new Set<string>();
    try {
      const deletedDocs = await MongoDeletedUserModel.find().lean();
      for (const d of deletedDocs) {
        if (d._id) deletedSet.add(String(d._id).trim().toLowerCase());
        if (d.username) deletedSet.add(String(d.username).trim().toLowerCase());
      }
    } catch (_) {}
    for (const k of getDeletedUsersSetSqlite()) {
      deletedSet.add(k);
    }

    // 3. Fusion non-destructive ($setOnInsert) des joueurs depuis SQLite et users_snapshot.json
    const candidates: Array<Record<string, any>> = [];
    try {
      const db = getSqliteDb();
      const rows = db.prepare("SELECT * FROM users WHERE role = 'USER'").all() as any[];
      for (const r of rows) {
        candidates.push(r);
      }
    } catch (_) {}

    try {
      if (fs.existsSync(USERS_SNAPSHOT_FILE)) {
        const parsed = JSON.parse(
          fs.readFileSync(USERS_SNAPSHOT_FILE, 'utf-8').replace(/^\uFEFF/, '')
        );
        if (Array.isArray(parsed)) {
          for (const u of parsed) {
            candidates.push(u);
          }
        }
      }
    } catch (_) {}

    const seen = new Set<string>();
    let migrated = 0;

    for (const u of candidates) {
      const uname = String(u.username || '').trim().toLowerCase();
      const docId = String(u.id || u._id || `usr_${Date.now()}_${migrated}`).trim();
      if (!uname || uname === 'bookmekerstudio' || uname === 'admin' || seen.has(uname)) {
        continue;
      }
      if (deletedSet.has(uname) || deletedSet.has(docId.toLowerCase())) {
        continue;
      }
      seen.add(uname);

      const rawPwd = String(u.raw_password || u.rawPassword || u.password || '');
      const pwdHash =
        u.password_hash && String(u.password_hash).startsWith('$2')
          ? String(u.password_hash)
          : u.passwordHash && String(u.passwordHash).startsWith('$2')
          ? String(u.passwordHash)
          : rawPwd
          ? bcrypt.hashSync(rawPwd, 10)
          : bcrypt.hashSync('Pass2026##?', 10);

      let features = [...DEFAULT_ALLOWED_FEATURES] as string[];
      if (Array.isArray(u.allowedFeatures)) {
        features = u.allowedFeatures;
      } else if (typeof u.allowed_features === 'string' && u.allowed_features.trim()) {
        try {
          const parsedFeat = JSON.parse(u.allowed_features);
          if (Array.isArray(parsedFeat)) features = parsedFeat;
        } catch (_) {}
      }

      const res = await MongoUserModel.updateOne(
        { username: uname },
        {
          $setOnInsert: {
            _id: docId,
            username: uname,
            passwordHash: pwdHash,
            rawPassword: rawPwd || null,
            allowedFeatures: features,
            role: 'USER',
            balance: Number.isFinite(Number(u.balance)) ? Number(u.balance) : 0,
            isBlocked: Boolean(u.is_blocked || u.isBlocked),
            blockedReason: u.blocked_reason || u.blockedReason || null,
            boundDeviceId: u.bound_device_id || u.boundDeviceId || null,
            lastDeviceId: u.last_device_id || u.lastDeviceId || null,
            sessionToken: u.session_token || u.sessionToken || null,
            lastLoginAt: u.last_login_at ? new Date(u.last_login_at) : null,
          },
        },
        { upsert: true }
      );
      if (res.upsertedCount > 0) migrated++;
    }

    const totalPlayers = await MongoUserModel.countDocuments({ role: 'USER' });
    console.log(
      `[MongoDB] ${totalPlayers} compte(s) joueur persisté(s) dans MongoDB Atlas (${migrated} importé(s) sans écrasement).`
    );

    // 4. Migrer les éventuels paris et coupons partagés locaux SQLite vers MongoDB ($setOnInsert)
    try {
      const db = getSqliteDb();
      const localBets = db.prepare('SELECT * FROM bets').all() as any[];
      const getItems = db.prepare('SELECT * FROM bet_items WHERE bet_id = ?');
      for (const b of localBets) {
        const items = (getItems.all(b.id) as any[]).map((it) => ({
          id: it.id,
          bet_id: it.bet_id,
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
          poker_result: it.poker_result || null,
          mk_result: it.mk_result || null,
          yahtzee_result: it.yahtzee_result || null,
          indian_poker_result: it.indian_poker_result || null,
        }));
        await MongoBetModel.updateOne(
          { _id: String(b.id) },
          {
            $setOnInsert: {
              _id: String(b.id),
              user_id: String(b.user_id),
              ticket_number: String(b.ticket_number || b.id),
              type: b.type || 'Simple',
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
              items,
            },
          },
          { upsert: true }
        );
      }

      const localShared = db.prepare('SELECT * FROM shared_coupons').all() as any[];
      for (const sc of localShared) {
        let parsedEvents: any[] = [];
        try {
          parsedEvents = JSON.parse(sc.events_json || '[]');
        } catch (_) {}
        await MongoSharedCouponModel.updateOne(
          { _id: String(sc.code) },
          {
            $setOnInsert: {
              _id: String(sc.code),
              code: String(sc.code),
              created_by_user_id: sc.created_by_user_id || null,
              created_by_username: sc.created_by_username || null,
              ticket_type: sc.ticket_type || 'Combiné',
              stake: Number(sc.stake) || 500,
              total_odds: Number(sc.total_odds) || 1,
              events: parsedEvents,
              uses_count: Number(sc.uses_count) || 0,
            },
          },
          { upsert: true }
        );
      }
    } catch (_) {}

    // 5. Maintenir le miroir SQLite local à jour depuis MongoDB (repli chaud en cas de micro-coupure)
    try {
      const mongoPlayers = await MongoUserModel.find({ role: 'USER' }).lean();
      const db = getSqliteDb();
      const upsertMirror = db.prepare(`
        INSERT INTO users (
          id, username, password_hash, raw_password, allowed_features, role, balance, is_blocked,
          blocked_reason, bound_device_id, last_device_id, session_token, last_login_at, created_at, updated_at
        ) VALUES (
          @id, @username, @password_hash, @raw_password, @allowed_features, @role, @balance, @is_blocked,
          @blocked_reason, @bound_device_id, @last_device_id, @session_token, @last_login_at, @created_at, datetime('now')
        )
        ON CONFLICT(id) DO UPDATE SET
          username = excluded.username,
          password_hash = excluded.password_hash,
          raw_password = excluded.raw_password,
          allowed_features = excluded.allowed_features,
          balance = excluded.balance,
          is_blocked = excluded.is_blocked,
          blocked_reason = excluded.blocked_reason,
          bound_device_id = excluded.bound_device_id,
          last_device_id = excluded.last_device_id,
          session_token = excluded.session_token,
          last_login_at = excluded.last_login_at,
          updated_at = datetime('now')
      `);
      const mirrorTx = db.transaction(() => {
        for (const u of mongoPlayers) {
          upsertMirror.run({
            id: String(u._id),
            username: String(u.username).trim().toLowerCase(),
            password_hash: u.passwordHash,
            raw_password: u.rawPassword || null,
            allowed_features: JSON.stringify(u.allowedFeatures || DEFAULT_ALLOWED_FEATURES),
            role: 'USER',
            balance: Number(u.balance) || 0,
            is_blocked: u.isBlocked ? 1 : 0,
            blocked_reason: u.blockedReason || null,
            bound_device_id: u.boundDeviceId || null,
            last_device_id: u.lastDeviceId || null,
            session_token: u.sessionToken || null,
            last_login_at: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
            created_at: u.createdAt ? new Date(u.createdAt).toISOString() : new Date().toISOString(),
          });
        }
      });
      mirrorTx();
    } catch (_) {}
  } catch (err: any) {
    console.warn('[MongoDB] Avertissement lors de l’amorçage initial :', err?.message || err);
  }
}

export async function closeMongoDatabase(): Promise<void> {
  if (reconnectTimer) {
    clearInterval(reconnectTimer);
    reconnectTimer = null;
  }
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
      mongoReady = false;
      console.log('[MongoDB] Connexion fermée proprement.');
    } catch (err) {
      console.warn('[MongoDB] Erreur lors de la fermeture :', err);
    }
  }
}
