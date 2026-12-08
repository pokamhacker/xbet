import { Router } from 'express';
import {
  getFootballStatus,
  getSeasons,
  getCountries,
  getLeagues,
  getLeagueDetails,
  getTeams,
  getTeamDetails,
  getSyncStatus,
  triggerSync,
  lookupLogos,
  getLiveFixtures,
  getUpcomingFixtures,
  getOdds,
} from '../controllers/footballController';

const router = Router();

// Statut du compte, quotas API-Sports et statistiques du cache SQLite
router.get('/status', getFootballStatus);

// Saisons disponibles (GET /leagues/seasons)
router.get('/seasons', getSeasons);

// Pays couverts + drapeaux officiels (GET /countries)
router.get('/countries', getCountries);

// Championnats et coupes (GET /leagues, supporte tous les filtres + grouped=country)
router.get('/leagues', getLeagues);

// Détails complets d'un championnat (saisons + équipes)
router.get('/leagues/:leagueId', getLeagueDetails);

// Équipes d'un championnat/saison ou recherche globale (pagination complète)
router.get('/teams', getTeams);

// Détails d'une équipe + toutes ses compétitions & saisons associées
router.get('/teams/:teamId', getTeamDetails);

// Synchronisation progressive & suivi de progression
router.get('/sync/status', getSyncStatus);
router.post('/sync', triggerSync);

// Résolution batch de logos officiels depuis le catalogue SQLite
router.get('/logos/lookup', lookupLogos);

// Matchs en direct
router.get('/fixtures/live', getLiveFixtures);

// Matchs à venir programmés
router.get('/fixtures/upcoming', getUpcomingFixtures);

// Cotes pour un match
router.get('/odds/:fixtureId', getOdds);

export default router;
