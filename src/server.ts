import http from 'http';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server as SocketIOServer } from 'socket.io';
import { initSocketManager } from './sockets/socketManager';
import { getSqliteDb, closeSqliteDatabase } from './database/sqlite';
import {
  initMongoDatabase,
  isMongoConnected,
  getMongoStatus,
  closeMongoDatabase,
} from './database/mongodb';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';
import betRoutes from './routes/betRoutes';
import footballRoutes from './routes/footballRoutes';
import { footballBackendService } from './services/footballBackendService';
import { getAdminWebHtml } from './views/adminWebPanel';

dotenv.config();

const app = express();
const server = http.createServer(app);

// 1. Configuration des Middlewares globaux
app.use(cors({ origin: '*', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 2. Initialisation de Socket.io avec support CORS
const io = new SocketIOServer(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
  },
});

// 3. Initialisation du Gestionnaire de chambres Socket.io
initSocketManager(io);

// 4. Montage des Routes API REST
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/bets', betRoutes);
app.use('/api/football', footballRoutes);

// 4.1 Route de santé (Health Check pour Render / UptimeRobot / Client)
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
      dbStatus = check && check.alive === 1 ? 'connected (SQLite WAL)' : 'disconnected';
    } catch (err: any) {
      dbStatus = `error: ${err.message}`;
    }
  }

  res.status(200).json({
    status: 'OK',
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
    version: '2.4.0',
    projects: ['bet', 'xbet'],
    database: isMongoConnected() ? 'MongoDB Atlas Persistent' : 'SQLite Unified',
    status: 'running',
    health: '/health',
    adminDashboard: '/admin',
  });
});

// 5. Lancement IMMÉDIAT du Serveur HTTP & WebSockets (Port détecté dès la 1ère milliseconde par Railway)
const PORT = Number(process.env.PORT) || 5000;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`[Server] Serveur démarré avec succès sur le port ${PORT}`);
  console.log(`[Server] Health Check : http://0.0.0.0:${PORT}/health`);
  console.log(`[Server] API Auth     : http://0.0.0.0:${PORT}/api/auth`);
  console.log(`[Server] API Admin    : http://0.0.0.0:${PORT}/api/admin`);

  // 6. Initialisation de la Base de Données (MongoDB Atlas persistant si MONGODB_URI défini, sinon SQLite)
  try {
    getSqliteDb();
    console.log('[Database] Connexion et synchronisation SQLite établies avec succès.');

    void initMongoDatabase().then((mongoOk) => {
      if (mongoOk) {
        console.log('[Database] Persistance Cloud MongoDB Atlas active pour tous les comptes et tickets.');
      }
    });

    // 6b. Pré-chauffage léger non bloquant du catalogue football (API-Football V3 si clé présente, sinon Mode Gratuit Ouvert)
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

  // 7. Auto Keep-Alive toutes les 10 minutes pour éviter la mise en veille de Render Free (et la réinitialisation du disque SQLite)
  const selfUrl = process.env.RENDER_EXTERNAL_URL || 'https://xbet-backend.onrender.com';
  setInterval(() => {
    fetch(`${selfUrl}/health`).catch(() => {});
  }, 10 * 60 * 1000);
});

// Gestion des arrêts gracieux (SIGTERM / SIGINT)
const handleShutdown = () => {
  console.log('[Server] Signal d\'arrêt reçu. Fermeture gracieuse en cours...');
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

// Protection anti-crash globale (évite que le serveur ne tombe sur une erreur asynchrone)
process.on('uncaughtException', (err) => {
  console.error('[Server] Exception non capturée (protégée) :', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('[Server] Promesse rejetée non gérée (protégée) :', reason);
});

export { app, server, io };
