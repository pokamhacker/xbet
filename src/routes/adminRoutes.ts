import { Router } from 'express';
import {
  blockUser,
  deleteUser,
  listUsers,
  createUser,
  updateBalance,
  resetDevice,
  revokeSession,
  updatePermissions,
  updateUserPassword,
  restoreUsers,
  exportBackup,
} from '../controllers/adminController';
import { authMiddleware, requireAdmin } from '../middleware/authMiddleware';

const router = Router();

// Toutes les routes admin nécessitent une session active et le rôle ADMIN
router.use(authMiddleware);
router.use(requireAdmin);

// Endpoints d'administration à distance
router.get('/users', listUsers);
router.get('/backup', exportBackup);
router.post('/create-user', createUser);
router.post('/restore-users', restoreUsers);
router.post('/block-user', blockUser);
router.post('/delete-user', deleteUser);
router.delete('/delete-user', deleteUser);
router.post('/update-balance', updateBalance);
router.post('/reset-device', resetDevice);
router.post('/revoke-session', revokeSession);
router.post('/update-permissions', updatePermissions);
router.post('/update-password', updateUserPassword);

export default router;
