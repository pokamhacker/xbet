import crypto from 'crypto';
import {
  getSqliteDb,
  saveUsersSnapshotToDisk,
  recordDeletedUserSqlite,
  unmarkDeletedUserSqlite,
} from '../database/sqlite';
import {
  isMongoConnected,
  MongoUserModel,
  recordDeletedUserMongo,
  unmarkDeletedUserMongo,
} from '../database/mongodb';
import { DEFAULT_ALLOWED_FEATURES, FeatureKey } from '../types/permissions';

export type UserRole = 'ADMIN' | 'USER';

const SQLITE_COL_MAP: Record<string, string> = {
  id: 'id',
  _id: 'id',
  username: 'username',
  passwordHash: 'password_hash',
  rawPassword: 'raw_password',
  allowedFeatures: 'allowed_features',
  role: 'role',
  balance: 'balance',
  isBlocked: 'is_blocked',
  blockedReason: 'blocked_reason',
  boundDeviceId: 'bound_device_id',
  lastDeviceId: 'last_device_id',
  sessionToken: 'session_token',
  lastLoginAt: 'last_login_at',
  createdAt: 'created_at',
  updatedAt: 'updated_at',
};

function mapSqliteColumn(key: string): string {
  return SQLITE_COL_MAP[key] || key;
}

function mirrorUserToSqliteSafe(user: {
  id: string;
  username: string;
  passwordHash: string;
  rawPassword?: string | null;
  allowedFeatures?: FeatureKey[];
  role: UserRole;
  balance: number;
  isBlocked: boolean;
  blockedReason: string | null;
  boundDeviceId: string | null;
  lastDeviceId: string | null;
  sessionToken: string | null;
  lastLoginAt: Date | null;
  createdAt?: Date | null;
}): void {
  try {
    const db = getSqliteDb();
    db.prepare(`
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
        role = excluded.role,
        balance = excluded.balance,
        is_blocked = excluded.is_blocked,
        blocked_reason = excluded.blocked_reason,
        bound_device_id = excluded.bound_device_id,
        last_device_id = excluded.last_device_id,
        session_token = excluded.session_token,
        last_login_at = excluded.last_login_at,
        updated_at = datetime('now')
    `).run({
      id: user.id,
      username: user.username.trim().toLowerCase(),
      password_hash: user.passwordHash,
      raw_password: user.rawPassword || null,
      allowed_features: JSON.stringify(user.allowedFeatures || DEFAULT_ALLOWED_FEATURES),
      role: user.role,
      balance: Number(user.balance) || 0,
      is_blocked: user.isBlocked ? 1 : 0,
      blocked_reason: user.blockedReason,
      bound_device_id: user.boundDeviceId,
      last_device_id: user.lastDeviceId,
      session_token: user.sessionToken,
      last_login_at: user.lastLoginAt ? user.lastLoginAt.toISOString() : null,
      created_at: user.createdAt ? user.createdAt.toISOString() : new Date().toISOString(),
    });
    saveUsersSnapshotToDisk(db);
  } catch (_) {}
}

export interface IUser {
  id: string;
  _id: string; // Compatible avec les usages Mongoose existants
  username: string;
  passwordHash: string;
  rawPassword?: string;
  allowedFeatures?: FeatureKey[];
  role: UserRole;
  isBlocked: boolean;
  blockedReason: string | null;
  boundDeviceId: string | null;
  lastDeviceId: string | null;
  sessionToken: string | null;
  balance: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  save(): Promise<IUser>;
  toJSON(): Record<string, any>;
}

export class SQLiteUser implements IUser {
  id: string;
  username: string;
  passwordHash: string;
  rawPassword?: string;
  allowedFeatures: FeatureKey[];
  role: UserRole;
  isBlocked: boolean;
  blockedReason: string | null;
  boundDeviceId: string | null;
  lastDeviceId: string | null;
  sessionToken: string | null;
  balance: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;

