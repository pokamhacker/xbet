import fs from 'fs';
import path from 'path';
import mongoose, { Schema, Model } from 'mongoose';
import bcrypt from 'bcryptjs';
import { DEFAULT_ALLOWED_FEATURES } from '../types/permissions';
import { getSqliteDb } from './sqlite';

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

export interface MongoBetItemDoc {
  id: string;
  bet_id: string;
  sport_category: string;
  tournament_name: string;
  home_team: string;
  away_team: string;
  prediction: string;
  odds: number;
  status: 'Gain' | 'Perdu' | 'En cours' | 'Accepté';
  final_score: string | null;
  event_date: string | null;
}

export interface MongoBetDoc {
  _id: string;
  user_id: string;
  ticket_number: string;
  type: 'Simple' | 'Combiné';
  odds: number;
  stake: number;
  potential_gains: number;
  actual_gains: number;
  status: 'Accepté' | 'Payé' | 'Gagné' | 'Perdu';
  created_at: string;
  items: MongoBetItemDoc[];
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
  },
  { _id: false }
);

const MongoBetSchema = new Schema<MongoBetDoc>(
  {
    _id: { type: String, required: true },
    user_id: { type: String, required: true, index: true },
    ticket_number: { type: String, required: true, index: true },
    type: { type: String, enum: ['Simple', 'Combiné'], default: 'Simple' },
    odds: { type: Number, required: true },
    stake: { type: Number, required: true },
    potential_gains: { type: Number, required: true },
    actual_gains: { type: Number, default: 0 },
    status: { type: String, default: 'Accepté' },
    created_at: { type: String, required: true },
    items: { type: [MongoBetItemSchema], default: [] },
  },
  {
    timestamps: true,
    collection: 'bets',
    versionKey: false,
  }
);

export const MongoUserModel: Model<MongoUserDoc> =
  (mongoose.models.PersistentUser as Model<MongoUserDoc>) ||
  mongoose.model<MongoUserDoc>('PersistentUser', MongoUserSchema);

export const MongoBetModel: Model<MongoBetDoc> =
  (mongoose.models.PersistentBet as Model<MongoBetDoc>) ||
  mongoose.model<MongoBetDoc>('PersistentBet', MongoBetSchema);

let mongoReady = false;
let lastMongoError: string | null = null;
let mongoConnectPromise: Promise<boolean> | null = null;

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

      mongoose.connection.on('disconnected', () => {
        mongoReady = false;
        console.warn('[MongoDB] Déconnexion détectée — tentative de reconnexion automatique.');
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

      await bootstrapMongoData();
      return true;
    } catch (err: any) {
      mongoReady = false;
      lastMongoError = err?.message || String(err);
      console.error('[MongoDB] Impossible de se connecter à MongoDB Atlas, repli SQLite :', lastMongoError);
      return false;
    } finally {
      mongoConnectPromise = null;
    }
  })();

  return mongoConnectPromise;
}

/**
 * Garantit la présence des comptes Admin et migre les comptes joueurs initiaux
 * depuis users_snapshot.json / SQLite uniquement si MongoDB ne contient encore aucun joueur.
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

    // 2. Migration initiale unique des comptes joueurs si MongoDB est vide
    const existingPlayers = await MongoUserModel.countDocuments({ role: 'USER' });
    if (existingPlayers > 0) {
      console.log(`[MongoDB] ${existingPlayers} compte(s) joueur déjà persisté(s) dans MongoDB Atlas.`);
      return;
    }

    const candidates: Array<Record<string, any>> = [];

    // Source A : SQLite local (si déjà peuplé avant connexion MongoDB)
    try {
      const db = getSqliteDb();
      const rows = db.prepare("SELECT * FROM users WHERE role = 'USER'").all() as any[];
      for (const r of rows) {
        candidates.push(r);
      }
    } catch (_) {}

    // Source B : users_snapshot.json embarqué
    try {
      if (fs.existsSync(USERS_SNAPSHOT_FILE)) {
        const parsed = JSON.parse(fs.readFileSync(USERS_SNAPSHOT_FILE, 'utf-8'));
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
      if (!uname || uname === 'bookmekerstudio' || uname === 'admin' || seen.has(uname)) {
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

      const docId = String(u.id || u._id || `usr_${Date.now()}_${migrated}`);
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

    if (migrated > 0) {
      console.log(`[MongoDB] Migration initiale réussie : ${migrated} compte(s) joueur importé(s) dans MongoDB Atlas.`);
    }
  } catch (err: any) {
    console.warn('[MongoDB] Avertissement lors de l’amorçage initial :', err?.message || err);
  }
}

export async function closeMongoDatabase(): Promise<void> {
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
