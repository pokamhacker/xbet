/**
 * Script de vérification réelle & synchronisation complète du catalogue football MY APP
 * Fonctionne automatiquement dans les 2 modes :
 *   - Si API_FOOTBALL_KEY valide est définie dans .env -> API-Football V3 (v3.football.api-sports.io)
 *   - Sans abonnement / sans clé API-Football          -> Mode Gratuit Ouvert (ESPN Public API + TheSportsDB 123 + Catalogue local vérifié)
 *
 * Usage :
 *   npm run football:sync
 *   npm run football:verify
 */

import dotenv from 'dotenv';
dotenv.config();

import { footballBackendService } from '../src/services/footballBackendService';
import { getSqliteDb, closeSqliteDatabase } from '../src/database/sqlite';

function parseArg(flag: string): string | undefined {
  const prefix = `--${flag}=`;
  const found = process.argv.find((a) => a.startsWith(prefix));
  return found ? found.slice(prefix.length) : undefined;
}

async function main() {
  const isSyncMode = process.argv.includes('--sync');
  const hasApiFootballKey = footballBackendService.hasApiKey();
  const maxRequests = Number(
    parseArg('max-requests') || (hasApiFootballKey ? (isSyncMode ? '45' : '15') : '1000')
  );
  const reserveQuota = Number(parseArg('reserve') || (hasApiFootballKey ? '10' : '0'));
  const countriesArg = parseArg('countries');
  const countries = countriesArg
    ? countriesArg.split(',').map((s) => s.trim()).filter(Boolean)
    : undefined;

  console.log('======================================================================');
  console.log('  MY APP — SYNCHRONISATION & VÉRIFICATION RÉELLE DU CATALOGUE FOOTBALL');
  console.log('======================================================================\n');

  getSqliteDb();
  const startRequests = footballBackendService.getSessionRequestsUsed();

  // 1. Statut du fournisseur actif
  const status = await footballBackendService.getAccountStatus(true);
  console.log(`1️⃣  Mode actif   : ${status.provider}`);
  console.log(`   Abonnement   : ${status.subscription.plan}`);
  if (hasApiFootballKey) {
    console.log(`   Quota jour   : ${status.requests.current} / ${status.requests.limit_day}`);
  } else {
    console.log('   Coût / Clé   : 0 € — Aucun abonnement ni clé API requis');
  }

  // 2. Saisons & Pays & Catalogue complet des championnats
  console.log('\n2️⃣  Synchronisation des saisons et du catalogue complet des championnats...');
  const seasons = await footballBackendService.getAvailableSeasons(false);
  const leagueSync = await footballBackendService.syncAllLeagues(isSyncMode);
  const allCountries = await footballBackendService.getCountries(false);
  console.log(`   - Saisons      : ${seasons.length} (${seasons[seasons.length - 1] ?? '?'} -> ${seasons[0] ?? '?'})`);
  console.log(`   - Championnats : ${leagueSync.totalLeagues} en SQLite`);
  console.log(`   - Pays         : ${allCountries.length}`);

  // 3. Synchronisation complète des équipes par championnat
  console.log(`\n3️⃣  Synchronisation des équipes (budget max=${maxRequests} requêtes)...`);
  const progress = await footballBackendService.runProgressiveSync({
    maxRequests,
    reserveDailyQuota: reserveQuota,
    countries: countries ?? (hasApiFootballKey && !isSyncMode ? ['England', 'Spain', 'France', 'Cameroon'] : undefined),
  });
  console.log(
    `   - Phase: ${progress.phase} | Traités: ${progress.leaguesProcessed}/${progress.totalLeagues} | Avec équipes: ${progress.leaguesSynced} | Vides côté source: ${progress.leaguesEmpty} | Erreurs: ${progress.leaguesFailed}`
  );

  // 4. Export du snapshot compact pour l'app mobile/web (fonctionne immédiatement même hors ligne!)
  console.log('\n4️⃣  Export du snapshot compact client (src/data/freeFootballCatalogSnapshot.json)...');
  const snap = footballBackendService.exportClientSnapshot();
  console.log(
    `   - Snapshot généré : ${snap.leaguesCount} ligues, ${snap.teamsCount} équipes uniques (${(snap.sizeBytes / 1024).toFixed(1)} Ko)`
  );

  // 5. Vérification organisation Pays -> Championnats
  console.log('\n5️⃣  Vérification organisation Pays -> Championnats :');
  for (const sampleCountry of ['England', 'Spain', 'France', 'Germany', 'Italy', 'Cameroon', 'Morocco', 'Brazil', 'USA', 'Japan', 'Australia']) {
    const grouped = await footballBackendService.getLeaguesGroupedByCountry({ country: sampleCountry });
    const g = grouped[0];
    if (g) {
      const top = g.leagues
        .slice(0, 6)
        .map((l) => `${l.league.name} (${l.meta?.teamsCount || 0} éq.)`)
        .join(', ');
      console.log(`   - ${g.countryFr.padEnd(13)} : ${String(g.leagueCount).padStart(2)} comp. | ${top}`);
    } else {
      console.log(`   - ${sampleCountry.padEnd(13)} : 0 compétition`);
    }
  }

  // 6. Vérification des matchs live / à venir réels
  console.log('\n6️⃣  Vérification flux matchs en direct & à venir...');
  const liveFixtures = await footballBackendService.getLiveFixtures();
  const upcomingFixtures = await footballBackendService.getUpcomingFixtures({ next: 25 });
  console.log(`   - Matchs en direct : ${liveFixtures.length}`);
  console.log(`   - Matchs à venir   : ${upcomingFixtures.length}`);

  // 7. Vérification intégrité SQLite & doublons
  const db = getSqliteDb();
  const duplicateTeamIds = db
    .prepare('SELECT id, COUNT(*) as c FROM fb_teams GROUP BY id HAVING c > 1')
    .all();
  const duplicateLinks = db
    .prepare('SELECT league_id, season, team_id, COUNT(*) as c FROM fb_league_teams GROUP BY league_id, season, team_id HAVING c > 1')
    .all();
  const bySource = db
    .prepare('SELECT source, COUNT(*) as count FROM fb_leagues GROUP BY source ORDER BY count DESC')
    .all() as Array<{ source: string; count: number }>;

  const stats = footballBackendService.getCatalogStats();
  const totalRequestsUsed = footballBackendService.getSessionRequestsUsed() - startRequests;

  console.log('\n======================================================================');
  console.log('  RAPPORT FINAL DE VÉRIFICATION RÉELLE');
  console.log('======================================================================');
  console.log(`1. Nombre total de championnats récupérés : ${stats.totalLeagues}`);
  console.log(`2. Nombre de pays couverts                : ${stats.totalCountries}`);
  console.log(`3. Nombre total d'équipes récupérées      : ${stats.totalTeams} (${stats.clubTeams} clubs, ${stats.nationalTeams} sélections)`);
  console.log(`   Liaisons championnat/saison/équipe     : ${stats.totalLeagueTeamLinks}`);
  console.log(`4. Logos de championnats disponibles      : ${stats.leaguesWithLogo} / ${stats.totalLeagues}`);
  console.log(`5. Logos d'équipes disponibles            : ${stats.teamsWithLogo} / ${stats.totalTeams}`);
  console.log(`   Drapeaux de pays disponibles           : ${stats.countriesWithFlag} / ${stats.totalCountries}`);
  console.log(`   Compétitions féminines                 : ${stats.womenLeagues}`);
  console.log(`   Coupes                                 : ${stats.cupCompetitions}`);
  console.log(`   Championnats avec équipes synchronisées: ${stats.syncedLeagues} / ${stats.totalLeagues}`);
  console.log(`   Doublons équipes / liaisons            : ${duplicateTeamIds.length} / ${duplicateLinks.length}`);
  console.log(`6. Championnats vides / sans liste source : ${stats.incompleteLeagues.length}`);
  if (stats.incompleteLeagues.length > 0) {
    for (const inc of stats.incompleteLeagues.slice(0, 20) as any[]) {
      console.log(`   - #${inc.id} ${inc.name} (${inc.country_name}, saison ${inc.season}) : ${inc.last_error || '0 équipe'}`);
    }
    if (stats.incompleteLeagues.length > 20) {
      console.log(`   ... et ${stats.incompleteLeagues.length - 20} autres tournois/barrages sans liste d'équipes publiée.`);
    }
  }
  console.log(`7. Requêtes HTTP utilisées pendant sync   : ${totalRequestsUsed}`);
  console.log('\nRépartition par source :');
  for (const s of bySource) {
    console.log(`   - ${String(s.source).padEnd(18)} : ${s.count}`);
  }
  console.log('\nRépartition par continent :');
  for (const row of stats.byContinent) {
    console.log(`   - ${row.continent.padEnd(18)} : ${row.count}`);
  }

  closeSqliteDatabase();
}

main().catch((err) => {
  console.error('❌ Erreur lors de la synchronisation :', err);
  closeSqliteDatabase();
  process.exit(1);
});
