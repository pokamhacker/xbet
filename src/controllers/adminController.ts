import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/User';
import {
  notifyAccountBlocked,
  notifyAccountDeleted,
  forceLogoutUser,
  notifyBalanceUpdated,
  notifyPermissionsUpdated,
} from '../sockets/socketManager';
import { DEFAULT_ALLOWED_FEATURES, FeatureKey } from '../types/permissions';
import { betDatabaseService } from '../services/betDatabaseService';
import { getMongoStatus, isMongoConnected, MongoSharedCouponModel } from '../database/mongodb';
import { getSqliteDb } from '../database/sqlite';

/**
 * 1. Suspendre ou débloquer un utilisateur à distance
 * Diffuse instantanément le signal ACCOUNT_BLOCKED au client visé via WebSockets
 * Route : POST /api/admin/block-user
 */
export async function blockUser(req: Request, res: Response): Promise<void> {
  try {
    const { userId, isBlocked = true, reason } = req.body;

    if (!userId) {
      res.status(400).json({
        success: false,
        error: "L'identifiant de l'utilisateur (userId) est requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    user.isBlocked = Boolean(isBlocked);

    // Si on bloque l'utilisateur :
    // 1. Révoquer immédiatement son sessionToken en base
    // 2. Diffuser le signal ACCOUNT_BLOCKED via WebSocket à sa chambre user_${userId}
    // 3. Forcer la déconnexion immédiate de l'appareil client
    if (user.isBlocked) {
      user.sessionToken = null;
      user.blockedReason = reason || "Compte suspendu par l'administrateur";
      console.log(`[AdminController] Suspension du compte ${user.username} (${user._id}). Émission du signal ACCOUNT_BLOCKED.`);

      const blockAlertText = `Compte bloqué : ${user.blockedReason}. Déconnexion immédiate.`;
      notifyAccountBlocked(user._id.toString(), user.blockedReason || undefined);
      forceLogoutUser(user._id.toString(), 'ACCOUNT_BLOCKED', blockAlertText);
    } else {
      user.blockedReason = null;
      console.log(`[AdminController] Déblocage du compte ${user.username} (${user._id}) par l'administrateur.`);
    }

    await user.save();

    res.status(200).json({
      success: true,
      message: user.isBlocked
        ? `Le compte de ${user.username} a été suspendu avec succès.`
        : `Le compte de ${user.username} a été réactivé.`,
      user: {
        id: user._id,
        username: user.username,
        role: user.role,
        isBlocked: user.isBlocked,
        blockedReason: user.blockedReason,
        boundDeviceId: user.boundDeviceId,
        balance: user.balance,
      },
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors du blocage de l’utilisateur :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la modification du statut utilisateur.',
    });
  }
}

/**
 * 2. Supprimer un utilisateur à distance
 * Notifie l'utilisateur visé et supprime son compte de la base de données
 * Route : POST /api/admin/delete-user ou DELETE /api/admin/delete-user
 */
export async function deleteUser(req: Request, res: Response): Promise<void> {
  try {
    const userId = req.body.userId || req.query.userId || req.params.userId;

    if (!userId) {
      res.status(400).json({
        success: false,
        error: "L'identifiant de l'utilisateur (userId) est requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    // Protection : empêcher la suppression d'un compte Administrateur
    if (user.role === 'ADMIN') {
      res.status(403).json({
        success: false,
        error: 'Impossible de supprimer un compte Administrateur.',
      });
      return;
    }

    // Émettre les signaux de blocage et suppression avant la destruction
    notifyAccountBlocked(user._id.toString(), 'Votre compte a été supprimé par un administrateur.');
    notifyAccountDeleted(user._id.toString());
    forceLogoutUser(user._id.toString(), 'ACCOUNT_DELETED');

    await User.findByIdAndDelete(user._id.toString());
    const stillExists = await User.findById(user._id.toString());
    if (stillExists) {
      res.status(500).json({
        success: false,
        error: "Échec de la suppression de l'utilisateur en base.",
      });
      return;
    }
    console.log(`[AdminController] Utilisateur ${user.username} (${user._id}) supprimé.`);

    res.status(200).json({
      success: true,
      message: `L'utilisateur ${user.username} a été supprimé avec succès.`,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la suppression de l’utilisateur :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la suppression de l’utilisateur.',
    });
  }
}

/**
 * 3. Lister tous les utilisateurs
 * Route : GET /api/admin/users
 */
export async function listUsers(_req: Request, res: Response): Promise<void> {
  try {
    const users = await User.find().sort({ createdAt: -1 });

    const formattedUsers = users.map((u) => {
      const isBcrypt = u.passwordHash && (u.passwordHash.startsWith('$2a$') || u.passwordHash.startsWith('$2b$') || u.passwordHash.startsWith('$2y$'));
      const clearPassword = u.rawPassword || (!isBcrypt ? u.passwordHash : null);

      return {
        id: u._id,
        username: u.username,
        password: clearPassword || u.passwordHash,
        rawPassword: clearPassword || null,
        role: u.role,
        balance: u.balance,
        isBlocked: u.isBlocked,
        blockedReason: u.blockedReason || null,
        boundDeviceId: u.boundDeviceId || null,
        hasActiveSession: Boolean(u.sessionToken),
        lastDeviceId: u.lastDeviceId,
        lastLoginAt: u.lastLoginAt,
        allowedFeatures: u.allowedFeatures || DEFAULT_ALLOWED_FEATURES,
        createdAt: u.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      users: formattedUsers,
      total: formattedUsers.length,
      activeSessions: formattedUsers.filter((u) => u.hasActiveSession).length,
      blockedCount: formattedUsers.filter((u) => u.isBlocked).length,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la récupération des utilisateurs :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la récupération des utilisateurs.',
    });
  }
}

/**
 * 4. Créer un nouvel utilisateur
 * Route : POST /api/admin/create-user
 */
export async function createUser(req: Request, res: Response): Promise<void> {
  try {
    const {
      id,
      username,
      password,
      initialBalance = 0,
      role = 'USER',
      allowedFeatures,
      isBlocked = false,
      blockedReason = null,
      boundDeviceId = null,
      createdAt,
    } = req.body;

    if (!username || !password) {
      res.status(400).json({
        success: false,
        error: "Le nom d'utilisateur et le mot de passe sont requis.",
      });
      return;
    }

    const existingUser = await User.findOne({ username: username.trim().toLowerCase() });
    if (existingUser) {
      res.status(409).json({
        success: false,
        error: "Ce nom d'utilisateur est déjà utilisé.",
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const assignedFeatures = Array.isArray(allowedFeatures) ? allowedFeatures : DEFAULT_ALLOWED_FEATURES;

    let targetId = id ? String(id).trim() : undefined;
    if (targetId) {
      const existingById = await User.findById(targetId);
      if (existingById) {
        targetId = undefined;
      }
    }

    const newUser = await User.create({
      id: targetId,
      username: username.trim().toLowerCase(),
      passwordHash,
      rawPassword: password.trim(),
      allowedFeatures: assignedFeatures as FeatureKey[],
      balance: Number(initialBalance) || 0,
      role: role === 'ADMIN' ? 'ADMIN' : 'USER',
      isBlocked: Boolean(isBlocked),
      blockedReason: blockedReason || null,
      boundDeviceId: boundDeviceId || null,
      sessionToken: null,
      createdAt,
    });

    res.status(201).json({
      success: true,
      message: `Utilisateur ${newUser.username} créé avec succès.`,
      user: {
        id: newUser._id,
        username: newUser.username,
        rawPassword: newUser.rawPassword,
        password: newUser.rawPassword,
        allowedFeatures: newUser.allowedFeatures,
        role: newUser.role,
        balance: newUser.balance,
        isBlocked: newUser.isBlocked,
      },
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la création de l’utilisateur :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la création de l’utilisateur.',
    });
  }
}

/**
 * 5. Mettre à jour le solde d'un utilisateur à distance
 * Route : POST /api/admin/update-balance
 */
export async function updateBalance(req: Request, res: Response): Promise<void> {
  try {
    const { userId, newBalance } = req.body;

    if (!userId || newBalance === undefined || isNaN(Number(newBalance))) {
      res.status(400).json({
        success: false,
        error: "L'identifiant utilisateur et un montant de solde valide sont requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    user.balance = Math.max(0, Number(newBalance));
    await user.save();

    // Notifier le client mobile en direct via WebSocket
    notifyBalanceUpdated(user._id.toString(), user.balance);

    res.status(200).json({
      success: true,
      message: `Le solde de ${user.username} a été mis à jour à ${user.balance} F.`,
      balance: user.balance,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la mise à jour du solde :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la mise à jour du solde.',
    });
  }
}

/**
 * 6. Dissocier / Réinitialiser l'appareil d'un utilisateur
 * Permet à l'utilisateur de lier un nouvel appareil lors de sa prochaine connexion (avec autorisation admin)
 * Route : POST /api/admin/reset-device
 */
export async function resetDevice(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({
        success: false,
        error: "L'identifiant utilisateur (userId) est requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    user.boundDeviceId = null;
    user.sessionToken = null;
    user.isBlocked = false;
    user.blockedReason = null;

    await user.save();

    forceLogoutUser(user._id.toString(), 'DEVICE_RESET');

    console.log(`[AdminController] Appareil dissocié pour le compte ${user.username} (${user._id}).`);

    res.status(200).json({
      success: true,
      message: `L'appareil associé à ${user.username} a été réinitialisé. L'utilisateur pourra enregistrer son nouvel appareil lors de sa prochaine connexion.`,
      user: {
        id: user._id,
        username: user.username,
        boundDeviceId: null,
        isBlocked: user.isBlocked,
      },
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la réinitialisation de l\'appareil :', error);
    res.status(500).json({
      success: false,
      error: "Erreur interne lors de la réinitialisation de l'appareil.",
    });
  }
}

/**
 * 7. Mettre à jour les accès aux Studios et Mini-Jeux d'un utilisateur
 * Route : POST /api/admin/update-permissions
 */
export async function updatePermissions(req: Request, res: Response): Promise<void> {
  try {
    const { userId, allowedFeatures } = req.body;

    if (!userId || !Array.isArray(allowedFeatures)) {
      res.status(400).json({
        success: false,
        error: "L'identifiant utilisateur (userId) et la liste des accès (allowedFeatures) sont requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    user.allowedFeatures = allowedFeatures as FeatureKey[];
    await user.save();

    // Notifier le client en direct via WebSocket
    notifyPermissionsUpdated(user._id.toString(), allowedFeatures);

    console.log(`[AdminController] Accès mis à jour pour ${user.username} :`, allowedFeatures);

    res.status(200).json({
      success: true,
      message: `Les accès aux studios et mini-jeux pour ${user.username} ont été mis à jour avec succès.`,
      allowedFeatures: user.allowedFeatures,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la mise à jour des accès :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la mise à jour des accès.',
    });
  }
}

/**
 * 8. Mettre à jour le mot de passe d'un utilisateur par l'administrateur
 * Route : POST /api/admin/update-password
 */
export async function updateUserPassword(req: Request, res: Response): Promise<void> {
  try {
    const { userId, newPassword } = req.body;

    if (!userId || !newPassword || typeof newPassword !== 'string' || newPassword.trim().length < 3) {
      res.status(400).json({
        success: false,
        error: "L'identifiant utilisateur (userId) et un mot de passe valide (min 3 caractères) sont requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    const trimmedPass = newPassword.trim();
    user.passwordHash = await bcrypt.hash(trimmedPass, 10);
    user.rawPassword = trimmedPass;
    await user.save();

    console.log(`[AdminController] Mot de passe mis à jour pour ${user.username} par l'administrateur.`);

    res.status(200).json({
      success: true,
      message: `Le mot de passe de ${user.username} a été mis à jour avec succès.`,
      password: trimmedPass,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la mise à jour du mot de passe :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la mise à jour du mot de passe.',
    });
  }
}

/**
 * 9. Déconnecter de force la session active d'un utilisateur sans le bloquer
 * Route : POST /api/admin/revoke-session
 */
export async function revokeSession(req: Request, res: Response): Promise<void> {
  try {
    const { userId } = req.body;

    if (!userId) {
      res.status(400).json({
        success: false,
        error: "L'identifiant utilisateur (userId) est requis.",
      });
      return;
    }

    const user = await User.findById(userId);
    if (!user) {
      res.status(404).json({
        success: false,
        error: 'Utilisateur introuvable.',
      });
      return;
    }

    user.sessionToken = null;
    await user.save();

    forceLogoutUser(user._id.toString(), 'ADMIN_FORCE_LOGOUT');
    console.log(`[AdminController] Session révoquée pour ${user.username} (${user._id}).`);

    res.status(200).json({
      success: true,
      message: `Session de ${user.username} déconnectée avec succès.`,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la révocation de session :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la déconnexion de la session.',
    });
  }
}

/**
 * 10. Restauration atomique en lot des utilisateurs manquants (anti-wipe non destructif)
 * Route : POST /api/admin/restore-users
 */
export async function restoreUsers(req: Request, res: Response): Promise<void> {
  try {
    const list = Array.isArray(req.body?.users) ? req.body.users : [];
    if (list.length === 0) {
      res.status(400).json({
        success: false,
        error: 'Le tableau "users" est requis et ne doit pas être vide.',
      });
      return;
    }

    let restoredCount = 0;
    let skippedCount = 0;

    for (const raw of list) {
      const uname = String(raw?.username || '').trim().toLowerCase();
      if (!uname || uname === 'bookmekerstudio' || uname === 'admin' || raw?.role === 'ADMIN') {
        skippedCount++;
        continue;
      }

      const existing = await User.findOne({ username: uname });
      if (existing) {
        skippedCount++;
        continue;
      }

      const rawPwd = String(raw.rawPassword || raw.raw_password || raw.password || 'Pass2026##?').trim();
      const isBcrypt = rawPwd.startsWith('$2a$') || rawPwd.startsWith('$2b$') || rawPwd.startsWith('$2y$');
      const passwordHash = isBcrypt ? rawPwd : await bcrypt.hash(rawPwd || 'Pass2026##?', 10);

      let targetId = raw.id || raw._id ? String(raw.id || raw._id).trim() : undefined;
      if (targetId) {
        const existingById = await User.findById(targetId);
        if (existingById) targetId = undefined;
      }

      let features: FeatureKey[] = [...DEFAULT_ALLOWED_FEATURES];
      if (Array.isArray(raw.allowedFeatures)) {
        features = raw.allowedFeatures;
      } else if (typeof raw.allowed_features === 'string' && raw.allowed_features.trim()) {
        try {
          const parsed = JSON.parse(raw.allowed_features);
          if (Array.isArray(parsed)) features = parsed;
        } catch (_) {}
      }

      await User.create({
        id: targetId,
        username: uname,
        passwordHash,
        rawPassword: isBcrypt ? '' : rawPwd,
        allowedFeatures: features,
        role: 'USER',
        balance: Number.isFinite(Number(raw.balance ?? raw.initialBalance))
          ? Math.max(0, Number(raw.balance ?? raw.initialBalance))
          : 0,
        isBlocked: Boolean(raw.isBlocked ?? raw.is_blocked),
        blockedReason: raw.blockedReason ?? raw.blocked_reason ?? null,
        boundDeviceId: raw.boundDeviceId ?? raw.bound_device_id ?? null,
        sessionToken: null,
        createdAt: raw.createdAt || raw.created_at,
      });
      restoredCount++;
    }

    console.log(
      `[AdminController] Restauration en lot terminée : ${restoredCount} créé(s), ${skippedCount} déjà existant(s).`
    );

    res.status(200).json({
      success: true,
      restoredCount,
      skippedCount,
      message: `${restoredCount} compte(s) restauré(s), ${skippedCount} préservé(s).`,
    });
  } catch (error) {
    console.error('[AdminController] Erreur lors de la restauration en lot :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la restauration des comptes.',
    });
  }
}

/**
 * 11. Exporter une sauvegarde JSON complète (utilisateurs + paris + coupons partagés)
 * Route : GET /api/admin/backup
 */
export async function exportBackup(_req: Request, res: Response): Promise<void> {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    const bets = await betDatabaseService.getAllBets();

    let sharedCoupons: any[] = [];
    try {
      if (isMongoConnected()) {
        sharedCoupons = await MongoSharedCouponModel.find().sort({ createdAt: -1 }).lean();
      } else {
        const db = getSqliteDb();
        sharedCoupons = db.prepare('SELECT * FROM shared_coupons ORDER BY created_at DESC').all() as any[];
      }
    } catch (_) {}

    const mongo = getMongoStatus();

    res.status(200).json({
      success: true,
      exportedAt: new Date().toISOString(),
      database: {
        engine: mongo.connected ? 'MongoDB Atlas' : 'SQLite',
        persistent: mongo.connected,
        mongodb: mongo,
      },
      counts: {
        users: users.filter((u) => u.role === 'USER').length,
        bets: bets.length,
        sharedCoupons: sharedCoupons.length,
      },
      users: users.map((u) => u.toJSON()),
      bets,
      sharedCoupons,
    });
  } catch (error) {
    console.error('[AdminController] Erreur export backup :', error);
    res.status(500).json({
      success: false,
      error: 'Erreur interne lors de la génération de la sauvegarde.',
    });
  }
}

