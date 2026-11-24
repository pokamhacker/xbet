import { CustomLeague, CustomTeam } from '../types/bet';
import { generateDeterministicCrestUri } from '../utils/crestUri';

export interface PreloadedFootballLeagueSeed {
  id: string;
  name: string;
  country: string;
  continent: 'Europe' | 'Afrique' | 'Amerique' | 'Asie' | 'International';
  shortCode: string;
  teams: Array<{ name: string; shortName: string }>;
}

/**
 * Championnats et équipes de FOOTBALL (strictement hors FIFA) pré-inclus dans l'application,
 * chacun doté d'un blason/logo varié généré automatiquement.
 */
const FOOTBALL_LEAGUE_SEEDS: PreloadedFootballLeagueSeed[] = [
  {
    id: 'custo-fb-atlantique',
    name: 'Ligue Élite Atlantique',
    country: 'France',
    continent: 'Europe',
    shortCode: 'LEA',
    teams: [
      { name: 'AS Rivage Noir', shortName: 'ARN' },
      { name: 'Olympique Valdor', shortName: 'OVD' },
      { name: 'Racing Port-Royal', shortName: 'RPR' },
      { name: 'Stade Montclair', shortName: 'SMC' },
      { name: 'FC Bastion Nord', shortName: 'FBN' },
      { name: 'Étoile de Loire', shortName: 'EDL' },
      { name: 'Union Solaire', shortName: 'UNS' },
      { name: 'CS Roc-Azur', shortName: 'CRA' },
      { name: 'Aviron Maritime', shortName: 'AVM' },
      { name: 'AC Haut-Vent', shortName: 'AHV' },
      { name: 'JS Belvédère', shortName: 'JSB' },
      { name: 'SC Côte d’Or', shortName: 'SCO' },
    ],
  },
  {
    id: 'custo-fb-superligue-or',
    name: "Super Ligue d'Or",
    country: 'Afrique',
    continent: 'Afrique',
    shortCode: 'SLO',
    teams: [
      { name: 'Lions de Savane', shortName: 'LDS' },
      { name: 'AS Diambars Royal', shortName: 'ADR' },
      { name: 'Kora United', shortName: 'KOR' },
      { name: "Panthères d'Ébène", shortName: 'PEB' },
      { name: "Soleil d'Or AC", shortName: 'SOL' },
      { name: 'Faucons du Fleuve', shortName: 'FDF' },
      { name: 'Racing Baobab', shortName: 'RBA' },
      { name: 'Olympique Tropique', shortName: 'OTR' },
      { name: 'Dynamo Zénith', shortName: 'DZN' },
      { name: 'CS Alizés', shortName: 'ALI' },
      { name: 'Aigles de Jade', shortName: 'ADJ' },
      { name: 'AS Cèdre Vert', shortName: 'ACV' },
    ],
  },
  {
    id: 'custo-fb-mediterranee',
    name: 'Coupe Royale Méditerranée',
    country: 'Espagne',
    continent: 'Europe',
    shortCode: 'CRM',
    teams: [
      { name: 'Atlético Solara', shortName: 'ATS' },
      { name: 'Real Castellar', shortName: 'RCA' },
      { name: 'Virtus Palermo Sud', shortName: 'VPS' },
      { name: 'SC Costa Blanca', shortName: 'SCB' },
      { name: 'Olympia Mare', shortName: 'OLM' },
      { name: 'FC Mistral', shortName: 'MIS' },
      { name: 'Calcio Aurelia', shortName: 'AUR' },
      { name: 'CF Sierra Nova', shortName: 'CSN' },
      { name: 'AS Porto Bello', shortName: 'APB' },
      { name: 'CD Mirador', shortName: 'MIR' },
      { name: 'Sportiva Vela', shortName: 'VEL' },
      { name: 'UD Palma Real', shortName: 'UPR' },
    ],
  },
  {
    id: 'custo-fb-nordique',
    name: 'Première Division Nordique',
    country: 'Suède',
    continent: 'Europe',
    shortCode: 'PDN',
    teams: [
      { name: 'Nordkapp BK', shortName: 'NKB' },
      { name: 'IFK Fjord', shortName: 'FJD' },
      { name: 'Valkyrie FF', shortName: 'VLK' },
      { name: 'Boreal United', shortName: 'BOR' },
      { name: 'SK Glaciers', shortName: 'GLA' },
      { name: 'FC Aurora', shortName: 'AUR' },
      { name: 'Oslo Harbour IK', shortName: 'OHI' },
      { name: 'Viking Storm BK', shortName: 'VKS' },
      { name: 'Malmö Nord IF', shortName: 'MNI' },
      { name: 'Tundra Athletic', shortName: 'TUN' },
      { name: 'SC Polar', shortName: 'POL' },
      { name: 'Baltic Star FC', shortName: 'BSF' },
    ],
  },
  {
    id: 'custo-fb-estrella-sur',
    name: 'Liga Estrella del Sur',
    country: 'Argentine',
    continent: 'Amerique',
    shortCode: 'LES',
    teams: [
      { name: 'Atlético Cóndor', shortName: 'ATC' },
      { name: 'Deportivo Pampa', shortName: 'DPA' },
      { name: 'CA Sol de Mayo', shortName: 'SDM' },
      { name: 'Club Río Verde', shortName: 'CRV' },
      { name: 'Estrella Dorada', shortName: 'EST' },
      { name: 'SC Cordillera', shortName: 'CRD' },
      { name: 'Unión Pacífico', shortName: 'UPC' },
      { name: 'Independiente Sur', shortName: 'IDS' },
      { name: 'Racing Andes', shortName: 'RAN' },
      { name: 'CD Palmares', shortName: 'PLM' },
      { name: 'Cruzeiro Nova', shortName: 'CNV' },
      { name: 'Santos del Sur', shortName: 'SDS' },
    ],
  },
  {
    id: 'custo-fb-asie-pacifique',
    name: 'Ligue Pro Asie-Pacifique',
    country: 'Japon',
    continent: 'Asie',
    shortCode: 'LAP',
    teams: [
      { name: 'Sakura United', shortName: 'SAK' },
      { name: 'Dragon Jade FC', shortName: 'DJF' },
      { name: 'Kobe Horizon', shortName: 'KBH' },
      { name: 'Seoul Phoenix', shortName: 'SPX' },
      { name: 'Pacific Wave SC', shortName: 'PWS' },
      { name: 'Kyoto Storm', shortName: 'KYS' },
      { name: 'Golden Lotus FC', shortName: 'GLF' },
      { name: 'Red Tiger AC', shortName: 'RTA' },
      { name: 'Shogun Athletic', shortName: 'SHO' },
      { name: 'Harbour City FC', shortName: 'HCF' },
      { name: 'East Wind United', shortName: 'EWU' },
      { name: 'Rising Sun SC', shortName: 'RSS' },
    ],
  },
  {
    id: 'custo-fb-metropoles',
    name: 'Trophée des Métropoles',
    country: 'Angleterre',
    continent: 'Europe',
    shortCode: 'TDM',
    teams: [
      { name: 'Metro Titans FC', shortName: 'MTF' },
      { name: 'Apex City United', shortName: 'ACU' },
      { name: 'Vanguard SC', shortName: 'VGD' },
      { name: 'Crown Capitals', shortName: 'CRC' },
      { name: 'Ironworks Athletic', shortName: 'IWA' },
      { name: 'Skyline Rovers', shortName: 'SKR' },
      { name: 'Centurion FC', shortName: 'CEN' },
      { name: 'Nova Rangers', shortName: 'NVR' },
      { name: 'Royal Districts', shortName: 'RDS' },
      { name: 'Liberty Strikers', shortName: 'LBS' },
      { name: 'Empire Wanderers', shortName: 'EMW' },
      { name: 'Grand Arena FC', shortName: 'GAF' },
    ],
  },
  {
    id: 'custo-fb-challenge-national',
    name: 'Division Challenge National',
    country: 'Belgique',
    continent: 'Europe',
    shortCode: 'DCN',
    teams: [
      { name: "CS Val-d'Ombre", shortName: 'CVO' },
      { name: 'FC Rochefort', shortName: 'FCR' },
      { name: 'AS Saint-Clair', shortName: 'ASC' },
      { name: 'US Rive-Droite', shortName: 'URD' },
      { name: 'Olympique Brume', shortName: 'OBR' },
      { name: 'Élan Sportif', shortName: 'ELS' },
      { name: 'RC Chêne-Vert', shortName: 'RCV' },
      { name: 'Stade des Lacs', shortName: 'SDL' },
      { name: 'AC Fontaine', shortName: 'ACF' },
      { name: 'ES Castelnau', shortName: 'ESC' },
      { name: 'FC Haut-Plateau', shortName: 'FHP' },
      { name: 'US Croix-Blanche', shortName: 'UCB' },
    ],
  },
];