  constructor(row: any) {
    this.id = String(row.id || row._id);
    this.username = String(row.username);
    this.passwordHash = String(row.password_hash || row.passwordHash || '');
    this.rawPassword = row.raw_password || row.rawPassword || (this.passwordHash.length < 25 ? this.passwordHash : '');

    // Parse allowed_features (JSON string ou Array)
    if (row.allowed_features || row.allowedFeatures) {
      try {
        const rawFeatures = row.allowed_features || row.allowedFeatures;
        this.allowedFeatures = typeof rawFeatures === 'string' ? JSON.parse(rawFeatures) : rawFeatures;
      } catch {
        this.allowedFeatures = DEFAULT_ALLOWED_FEATURES;
      }
    } else {
      this.allowedFeatures = DEFAULT_ALLOWED_FEATURES;
    }

    this.role = (row.role === 'ADMIN' ? 'ADMIN' : 'USER') as UserRole;
    this.isBlocked = Boolean(row.is_blocked || row.isBlocked);
    this.blockedReason = row.blocked_reason || row.blockedReason || null;
    this.boundDeviceId = row.bound_device_id || row.boundDeviceId || null;
    this.lastDeviceId = row.last_device_id || row.lastDeviceId || null;
    this.sessionToken = row.session_token || row.sessionToken || null;
    this.balance = Number(row.balance) || 0;
    this.lastLoginAt = row.last_login_at ? new Date(row.last_login_at) : (row.lastLoginAt ? new Date(row.lastLoginAt) : null);
    this.createdAt = row.created_at ? new Date(row.created_at) : (row.createdAt ? new Date(row.createdAt) : new Date());
    this.updatedAt = row.updated_at ? new Date(row.updated_at) : (row.updatedAt ? new Date(row.updatedAt) : new Date());
  }

  get _id(): string {
    return this.id;
  }

  set _id(val: any) {
    this.id = String(val);
  }

  async save(): Promise<IUser> {
    const normalizedUsername = this.username.trim().toLowerCase();

    if (isMongoConnected()) {
      await MongoUserModel.findOneAndUpdate(
        { _id: this.id },
        {
          $set: {
            username: normalizedUsername,
            passwordHash: this.passwordHash,
            rawPassword: this.rawPassword || null,
            allowedFeatures: this.allowedFeatures || DEFAULT_ALLOWED_FEATURES,
            role: this.role,
            balance: this.balance,
            isBlocked: this.isBlocked,
            blockedReason: this.blockedReason,
            boundDeviceId: this.boundDeviceId,
            lastDeviceId: this.lastDeviceId,
            sessionToken: this.sessionToken,
            lastLoginAt: this.lastLoginAt || null,
          },
        },
        { upsert: true }
      );
      mirrorUserToSqliteSafe(this);
      this.updatedAt = new Date();
      return this;
    }

    const db = getSqliteDb();
    const params = {
      id: this.id,
      username: normalizedUsername,
      password_hash: this.passwordHash,
      raw_password: this.rawPassword || null,
      allowed_features: JSON.stringify(this.allowedFeatures || DEFAULT_ALLOWED_FEATURES),
      role: this.role,
      balance: this.balance,
      is_blocked: this.isBlocked ? 1 : 0,
      blocked_reason: this.blockedReason,
      bound_device_id: this.boundDeviceId,
      last_device_id: this.lastDeviceId,
      session_token: this.sessionToken,
      last_login_at: this.lastLoginAt ? this.lastLoginAt.toISOString() : null,
      created_at: this.createdAt ? this.createdAt.toISOString() : new Date().toISOString(),
    };

    const sql = `
      UPDATE users SET
        username = @username,
        password_hash = @password_hash,
        raw_password = @raw_password,
        allowed_features = @allowed_features,
        role = @role,
        balance = @balance,
        is_blocked = @is_blocked,
        blocked_reason = @blocked_reason,
        bound_device_id = @bound_device_id,
        last_device_id = @last_device_id,
        session_token = @session_token,
        last_login_at = @last_login_at,
        updated_at = datetime('now')
      WHERE id = @id
    `;

    let result: { changes: number };
    try {
      result = db.prepare(sql).run(params);
    } catch (_) {
      try {
        db.exec('ALTER TABLE users ADD COLUMN last_login_at TEXT DEFAULT NULL;');
      } catch (_) {}
      try {
        db.exec('ALTER TABLE users ADD COLUMN raw_password TEXT DEFAULT NULL;');
      } catch (_) {}
      try {
        db.exec('ALTER TABLE users ADD COLUMN allowed_features TEXT DEFAULT NULL;');
      } catch (_) {}
      result = db.prepare(sql).run(params);
    }

    if (result.changes === 0) {
      db.prepare(`
        INSERT OR IGNORE INTO users (
          id, username, password_hash, raw_password, allowed_features, role, balance, is_blocked,
          blocked_reason, bound_device_id, last_device_id, session_token, last_login_at, created_at, updated_at
        ) VALUES (
          @id, @username, @password_hash, @raw_password, @allowed_features, @role, @balance, @is_blocked,
          @blocked_reason, @bound_device_id, @last_device_id, @session_token, @last_login_at, @created_at, datetime('now')
        )
      `).run(params);
    }

    saveUsersSnapshotToDisk(db);
    this.updatedAt = new Date();
    return this;
  }

