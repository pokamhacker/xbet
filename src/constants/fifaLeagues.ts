import { makeNationalFlagUrl } from '../data/nationalTeams';

export interface FifaLeague {
  id: string;
  name: string;
  category: 'FC 24' | 'FC 25' | 'FC 26';
  flagType: 'globe' | 'england' | 'europe' | 'italy' | 'germany' | 'spain';
  matchesCount: number;
  isNew?: boolean;
}

export const FIFA_LEAGUES_LIST: FifaLeague[] = [
  {
    id: 'fc26-5x5-rush-superligue',
    name: 'FC 26. 5x5 Rush. Superligue',
    category: 'FC 26',
    flagType: 'europe',
    matchesCount: 4,
  },
  {
    id: 'fc24-4x4-england',
    name: "FC 24. 4x4. Championnat d'Angleterre",
    category: 'FC 24',
    flagType: 'england',
    matchesCount: 5,
  },
  {
    id: 'fc25-3x3-conference-league',
    name: 'FC 25. 3x3. Ligue de conférence',
    category: 'FC 25',
    flagType: 'europe',
    matchesCount: 4,
  },
  {
    id: 'fc25-3x3-europa-league',
    name: 'FC 25. 3x3. Europa League',
    category: 'FC 25',
    flagType: 'europe',
    matchesCount: 4,
    isNew: true,
  },
  {
    id: 'fc26-england-championship',
    name: 'FC 26. England Championship',
    category: 'FC 26',
    flagType: 'england',
    matchesCount: 5,
  },
  {
    id: 'fc26-champions-league',
    name: 'FC 26. Champions League',
    category: 'FC 26',
    flagType: 'europe',
    matchesCount: 5,
  },
  {
    id: 'fc26-world-championship',
    name: 'FC 26. Championnat du monde',
    category: 'FC 26',
    flagType: 'globe',
    matchesCount: 5,
  },
  {
    id: 'fc25-italy-championship',
    name: 'FC 25. Italy Championship',
    category: 'FC 25',
    flagType: 'italy',
    matchesCount: 5,
  },
  {
    id: 'fc25-european-league',
    name: 'FC 25. Ligue européenne',
    category: 'FC 25',
    flagType: 'europe',
    matchesCount: 5,
  },
  {
    id: 'fc26-germany-championship',
    name: 'FC 26. Germany Championship',
    category: 'FC 26',
    flagType: 'germany',
    matchesCount: 5,
  },
  {
    id: 'fc26-italy-championship-new',
    name: 'FC 26. Italy Championship',
    category: 'FC 26',
    flagType: 'italy',
    matchesCount: 5,
    isNew: true,
  },
  {
    id: 'fc26-spain-championship',
    name: 'FC 26. Spain Championship',
    category: 'FC 26',
    flagType: 'spain',
    matchesCount: 5,
  },
];

export const getFifaLeagueLogo = (
  flagType: FifaLeague['flagType'],
  leagueIdOrName?: string
): string => {
  const hint = (leagueIdOrName || '').toLowerCase();
  if (hint.includes('europa') || hint.includes('européenne') || hint.includes('european-league')) {
    return 'https://media.api-sports.io/football/leagues/3.png';
  }
  if (hint.includes('conference') || hint.includes('conférence')) {
    return 'https://media.api-sports.io/football/leagues/848.png';
  }
  switch (flagType) {
    case 'england':
      return 'https://media.api-sports.io/football/leagues/39.png';
    case 'europe':
      return 'https://media.api-sports.io/football/leagues/2.png';
    case 'italy':
      return 'https://media.api-sports.io/football/leagues/135.png';
    case 'germany':
      return 'https://media.api-sports.io/football/leagues/78.png';
    case 'spain':
      return 'https://media.api-sports.io/football/leagues/140.png';
    case 'globe':
    default:
      return 'https://media.api-sports.io/football/leagues/1.png';
  }
};

export const getFifaLeagueCountry = (flagType: FifaLeague['flagType']): string => {
  switch (flagType) {
    case 'england':
      return 'Angleterre';
    case 'europe':
      return 'Europe';
    case 'italy':
      return 'Italie';
    case 'germany':
      return 'Allemagne';
    case 'spain':
      return 'Espagne';
    case 'globe':
    default:
      return 'International';
  }
};

export const getFifaLeagueContinent = (flagType: FifaLeague['flagType']): 'Europe' | 'Afrique' | 'Amerique' | 'Asie' | 'International' => {
  switch (flagType) {
    case 'england':
    case 'europe':
    case 'italy':
    case 'germany':
    case 'spain':
      return 'Europe';
    case 'globe':
    default:
      return 'International';
  }
};

export interface FifaTeamData {
  id: string;
  name: string;
  shortName: string;
  logo: string;
  country: string;
}