export const PRELOADED_FOOTBALL_LEAGUES: CustomLeague[] = FOOTBALL_LEAGUE_SEEDS.map(
  (seed, leagueIdx) => ({
    id: seed.id,
    name: seed.name,
    sport: 'Football',
    country: seed.country,
    icon: 'trophy',
    logo: generateDeterministicCrestUri(seed.name, seed.shortCode, leagueIdx * 97 + 11, true),
    category: 'custom',
  })
);

export const PRELOADED_FOOTBALL_TEAMS: CustomTeam[] = FOOTBALL_LEAGUE_SEEDS.flatMap(
  (seed, leagueIdx) =>
    seed.teams.map((t, teamIdx) => ({
      id: `ct-${seed.id}-${teamIdx + 1}`,
      leagueId: seed.id,
      name: t.name,
      shortName: t.shortName,
      country: seed.country,
      logo: generateDeterministicCrestUri(
        t.name,
        t.shortName,
        leagueIdx * 131 + teamIdx * 29 + 7,
        false
      ),
    }))
);

export const PRELOADED_FOOTBALL_CATALOG_COMPETITIONS = FOOTBALL_LEAGUE_SEEDS.map(
  (seed, leagueIdx) => {
    const leagueLogo = generateDeterministicCrestUri(
      seed.name,
      seed.shortCode,
      leagueIdx * 97 + 11,
      true
    );
    return {
      id: seed.id,
      name: seed.name,
      category: 'exotic' as const,
      sport: 'Football',
      country: seed.country,
      continent: seed.continent,
      logo: leagueLogo,
      teams: seed.teams.map((t, teamIdx) => ({
        id: `ct-${seed.id}-${teamIdx + 1}`,
        name: t.name,
        shortName: t.shortName,
        logo: generateDeterministicCrestUri(
          t.name,
          t.shortName,
          leagueIdx * 131 + teamIdx * 29 + 7,
          false
        ),
        country: seed.country,
        leagueId: seed.id,
      })),
    };
  }
);