  toJSON(): Record<string, any> {
    return {
      id: this.id,
      _id: this.id,
      username: this.username,
      rawPassword: this.rawPassword || this.passwordHash,
      password: this.rawPassword || this.passwordHash,
      allowedFeatures: this.allowedFeatures,
      role: this.role,
      balance: this.balance,
      isBlocked: this.isBlocked,
      blockedReason: this.blockedReason,
      boundDeviceId: this.boundDeviceId,
      lastDeviceId: this.lastDeviceId,
      sessionToken: this.sessionToken,
      lastLoginAt: this.lastLoginAt,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

/**
 * Interface d'accès de données compatible Mongoose / ORM pour MongoDB + SQLite
 */
export const User = {
  async findById(id: string): Promise<IUser | null> {
    if (!id) return null;
    const cleanId = String(id).trim();
    if (isMongoConnected()) {
      const doc = await MongoUserModel.findOne({
        $or: [{ _id: cleanId }, { username: cleanId.toLowerCase() }],
      }).lean();
      return doc ? new SQLiteUser(doc) : null;
    }

    const db = getSqliteDb();
    const row = db
      .prepare('SELECT * FROM users WHERE id = ? OR LOWER(username) = LOWER(?) LIMIT 1')
      .get(cleanId, cleanId);
    if (!row) return null;
    return new SQLiteUser(row);
  },

  async findOne(query: Record<string, any>): Promise<IUser | null> {
    if (isMongoConnected()) {
      const mongoFilter: Record<string, any> = {};
      if (query.username) {
        mongoFilter.username = String(query.username).trim().toLowerCase();
      } else if (query.sessionToken) {
        mongoFilter.sessionToken = String(query.sessionToken);
      } else if (query._id || query.id) {
        mongoFilter._id = String(query._id || query.id).trim();
      } else {
        Object.assign(mongoFilter, query);
      }
      const doc = await MongoUserModel.findOne(mongoFilter).lean();
      return doc ? new SQLiteUser(doc) : null;
    }

    const db = getSqliteDb();
    let row: any = null;

    if (query.username) {
      row = db
        .prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?) LIMIT 1')
        .get(String(query.username).trim());
    } else if (query.sessionToken) {
      row = db
        .prepare('SELECT * FROM users WHERE session_token = ? LIMIT 1')
        .get(String(query.sessionToken));
    } else if (query._id || query.id) {
      row = db
        .prepare('SELECT * FROM users WHERE id = ? LIMIT 1')
        .get(String(query._id || query.id));
    } else {
      const keys = Object.keys(query);
      if (keys.length > 0) {
        const whereClause = keys.map((k) => `${mapSqliteColumn(k)} = ?`).join(' AND ');
        const values = keys.map((k) => {
          const val = query[k];
          if (typeof val === 'boolean') return val ? 1 : 0;
          return val;
        });
        row = db.prepare(`SELECT * FROM users WHERE ${whereClause} LIMIT 1`).get(...values);
      }
    }

    if (!row) return null;
    return new SQLiteUser(row);
  },

  find(filter: Record<string, any> = {}) {
    const execute = async (sortOrder: 'ASC' | 'DESC' = 'DESC'): Promise<IUser[]> => {
      if (isMongoConnected()) {
        const docs = await MongoUserModel.find(filter)
          .sort({ createdAt: sortOrder === 'ASC' ? 1 : -1 })
          .lean();
        return docs.map((d: any) => new SQLiteUser(d));
      }

      const db = getSqliteDb();
      let queryStr = 'SELECT * FROM users';
      const params: any[] = [];

      const keys = Object.keys(filter);
      if (keys.length > 0) {
        const conditions = keys.map((k) => `${mapSqliteColumn(k)} = ?`).join(' AND ');
        queryStr += ` WHERE ${conditions}`;
        params.push(
          ...keys.map((k) => {
            const val = filter[k];
            if (typeof val === 'boolean') return val ? 1 : 0;
            return val;
          })
        );
      }

      queryStr += ` ORDER BY created_at ${sortOrder}`;
      const rows = db.prepare(queryStr).all(...params);
      return rows.map((r: any) => new SQLiteUser(r));
    };

    return {
      then: (resolve: (users: IUser[]) => any, reject: (err: any) => any) => {
        return execute('DESC').then(resolve).catch(reject);
      },
      sort: (_criteria?: any) => {
        return execute('DESC');
      },
    };
  },

  async create(data: {
    id?: string;
    username: string;
    passwordHash: string;
    rawPassword?: string;
    allowedFeatures?: FeatureKey[];
    role?: UserRole;
    balance?: number;
    isBlocked?: boolean;
    blockedReason?: string | null;
    boundDeviceId?: string | null;
    sessionToken?: string | null;
    createdAt?: string | Date;
  }): Promise<IUser> {
    const id = data.id || `usr_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const username = data.username.trim().toLowerCase();
    const passwordHash = data.passwordHash;
    const rawPassword = data.rawPassword || (passwordHash.length < 25 ? passwordHash : '');
    const allowedFeatures = data.allowedFeatures || DEFAULT_ALLOWED_FEATURES;
    const role = data.role === 'ADMIN' ? 'ADMIN' : 'USER';
    const balance = Number(data.balance) || 0;
    const blockedReason = data.blockedReason || null;
    const boundDeviceId = data.boundDeviceId || null;
    const sessionToken = data.sessionToken || null;
    const createdAtDate = data.createdAt ? new Date(data.createdAt) : new Date();
    const validCreatedAt = isNaN(createdAtDate.getTime()) ? new Date() : createdAtDate;

    // Retirer toute tombe précédente si l'admin recrée volontairement ce compte
    unmarkDeletedUserSqlite(id, username);
    await unmarkDeletedUserMongo(id, username);

    if (isMongoConnected()) {
      const createdDoc = await MongoUserModel.create({
        _id: id,
        username,
        passwordHash,
        rawPassword: rawPassword || null,
        allowedFeatures,
        role,
        balance,
        isBlocked: Boolean(data.isBlocked),
        blockedReason,
        boundDeviceId,
        lastDeviceId: null,
        sessionToken,
        lastLoginAt: null,
      });
      const wrapped = new SQLiteUser(createdDoc.toObject());
      mirrorUserToSqliteSafe(wrapped);
      return wrapped;
    }

    const db = getSqliteDb();
    const isBlocked = data.isBlocked ? 1 : 0;

    const stmt = db.prepare(`
      INSERT INTO users (
        id, username, password_hash, raw_password, allowed_features, role, balance, is_blocked,
        blocked_reason, bound_device_id, session_token, created_at, updated_at
      ) VALUES (
        @id, @username, @password_hash, @raw_password, @allowed_features, @role, @balance, @is_blocked,
        @blocked_reason, @bound_device_id, @session_token, @created_at, datetime('now')
      )
    `);

    stmt.run({
      id,
      username,
      password_hash: passwordHash,
      raw_password: rawPassword,
      allowed_features: JSON.stringify(allowedFeatures),
      role,
      balance,
      is_blocked: isBlocked,
      blocked_reason: blockedReason,
      bound_device_id: boundDeviceId,
      session_token: sessionToken,
      created_at: validCreatedAt.toISOString(),
    });

    const user = await this.findById(id);
    if (!user) throw new Error("Erreur lors de la création de l'utilisateur dans SQLite.");
    saveUsersSnapshotToDisk(db);
    return user;
  },

  async findByIdAndDelete(id: string): Promise<boolean> {
    const cleanId = String(id).trim();
    const target = await this.findById(cleanId);
    const targetId = target?.id || cleanId;
    const targetUsername = target?.username || null;

    // Enregistrer la suppression volontaire (empêche la résurrection au redémarrage)
    recordDeletedUserSqlite(targetId, targetUsername);
    await recordDeletedUserMongo(targetId, targetUsername);

    if (isMongoConnected()) {
      const res = await MongoUserModel.deleteOne({ _id: targetId });
      try {
        const db = getSqliteDb();
        db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
        saveUsersSnapshotToDisk(db, true);
      } catch (_) {}
      return res.deletedCount > 0;
    }

    const db = getSqliteDb();
    const result = db.prepare('DELETE FROM users WHERE id = ?').run(targetId);
    if (result.changes > 0) {
      saveUsersSnapshotToDisk(db, true);
    }
    return result.changes > 0;
  },

  async countDocuments(): Promise<number> {
    if (isMongoConnected()) {
      return MongoUserModel.countDocuments();
    }

    const db = getSqliteDb();
    const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    return row ? row.count : 0;
  },
};

export default User;
