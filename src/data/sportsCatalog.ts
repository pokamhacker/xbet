/**
 * Catalogue Centralisé des Équipes, Compétitions et Modes Fictifs / Cyber
 * Source de vérité pour les logos haute résolution (API-Sports CDN et générateurs SVG UI-Avatars)
 */

import { EXTENDED_LEAGUES_DATA } from '../constants/sportsData';
import { AFRICAN_COUNTRIES, findAfricanCountry } from './africanCountries';
import {
  findNationalTeam,
  makeNationalFlagUrl,
  resolveNationalTeamFlag,
} from './nationalTeams';
import {
  FIFA_LEAGUES_LIST,
  getFifaLeagueLogo,
  getFifaLeagueCountry,
  getFifaLeagueContinent,
  FIFA_DEFAULT_TEAMS,
} from '../constants/fifaLeagues';
import { PRELOADED_FOOTBALL_CATALOG_COMPETITIONS } from './customFootballCatalog';

export interface Team {
  id: string;
  name: string;
  shortName?: string;
  logo: string;
  country?: string;
  leagueId: string;
}

export interface Competition {
  id: string;
  name: string;
  category: 'major' | 'lower' | 'youth' | 'exotic' | 'national' | 'cybersport' | 'fifa';
  sport: string;
  country?: string;
  continent?: 'Europe' | 'Afrique' | 'Amerique' | 'Asie' | 'International';
  logo: string;
  teams: Team[];
  matchesCount?: number;
  isNew?: boolean;
}

