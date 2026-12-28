import http from 'http';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { initSocketManager } from './sockets/socketManager';
import { getSqliteDb, closeSqliteDatabase, getActiveSqliteDriver } from './database/sqlite';
import {
  initMongoDatabase,
  isMongoConfigured,
  isMongoConnected,
  getMongoStatus,
  waitForMongoInitialConnect,
  closeMongoDatabase,
} from './database/mongodb';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';
import betRoutes from './routes/betRoutes';
import footballRoutes from './routes/footballRoutes';
import sharedCouponRoutes from './routes/sharedCouponRoutes';
import { footballBackendService } from './services/footballBackendService';
import { getAdminWebHtml } from './views/adminWebPanel';

dotenv.config();

const app = express();
const server = http.createServer(app);

// 1. Configuration des Middlewares globaux
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// 2. Initialisation de Socket.io avec support CORS
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// 3. Initialisation du Gestionnaire de chambres Socket.io
initSocketManager(io);

// 3b. Middleware de synchronisation cold-start MongoDB :
// Si MONGODB_URI est configuré et en cours de connexion initiale, attendre jusqu'à 6s
// avant d'exécuter une route /api afin d'éviter toute lecture prématurée dans SQLite.
const ensurePersistentDbReady = async (
  _req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  if (isMongoConfigured() && !isMongoConnected()) {
    await waitForMongoInitialConnect(6000);
  }
  next();
};

// 4. Montage des Routes API REST
app.use('/api/auth', ensurePersistentDbReady, authRoutes);
app.use('/api/admin', ensurePersistentDbReady, adminRoutes);
app.use('/api/bets', ensurePersistentDbReady, betRoutes);
app.use('/api/football', footballRoutes);
app.use('/api/coupons', ensurePersistentDbReady, sharedCouponRoutes);

// 4.1 Route de santé (Health Check immédiat pour Render / UptimeRobot / Client)
app.get('/health', (_req, res) => {
  const mongo = getMongoStatus();
  let dbStatus = 'disconnected';
  let engine = 'SQLite (better-sqlite3)';

  if (mongo.connected) {
    dbStatus = 'connected (MongoDB Atlas Persistent)';
    engine = 'MongoDB Atlas (Mongoose)';
  } else {
    try {
      const db = getSqliteDb();
      const check = db.prepare('SELECT 1 as alive').get() as { alive: number };
      engine = `SQLite (${getActiveSqliteDriver()})`;
      dbStatus = check && check.alive === 1 ? 'connected (SQLite WAL)' : 'disconnected';
    } catch (err: any) {
      dbStatus = `error: ${err.message}`;
    }
  }

  res.status(200).json({
    status: 'OK',
    version: '2.5.0',
    database: dbStatus,
    engine,
    persistent: mongo.connected,
    mongodb: mongo,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// 4.2 Interface Web Admin Centrale Unifiée (contrôle de bet & xbet)
app.get('/admin', (_req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(getAdminWebHtml());
});

app.get('/', (_req, res) => {
  res.status(200).json({
    name: 'Bookmaker Studio API & WebSocket Server (Unified bet & xbet)',
    version: '2.5.0',
    projects: ['bet', 'xbet'],
    database: isMongoConnected() ? 'MongoDB Atlas Persistent' : 'SQLite Unified',
    persistent: isMongoConnected(),
    status: 'running',
    health: '/health',
    adminDashboard: '/admin',
  });
});

// 4.3 Fallback JSON propre pour les routes /api inconnues
app.use('/api', (req, res) => {
  res.status(404).json({
    success: false,
    error: `Route API introuvable : ${req.method} ${req.originalUrl}`,
  });
});

// 4.4 Gestionnaire d'erreurs global Express 5 (JSON malformé, erreurs async non capturées)
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  const statusCode =
    Number(err?.status || err?.statusCode) >= 400 && Number(err?.status || err?.statusCode) < 600
      ? Number(err.status || err.statusCode)
      : 500;
  console.error('[Server] Erreur HTTP capturée :', err?.message || err);
  res.status(statusCode).json({
    success: false,
    error:
      statusCode === 400
        ? 'Requête JSON invalide.'
        : err?.message || 'Erreur interne du serveur.',
  });
});

// 5. Lancement IMMÉDIAT du Serveur HTTP & WebSockets (Port détecté dès la 1ère milliseconde par Render/Railway)
const PORT = Number(process.env.PORT) || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] Serveur démarré avec succès sur le port ${PORT} (v2.5.0)`);
  console.log(`[Server] Health Check : http://0.0.0.0:${PORT}/health`);
  console.log(`[Server] API Auth     : http://0.0.0.0:${PORT}/api/auth`);
  console.log(`[Server] API Admin    : http://0.0.0.0:${PORT}/api/admin`);

  // 6. Initialisation de la Base de Données (SQLite + MongoDB Atlas persistant si MONGODB_URI défini)
  try {
    getSqliteDb();
    console.log('[Database] Connexion et synchronisation SQLite établies avec succès.');

    void initMongoDatabase().then((mongoOk) => {
      if (mongoOk) {
        console.log('[Database] Persistance Cloud MongoDB Atlas active pour tous les comptes et tickets.');
      }
    });

    // 6b. Pré-chauffage léger non bloquant du catalogue football
    footballBackendService
      .syncAllLeagues(false)
      .then((res) => {
        if (res.synced) {
          console.log(`[Football] Catalogue synchronisé : ${res.totalLeagues} championnats en cache SQLite.`);
        }
      })
      .catch((err: any) => {
        console.warn('[Football] Pré-chauffage catalogue reporté :', err?.message || err);
      });
  } catch (err: any) {
    console.error('[Database] Erreur critique lors de l’initialisation de SQLite :', err.message);
  }

  // 7. Auto Keep-Alive toutes les 10 minutes pour limiter la mise en veille de Render Free
  const selfUrl = process.env.RENDER_EXTERNAL_URL || 'https://xbet-backend.onrender.com';
  const keepAliveTimer = setInterval(() => {
    fetch(`${selfUrl}/health`).catch(() => {});
  }, 10 * 60 * 1000);
  keepAliveTimer.unref?.();
});

// Gestion des arrêts gracieux (SIGTERM / SIGINT)
const handleShutdown = () => {
  console.log("[Server] Signal d'arrêt reçu. Fermeture gracieuse en cours...");
  const forceKillTimer = setTimeout(() => {
    console.warn('[Server] Délai de grâce dépassé. Arrêt forcé.');
    closeSqliteDatabase();
    void closeMongoDatabase().finally(() => process.exit(0));
  }, 4000);
  forceKillTimer.unref();

  server.close(() => {
    console.log('[Server] Serveur HTTP fermé.');
    closeSqliteDatabase();
    void closeMongoDatabase().finally(() => process.exit(0));
  });
};

process.on('SIGTERM', handleShutdown);
process.on('SIGINT', handleShutdown);

// Protection anti-crash globale
process.on('uncaughtException', (err) => {
  console.error('[Server] Exception non capturée (protégée) :', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server] Promesse rejetée non gérée (protégée) :', reason);
});

export { app, server, io };