// Équipes emblématiques par type de compétition
export const FIFA_DEFAULT_TEAMS: Record<string, FifaTeamData[]> = {
  england: [
    { id: 'fifa-mci', name: 'Manchester City', shortName: 'MCI', logo: 'https://media.api-sports.io/football/teams/50.png', country: 'Angleterre' },
    { id: 'fifa-ars', name: 'Arsenal FC', shortName: 'ARS', logo: 'https://media.api-sports.io/football/teams/42.png', country: 'Angleterre' },
    { id: 'fifa-liv', name: 'Liverpool FC', shortName: 'LIV', logo: 'https://media.api-sports.io/football/teams/40.png', country: 'Angleterre' },
    { id: 'fifa-che', name: 'Chelsea FC', shortName: 'CHE', logo: 'https://media.api-sports.io/football/teams/49.png', country: 'Angleterre' },
    { id: 'fifa-mun', name: 'Manchester United', shortName: 'MUN', logo: 'https://media.api-sports.io/football/teams/33.png', country: 'Angleterre' },
    { id: 'fifa-tot', name: 'Tottenham Hotspur', shortName: 'TOT', logo: 'https://media.api-sports.io/football/teams/47.png', country: 'Angleterre' },
    { id: 'fifa-new', name: 'Newcastle United', shortName: 'NEW', logo: 'https://media.api-sports.io/football/teams/34.png', country: 'Angleterre' },
    { id: 'fifa-avl', name: 'Aston Villa', shortName: 'AVL', logo: 'https://media.api-sports.io/football/teams/66.png', country: 'Angleterre' },
    { id: 'fifa-bha', name: 'Brighton & Hove Albion', shortName: 'BHA', logo: 'https://media.api-sports.io/football/teams/51.png', country: 'Angleterre' },
    { id: 'fifa-whu', name: 'West Ham United', shortName: 'WHU', logo: 'https://media.api-sports.io/football/teams/48.png', country: 'Angleterre' },
    { id: 'fifa-cry', name: 'Crystal Palace', shortName: 'CRY', logo: 'https://media.api-sports.io/football/teams/52.png', country: 'Angleterre' },
    { id: 'fifa-ful', name: 'Fulham FC', shortName: 'FUL', logo: 'https://media.api-sports.io/football/teams/36.png', country: 'Angleterre' },
    { id: 'fifa-bre', name: 'Brentford FC', shortName: 'BRE', logo: 'https://media.api-sports.io/football/teams/55.png', country: 'Angleterre' },
    { id: 'fifa-wol', name: 'Wolverhampton Wanderers', shortName: 'WOL', logo: 'https://media.api-sports.io/football/teams/39.png', country: 'Angleterre' },
    { id: 'fifa-eve', name: 'Everton FC', shortName: 'EVE', logo: 'https://media.api-sports.io/football/teams/45.png', country: 'Angleterre' },
    { id: 'fifa-bou', name: 'AFC Bournemouth', shortName: 'BOU', logo: 'https://media.api-sports.io/football/teams/35.png', country: 'Angleterre' },
    { id: 'fifa-nfo', name: 'Nottingham Forest', shortName: 'NFO', logo: 'https://media.api-sports.io/football/teams/65.png', country: 'Angleterre' },
    { id: 'fifa-lei', name: 'Leicester City', shortName: 'LEI', logo: 'https://media.api-sports.io/football/teams/46.png', country: 'Angleterre' },
    { id: 'fifa-sou', name: 'Southampton FC', shortName: 'SOU', logo: 'https://media.api-sports.io/football/teams/41.png', country: 'Angleterre' },
    { id: 'fifa-ips', name: 'Ipswich Town', shortName: 'IPS', logo: 'https://media.api-sports.io/football/teams/57.png', country: 'Angleterre' },
  ],
  spain: [
    { id: 'fifa-rma', name: 'Real Madrid', shortName: 'RMA', logo: 'https://media.api-sports.io/football/teams/541.png', country: 'Espagne' },
    { id: 'fifa-bar', name: 'FC Barcelona', shortName: 'BAR', logo: 'https://media.api-sports.io/football/teams/529.png', country: 'Espagne' },
    { id: 'fifa-atm', name: 'Atlético Madrid', shortName: 'ATM', logo: 'https://media.api-sports.io/football/teams/530.png', country: 'Espagne' },
    { id: 'fifa-ath', name: 'Athletic Bilbao', shortName: 'ATH', logo: 'https://media.api-sports.io/football/teams/531.png', country: 'Espagne' },
    { id: 'fifa-vil', name: 'Villarreal CF', shortName: 'VIL', logo: 'https://media.api-sports.io/football/teams/533.png', country: 'Espagne' },
    { id: 'fifa-rso', name: 'Real Sociedad', shortName: 'RSO', logo: 'https://media.api-sports.io/football/teams/548.png', country: 'Espagne' },
    { id: 'fifa-bet', name: 'Real Betis', shortName: 'BET', logo: 'https://media.api-sports.io/football/teams/543.png', country: 'Espagne' },
    { id: 'fifa-sev', name: 'Sevilla FC', shortName: 'SEV', logo: 'https://media.api-sports.io/football/teams/536.png', country: 'Espagne' },
    { id: 'fifa-val', name: 'Valencia CF', shortName: 'VAL', logo: 'https://media.api-sports.io/football/teams/532.png', country: 'Espagne' },
    { id: 'fifa-gir', name: 'Girona FC', shortName: 'GIR', logo: 'https://media.api-sports.io/football/teams/547.png', country: 'Espagne' },
    { id: 'fifa-osa', name: 'CA Osasuna', shortName: 'OSA', logo: 'https://media.api-sports.io/football/teams/727.png', country: 'Espagne' },
    { id: 'fifa-cel', name: 'RC Celta Vigo', shortName: 'CEL', logo: 'https://media.api-sports.io/football/teams/538.png', country: 'Espagne' },
    { id: 'fifa-ray', name: 'Rayo Vallecano', shortName: 'RAY', logo: 'https://media.api-sports.io/football/teams/728.png', country: 'Espagne' },
    { id: 'fifa-mll', name: 'RCD Mallorca', shortName: 'MLL', logo: 'https://media.api-sports.io/football/teams/798.png', country: 'Espagne' },
    { id: 'fifa-get', name: 'Getafe CF', shortName: 'GET', logo: 'https://media.api-sports.io/football/teams/546.png', country: 'Espagne' },
    { id: 'fifa-ala', name: 'Deportivo Alavés', shortName: 'ALA', logo: 'https://media.api-sports.io/football/teams/542.png', country: 'Espagne' },
    { id: 'fifa-esp', name: 'RCD Espanyol', shortName: 'ESP', logo: 'https://media.api-sports.io/football/teams/540.png', country: 'Espagne' },
    { id: 'fifa-leg', name: 'CD Leganés', shortName: 'LEG', logo: 'https://media.api-sports.io/football/teams/537.png', country: 'Espagne' },
    { id: 'fifa-lpa', name: 'UD Las Palmas', shortName: 'LPA', logo: 'https://media.api-sports.io/football/teams/534.png', country: 'Espagne' },
    { id: 'fifa-vld', name: 'Real Valladolid', shortName: 'VLD', logo: 'https://media.api-sports.io/football/teams/720.png', country: 'Espagne' },
  ],
  italy: [
    { id: 'fifa-int', name: 'Inter Milan', shortName: 'INT', logo: 'https://media.api-sports.io/football/teams/505.png', country: 'Italie' },
    { id: 'fifa-mil', name: 'AC Milan', shortName: 'ACM', logo: 'https://media.api-sports.io/football/teams/489.png', country: 'Italie' },
    { id: 'fifa-juv', name: 'Juventus FC', shortName: 'JUV', logo: 'https://media.api-sports.io/football/teams/496.png', country: 'Italie' },
    { id: 'fifa-nap', name: 'SSC Napoli', shortName: 'NAP', logo: 'https://media.api-sports.io/football/teams/492.png', country: 'Italie' },
    { id: 'fifa-rom', name: 'AS Roma', shortName: 'ROM', logo: 'https://media.api-sports.io/football/teams/497.png', country: 'Italie' },
    { id: 'fifa-laz', name: 'SS Lazio', shortName: 'LAZ', logo: 'https://media.api-sports.io/football/teams/487.png', country: 'Italie' },
    { id: 'fifa-ata', name: 'Atalanta Bergamo', shortName: 'ATA', logo: 'https://media.api-sports.io/football/teams/499.png', country: 'Italie' },
    { id: 'fifa-fio', name: 'ACF Fiorentina', shortName: 'FIO', logo: 'https://media.api-sports.io/football/teams/502.png', country: 'Italie' },
    { id: 'fifa-bol', name: 'Bologna FC', shortName: 'BOL', logo: 'https://media.api-sports.io/football/teams/500.png', country: 'Italie' },
    { id: 'fifa-tor', name: 'Torino FC', shortName: 'TOR', logo: 'https://media.api-sports.io/football/teams/503.png', country: 'Italie' },
    { id: 'fifa-gen', name: 'Genoa CFC', shortName: 'GEN', logo: 'https://media.api-sports.io/football/teams/495.png', country: 'Italie' },
    { id: 'fifa-mon', name: 'AC Monza', shortName: 'MON', logo: 'https://media.api-sports.io/football/teams/1579.png', country: 'Italie' },
    { id: 'fifa-udi', name: 'Udinese Calcio', shortName: 'UDI', logo: 'https://media.api-sports.io/football/teams/494.png', country: 'Italie' },
    { id: 'fifa-cag', name: 'Cagliari Calcio', shortName: 'CAG', logo: 'https://media.api-sports.io/football/teams/490.png', country: 'Italie' },
    { id: 'fifa-ver', name: 'Hellas Verona', shortName: 'VER', logo: 'https://media.api-sports.io/football/teams/504.png', country: 'Italie' },
    { id: 'fifa-lec', name: 'US Lecce', shortName: 'LEC', logo: 'https://media.api-sports.io/football/teams/867.png', country: 'Italie' },
    { id: 'fifa-emp', name: 'Empoli FC', shortName: 'EMP', logo: 'https://media.api-sports.io/football/teams/511.png', country: 'Italie' },
    { id: 'fifa-par', name: 'Parma Calcio 1913', shortName: 'PAR', logo: 'https://media.api-sports.io/football/teams/523.png', country: 'Italie' },
    { id: 'fifa-com', name: 'Como 1907', shortName: 'COM', logo: 'https://media.api-sports.io/football/teams/895.png', country: 'Italie' },
    { id: 'fifa-ven', name: 'Venezia FC', shortName: 'VEN', logo: 'https://media.api-sports.io/football/teams/517.png', country: 'Italie' },
  ],
  germany: [
    { id: 'fifa-bay', name: 'Bayern Munich', shortName: 'BAY', logo: 'https://media.api-sports.io/football/teams/157.png', country: 'Allemagne' },
    { id: 'fifa-bvb', name: 'Borussia Dortmund', shortName: 'BVB', logo: 'https://media.api-sports.io/football/teams/165.png', country: 'Allemagne' },
    { id: 'fifa-b04', name: 'Bayer Leverkusen', shortName: 'B04', logo: 'https://media.api-sports.io/football/teams/168.png', country: 'Allemagne' },
    { id: 'fifa-rbl', name: 'RB Leipzig', shortName: 'RBL', logo: 'https://media.api-sports.io/football/teams/173.png', country: 'Allemagne' },
    { id: 'fifa-vfb', name: 'VfB Stuttgart', shortName: 'VFB', logo: 'https://media.api-sports.io/football/teams/172.png', country: 'Allemagne' },
    { id: 'fifa-sge', name: 'Eintracht Frankfurt', shortName: 'SGE', logo: 'https://media.api-sports.io/football/teams/169.png', country: 'Allemagne' },
    { id: 'fifa-wob', name: 'VfL Wolfsburg', shortName: 'WOB', logo: 'https://media.api-sports.io/football/teams/161.png', country: 'Allemagne' },
    { id: 'fifa-scf', name: 'SC Freiburg', shortName: 'SCF', logo: 'https://media.api-sports.io/football/teams/160.png', country: 'Allemagne' },
    { id: 'fifa-tsg', name: 'TSG 1899 Hoffenheim', shortName: 'TSG', logo: 'https://media.api-sports.io/football/teams/167.png', country: 'Allemagne' },
    { id: 'fifa-bmg', name: "Borussia M'gladbach", shortName: 'BMG', logo: 'https://media.api-sports.io/football/teams/163.png', country: 'Allemagne' },
    { id: 'fifa-fcu', name: '1. FC Union Berlin', shortName: 'FCU', logo: 'https://media.api-sports.io/football/teams/182.png', country: 'Allemagne' },
    { id: 'fifa-svw', name: 'SV Werder Bremen', shortName: 'SVW', logo: 'https://media.api-sports.io/football/teams/162.png', country: 'Allemagne' },
    { id: 'fifa-m05', name: '1. FSV Mainz 05', shortName: 'M05', logo: 'https://media.api-sports.io/football/teams/164.png', country: 'Allemagne' },
    { id: 'fifa-fca', name: 'FC Augsburg', shortName: 'FCA', logo: 'https://media.api-sports.io/football/teams/170.png', country: 'Allemagne' },
    { id: 'fifa-hdh', name: '1. FC Heidenheim', shortName: 'HDH', logo: 'https://media.api-sports.io/football/teams/180.png', country: 'Allemagne' },
    { id: 'fifa-boc', name: 'VfL Bochum', shortName: 'BOC', logo: 'https://media.api-sports.io/football/teams/176.png', country: 'Allemagne' },
    { id: 'fifa-stp', name: 'FC St. Pauli', shortName: 'STP', logo: 'https://media.api-sports.io/football/teams/186.png', country: 'Allemagne' },
    { id: 'fifa-kie', name: 'Holstein Kiel', shortName: 'KIE', logo: 'https://media.api-sports.io/football/teams/191.png', country: 'Allemagne' },
  ],
  france: [
    { id: 'fifa-psg', name: 'Paris Saint-Germain', shortName: 'PSG', logo: 'https://media.api-sports.io/football/teams/85.png', country: 'France' },
    { id: 'fifa-om', name: 'Olympique de Marseille', shortName: 'OM', logo: 'https://media.api-sports.io/football/teams/81.png', country: 'France' },
    { id: 'fifa-asm', name: 'AS Monaco', shortName: 'ASM', logo: 'https://media.api-sports.io/football/teams/91.png', country: 'France' },
    { id: 'fifa-ol', name: 'Olympique Lyonnais', shortName: 'OL', logo: 'https://media.api-sports.io/football/teams/80.png', country: 'France' },
    { id: 'fifa-lil', name: 'LOSC Lille', shortName: 'LIL', logo: 'https://media.api-sports.io/football/teams/79.png', country: 'France' },
    { id: 'fifa-nic', name: 'OGC Nice', shortName: 'NIC', logo: 'https://media.api-sports.io/football/teams/84.png', country: 'France' },
    { id: 'fifa-rcl', name: 'RC Lens', shortName: 'RCL', logo: 'https://media.api-sports.io/football/teams/116.png', country: 'France' },
    { id: 'fifa-ren', name: 'Stade Rennais FC', shortName: 'REN', logo: 'https://media.api-sports.io/football/teams/94.png', country: 'France' },
    { id: 'fifa-bre', name: 'Stade Brestois 29', shortName: 'BRE', logo: 'https://media.api-sports.io/football/teams/106.png', country: 'France' },
    { id: 'fifa-tfc', name: 'Toulouse FC', shortName: 'TFC', logo: 'https://media.api-sports.io/football/teams/96.png', country: 'France' },
    { id: 'fifa-sdr', name: 'Stade de Reims', shortName: 'SDR', logo: 'https://media.api-sports.io/football/teams/93.png', country: 'France' },
    { id: 'fifa-rcs', name: 'RC Strasbourg Alsace', shortName: 'RCS', logo: 'https://media.api-sports.io/football/teams/95.png', country: 'France' },
    { id: 'fifa-fcn', name: 'FC Nantes', shortName: 'FCN', logo: 'https://media.api-sports.io/football/teams/83.png', country: 'France' },
    { id: 'fifa-mhs', name: 'Montpellier HSC', shortName: 'MHS', logo: 'https://media.api-sports.io/football/teams/82.png', country: 'France' },
    { id: 'fifa-hac', name: 'Le Havre AC', shortName: 'HAC', logo: 'https://media.api-sports.io/football/teams/111.png', country: 'France' },
    { id: 'fifa-aux', name: 'AJ Auxerre', shortName: 'AUX', logo: 'https://media.api-sports.io/football/teams/108.png', country: 'France' },
    { id: 'fifa-ang', name: 'Angers SCO', shortName: 'ANG', logo: 'https://media.api-sports.io/football/teams/77.png', country: 'France' },
    { id: 'fifa-asse', name: 'AS Saint-Étienne', shortName: 'ASSE', logo: 'https://media.api-sports.io/football/teams/1063.png', country: 'France' },
  ],
  europe: [
    { id: 'fifa-aek-athens', name: 'AEK Athens', shortName: 'AEK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/887.png', country: 'Grèce' },
    { id: 'fifa-arsenal', name: 'Arsenal', shortName: 'ARS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png', country: 'Angleterre' },
    { id: 'fifa-as-roma', name: 'AS Roma', shortName: 'ROMA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png', country: 'Italie' },
    { id: 'fifa-aston-villa', name: 'Aston Villa', shortName: 'AVL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png', country: 'Angleterre' },
    { id: 'fifa-atletico-madrid', name: 'Atlético Madrid', shortName: 'ATM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png', country: 'Espagne' },
    { id: 'fifa-barcelona', name: 'Barcelona', shortName: 'BAR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', country: 'Espagne' },
    { id: 'fifa-bayern-munich', name: 'Bayern Munich', shortName: 'MUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png', country: 'Allemagne' },
    { id: 'fifa-bodo-glimt', name: 'Bodo/Glimt', shortName: 'BODO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2980.png', country: 'Norvège' },
    { id: 'fifa-borussia-dortmund', name: 'Borussia Dortmund', shortName: 'DOR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png', country: 'Allemagne' },
    { id: 'fifa-club-brugge', name: 'Club Brugge', shortName: 'BRU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/570.png', country: 'Belgique' },
    { id: 'fifa-como', name: 'Como', shortName: 'COMO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2572.png', country: 'Italie' },
    { id: 'fifa-fc-porto', name: 'FC Porto', shortName: 'FCP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png', country: 'Portugal' },
    { id: 'fifa-fenerbahce', name: 'Fenerbahce', shortName: 'FEN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png', country: 'Turquie' },
    { id: 'fifa-feyenoord-rotterdam', name: 'Feyenoord Rotterdam', shortName: 'FEY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/142.png', country: 'Pays-Bas' },
    { id: 'fifa-galatasaray', name: 'Galatasaray', shortName: 'GAL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png', country: 'Turquie' },
    { id: 'fifa-internazionale', name: 'Internazionale', shortName: 'INT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png', country: 'Italie' },
    { id: 'fifa-lask-linz', name: 'LASK Linz', shortName: 'LAS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/4411.png', country: 'Autriche' },
    { id: 'fifa-lens', name: 'Lens', shortName: 'RCL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/175.png', country: 'France' },
    { id: 'fifa-lille', name: 'Lille', shortName: 'LILL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/166.png', country: 'France' },
    { id: 'fifa-liverpool', name: 'Liverpool', shortName: 'LIV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png', country: 'Angleterre' },
    { id: 'fifa-manchester-city', name: 'Manchester City', shortName: 'MNC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png', country: 'Angleterre' },
    { id: 'fifa-manchester-united', name: 'Manchester United', shortName: 'MAN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png', country: 'Angleterre' },
    { id: 'fifa-napoli', name: 'Napoli', shortName: 'NAP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png', country: 'Italie' },
    { id: 'fifa-paris-saint-germain', name: 'Paris Saint-Germain', shortName: 'PSG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png', country: 'France' },
    { id: 'fifa-psv-eindhoven', name: 'PSV Eindhoven', shortName: 'PSV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/148.png', country: 'Pays-Bas' },
    { id: 'fifa-rb-leipzig', name: 'RB Leipzig', shortName: 'RBL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png', country: 'Allemagne' },
    { id: 'fifa-real-betis', name: 'Real Betis', shortName: 'BET', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png', country: 'Espagne' },
    { id: 'fifa-real-madrid', name: 'Real Madrid', shortName: 'RMA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png', country: 'Espagne' },
    { id: 'fifa-sabah-fk', name: 'Sabah FK', shortName: 'SAB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21922.png', country: 'Azerbaïdjan' },
    { id: 'fifa-shakhtar-donetsk', name: 'Shakhtar Donetsk', shortName: 'SHK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/493.png', country: 'Ukraine' },
    { id: 'fifa-slavia-prague', name: 'Slavia Prague', shortName: 'SLP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/494.png', country: 'Tchéquie' },
    { id: 'fifa-slovan-bratislava', name: 'Slovan Bratislava', shortName: 'SLB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/521.png', country: 'Slovaquie' },
    { id: 'fifa-sporting-cp', name: 'Sporting CP', shortName: 'SCP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2250.png', country: 'Portugal' },
    { id: 'fifa-vfb-stuttgart', name: 'VfB Stuttgart', shortName: 'VFB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/134.png', country: 'Allemagne' },
    { id: 'fifa-viking-fk', name: 'Viking FK', shortName: 'VFK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/510.png', country: 'Norvège' },
    { id: 'fifa-villarreal', name: 'Villarreal', shortName: 'VIL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/102.png', country: 'Espagne' },
    { id: 'fifa-ac-milan', name: 'AC Milan', shortName: 'MIL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png', country: 'Italie' },
    { id: 'fifa-afc-bournemouth', name: 'AFC Bournemouth', shortName: 'BOU', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/349.png', country: 'Angleterre' },
    { id: 'fifa-anderlecht', name: 'Anderlecht', shortName: 'AND', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/441.png', country: 'Belgique' },
    { id: 'fifa-ararat-armenia', name: 'Ararat-Armenia', shortName: 'ARA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20024.png', country: 'Arménie' },
    { id: 'fifa-az-alkmaar', name: 'AZ Alkmaar', shortName: 'AZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/140.png', country: 'Pays-Bas' },
    { id: 'fifa-bayer-leverkusen', name: 'Bayer Leverkusen', shortName: 'B04', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png', country: 'Allemagne' },
    { id: 'fifa-benfica', name: 'Benfica', shortName: 'SLB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1929.png', country: 'Portugal' },
    { id: 'fifa-besiktas', name: 'Besiktas', shortName: 'BES', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1895.png', country: 'Turquie' },
    { id: 'fifa-celta-vigo', name: 'Celta Vigo', shortName: 'CEL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/85.png', country: 'Espagne' },
    { id: 'fifa-celtic', name: 'Celtic', shortName: 'CEL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/256.png', country: 'Écosse' },
    { id: 'fifa-crystal-palace', name: 'Crystal Palace', shortName: 'CRY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/384.png', country: 'Angleterre' },
    { id: 'fifa-dinamo-zagreb', name: 'Dinamo Zagreb', shortName: 'DZG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/597.png', country: 'Croatie' },
    { id: 'fifa-ferencvaros', name: 'Ferencvaros', shortName: 'FER', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/622.png', country: 'Hongrie' },
    { id: 'fifa-hapoel-be-er', name: 'Hapoel Be\'er Sheva', shortName: 'HBE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/13083.png', country: 'Israël' },
    { id: 'fifa-jagiellonia-bialystok', name: 'Jagiellonia Bialystok', shortName: 'JAG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11505.png', country: 'Pologne' },
    { id: 'fifa-juventus', name: 'Juventus', shortName: 'JUV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png', country: 'Italie' },
    { id: 'fifa-lech-poznan', name: 'Lech Poznan', shortName: 'LECH', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2990.png', country: 'Pologne' },
    { id: 'fifa-levski-sofia', name: 'Levski Sofia', shortName: 'LEV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/490.png', country: 'Bulgarie' },
    { id: 'fifa-lillestrom', name: 'Lillestrom', shortName: 'LSK', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/987.png', country: 'Norvège' },
    { id: 'fifa-lyon', name: 'Lyon', shortName: 'LYON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/167.png', country: 'France' },
    { id: 'fifa-marseille', name: 'Marseille', shortName: 'OLM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png', country: 'France' },
    { id: 'fifa-nec-nijmegen', name: 'NEC Nijmegen', shortName: 'NEC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/147.png', country: 'Pays-Bas' },
    { id: 'fifa-nk-celje', name: 'NK Celje', shortName: 'NKC', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3362.png', country: 'Slovénie' },
    { id: 'fifa-ofi-crete', name: 'OFI Crete', shortName: 'OFI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/1010.png', country: 'Grèce' },
    { id: 'fifa-olympiacos', name: 'Olympiacos', shortName: 'OLY', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/435.png', country: 'Grèce' },
    { id: 'fifa-omonia-nicosia', name: 'Omonia Nicosia', shortName: 'OMON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/617.png', country: 'Chypre' },
    { id: 'fifa-rb-salzburg', name: 'RB Salzburg', shortName: 'SLZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2790.png', country: 'Autriche' },
    { id: 'fifa-real-sociedad', name: 'Real Sociedad', shortName: 'RSO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/89.png', country: 'Espagne' },
    { id: 'fifa-sk-sturm-graz', name: 'SK Sturm Graz', shortName: 'STG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3746.png', country: 'Autriche' },
    { id: 'fifa-sparta-prague', name: 'Sparta Prague', shortName: 'SPP', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/433.png', country: 'Tchéquie' },
    { id: 'fifa-stade-rennais', name: 'Stade Rennais', shortName: 'REN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/169.png', country: 'France' },
    { id: 'fifa-sunderland', name: 'Sunderland', shortName: 'SUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/366.png', country: 'Angleterre' },
    { id: 'fifa-torreense', name: 'Torreense', shortName: 'TOR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21615.png', country: 'Portugal' },
    { id: 'fifa-tsg-hoffenheim', name: 'TSG Hoffenheim', shortName: 'TSG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7911.png', country: 'Allemagne' },
    { id: 'fifa-union-st-gilloise', name: 'Union St.-Gilloise', shortName: 'USG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/5807.png', country: 'Belgique' },
    { id: 'fifa-viktoria-plzen', name: 'Viktoria Plzen', shortName: 'PLZ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/11706.png', country: 'Tchéquie' },
    { id: 'fifa-agf', name: 'AGF', shortName: 'AGF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7853.png', country: 'Danemark' },
    { id: 'fifa-ajax-amsterdam', name: 'Ajax Amsterdam', shortName: 'AJA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/139.png', country: 'Pays-Bas' },
    { id: 'fifa-as-monaco', name: 'AS Monaco', shortName: 'MON', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/174.png', country: 'France' },
    { id: 'fifa-atalanta', name: 'Atalanta', shortName: 'ATA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/105.png', country: 'Italie' },
    { id: 'fifa-borac-banja-luka', name: 'Borac Banja Luka', shortName: 'BBL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20710.png', country: 'Bosnie-Herzégovine' },
    { id: 'fifa-braga', name: 'Braga', shortName: 'SCB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2994.png', country: 'Portugal' },
    { id: 'fifa-brighton-hove-albion', name: 'Brighton & Hove Albion', shortName: 'BHA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/331.png', country: 'Angleterre' },
    { id: 'fifa-cska-sofia', name: 'CSKA Sofia', shortName: 'CSKA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/10834.png', country: 'Bulgarie' },
    { id: 'fifa-egnatia', name: 'Egnatia', shortName: 'EGN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/21943.png', country: 'Albanie' },
    { id: 'fifa-f-c-k-benhavn', name: 'F.C. København', shortName: 'KBH', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/909.png', country: 'Danemark' },
    { id: 'fifa-fc-lugano', name: 'FC Lugano', shortName: 'LUG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7672.png', country: 'Suisse' },
    { id: 'fifa-fc-midtjylland', name: 'FC Midtjylland', shortName: 'MID', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/572.png', country: 'Danemark' },
    { id: 'fifa-fc-nordsj-lland', name: 'FC Nordsjælland', shortName: 'FCN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3101.png', country: 'Danemark' },
    { id: 'fifa-fc-thun', name: 'FC Thun', shortName: 'THUN', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3024.png', country: 'Suisse' },
    { id: 'fifa-fc-twente', name: 'FC Twente', shortName: 'TWE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/152.png', country: 'Pays-Bas' },
    { id: 'fifa-getafe', name: 'Getafe', shortName: 'GET', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2922.png', country: 'Espagne' },
    { id: 'fifa-hajduk-split', name: 'Hajduk Split', shortName: 'HAJ', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/489.png', country: 'Croatie' },
    { id: 'fifa-heart-of-midlothian', name: 'Heart of Midlothian', shortName: 'HOM', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/262.png', country: 'Écosse' },
    { id: 'fifa-iberia-1999', name: 'Iberia 1999', shortName: 'IBE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20025.png', country: 'Géorgie' },
    { id: 'fifa-inter-d-escaldes', name: 'Inter D\'Escaldes', shortName: 'IDE', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20703.png', country: 'Andorre' },
    { id: 'fifa-jablonec', name: 'Jablonec', shortName: 'JABL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/7922.png', country: 'Tchéquie' },
    { id: 'fifa-kaa-gent', name: 'KAA Gent', shortName: 'GENT', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/3611.png', country: 'Belgique' },
    { id: 'fifa-kairat-almaty', name: 'Kairat Almaty', shortName: 'KAI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2528.png', country: 'Kazakhstan' },
    { id: 'fifa-kauno-zalgiris', name: 'Kauno Zalgiris', shortName: 'ZAL', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20028.png', country: 'Lituanie' },
    { id: 'fifa-kups-kuopio', name: 'KuPS Kuopio', shortName: 'KUPS', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8169.png', country: 'Finlande' },
    { id: 'fifa-lincoln-red-imps', name: 'Lincoln Red Imps', shortName: 'LRI', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/17856.png', country: 'Gibraltar' },
    { id: 'fifa-mjallby-aif', name: 'Mjällby AIF', shortName: 'MJA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/20301.png', country: 'Suède' },
    { id: 'fifa-pafos', name: 'Pafos', shortName: 'PAF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/22281.png', country: 'Chypre' },
    { id: 'fifa-panathinaikos', name: 'Panathinaikos', shortName: 'PAO', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/443.png', country: 'Grèce' },
    { id: 'fifa-red-star-belgrade', name: 'Red Star Belgrade', shortName: 'RSB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/2290.png', country: 'Serbie' },
    { id: 'fifa-riga-fc', name: 'Riga FC', shortName: 'RIG', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/19246.png', country: 'Lettonie' },
    { id: 'fifa-sc-freiburg', name: 'SC Freiburg', shortName: 'SCF', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/126.png', country: 'Allemagne' },
    { id: 'fifa-sint-truidense', name: 'Sint-Truidense', shortName: 'STVV', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/936.png', country: 'Belgique' },
    { id: 'fifa-sk-brann', name: 'SK Brann', shortName: 'SKBR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/620.png', country: 'Norvège' },
    { id: 'fifa-trabzonspor', name: 'Trabzonspor', shortName: 'TRAB', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/997.png', country: 'Turquie' },
    { id: 'fifa-universitatea-craiova', name: 'Universitatea Craiova', shortName: 'CRA', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/8089.png', country: 'Roumanie' },
    { id: 'fifa-chelsea', name: 'Chelsea', shortName: 'CHE', logo: 'https://media.api-sports.io/football/teams/49.png', country: 'Angleterre' },
  ],
  globe: [
    { id: 'fifa-fra', name: 'France', shortName: 'FRA', logo: makeNationalFlagUrl('fr'), country: 'France' },
    { id: 'fifa-arg', name: 'Argentine', shortName: 'ARG', logo: makeNationalFlagUrl('ar'), country: 'Argentine' },
    { id: 'fifa-bra', name: 'Brésil', shortName: 'BRA', logo: makeNationalFlagUrl('br'), country: 'Brésil' },
    { id: 'fifa-eng', name: 'Angleterre', shortName: 'ENG', logo: makeNationalFlagUrl('gb-eng'), country: 'Angleterre' },
    { id: 'fifa-esp', name: 'Espagne', shortName: 'ESP', logo: makeNationalFlagUrl('es'), country: 'Espagne' },
    { id: 'fifa-ger', name: 'Allemagne', shortName: 'GER', logo: makeNationalFlagUrl('de'), country: 'Allemagne' },
    { id: 'fifa-por', name: 'Portugal', shortName: 'POR', logo: makeNationalFlagUrl('pt'), country: 'Portugal' },
    { id: 'fifa-ita', name: 'Italie', shortName: 'ITA', logo: makeNationalFlagUrl('it'), country: 'Italie' },
    { id: 'fifa-ned', name: 'Pays-Bas', shortName: 'NED', logo: makeNationalFlagUrl('nl'), country: 'Pays-Bas' },
    { id: 'fifa-bel', name: 'Belgique', shortName: 'BEL', logo: makeNationalFlagUrl('be'), country: 'Belgique' },
    { id: 'fifa-cro', name: 'Croatie', shortName: 'CRO', logo: makeNationalFlagUrl('hr'), country: 'Croatie' },
    { id: 'fifa-sui', name: 'Suisse', shortName: 'SUI', logo: makeNationalFlagUrl('ch'), country: 'Suisse' },
    { id: 'fifa-den', name: 'Danemark', shortName: 'DEN', logo: makeNationalFlagUrl('dk'), country: 'Danemark' },
  ],
};