// Helper pour générer des blasons d'équipes réalistes et stylisés via UI-Avatars avec contraste garanti
const makeAvatarLogo = (name: string, bg: string = '1E3AEB', fg: string = 'FFFFFF') =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=${bg}&color=${fg}&size=128&bold=true&rounded=true`;

const BASE_SPORTS_CATALOG: Competition[] = [
  // ==========================================
  // 1. LIGUES MAJEURES (Top European Leagues)
  // ==========================================
  {
    id: 'uefa-champions-league',
    name: "Ligue des champions de l'UEFA",
    category: 'major',
    sport: 'Football',
    country: 'Europe',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/2.png',
    teams: [
      { id: 'team-aek-athens', name: 'AEK Athens', shortName: 'AEK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/887.png', country: 'Grèce', leagueId: 'uefa-champions-league' },
      { id: 'team-arsenal', name: 'Arsenal', shortName: 'ARS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png', country: 'Angleterre', leagueId: 'uefa-champions-league' },
      { id: 'team-as-roma', name: 'AS Roma', shortName: 'ROMA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png', country: 'Italie', leagueId: 'uefa-champions-league' },
      { id: 'team-aston-villa', name: 'Aston Villa', shortName: 'AVL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png', country: 'Angleterre', leagueId: 'uefa-champions-league' },
      { id: 'team-atletico-madrid', name: 'Atlético Madrid', shortName: 'ATM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png', country: 'Espagne', leagueId: 'uefa-champions-league' },
      { id: 'team-barcelona', name: 'Barcelona', shortName: 'BAR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', country: 'Espagne', leagueId: 'uefa-champions-league' },
      { id: 'team-bayern-munich', name: 'Bayern Munich', shortName: 'MUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png', country: 'Allemagne', leagueId: 'uefa-champions-league' },
      { id: 'team-bodo-glimt', name: 'Bodo/Glimt', shortName: 'BODO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2980.png', country: 'Norvège', leagueId: 'uefa-champions-league' },
      { id: 'team-borussia-dortmund', name: 'Borussia Dortmund', shortName: 'DOR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png', country: 'Allemagne', leagueId: 'uefa-champions-league' },
      { id: 'team-club-brugge', name: 'Club Brugge', shortName: 'BRU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/570.png', country: 'Belgique', leagueId: 'uefa-champions-league' },
      { id: 'team-como', name: 'Como', shortName: 'COMO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2572.png', country: 'Italie', leagueId: 'uefa-champions-league' },
      { id: 'team-fc-porto', name: 'FC Porto', shortName: 'FCP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png', country: 'Portugal', leagueId: 'uefa-champions-league' },
      { id: 'team-fenerbahce', name: 'Fenerbahce', shortName: 'FEN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png', country: 'Turquie', leagueId: 'uefa-champions-league' },
      { id: 'team-feyenoord-rotterdam', name: 'Feyenoord Rotterdam', shortName: 'FEY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/142.png', country: 'Pays-Bas', leagueId: 'uefa-champions-league' },
      { id: 'team-galatasaray', name: 'Galatasaray', shortName: 'GAL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png', country: 'Turquie', leagueId: 'uefa-champions-league' },
      { id: 'team-internazionale', name: 'Internazionale', shortName: 'INT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png', country: 'Italie', leagueId: 'uefa-champions-league' },
      { id: 'team-lask-linz', name: 'LASK Linz', shortName: 'LAS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/4411.png', country: 'Autriche', leagueId: 'uefa-champions-league' },
      { id: 'team-lens', name: 'Lens', shortName: 'RCL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/175.png', country: 'France', leagueId: 'uefa-champions-league' },
      { id: 'team-lille', name: 'Lille', shortName: 'LILL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/166.png', country: 'France', leagueId: 'uefa-champions-league' },
      { id: 'team-liverpool', name: 'Liverpool', shortName: 'LIV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png', country: 'Angleterre', leagueId: 'uefa-champions-league' },
      { id: 'team-manchester-city', name: 'Manchester City', shortName: 'MNC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png', country: 'Angleterre', leagueId: 'uefa-champions-league' },
      { id: 'team-manchester-united', name: 'Manchester United', shortName: 'MAN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png', country: 'Angleterre', leagueId: 'uefa-champions-league' },
      { id: 'team-napoli', name: 'Napoli', shortName: 'NAP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png', country: 'Italie', leagueId: 'uefa-champions-league' },
      { id: 'team-paris-saint-germain', name: 'Paris Saint-Germain', shortName: 'PSG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png', country: 'France', leagueId: 'uefa-champions-league' },
      { id: 'team-psv-eindhoven', name: 'PSV Eindhoven', shortName: 'PSV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/148.png', country: 'Pays-Bas', leagueId: 'uefa-champions-league' },
      { id: 'team-rb-leipzig', name: 'RB Leipzig', shortName: 'RBL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png', country: 'Allemagne', leagueId: 'uefa-champions-league' },
      { id: 'team-real-betis', name: 'Real Betis', shortName: 'BET', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png', country: 'Espagne', leagueId: 'uefa-champions-league' },
      { id: 'team-real-madrid', name: 'Real Madrid', shortName: 'RMA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png', country: 'Espagne', leagueId: 'uefa-champions-league' },
      { id: 'team-sabah-fk', name: 'Sabah FK', shortName: 'SAB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21922.png', country: 'Azerbaïdjan', leagueId: 'uefa-champions-league' },
      { id: 'team-shakhtar-donetsk', name: 'Shakhtar Donetsk', shortName: 'SHK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/493.png', country: 'Ukraine', leagueId: 'uefa-champions-league' },
      { id: 'team-slavia-prague', name: 'Slavia Prague', shortName: 'SLP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/494.png', country: 'Tchéquie', leagueId: 'uefa-champions-league' },
      { id: 'team-slovan-bratislava', name: 'Slovan Bratislava', shortName: 'SLB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/521.png', country: 'Slovaquie', leagueId: 'uefa-champions-league' },
      { id: 'team-sporting-cp', name: 'Sporting CP', shortName: 'SCP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2250.png', country: 'Portugal', leagueId: 'uefa-champions-league' },
      { id: 'team-vfb-stuttgart', name: 'VfB Stuttgart', shortName: 'VFB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/134.png', country: 'Allemagne', leagueId: 'uefa-champions-league' },
      { id: 'team-viking-fk', name: 'Viking FK', shortName: 'VFK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/510.png', country: 'Norvège', leagueId: 'uefa-champions-league' },
      { id: 'team-villarreal', name: 'Villarreal', shortName: 'VIL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/102.png', country: 'Espagne', leagueId: 'uefa-champions-league' },
    ],
  },
  {
    id: 'uefa-europa-league',
    name: 'UEFA Europa League',
    category: 'major',
    sport: 'Football',
    country: 'Europe',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/3.png',
    teams: [
      { id: 'uel-ac-milan', name: 'AC Milan', shortName: 'MIL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png', country: 'Italie', leagueId: 'uefa-europa-league' },
      { id: 'uel-afc-bournemouth', name: 'AFC Bournemouth', shortName: 'BOU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/349.png', country: 'Angleterre', leagueId: 'uefa-europa-league' },
      { id: 'uel-anderlecht', name: 'Anderlecht', shortName: 'AND', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/441.png', country: 'Belgique', leagueId: 'uefa-europa-league' },
      { id: 'uel-ararat-armenia', name: 'Ararat-Armenia', shortName: 'ARA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20024.png', country: 'Arménie', leagueId: 'uefa-europa-league' },
      { id: 'uel-az-alkmaar', name: 'AZ Alkmaar', shortName: 'AZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/140.png', country: 'Pays-Bas', leagueId: 'uefa-europa-league' },
      { id: 'uel-bayer-leverkusen', name: 'Bayer Leverkusen', shortName: 'B04', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png', country: 'Allemagne', leagueId: 'uefa-europa-league' },
      { id: 'uel-benfica', name: 'Benfica', shortName: 'SLB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1929.png', country: 'Portugal', leagueId: 'uefa-europa-league' },
      { id: 'uel-besiktas', name: 'Besiktas', shortName: 'BES', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1895.png', country: 'Turquie', leagueId: 'uefa-europa-league' },
      { id: 'uel-celta-vigo', name: 'Celta Vigo', shortName: 'CEL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/85.png', country: 'Espagne', leagueId: 'uefa-europa-league' },
      { id: 'uel-celtic', name: 'Celtic', shortName: 'CEL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/256.png', country: 'Écosse', leagueId: 'uefa-europa-league' },
      { id: 'uel-crystal-palace', name: 'Crystal Palace', shortName: 'CRY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/384.png', country: 'Angleterre', leagueId: 'uefa-europa-league' },
      { id: 'uel-dinamo-zagreb', name: 'Dinamo Zagreb', shortName: 'DZG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/597.png', country: 'Croatie', leagueId: 'uefa-europa-league' },
      { id: 'uel-ferencvaros', name: 'Ferencvaros', shortName: 'FER', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/622.png', country: 'Hongrie', leagueId: 'uefa-europa-league' },
      { id: 'uel-hapoel-be-er', name: 'Hapoel Be\'er Sheva', shortName: 'HBE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/13083.png', country: 'Israël', leagueId: 'uefa-europa-league' },
      { id: 'uel-jagiellonia-bialystok', name: 'Jagiellonia Bialystok', shortName: 'JAG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11505.png', country: 'Pologne', leagueId: 'uefa-europa-league' },
      { id: 'uel-juventus', name: 'Juventus', shortName: 'JUV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png', country: 'Italie', leagueId: 'uefa-europa-league' },
      { id: 'uel-lech-poznan', name: 'Lech Poznan', shortName: 'LECH', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2990.png', country: 'Pologne', leagueId: 'uefa-europa-league' },
      { id: 'uel-levski-sofia', name: 'Levski Sofia', shortName: 'LEV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/490.png', country: 'Bulgarie', leagueId: 'uefa-europa-league' },
      { id: 'uel-lillestrom', name: 'Lillestrom', shortName: 'LSK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/987.png', country: 'Norvège', leagueId: 'uefa-europa-league' },
      { id: 'uel-lyon', name: 'Lyon', shortName: 'LYON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/167.png', country: 'France', leagueId: 'uefa-europa-league' },
      { id: 'uel-marseille', name: 'Marseille', shortName: 'OLM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png', country: 'France', leagueId: 'uefa-europa-league' },
      { id: 'uel-nec-nijmegen', name: 'NEC Nijmegen', shortName: 'NEC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/147.png', country: 'Pays-Bas', leagueId: 'uefa-europa-league' },
      { id: 'uel-nk-celje', name: 'NK Celje', shortName: 'NKC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3362.png', country: 'Slovénie', leagueId: 'uefa-europa-league' },
      { id: 'uel-ofi-crete', name: 'OFI Crete', shortName: 'OFI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1010.png', country: 'Grèce', leagueId: 'uefa-europa-league' },
      { id: 'uel-olympiacos', name: 'Olympiacos', shortName: 'OLY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/435.png', country: 'Grèce', leagueId: 'uefa-europa-league' },
      { id: 'uel-omonia-nicosia', name: 'Omonia Nicosia', shortName: 'OMON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/617.png', country: 'Chypre', leagueId: 'uefa-europa-league' },
      { id: 'uel-rb-salzburg', name: 'RB Salzburg', shortName: 'SLZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2790.png', country: 'Autriche', leagueId: 'uefa-europa-league' },
      { id: 'uel-real-sociedad', name: 'Real Sociedad', shortName: 'RSO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/89.png', country: 'Espagne', leagueId: 'uefa-europa-league' },
      { id: 'uel-sk-sturm-graz', name: 'SK Sturm Graz', shortName: 'STG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3746.png', country: 'Autriche', leagueId: 'uefa-europa-league' },
      { id: 'uel-sparta-prague', name: 'Sparta Prague', shortName: 'SPP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/433.png', country: 'Tchéquie', leagueId: 'uefa-europa-league' },
      { id: 'uel-stade-rennais', name: 'Stade Rennais', shortName: 'REN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/169.png', country: 'France', leagueId: 'uefa-europa-league' },
      { id: 'uel-sunderland', name: 'Sunderland', shortName: 'SUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/366.png', country: 'Angleterre', leagueId: 'uefa-europa-league' },
      { id: 'uel-torreense', name: 'Torreense', shortName: 'TOR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21615.png', country: 'Portugal', leagueId: 'uefa-europa-league' },
      { id: 'uel-tsg-hoffenheim', name: 'TSG Hoffenheim', shortName: 'TSG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7911.png', country: 'Allemagne', leagueId: 'uefa-europa-league' },
      { id: 'uel-union-st-gilloise', name: 'Union St.-Gilloise', shortName: 'USG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/5807.png', country: 'Belgique', leagueId: 'uefa-europa-league' },
      { id: 'uel-viktoria-plzen', name: 'Viktoria Plzen', shortName: 'PLZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11706.png', country: 'Tchéquie', leagueId: 'uefa-europa-league' },
    ],
  },
  {
    id: 'uefa-conference-league',
    name: 'UEFA Conference League',
    category: 'major',
    sport: 'Football',
    country: 'Europe',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/848.png',
    teams: [
      { id: 'uecl-agf', name: 'AGF', shortName: 'AGF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7853.png', country: 'Danemark', leagueId: 'uefa-conference-league' },
      { id: 'uecl-ajax-amsterdam', name: 'Ajax Amsterdam', shortName: 'AJA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/139.png', country: 'Pays-Bas', leagueId: 'uefa-conference-league' },
      { id: 'uecl-as-monaco', name: 'AS Monaco', shortName: 'MON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/174.png', country: 'France', leagueId: 'uefa-conference-league' },
      { id: 'uecl-atalanta', name: 'Atalanta', shortName: 'ATA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/105.png', country: 'Italie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-borac-banja-luka', name: 'Borac Banja Luka', shortName: 'BBL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20710.png', country: 'Bosnie-Herzégovine', leagueId: 'uefa-conference-league' },
      { id: 'uecl-braga', name: 'Braga', shortName: 'SCB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2994.png', country: 'Portugal', leagueId: 'uefa-conference-league' },
      { id: 'uecl-brighton-hove-albion', name: 'Brighton & Hove Albion', shortName: 'BHA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/331.png', country: 'Angleterre', leagueId: 'uefa-conference-league' },
      { id: 'uecl-cska-sofia', name: 'CSKA Sofia', shortName: 'CSKA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/10834.png', country: 'Bulgarie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-egnatia', name: 'Egnatia', shortName: 'EGN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21943.png', country: 'Albanie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-f-c-k-benhavn', name: 'F.C. København', shortName: 'KBH', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/909.png', country: 'Danemark', leagueId: 'uefa-conference-league' },
      { id: 'uecl-fc-lugano', name: 'FC Lugano', shortName: 'LUG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7672.png', country: 'Suisse', leagueId: 'uefa-conference-league' },
      { id: 'uecl-fc-midtjylland', name: 'FC Midtjylland', shortName: 'MID', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/572.png', country: 'Danemark', leagueId: 'uefa-conference-league' },
      { id: 'uecl-fc-nordsj-lland', name: 'FC Nordsjælland', shortName: 'FCN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3101.png', country: 'Danemark', leagueId: 'uefa-conference-league' },
      { id: 'uecl-fc-thun', name: 'FC Thun', shortName: 'THUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3024.png', country: 'Suisse', leagueId: 'uefa-conference-league' },
      { id: 'uecl-fc-twente', name: 'FC Twente', shortName: 'TWE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/152.png', country: 'Pays-Bas', leagueId: 'uefa-conference-league' },
      { id: 'uecl-getafe', name: 'Getafe', shortName: 'GET', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2922.png', country: 'Espagne', leagueId: 'uefa-conference-league' },
      { id: 'uecl-hajduk-split', name: 'Hajduk Split', shortName: 'HAJ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/489.png', country: 'Croatie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-heart-of-midlothian', name: 'Heart of Midlothian', shortName: 'HOM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/262.png', country: 'Écosse', leagueId: 'uefa-conference-league' },
      { id: 'uecl-iberia-1999', name: 'Iberia 1999', shortName: 'IBE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20025.png', country: 'Géorgie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-inter-d-escaldes', name: 'Inter D\'Escaldes', shortName: 'IDE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20703.png', country: 'Andorre', leagueId: 'uefa-conference-league' },
      { id: 'uecl-jablonec', name: 'Jablonec', shortName: 'JABL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7922.png', country: 'Tchéquie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-kaa-gent', name: 'KAA Gent', shortName: 'GENT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3611.png', country: 'Belgique', leagueId: 'uefa-conference-league' },
      { id: 'uecl-kairat-almaty', name: 'Kairat Almaty', shortName: 'KAI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2528.png', country: 'Kazakhstan', leagueId: 'uefa-conference-league' },
      { id: 'uecl-kauno-zalgiris', name: 'Kauno Zalgiris', shortName: 'ZAL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20028.png', country: 'Lituanie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-kups-kuopio', name: 'KuPS Kuopio', shortName: 'KUPS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8169.png', country: 'Finlande', leagueId: 'uefa-conference-league' },
      { id: 'uecl-lincoln-red-imps', name: 'Lincoln Red Imps', shortName: 'LRI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/17856.png', country: 'Gibraltar', leagueId: 'uefa-conference-league' },
      { id: 'uecl-mjallby-aif', name: 'Mjällby AIF', shortName: 'MJA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20301.png', country: 'Suède', leagueId: 'uefa-conference-league' },
      { id: 'uecl-pafos', name: 'Pafos', shortName: 'PAF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/22281.png', country: 'Chypre', leagueId: 'uefa-conference-league' },
      { id: 'uecl-panathinaikos', name: 'Panathinaikos', shortName: 'PAO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/443.png', country: 'Grèce', leagueId: 'uefa-conference-league' },
      { id: 'uecl-red-star-belgrade', name: 'Red Star Belgrade', shortName: 'RSB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2290.png', country: 'Serbie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-riga-fc', name: 'Riga FC', shortName: 'RIG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/19246.png', country: 'Lettonie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-sc-freiburg', name: 'SC Freiburg', shortName: 'SCF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/126.png', country: 'Allemagne', leagueId: 'uefa-conference-league' },
      { id: 'uecl-sint-truidense', name: 'Sint-Truidense', shortName: 'STVV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/936.png', country: 'Belgique', leagueId: 'uefa-conference-league' },
      { id: 'uecl-sk-brann', name: 'SK Brann', shortName: 'SKBR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/620.png', country: 'Norvège', leagueId: 'uefa-conference-league' },
      { id: 'uecl-trabzonspor', name: 'Trabzonspor', shortName: 'TRAB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/997.png', country: 'Turquie', leagueId: 'uefa-conference-league' },
      { id: 'uecl-universitatea-craiova', name: 'Universitatea Craiova', shortName: 'CRA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8089.png', country: 'Roumanie', leagueId: 'uefa-conference-league' },
    ],
  },
  {
    id: 'uefa-womens-champions-league',
    name: "Ligue des champions de l'UEFA. Femmes",
    category: 'major',
    sport: 'Football',
    country: 'Europe',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/525.png',
    teams: [
      { id: 'uwcl-barcelona', name: 'FC Barcelona (F)', shortName: 'BAR', logo: 'https://media.api-sports.io/football/teams/529.png', country: 'Espagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-lyon', name: 'Olympique Lyonnais (F)', shortName: 'OLY', logo: 'https://media.api-sports.io/football/teams/80.png', country: 'France', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-chelsea', name: 'Chelsea (F)', shortName: 'CHE', logo: 'https://media.api-sports.io/football/teams/49.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-bayern', name: 'Bayern Munich (F)', shortName: 'BAY', logo: 'https://media.api-sports.io/football/teams/157.png', country: 'Allemagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-wolfsburg', name: 'VfL Wolfsburg (F)', shortName: 'WOB', logo: 'https://media.api-sports.io/football/teams/161.png', country: 'Allemagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-arsenal', name: 'Arsenal (F)', shortName: 'ARS', logo: 'https://media.api-sports.io/football/teams/42.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-psg', name: 'Paris Saint-Germain (F)', shortName: 'PSG', logo: 'https://media.api-sports.io/football/teams/85.png', country: 'France', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-real-madrid', name: 'Real Madrid (F)', shortName: 'RMA', logo: 'https://media.api-sports.io/football/teams/541.png', country: 'Espagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-man-city', name: 'Manchester City (F)', shortName: 'MCI', logo: 'https://media.api-sports.io/football/teams/50.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-juventus', name: 'Juventus (F)', shortName: 'JUV', logo: 'https://media.api-sports.io/football/teams/496.png', country: 'Italie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-roma', name: 'AS Roma (F)', shortName: 'ROM', logo: 'https://media.api-sports.io/football/teams/497.png', country: 'Italie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-frankfurt', name: 'Eintracht Francfort (F)', shortName: 'SGE', logo: 'https://media.api-sports.io/football/teams/169.png', country: 'Allemagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-paris-fc', name: 'Paris FC (F)', shortName: 'PFC', logo: 'https://media.api-sports.io/football/teams/114.png', country: 'France', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-benfica', name: 'SL Benfica (F)', shortName: 'BEN', logo: 'https://media.api-sports.io/football/teams/211.png', country: 'Portugal', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-ajax', name: 'Ajax Amsterdam (F)', shortName: 'AJA', logo: 'https://media.api-sports.io/football/teams/194.png', country: 'Pays-Bas', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-twente', name: 'FC Twente (F)', shortName: 'TWE', logo: 'https://media.api-sports.io/football/teams/195.png', country: 'Pays-Bas', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-hacken', name: 'BK Häcken (F)', shortName: 'HAC', logo: 'https://media.api-sports.io/football/teams/365.png', country: 'Suède', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-hammarby', name: 'Hammarby IF (F)', shortName: 'HAM', logo: 'https://media.api-sports.io/football/teams/368.png', country: 'Suède', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-rosengard', name: 'FC Rosengård (F)', shortName: 'ROS', logo: 'https://media.api-sports.io/football/teams/10899.png', country: 'Suède', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-st-polten', name: 'SKN St. Pölten (F)', shortName: 'STP', logo: 'https://media.api-sports.io/football/teams/638.png', country: 'Autriche', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-valerenga', name: 'Vålerenga (F)', shortName: 'VAL', logo: 'https://media.api-sports.io/football/teams/332.png', country: 'Norvège', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-brann', name: 'SK Brann (F)', shortName: 'BRA', logo: 'https://media.api-sports.io/football/teams/319.png', country: 'Norvège', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-celtic', name: 'Celtic (F)', shortName: 'CEL', logo: 'https://media.api-sports.io/football/teams/247.png', country: 'Écosse', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-galatasaray', name: 'Galatasaray (F)', shortName: 'GAL', logo: 'https://media.api-sports.io/football/teams/645.png', country: 'Turquie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-sporting', name: 'Sporting CP (F)', shortName: 'SCP', logo: 'https://media.api-sports.io/football/teams/228.png', country: 'Portugal', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-atletico', name: 'Atlético Madrid (F)', shortName: 'ATM', logo: 'https://media.api-sports.io/football/teams/530.png', country: 'Espagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-levante', name: 'Levante (F)', shortName: 'LEV', logo: 'https://media.api-sports.io/football/teams/539.png', country: 'Espagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-slavia-prague', name: 'Slavia Prague (F)', shortName: 'SLA', logo: 'https://media.api-sports.io/football/teams/560.png', country: 'République Tchèque', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-sparta-prague', name: 'Sparta Prague (F)', shortName: 'SPA', logo: 'https://media.api-sports.io/football/teams/628.png', country: 'République Tchèque', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-zurich', name: 'FC Zürich (F)', shortName: 'ZUR', logo: 'https://media.api-sports.io/football/teams/783.png', country: 'Suisse', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-man-utd', name: 'Manchester United (F)', shortName: 'MUN', logo: 'https://media.api-sports.io/football/teams/33.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-fiorentina', name: 'Fiorentina (F)', shortName: 'FIO', logo: 'https://media.api-sports.io/football/teams/502.png', country: 'Italie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-anderlecht', name: 'Anderlecht (F)', shortName: 'AND', logo: 'https://media.api-sports.io/football/teams/554.png', country: 'Belgique', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-servette', name: 'Servette FC Chênois (F)', shortName: 'SER', logo: 'https://media.api-sports.io/football/teams/2184.png', country: 'Suisse', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-real-sociedad', name: 'Real Sociedad (F)', shortName: 'RSO', logo: 'https://media.api-sports.io/football/teams/548.png', country: 'Espagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-psv', name: 'PSV Eindhoven (F)', shortName: 'PSV', logo: 'https://media.api-sports.io/football/teams/197.png', country: 'Pays-Bas', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-inter', name: 'Inter Milan (F)', shortName: 'INT', logo: 'https://media.api-sports.io/football/teams/505.png', country: 'Italie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-ac-milan', name: 'AC Milan (F)', shortName: 'MIL', logo: 'https://media.api-sports.io/football/teams/489.png', country: 'Italie', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-leverkusen', name: 'Bayer Leverkusen (F)', shortName: 'B04', logo: 'https://media.api-sports.io/football/teams/168.png', country: 'Allemagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-rb-leipzig', name: 'RB Leipzig (F)', shortName: 'RBL', logo: 'https://media.api-sports.io/football/teams/173.png', country: 'Allemagne', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-liverpool', name: 'Liverpool (F)', shortName: 'LIV', logo: 'https://media.api-sports.io/football/teams/40.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-tottenham', name: 'Tottenham Hotspur (F)', shortName: 'TOT', logo: 'https://media.api-sports.io/football/teams/47.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-aston-villa', name: 'Aston Villa (F)', shortName: 'AVL', logo: 'https://media.api-sports.io/football/teams/66.png', country: 'Angleterre', leagueId: 'uefa-womens-champions-league' },
      { id: 'uwcl-montpellier', name: 'Montpellier HSC (F)', shortName: 'MHS', logo: 'https://media.api-sports.io/football/teams/82.png', country: 'France', leagueId: 'uefa-womens-champions-league' },
    ],
  },
  {
    id: 'premier-league',
    name: 'Premier League',
    category: 'major',
    sport: 'Football',
    country: 'Angleterre',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/39.png',
    teams: FIFA_DEFAULT_TEAMS.england.map((t) => ({
      id: `team-${t.id.replace('fifa-', '')}-pl`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: 'Angleterre',
      leagueId: 'premier-league',
    })),
  },
  {
    id: 'la-liga',
    name: 'La Liga EA Sports',
    category: 'major',
    sport: 'Football',
    country: 'Espagne',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/140.png',
    teams: FIFA_DEFAULT_TEAMS.spain.map((t) => ({
      id: `team-${t.id.replace('fifa-', '')}-ll`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: 'Espagne',
      leagueId: 'la-liga',
    })),
  },
  {
    id: 'serie-a',
    name: 'Serie A',
    category: 'major',
    sport: 'Football',
    country: 'Italie',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/135.png',
    teams: FIFA_DEFAULT_TEAMS.italy.map((t) => ({
      id: `team-${t.id.replace('fifa-', '')}-sa`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: 'Italie',
      leagueId: 'serie-a',
    })),
  },
  {
    id: 'bundesliga',
    name: 'Bundesliga',
    category: 'major',
    sport: 'Football',
    country: 'Allemagne',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/78.png',
    teams: FIFA_DEFAULT_TEAMS.germany.map((t) => ({
      id: `team-${t.id.replace('fifa-', '')}-bl`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: 'Allemagne',
      leagueId: 'bundesliga',
    })),
  },
  {
    id: 'ligue-1',
    name: "Ligue 1 McDonald's",
    category: 'major',
    sport: 'Football',
    country: 'France',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/61.png',
    teams: (FIFA_DEFAULT_TEAMS.france || []).map((t) => ({
      id: `team-${t.id.replace('fifa-', '')}-l1`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: 'France',
      leagueId: 'ligue-1',
    })),
  },

  // ==========================================
  // 2. DIVISIONS INFÉRIEURES (D2 & D3 — SAISON 2026-27)
  // ==========================================
  {
    id: 'eng-championship',
    name: 'Championship D2',
    category: 'lower',
    sport: 'Football',
    country: 'Angleterre',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/40.png',
    teams: [
      { id: 'eng-championship-birmingham-city', name: 'Birmingham City', shortName: 'BIR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/392.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-blackburn-rovers', name: 'Blackburn Rovers', shortName: 'BLK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/365.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-bolton-wanderers', name: 'Bolton Wanderers', shortName: 'BOL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/358.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-bristol-city', name: 'Bristol City', shortName: 'BRC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/333.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-burnley', name: 'Burnley', shortName: 'BUR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/379.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-cardiff-city', name: 'Cardiff City', shortName: 'CAR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/347.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-charlton-athletic', name: 'Charlton Athletic', shortName: 'CHA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/372.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-derby-county', name: 'Derby County', shortName: 'DER', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/374.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-lincoln-city', name: 'Lincoln City', shortName: 'LCN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/314.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-middlesbrough', name: 'Middlesbrough', shortName: 'MID', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/369.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-millwall', name: 'Millwall', shortName: 'MIL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/391.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-norwich-city', name: 'Norwich City', shortName: 'NOR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/381.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-portsmouth', name: 'Portsmouth', shortName: 'POR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/385.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-preston-north-end', name: 'Preston North End', shortName: 'PNE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/394.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-queens-park-rangers', name: 'Queens Park Rangers', shortName: 'QPR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/334.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-sheffield-united', name: 'Sheffield United', shortName: 'SHU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/398.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-southampton', name: 'Southampton', shortName: 'SOU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/376.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-stoke-city', name: 'Stoke City', shortName: 'STK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/336.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-swansea-city', name: 'Swansea City', shortName: 'SWA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/318.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-watford', name: 'Watford', shortName: 'WAT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/395.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-west-bromwich-albion', name: 'West Bromwich Albion', shortName: 'WBA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/383.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-west-ham-united', name: 'West Ham United', shortName: 'WHU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/371.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-wolverhampton-wanderers', name: 'Wolverhampton Wanderers', shortName: 'WOL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/380.png', country: 'Angleterre', leagueId: 'eng-championship' },
      { id: 'eng-championship-wrexham', name: 'Wrexham', shortName: 'WXM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/352.png', country: 'Angleterre', leagueId: 'eng-championship' },
    ],
  },
  {
    id: 'eng-league-one',
    name: 'League One D3',
    category: 'lower',
    sport: 'Football',
    country: 'Angleterre',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/41.png',
    teams: [
      { id: 'eng-league-one-afc-wimbledon', name: 'AFC Wimbledon', shortName: 'WIM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3802.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-barnsley', name: 'Barnsley', shortName: 'BAR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/397.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-blackpool', name: 'Blackpool', shortName: 'BLP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/346.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-bradford-city', name: 'Bradford City', shortName: 'BRA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/387.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-bromley', name: 'Bromley', shortName: 'BRO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3129.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-burton-albion', name: 'Burton Albion', shortName: 'BRT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2567.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-cambridge-united', name: 'Cambridge United', shortName: 'CAM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/351.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-doncaster-rovers', name: 'Doncaster Rovers', shortName: 'DON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/279.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-huddersfield-town', name: 'Huddersfield Town', shortName: 'HUD', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/335.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-leicester-city', name: 'Leicester City', shortName: 'LEI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/375.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-leyton-orient', name: 'Leyton Orient', shortName: 'LEY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/309.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-luton-town', name: 'Luton Town', shortName: 'LTN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/301.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-mansfield-town', name: 'Mansfield Town', shortName: 'MNF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/304.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-milton-keynes-dons', name: 'Milton Keynes Dons', shortName: 'MKD', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/390.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-notts-county', name: 'Notts County', shortName: 'NCO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/340.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-oxford-united', name: 'Oxford United', shortName: 'OXF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/311.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-peterborough-united', name: 'Peterborough United', shortName: 'PET', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/342.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-plymouth-argyle', name: 'Plymouth Argyle', shortName: 'PLY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/307.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-reading', name: 'Reading', shortName: 'REA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/338.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-sheffield-wednesday', name: 'Sheffield Wednesday', shortName: 'SHW', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/399.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-stevenage', name: 'Stevenage', shortName: 'STE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/285.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-stockport-county', name: 'Stockport County', shortName: 'STO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/400.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-wigan-athletic', name: 'Wigan Athletic', shortName: 'WGA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/350.png', country: 'Angleterre', leagueId: 'eng-league-one' },
      { id: 'eng-league-one-wycombe-wanderers', name: 'Wycombe Wanderers', shortName: 'WYC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/344.png', country: 'Angleterre', leagueId: 'eng-league-one' },
    ],
  },
  {
    id: 'fra-ligue-2',
    name: 'Ligue 2 BKT',
    category: 'lower',
    sport: 'Football',
    country: 'France',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/62.png',
    teams: [
      { id: 'fra-ligue-2-annecy', name: 'Annecy', shortName: 'ANN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/18066.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-as-nancy-lorraine', name: 'AS Nancy Lorraine', shortName: 'ASNL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3267.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-boulogne', name: 'Boulogne', shortName: 'BOU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7869.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-clermont-foot', name: 'Clermont Foot', shortName: 'CLE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3171.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-dijon-fco', name: 'Dijon FCO', shortName: 'DIJO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3170.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-dunkerque', name: 'Dunkerque', shortName: 'DUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7732.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-grenoble', name: 'Grenoble', shortName: 'GRE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/6994.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-guingamp', name: 'Guingamp', shortName: 'EAG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/171.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-metz', name: 'Metz', shortName: 'METZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/177.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-montpellier', name: 'Montpellier', shortName: 'MON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/274.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-nantes', name: 'Nantes', shortName: 'NAN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/165.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-pau', name: 'Pau', shortName: 'PAU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/10678.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-red-star-fc-93', name: 'Red Star FC 93', shortName: 'RSFC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11884.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-rodez-aveyron', name: 'Rodez Aveyron', shortName: 'AVE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7719.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-saint-etienne', name: 'Saint-Étienne', shortName: 'ASSE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/178.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-sochaux', name: 'Sochaux', shortName: 'SOC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/272.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-stade-de-reims', name: 'Stade de Reims', shortName: 'REIM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3243.png', country: 'France', leagueId: 'fra-ligue-2' },
      { id: 'fra-ligue-2-stade-laval', name: 'Stade Laval', shortName: 'SLFC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3266.png', country: 'France', leagueId: 'fra-ligue-2' },
    ],
  },
  {
    id: 'esp-laliga-2',
    name: 'LaLiga 2 Hypermotion',
    category: 'lower',
    sport: 'Football',
    country: 'Espagne',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/141.png',
    teams: [
      { id: 'esp-laliga-2-albacete', name: 'Albacete', shortName: 'ALB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2737.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-almeria', name: 'Almería', shortName: 'ALM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/6832.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-burgos', name: 'Burgos', shortName: 'BUR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/12597.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-cadiz', name: 'Cádiz', shortName: 'CAD', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3842.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-castellon', name: 'Castellón', shortName: 'CAS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/4438.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-cd-sabadell', name: 'CD Sabadell', shortName: 'CDS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11487.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-ceuta', name: 'Ceuta', shortName: 'CEU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/5404.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-cordoba', name: 'Córdoba', shortName: 'COR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8447.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-eibar', name: 'Eibar', shortName: 'EIB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3752.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-eldense', name: 'Eldense', shortName: 'ELD', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7320.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-fc-andorra', name: 'FC Andorra', shortName: 'AND', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20179.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-girona', name: 'Girona', shortName: 'GIR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/9812.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-granada', name: 'Granada', shortName: 'GRA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3747.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-las-palmas', name: 'Las Palmas', shortName: 'LPA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/98.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-leganes', name: 'Leganés', shortName: 'LEG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/17534.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-mallorca', name: 'Mallorca', shortName: 'MLL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/84.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-rc-celta-fortuna', name: 'RC Celta Fortuna', shortName: 'CEL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/131858.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-real-oviedo', name: 'Real Oviedo', shortName: 'OVI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/92.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-real-sociedad-ii', name: 'Real Sociedad II', shortName: 'RSO2', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20983.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-real-valladolid', name: 'Real Valladolid', shortName: 'VLL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/95.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-sporting-gijon', name: 'Sporting Gijón', shortName: 'RSG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3788.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
      { id: 'esp-laliga-2-tenerife', name: 'Tenerife', shortName: 'TEN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/245.png', country: 'Espagne', leagueId: 'esp-laliga-2' },
    ],
  },

  // ==========================================
  // 3. TOURNOIS JEUNES (U17 / U19 / U21)
  // ==========================================
  {
    id: 'uefa-youth-u19',
    name: 'UEFA Youth League U19',
    category: 'youth',
    sport: 'Football',
    country: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/818.png',
    teams: [
      {
        id: 'team-rm-u19',
        name: 'Real Madrid U19',
        shortName: 'RMA U19',
        logo: 'https://media.api-sports.io/football/teams/541.png',
        country: 'Espagne',
        leagueId: 'uefa-youth-u19',
      },
      {
        id: 'team-milan-u19',
        name: 'Milan U19',
        shortName: 'MIL U19',
        logo: 'https://media.api-sports.io/football/teams/489.png',
        country: 'Italie',
        leagueId: 'uefa-youth-u19',
      },
      {
        id: 'team-benfica-u19',
        name: 'Benfica U19',
        shortName: 'SLB U19',
        logo: 'https://media.api-sports.io/football/teams/211.png',
        country: 'Portugal',
        leagueId: 'uefa-youth-u19',
      },
    ],
  },
  {
    id: 'premier-league-2-u21',
    name: 'Premier League 2 U21',
    category: 'youth',
    sport: 'Football',
    country: 'Angleterre',
    logo: 'https://media.api-sports.io/football/leagues/696.png',
    teams: [
      {
        id: 'team-chelsea-u21',
        name: 'Chelsea U21',
        shortName: 'CHE U21',
        logo: 'https://media.api-sports.io/football/teams/49.png',
        country: 'Angleterre',
        leagueId: 'premier-league-2-u21',
      },
      {
        id: 'team-arsenal-u21',
        name: 'Arsenal U21',
        shortName: 'ARS U21',
        logo: 'https://media.api-sports.io/football/teams/42.png',
        country: 'Angleterre',
        leagueId: 'premier-league-2-u21',
      },
      {
        id: 'team-mancity-u21',
        name: 'Manchester City U21',
        shortName: 'MCI U21',
        logo: 'https://media.api-sports.io/football/teams/50.png',
        country: 'Angleterre',
        leagueId: 'premier-league-2-u21',
      },
    ],
  },
  {
    id: 'primavera-u19',
    name: 'Campionato Primavera 1 U19',
    category: 'youth',
    sport: 'Football',
    country: 'Italie',
    logo: 'https://media.api-sports.io/football/leagues/819.png',
    teams: [
      {
        id: 'team-inter-u19',
        name: 'Inter U19',
        shortName: 'INT U19',
        logo: 'https://media.api-sports.io/football/teams/505.png',
        country: 'Italie',
        leagueId: 'primavera-u19',
      },
      {
        id: 'team-juve-u19',
        name: 'Juventus U19',
        shortName: 'JUV U19',
        logo: 'https://media.api-sports.io/football/teams/496.png',
        country: 'Italie',
        leagueId: 'primavera-u19',
      },
      {
        id: 'team-roma-u19',
        name: 'Roma U19',
        shortName: 'ROM U19',
        logo: 'https://media.api-sports.io/football/teams/497.png',
        country: 'Italie',
        leagueId: 'primavera-u19',
      },
    ],
  },
  {
    id: 'nextgen-trophy-u17',
    name: 'NextGen Trophy U17',
    category: 'youth',
    sport: 'Football',
    country: 'International',
    logo: 'https://media.api-sports.io/football/leagues/675.png',
    teams: [
      {
        id: 'team-salzburg-u17',
        name: 'Red Bull Salzburg U17',
        shortName: 'RBS U17',
        logo: 'https://media.api-sports.io/football/teams/571.png',
        country: 'Autriche',
        leagueId: 'nextgen-trophy-u17',
      },
      {
        id: 'team-bayern-u17',
        name: 'Bayern Munich U17',
        shortName: 'FCB U17',
        logo: 'https://media.api-sports.io/football/teams/157.png',
        country: 'Allemagne',
        leagueId: 'nextgen-trophy-u17',
      },
      {
        id: 'team-ajax-u17',
        name: 'Ajax U17',
        shortName: 'AJA U17',
        logo: 'https://media.api-sports.io/football/teams/194.png',
        country: 'Pays-Bas',
        leagueId: 'nextgen-trophy-u17',
      },
    ],
  },

  // ==========================================
  // 4. LIGUES EXOTIQUES (Vietnam & Koweït)
  // ==========================================
  {
    id: 'vietnam-vleague',
    name: 'Vietnam . V-League',
    category: 'exotic',
    sport: 'Football',
    country: 'Vietnam',
    logo: 'https://media.api-sports.io/football/leagues/377.png',
    teams: [
      {
        id: 'team-albany-rush',
        name: 'Albany Rush',
        shortName: 'ALB',
        logo: 'https://media.api-sports.io/football/teams/10200.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
      {
        id: 'team-aksu-pavlodar',
        name: 'Aksu Pavlodar',
        shortName: 'AKS',
        logo: 'https://media.api-sports.io/football/teams/18163.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
      {
        id: 'team-aberdeen-fc',
        name: 'Aberdeen Fc',
        shortName: 'ABE',
        logo: 'https://media.api-sports.io/football/teams/252.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
      {
        id: 'team-aarau',
        name: 'Aarau',
        shortName: 'AAR',
        logo: 'https://media.api-sports.io/football/teams/700.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
      {
        id: 'team-hanoi-fc',
        name: 'Hà Nội FC',
        shortName: 'HAN',
        logo: 'https://media.api-sports.io/football/teams/5217.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
      {
        id: 'team-viettel-fc',
        name: 'Viettel FC',
        shortName: 'VIE',
        logo: 'https://media.api-sports.io/football/teams/5218.png',
        country: 'Vietnam',
        leagueId: 'vietnam-vleague',
      },
    ],
  },
  {
    id: 'koweït-championnat',
    name: 'Koweït . Championnat du Koweït',
    category: 'exotic',
    sport: 'Football',
    country: 'Koweït',
    logo: 'https://media.api-sports.io/football/leagues/351.png',
    teams: [
      {
        id: 'team-al-salmiya',
        name: 'Al-Salmiya',
        shortName: 'SAL',
        logo: 'https://media.api-sports.io/football/teams/4442.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-al-arabi',
        name: 'Al-Arabi Kuwait',
        shortName: 'ARA',
        logo: 'https://media.api-sports.io/football/teams/4443.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-al-qadsia',
        name: 'Al-Qadsia',
        shortName: 'QAD',
        logo: 'https://media.api-sports.io/football/teams/4444.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-kazma-sc',
        name: 'Kazma SC',
        shortName: 'KAZ',
        logo: 'https://media.api-sports.io/football/teams/4445.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-29-de-septiembre',
        name: '29 De Septiembre',
        shortName: '29S',
        logo: 'https://media.api-sports.io/football/teams/2600.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-9-octobre',
        name: '9 Octobre',
        shortName: '9OCT',
        logo: 'https://media.api-sports.io/football/teams/12470.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-1-fsv-mayence-05',
        name: '1 Fsv Mayence 05',
        shortName: 'M05',
        logo: 'https://media.api-sports.io/football/teams/164.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
      {
        id: 'team-12-de-octubre',
        name: '12 De Octubre',
        shortName: '12OCT',
        logo: 'https://media.api-sports.io/football/teams/2598.png',
        country: 'Koweït',
        leagueId: 'koweït-championnat',
      },
    ],
  },

  // ==========================================
  // 5. SÉLECTIONS NATIONALES
  // ==========================================
  {
    id: 'uefa-nations-league',
    name: "Ligue des nations de l'UEFA",
    category: 'national',
    sport: 'Football',
    country: 'Europe',
    continent: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/5.png',
    teams: [
      { id: 'unl-france', name: 'France', shortName: 'FRA', logo: makeNationalFlagUrl('fr'), country: 'France', leagueId: 'uefa-nations-league' },
      { id: 'unl-espagne', name: 'Espagne', shortName: 'ESP', logo: makeNationalFlagUrl('es'), country: 'Espagne', leagueId: 'uefa-nations-league' },
      { id: 'unl-allemagne', name: 'Allemagne', shortName: 'GER', logo: makeNationalFlagUrl('de'), country: 'Allemagne', leagueId: 'uefa-nations-league' },
      { id: 'unl-portugal', name: 'Portugal', shortName: 'POR', logo: makeNationalFlagUrl('pt'), country: 'Portugal', leagueId: 'uefa-nations-league' },
      { id: 'unl-italie', name: 'Italie', shortName: 'ITA', logo: makeNationalFlagUrl('it'), country: 'Italie', leagueId: 'uefa-nations-league' },
      { id: 'unl-pays-bas', name: 'Pays-Bas', shortName: 'NED', logo: makeNationalFlagUrl('nl'), country: 'Pays-Bas', leagueId: 'uefa-nations-league' },
      { id: 'unl-angleterre', name: 'Angleterre', shortName: 'ENG', logo: makeNationalFlagUrl('gb-eng'), country: 'Angleterre', leagueId: 'uefa-nations-league' },
      { id: 'unl-belgique', name: 'Belgique', shortName: 'BEL', logo: makeNationalFlagUrl('be'), country: 'Belgique', leagueId: 'uefa-nations-league' },
      { id: 'unl-croatie', name: 'Croatie', shortName: 'CRO', logo: makeNationalFlagUrl('hr'), country: 'Croatie', leagueId: 'uefa-nations-league' },
      { id: 'unl-suisse', name: 'Suisse', shortName: 'SUI', logo: makeNationalFlagUrl('ch'), country: 'Suisse', leagueId: 'uefa-nations-league' },
      { id: 'unl-danemark', name: 'Danemark', shortName: 'DEN', logo: makeNationalFlagUrl('dk'), country: 'Danemark', leagueId: 'uefa-nations-league' },
      { id: 'unl-autriche', name: 'Autriche', shortName: 'AUT', logo: makeNationalFlagUrl('at'), country: 'Autriche', leagueId: 'uefa-nations-league' },
      { id: 'unl-serbie', name: 'Serbie', shortName: 'SRB', logo: makeNationalFlagUrl('rs'), country: 'Serbie', leagueId: 'uefa-nations-league' },
      { id: 'unl-pologne', name: 'Pologne', shortName: 'POL', logo: makeNationalFlagUrl('pl'), country: 'Pologne', leagueId: 'uefa-nations-league' },
      { id: 'unl-ecosse', name: 'Écosse', shortName: 'SCO', logo: makeNationalFlagUrl('gb-sct'), country: 'Écosse', leagueId: 'uefa-nations-league' },
      { id: 'unl-hongrie', name: 'Hongrie', shortName: 'HUN', logo: makeNationalFlagUrl('hu'), country: 'Hongrie', leagueId: 'uefa-nations-league' },
      { id: 'unl-ukraine', name: 'Ukraine', shortName: 'UKR', logo: makeNationalFlagUrl('ua'), country: 'Ukraine', leagueId: 'uefa-nations-league' },
      { id: 'unl-turquie', name: 'Turquie', shortName: 'TUR', logo: makeNationalFlagUrl('tr'), country: 'Turquie', leagueId: 'uefa-nations-league' },
      { id: 'unl-suede', name: 'Suède', shortName: 'SWE', logo: makeNationalFlagUrl('se'), country: 'Suède', leagueId: 'uefa-nations-league' },
      { id: 'unl-norvege', name: 'Norvège', shortName: 'NOR', logo: makeNationalFlagUrl('no'), country: 'Norvège', leagueId: 'uefa-nations-league' },
      { id: 'unl-tchequie', name: 'République Tchèque', shortName: 'CZE', logo: makeNationalFlagUrl('cz'), country: 'République Tchèque', leagueId: 'uefa-nations-league' },
      { id: 'unl-pays-de-galles', name: 'Pays de Galles', shortName: 'WAL', logo: makeNationalFlagUrl('gb-wls'), country: 'Pays de Galles', leagueId: 'uefa-nations-league' },
      { id: 'unl-grece', name: 'Grèce', shortName: 'GRE', logo: makeNationalFlagUrl('gr'), country: 'Grèce', leagueId: 'uefa-nations-league' },
      { id: 'unl-roumanie', name: 'Roumanie', shortName: 'ROU', logo: makeNationalFlagUrl('ro'), country: 'Roumanie', leagueId: 'uefa-nations-league' },
      { id: 'unl-slovaquie', name: 'Slovaquie', shortName: 'SVK', logo: makeNationalFlagUrl('sk'), country: 'Slovaquie', leagueId: 'uefa-nations-league' },
      { id: 'unl-slovenie', name: 'Slovénie', shortName: 'SVN', logo: makeNationalFlagUrl('si'), country: 'Slovénie', leagueId: 'uefa-nations-league' },
      { id: 'unl-irlande', name: 'Irlande', shortName: 'IRL', logo: makeNationalFlagUrl('ie'), country: 'Irlande', leagueId: 'uefa-nations-league' },
      { id: 'unl-georgie', name: 'Géorgie', shortName: 'GEO', logo: makeNationalFlagUrl('ge'), country: 'Géorgie', leagueId: 'uefa-nations-league' },
      { id: 'unl-finlande', name: 'Finlande', shortName: 'FIN', logo: makeNationalFlagUrl('fi'), country: 'Finlande', leagueId: 'uefa-nations-league' },
      { id: 'unl-islande', name: 'Islande', shortName: 'ISL', logo: makeNationalFlagUrl('is'), country: 'Islande', leagueId: 'uefa-nations-league' },
      { id: 'unl-bosnie', name: 'Bosnie-Herzégovine', shortName: 'BIH', logo: makeNationalFlagUrl('ba'), country: 'Bosnie-Herzégovine', leagueId: 'uefa-nations-league' },
      { id: 'unl-israel', name: 'Israël', shortName: 'ISR', logo: makeNationalFlagUrl('il'), country: 'Israël', leagueId: 'uefa-nations-league' },
      { id: 'unl-albanie', name: 'Albanie', shortName: 'ALB', logo: makeNationalFlagUrl('al'), country: 'Albanie', leagueId: 'uefa-nations-league' },
      { id: 'unl-montenegro', name: 'Monténégro', shortName: 'MNE', logo: makeNationalFlagUrl('me'), country: 'Monténégro', leagueId: 'uefa-nations-league' },
      { id: 'unl-armenie', name: 'Arménie', shortName: 'ARM', logo: makeNationalFlagUrl('am'), country: 'Arménie', leagueId: 'uefa-nations-league' },
      { id: 'unl-bulgarie', name: 'Bulgarie', shortName: 'BUL', logo: makeNationalFlagUrl('bg'), country: 'Bulgarie', leagueId: 'uefa-nations-league' },
      { id: 'unl-kosovo', name: 'Kosovo', shortName: 'KOS', logo: makeNationalFlagUrl('xk'), country: 'Kosovo', leagueId: 'uefa-nations-league' },
      { id: 'unl-luxembourg', name: 'Luxembourg', shortName: 'LUX', logo: makeNationalFlagUrl('lu'), country: 'Luxembourg', leagueId: 'uefa-nations-league' },
      { id: 'unl-irlande-du-nord', name: 'Irlande du Nord', shortName: 'NIR', logo: makeNationalFlagUrl('gb-nir'), country: 'Irlande du Nord', leagueId: 'uefa-nations-league' },
      { id: 'unl-bielorussie', name: 'Biélorussie', shortName: 'BLR', logo: makeNationalFlagUrl('by'), country: 'Biélorussie', leagueId: 'uefa-nations-league' },
      { id: 'unl-kazakhstan', name: 'Kazakhstan', shortName: 'KAZ', logo: makeNationalFlagUrl('kz'), country: 'Kazakhstan', leagueId: 'uefa-nations-league' },
      { id: 'unl-azerbaidjan', name: 'Azerbaïdjan', shortName: 'AZE', logo: makeNationalFlagUrl('az'), country: 'Azerbaïdjan', leagueId: 'uefa-nations-league' },
      { id: 'unl-estonie', name: 'Estonie', shortName: 'EST', logo: makeNationalFlagUrl('ee'), country: 'Estonie', leagueId: 'uefa-nations-league' },
      { id: 'unl-chypre', name: 'Chypre', shortName: 'CYP', logo: makeNationalFlagUrl('cy'), country: 'Chypre', leagueId: 'uefa-nations-league' },
      { id: 'unl-macedoine-du-nord', name: 'Macédoine du Nord', shortName: 'MKD', logo: makeNationalFlagUrl('mk'), country: 'Macédoine du Nord', leagueId: 'uefa-nations-league' },
      { id: 'unl-iles-feroe', name: 'Îles Féroé', shortName: 'FRO', logo: makeNationalFlagUrl('fo'), country: 'Îles Féroé', leagueId: 'uefa-nations-league' },
      { id: 'unl-lettonie', name: 'Lettonie', shortName: 'LVA', logo: makeNationalFlagUrl('lv'), country: 'Lettonie', leagueId: 'uefa-nations-league' },
      { id: 'unl-lituanie', name: 'Lituanie', shortName: 'LTU', logo: makeNationalFlagUrl('lt'), country: 'Lituanie', leagueId: 'uefa-nations-league' },
      { id: 'unl-moldavie', name: 'Moldavie', shortName: 'MDA', logo: makeNationalFlagUrl('md'), country: 'Moldavie', leagueId: 'uefa-nations-league' },
      { id: 'unl-malte', name: 'Malte', shortName: 'MLT', logo: makeNationalFlagUrl('mt'), country: 'Malte', leagueId: 'uefa-nations-league' },
      { id: 'unl-andorre', name: 'Andorre', shortName: 'AND', logo: makeNationalFlagUrl('ad'), country: 'Andorre', leagueId: 'uefa-nations-league' },
      { id: 'unl-gibraltar', name: 'Gibraltar', shortName: 'GIB', logo: makeNationalFlagUrl('gi'), country: 'Gibraltar', leagueId: 'uefa-nations-league' },
      { id: 'unl-liechtenstein', name: 'Liechtenstein', shortName: 'LIE', logo: makeNationalFlagUrl('li'), country: 'Liechtenstein', leagueId: 'uefa-nations-league' },
      { id: 'unl-saint-marin', name: 'Saint-Marin', shortName: 'SMR', logo: makeNationalFlagUrl('sm'), country: 'Saint-Marin', leagueId: 'uefa-nations-league' },
    ],
  },
  {
    id: 'fifa-world-cup',
    name: 'Coupe du Monde FIFA',
    category: 'national',
    sport: 'Football',
    country: 'Monde',
    logo: 'https://media.api-sports.io/football/leagues/1.png',
    teams: [
      {
        id: 'team-france',
        name: 'France',
        shortName: 'FRA',
        logo: makeNationalFlagUrl('fr'),
        country: 'France',
        leagueId: 'fifa-world-cup',
      },
      {
        id: 'team-bresil',
        name: 'Brésil',
        shortName: 'BRA',
        logo: makeNationalFlagUrl('br'),
        country: 'Brésil',
        leagueId: 'fifa-world-cup',
      },
      {
        id: 'team-argentine',
        name: 'Argentine',
        shortName: 'ARG',
        logo: makeNationalFlagUrl('ar'),
        country: 'Argentine',
        leagueId: 'fifa-world-cup',
      },
      {
        id: 'team-angleterre',
        name: 'Angleterre',
        shortName: 'ENG',
        logo: makeNationalFlagUrl('gb-eng'),
        country: 'Angleterre',
        leagueId: 'fifa-world-cup',
      },
    ],
  },
  {
    id: 'caf-can',
    name: "Coupe d'Afrique des Nations (CAN)",
    category: 'national',
    sport: 'Football',
    country: 'Afrique',
    continent: 'Afrique',
    logo: 'https://media.api-sports.io/football/leagues/6.png',
    teams: AFRICAN_COUNTRIES.map((c) => ({
      id: c.id,
      name: c.name,
      shortName: c.shortName,
      logo: c.logo,
      country: c.name,
      leagueId: 'caf-can',
    })),
  },

  // ==========================================
  // 6. CYBERSPORT & LIGUES FICTIVES 24/7
  // ==========================================
  {
    id: 'fifa-3x3-europe',
    name: "FIFA 3x3 Coupe d'Europe",
    category: 'cybersport',
    sport: 'Cyber-Sport',
    country: 'Global',
    logo: makeAvatarLogo('FIFA 3x3', '2563EB', 'FFFFFF'),
    teams: [
      {
        id: 'team-fast-blitz-red',
        name: 'Fast Blitz Red',
        shortName: 'FBR',
        logo: makeAvatarLogo('Blitz Red', 'DC2626', 'FFFFFF'),
        leagueId: 'fifa-3x3-europe',
      },
      {
        id: 'team-fast-blitz-blue',
        name: 'Fast Blitz Blue',
        shortName: 'FBB',
        logo: makeAvatarLogo('Blitz Blue', '1D4ED8', 'FFFFFF'),
        leagueId: 'fifa-3x3-europe',
      },
      {
        id: 'team-arena-shadows',
        name: 'Arena Shadows',
        shortName: 'ARS',
        logo: makeAvatarLogo('Shadows', '334155', 'FFFFFF'),
        leagueId: 'fifa-3x3-europe',
      },
      {
        id: 'team-speed-titans',
        name: 'Speed Titans',
        shortName: 'SPT',
        logo: makeAvatarLogo('Titans', 'D97706', 'FFFFFF'),
        leagueId: 'fifa-3x3-europe',
      },
    ],
  },
  {
    id: 'cyber-star-league-3x3',
    name: 'Cyber Star League 3x3 Division Alpha',
    category: 'cybersport',
    sport: 'Cyber-Sport',
    country: 'Global',
    logo: makeAvatarLogo('CSL 3x3', '7C3AED', 'FFFFFF'),
    teams: [
      {
        id: 'team-vortex-wolves',
        name: 'Vortex Wolves',
        shortName: 'VTW',
        logo: makeAvatarLogo('Vortex Wolves', '4F46E5', 'FFFFFF'),
        leagueId: 'cyber-star-league-3x3',
      },
      {
        id: 'team-apex-titans-fc',
        name: 'Apex Titans FC',
        shortName: 'APX',
        logo: makeAvatarLogo('Apex Titans', 'D97706', 'FFFFFF'),
        leagueId: 'cyber-star-league-3x3',
      },
      {
        id: 'team-neo-berlin-city',
        name: 'Neo Berlin City',
        shortName: 'NBC',
        logo: makeAvatarLogo('Neo Berlin', '0284C7', 'FFFFFF'),
        leagueId: 'cyber-star-league-3x3',
      },
      {
        id: 'team-solaris-valencia',
        name: 'Solaris Valencia',
        shortName: 'SLV',
        logo: makeAvatarLogo('Solaris', 'EA580C', 'FFFFFF'),
        leagueId: 'cyber-star-league-3x3',
      },
    ],
  },
  {
    id: 'balkan-regional-league',
    name: 'Balkan Regional League',
    category: 'cybersport',
    sport: 'Football',
    country: 'Balkans',
    logo: makeAvatarLogo('Balkan Reg', '047857', 'FFFFFF'),
    teams: [
      {
        id: 'team-belgrade-stars',
        name: 'Belgrade Stars',
        shortName: 'BST',
        logo: makeAvatarLogo('Belgrade', 'DC2626', 'FFFFFF'),
        leagueId: 'balkan-regional-league',
      },
      {
        id: 'team-zagreb-dynamo',
        name: 'Zagreb Dynamo 3x3',
        shortName: 'ZAG',
        logo: makeAvatarLogo('Zagreb', '1E40AF', 'FFFFFF'),
        leagueId: 'balkan-regional-league',
      },
      {
        id: 'team-sofia-eagles',
        name: 'Sofia Eagles',
        shortName: 'SOF',
        logo: makeAvatarLogo('Sofia', '059669', 'FFFFFF'),
        leagueId: 'balkan-regional-league',
      },
    ],
  },
  {
    id: 'ligue-pro-caraibes',
    name: 'Ligue Pro Caraïbéenne',
    category: 'cybersport',
    sport: 'Football',
    country: 'Caraïbes',
    logo: makeAvatarLogo('LPC Pro', '0284C7', 'FFFFFF'),
    teams: [
      {
        id: 'team-caribbean-pirates',
        name: 'Caribbean Pirates FC',
        shortName: 'PIR',
        logo: makeAvatarLogo('Pirates FC', '0F172A', '38BDF8'),
        leagueId: 'ligue-pro-caraibes',
      },
      {
        id: 'team-havana-islanders',
        name: 'Havana Islanders',
        shortName: 'HAV',
        logo: makeAvatarLogo('Havana ISL', 'EA580C', 'FFFFFF'),
        leagueId: 'ligue-pro-caraibes',
      },
      {
        id: 'team-kingston-strikers',
        name: 'Kingston Strikers',
        shortName: 'KIN',
        logo: makeAvatarLogo('Kingston', '16A34A', 'FEF08A'),
        leagueId: 'ligue-pro-caraibes',
      },
    ],
  },

  // ==========================================
  // 7. COMPÉTITIONS OFFICIELLES FIFA (Clubs & Sélections Réels Exclusivement)
  // ==========================================
  {
    id: 'fifa-ligue-des-champions',
    name: 'FIFA. Ligue des Champions',
    category: 'fifa',
    sport: 'FIFA',
    country: 'Europe',
    logo: 'https://media.api-sports.io/football/leagues/2.png',
    teams: [
      {
        id: 'fifa-team-aek-athens',
        name: 'AEK Athens',
        shortName: 'AEK',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/887.png',
        country: 'Grèce',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-arsenal',
        name: 'Arsenal',
        shortName: 'ARS',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
        country: 'Angleterre',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-as-roma',
        name: 'AS Roma',
        shortName: 'ROMA',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
        country: 'Italie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-aston-villa',
        name: 'Aston Villa',
        shortName: 'AVL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png',
        country: 'Angleterre',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-atletico-madrid',
        name: 'Atlético Madrid',
        shortName: 'ATM',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
        country: 'Espagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-barcelona',
        name: 'Barcelona',
        shortName: 'BAR',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
        country: 'Espagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-bayern-munich',
        name: 'Bayern Munich',
        shortName: 'MUN',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
        country: 'Allemagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-bodo-glimt',
        name: 'Bodo/Glimt',
        shortName: 'BODO',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2980.png',
        country: 'Norvège',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-borussia-dortmund',
        name: 'Borussia Dortmund',
        shortName: 'DOR',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
        country: 'Allemagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-club-brugge',
        name: 'Club Brugge',
        shortName: 'BRU',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/570.png',
        country: 'Belgique',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-como',
        name: 'Como',
        shortName: 'COMO',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2572.png',
        country: 'Italie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-fc-porto',
        name: 'FC Porto',
        shortName: 'FCP',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png',
        country: 'Portugal',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-fenerbahce',
        name: 'Fenerbahce',
        shortName: 'FEN',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png',
        country: 'Turquie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-feyenoord-rotterdam',
        name: 'Feyenoord Rotterdam',
        shortName: 'FEY',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/142.png',
        country: 'Pays-Bas',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-galatasaray',
        name: 'Galatasaray',
        shortName: 'GAL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png',
        country: 'Turquie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-internazionale',
        name: 'Internazionale',
        shortName: 'INT',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
        country: 'Italie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-lask-linz',
        name: 'LASK Linz',
        shortName: 'LAS',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/4411.png',
        country: 'Autriche',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-lens',
        name: 'Lens',
        shortName: 'RCL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/175.png',
        country: 'France',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-lille',
        name: 'Lille',
        shortName: 'LILL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/166.png',
        country: 'France',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-liverpool',
        name: 'Liverpool',
        shortName: 'LIV',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
        country: 'Angleterre',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-manchester-city',
        name: 'Manchester City',
        shortName: 'MNC',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
        country: 'Angleterre',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-manchester-united',
        name: 'Manchester United',
        shortName: 'MAN',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
        country: 'Angleterre',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-napoli',
        name: 'Napoli',
        shortName: 'NAP',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png',
        country: 'Italie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-paris-saint-germain',
        name: 'Paris Saint-Germain',
        shortName: 'PSG',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
        country: 'France',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-psv-eindhoven',
        name: 'PSV Eindhoven',
        shortName: 'PSV',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/148.png',
        country: 'Pays-Bas',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-rb-leipzig',
        name: 'RB Leipzig',
        shortName: 'RBL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png',
        country: 'Allemagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-real-betis',
        name: 'Real Betis',
        shortName: 'BET',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png',
        country: 'Espagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-real-madrid',
        name: 'Real Madrid',
        shortName: 'RMA',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
        country: 'Espagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-sabah-fk',
        name: 'Sabah FK',
        shortName: 'SAB',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21922.png',
        country: 'Azerbaïdjan',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-shakhtar-donetsk',
        name: 'Shakhtar Donetsk',
        shortName: 'SHK',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/493.png',
        country: 'Ukraine',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-slavia-prague',
        name: 'Slavia Prague',
        shortName: 'SLP',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/494.png',
        country: 'Tchéquie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-slovan-bratislava',
        name: 'Slovan Bratislava',
        shortName: 'SLB',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/521.png',
        country: 'Slovaquie',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-sporting-cp',
        name: 'Sporting CP',
        shortName: 'SCP',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2250.png',
        country: 'Portugal',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-vfb-stuttgart',
        name: 'VfB Stuttgart',
        shortName: 'VFB',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/134.png',
        country: 'Allemagne',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-viking-fk',
        name: 'Viking FK',
        shortName: 'VFK',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/510.png',
        country: 'Norvège',
        leagueId: 'fifa-ligue-des-champions',
      },
      {
        id: 'fifa-team-villarreal',
        name: 'Villarreal',
        shortName: 'VIL',
        logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/102.png',
        country: 'Espagne',
        leagueId: 'fifa-ligue-des-champions',
      },
    ],
  },
  {
    id: 'fifa-angleterre',
    name: "FIFA. Championnat d'Angleterre",
    category: 'fifa',
    sport: 'FIFA',
    country: 'Angleterre',
    logo: 'https://media.api-sports.io/football/leagues/39.png',
    teams: FIFA_DEFAULT_TEAMS.england.map((t) => ({
      id: `${t.id}-pl`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: 'fifa-angleterre',
    })),
  },
  {
    id: 'fifa-espagne',
    name: "FIFA. Championnat d'Espagne",
    category: 'fifa',
    sport: 'FIFA',
    country: 'Espagne',
    logo: 'https://media.api-sports.io/football/leagues/140.png',
    teams: FIFA_DEFAULT_TEAMS.spain.map((t) => ({
      id: `${t.id}-es`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: 'fifa-espagne',
    })),
  },
  {
    id: 'fifa-italie',
    name: "FIFA. Championnat d'Italie",
    category: 'fifa',
    sport: 'FIFA',
    country: 'Italie',
    logo: 'https://media.api-sports.io/football/leagues/135.png',
    teams: FIFA_DEFAULT_TEAMS.italy.map((t) => ({
      id: `${t.id}-it`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: 'fifa-italie',
    })),
  },
  {
    id: 'fifa-allemagne',
    name: "FIFA. Championnat d'Allemagne",
    category: 'fifa',
    sport: 'FIFA',
    country: 'Allemagne',
    logo: 'https://media.api-sports.io/football/leagues/78.png',
    teams: FIFA_DEFAULT_TEAMS.germany.map((t) => ({
      id: `${t.id}-de`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: 'fifa-allemagne',
    })),
  },
  {
    id: 'fifa-france',
    name: "FIFA. Championnat de France",
    category: 'fifa',
    sport: 'FIFA',
    country: 'France',
    logo: 'https://media.api-sports.io/football/leagues/61.png',
    teams: FIFA_DEFAULT_TEAMS.france.map((t) => ({
      id: `${t.id}-fr`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: 'fifa-france',
    })),
  },
  {
    id: 'fifa-coupe-du-monde',
    name: 'FIFA. Coupe du Monde',
    category: 'fifa',
    sport: 'FIFA',
    country: 'Monde',
    logo: 'https://media.api-sports.io/football/leagues/1.png',
    teams: [
      {
        id: 'fifa-team-france-wc',
        name: 'France',
        shortName: 'FRA',
        logo: 'https://media.api-sports.io/football/teams/2.png',
        country: 'France',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-bresil-wc',
        name: 'Brésil',
        shortName: 'BRA',
        logo: 'https://media.api-sports.io/football/teams/6.png',
        country: 'Brésil',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-argentine-wc',
        name: 'Argentine',
        shortName: 'ARG',
        logo: 'https://media.api-sports.io/football/teams/26.png',
        country: 'Argentine',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-angleterre-wc',
        name: 'Angleterre',
        shortName: 'ENG',
        logo: 'https://media.api-sports.io/football/teams/10.png',
        country: 'Angleterre',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-allemagne-wc',
        name: 'Allemagne',
        shortName: 'GER',
        logo: 'https://media.api-sports.io/football/teams/25.png',
        country: 'Allemagne',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-espagne-wc',
        name: 'Espagne',
        shortName: 'ESP',
        logo: 'https://media.api-sports.io/football/teams/9.png',
        country: 'Espagne',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-portugal-wc',
        name: 'Portugal',
        shortName: 'POR',
        logo: 'https://media.api-sports.io/football/teams/27.png',
        country: 'Portugal',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-pays-bas-wc',
        name: 'Pays-Bas',
        shortName: 'NED',
        logo: 'https://media.api-sports.io/football/teams/1118.png',
        country: 'Pays-Bas',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-belgique-wc',
        name: 'Belgique',
        shortName: 'BEL',
        logo: 'https://media.api-sports.io/football/teams/1.png',
        country: 'Belgique',
        leagueId: 'fifa-coupe-du-monde',
      },
      {
        id: 'fifa-team-italie-wc',
        name: 'Italie',
        shortName: 'ITA',
        logo: 'https://media.api-sports.io/football/teams/768.png',
        country: 'Italie',
        leagueId: 'fifa-coupe-du-monde',
      },
    ],
  },
];

// Conversion des 60 championnats et 900+ clubs étendus en format Competition
const extendedCompetitions: Competition[] = EXTENDED_LEAGUES_DATA.map((league) => ({
  id: league.id,
  name: league.name,
  category: (league.category === 'Europe'
    ? (league.isMajor ? 'major' : 'lower')
    : league.category === 'International'
    ? 'national'
    : 'exotic') as Competition['category'],
  sport: 'Football',
  country: league.country,
  continent: league.category,
  logo: league.logoUrl,
  teams: league.clubs.map((club) => ({
    id: `team-${club.id}`,
    name: club.name,
    shortName: club.shortCode,
    logo: club.logoUrl,
    country: league.country,
    leagueId: league.id,
  })),
}));

// Conversion des championnats FIFA / EA FC officiels
export const FC_FIFA_COMPETITIONS: Competition[] = FIFA_LEAGUES_LIST.map((fl) => {
  const isSuperligue =
    fl.id.includes('superligue') ||
    fl.name.toLowerCase().includes('superligue') ||
    fl.name.toLowerCase().includes('rush');
  const teamsData = isSuperligue
    ? FIFA_DEFAULT_TEAMS.europe
    : FIFA_DEFAULT_TEAMS[fl.flagType] || FIFA_DEFAULT_TEAMS.europe;
  return {
    id: fl.id,
    name: fl.name,
    category: 'fifa' as const,
    sport: 'FIFA',
    country: isSuperligue ? 'Europe' : getFifaLeagueCountry(fl.flagType),
    continent: isSuperligue ? 'Europe' : getFifaLeagueContinent(fl.flagType),
    logo: isSuperligue ? getFifaLeagueLogo('europe', fl.id) : getFifaLeagueLogo(fl.flagType, fl.id),
    matchesCount: fl.matchesCount,
    isNew: fl.isNew,
    teams: teamsData.map((t) => ({
      id: `${fl.id}-${t.id}`,
      name: t.name,
      shortName: t.shortName,
      logo: t.logo,
      country: t.country,
      leagueId: fl.id,
    })),
  };
});

// ==========================================
// UTILITAIRES D'ACCÈS ET RECHERCHE
// ==========================================

/**
 * Normalise un nom d'équipe ou de compétition pour les comparaisons tolérantes
 */
function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\(f\)/gi, '')
    .replace(/\bu(17|19|20|21|23)\b/gi, '')
    .replace(/\b(fc|cf|ac|sc|as|cd|us|rb|ssc|fsv|rc|ud|ca|rcd|sk|fk|bsc|vfl|vfb|kv|krc|kvc|sv|tsv|scr)\b/gi, '')
    .replace(/[^a-z0-9]/g, '')
    .trim();
}

export const SPORTS_CATALOG: Competition[] = (() => {
  const merged: Competition[] = [
    ...FC_FIFA_COMPETITIONS,
    ...BASE_SPORTS_CATALOG,
    ...PRELOADED_FOOTBALL_CATALOG_COMPETITIONS,
  ];

  for (const extComp of extendedCompetitions) {
    const existingIndex = merged.findIndex(
      (c) =>
        c.sport === extComp.sport &&
        (c.id.toLowerCase() === extComp.id.toLowerCase() ||
          c.name.toLowerCase() === extComp.name.toLowerCase() ||
          normalizeName(c.id) === normalizeName(extComp.id) ||
          normalizeName(c.name) === normalizeName(extComp.name) ||
          (c.logo && extComp.logo && c.logo === extComp.logo))
    );

    if (existingIndex >= 0) {
      // Enrichit la compétition existante avec les clubs manquants
      const existingComp = merged[existingIndex];
      const existingTeamLogos = new Set(
        existingComp.teams.map((t) => t.logo).filter(Boolean)
      );
      const existingTeamNames = new Set(
        existingComp.teams.map((t) => normalizeName(t.name))
      );
      const newTeams = extComp.teams.filter(
        (t) =>
          !existingTeamNames.has(normalizeName(t.name)) &&
          !(t.logo && existingTeamLogos.has(t.logo))
      );
      existingComp.teams = [...existingComp.teams, ...newTeams];
      if (!existingComp.continent) {
        existingComp.continent = extComp.continent;
      }
    } else {
      merged.push(extComp);
    }
  }

  return merged;
})();

/**
 * Récupère une compétition par son identifiant unique ou nom
 */
export function getCompetitionById(id: string): Competition | undefined {
  if (!id) return undefined;
  const clean = id.trim().toLowerCase();

  // 1. Recherche exacte
  const exact = SPORTS_CATALOG.find(
    (c) => c.id.toLowerCase() === clean || c.name.toLowerCase() === clean
  );
  if (exact) return exact;

  // 2. Recherche normalisée
  const normClean = normalizeName(clean);
  if (normClean.length >= 3) {
    const normMatch = SPORTS_CATALOG.find(
      (c) => normalizeName(c.name) === normClean || normalizeName(c.id) === normClean
    );
    if (normMatch) return normMatch;
  }

  // 3. Recherche par inclusion
  return SPORTS_CATALOG.find(
    (c) => c.name.toLowerCase().includes(clean) || clean.includes(c.name.toLowerCase())
  );
}

/**
 * Récupère une équipe par son identifiant unique ou son nom avec tolérance orthographique,
 * en priorisant les compétitions majeures, UEFA et FIFA officielles.
 */
export function getTeamById(idOrName: string): Team | undefined {
  if (!idOrName) return undefined;
  const query = idOrName.trim().toLowerCase();
  const priorityCatalog = [... BASE_SPORTS_CATALOG, ...FC_FIFA_COMPETITIONS, ...SPORTS_CATALOG];

  // 1. Recherche exacte (ID ou Nom exact)
  for (const comp of priorityCatalog) {
    const found = comp.teams.find(
      (t) =>
        t.id.toLowerCase() === query ||
        t.name.toLowerCase() === query
    );
    if (found) return found;
  }

  // 1b. Résolution directe des sélections nationales (Afrique + Monde, alias FR/EN, plein cadre flagcdn)
  const nationalCountry = findNationalTeam(idOrName) || findAfricanCountry(idOrName);
  if (nationalCountry) {
    return {
      id: nationalCountry.id,
      name: nationalCountry.name,
      shortName: nationalCountry.shortName,
      logo: nationalCountry.logo,
      country: nationalCountry.name,
      leagueId: findAfricanCountry(idOrName) ? 'caf-can' : 'fifa-world-cup',
    };
  }

  // 2. Recherche par code court exact (ex: "RMA", "PSG", "BAR") uniquement si <= 4 caractères
  if (query.length <= 4) {
    for (const comp of priorityCatalog) {
      const found = comp.teams.find(
        (t) => t.shortName && t.shortName.toLowerCase() === query
      );
      if (found) return found;
    }
  }

  // 3. Recherche normalisée (sans "(F)", "U19", "FC", "CF", accents, tirets)
  const normQuery = normalizeName(query);
  if (normQuery.length >= 3) {
    for (const comp of priorityCatalog) {
      const found = comp.teams.find(
        (t) => normalizeName(t.name) === normQuery
      );
      if (found) return found;
    }
  }

  // 4. Recherche par inclusion de nom (ex: "Liverpool" dans "Liverpool FC", min 4 caractères)
  if (normQuery.length >= 4) {
    for (const comp of priorityCatalog) {
      const found = comp.teams.find((t) => {
        const normTeam = normalizeName(t.name);
        return (
          normTeam.length >= 4 &&
          (normTeam.includes(normQuery) || normQuery.includes(normTeam))
        );
      });
      if (found) return found;
    }
  }

  return undefined;
}

/**
 * Résout le logo officiel CDN d'une équipe (ou le drapeau plein cadre flagcdn pour les sélections nationales)
 */
export function resolveTeamLogo(idOrName: string): string | null {
  const nationalFlag = resolveNationalTeamFlag(idOrName);
  if (nationalFlag) {
    return nationalFlag;
  }
  const team = getTeamById(idOrName);
  if (team && team.logo && !team.logo.includes('ui-avatars')) {
    return team.logo;
  }
  return null;
}

/**
 * Résout le logo officiel API-Sports CDN d'une compétition ou renvoie null si introuvable
 */
export function resolveCompetitionLogo(idOrName: string): string | null {
  const comp = getCompetitionById(idOrName);
  if (comp && comp.logo && !comp.logo.includes('ui-avatars')) {
    return comp.logo;
  }
  return null;
}

/**
 * Recherche des équipes correspondant à une requête texte (nom, ligue, pays)
 */
export function searchTeams(query: string): Team[] {
  if (!query || query.trim() === '') return [];
  const q = query.trim().toLowerCase();
  const results: Team[] = [];

  for (const comp of SPORTS_CATALOG) {
    for (const team of comp.teams) {
      if (
        team.name.toLowerCase().includes(q) ||
        (team.shortName && team.shortName.toLowerCase().includes(q)) ||
        (team.country && team.country.toLowerCase().includes(q)) ||
        comp.name.toLowerCase().includes(q)
      ) {
        results.push(team);
      }
    }
  }

  return results;
}
