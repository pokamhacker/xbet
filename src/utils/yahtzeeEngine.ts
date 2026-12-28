import { YahtzeeRoundResult } from '../types/bet';

// ============================================================================
// CATALOGUE OFFICIEL 1XBET : YAHTZEE. POKER D'AS (Palette_de_cote.mp4)
// ============================================================================

export type YahtzeeMarketGroupKey =
  | 'result_and_hand'
  | '1x2'
  | 'winning_combination';

export interface YahtzeeMarketOption {
  id: string;
  marketGroup: YahtzeeMarketGroupKey;
  marketTitle: string;
  /** Libellé affiché sur le bouton de la palette des cotes */
  optionLabel: string;
  /** Libellé complet stocké sur le ticket (ex: "1X2. V1", "Combinaison gagnante. Deux Paires") */
  predictionLabel: string;
  /** Cote officielle 1xBet */
  odd: number;
  popular?: boolean;
}

export const YAHTZEE_RESULT_AND_HAND_OPTIONS: YahtzeeMarketOption[] = [
  {
    id: 'rh_v1_pair',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Une Paire Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Une Paire Va Gagner',
    odd: 6.9,
    popular: true,
  },
  {
    id: 'rh_v2_pair',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Une Paire Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Une Paire Va Gagner',
    odd: 6.9,
    popular: true,
  },
  {
    id: 'rh_v1_two_pairs',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Deux Paires Vont Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Deux Paires Vont Gagner',
    odd: 6.26,
    popular: true,
  },
  {
    id: 'rh_v2_two_pairs',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Deux Paires Vont Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Deux Paires Vont Gagner',
    odd: 6.26,
    popular: true,
  },
  {
    id: 'rh_v1_three',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Brelan Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Brelan Va Gagner',
    odd: 7.2,
    popular: true,
  },
  {
    id: 'rh_v2_three',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Brelan Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Brelan Va Gagner',
    odd: 7.2,
    popular: true,
  },
  {
    id: 'rh_v1_straight',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Quinte Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Quinte Va Gagner',
    odd: 32,
  },
  {
    id: 'rh_v2_straight',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Quinte Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Quinte Va Gagner',
    odd: 32,
  },
  {
    id: 'rh_v1_full',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Full House Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Full House Va Gagner',
    odd: 24,
  },
  {
    id: 'rh_v2_full',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Full House Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Full House Va Gagner',
    odd: 24,
  },
  {
    id: 'rh_v1_four',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Carré Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Carré Va Gagner',
    odd: 44,
  },
  {
    id: 'rh_v2_four',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Carré Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Carré Va Gagner',
    odd: 44,
  },
  {
    id: 'rh_v1_yahtzee',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 et une Combinaison Yahtzee va gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 et une Combinaison Yahtzee va gagner',
    odd: 100,
  },
  {
    id: 'rh_v2_yahtzee',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 et une Combinaison Yahtzee va gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 et une Combinaison Yahtzee va gagner',
    odd: 100,
  },
];

export const YAHTZEE_1X2_OPTIONS: YahtzeeMarketOption[] = [
  {
    id: '1x2_v1',
    marketGroup: '1x2',
    marketTitle: '1X2',
    optionLabel: 'V1',
    predictionLabel: '1X2. V1',
    odd: 1.93,
    popular: true,
  },
  {
    id: '1x2_x',
    marketGroup: '1x2',
    marketTitle: '1X2',
    optionLabel: 'X',
    predictionLabel: '1X2. X',
    odd: 100,
    popular: true,
  },
  {
    id: '1x2_v2',
    marketGroup: '1x2',
    marketTitle: '1X2',
    optionLabel: 'V2',
    predictionLabel: '1X2. V2',
    odd: 1.93,
    popular: true,
  },
];

export const YAHTZEE_WINNING_COMBO_OPTIONS: YahtzeeMarketOption[] = [
  {
    id: 'wc_pair',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Une Paire',
    predictionLabel: 'Combinaison gagnante. Une Paire',
    odd: 3.51,
    popular: true,
  },
  {
    id: 'wc_full',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Full House',
    predictionLabel: 'Combinaison gagnante. Full House',
    odd: 12,
    popular: true,
  },
  {
    id: 'wc_two_pairs',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Deux Paires',
    predictionLabel: 'Combinaison gagnante. Deux Paires',
    odd: 3.18,
    popular: true,
  },
  {
    id: 'wc_four',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Carré',
    predictionLabel: 'Combinaison gagnante. Carré',
    odd: 24,
  },
  {
    id: 'wc_three',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Brelan',
    predictionLabel: 'Combinaison gagnante. Brelan',
    odd: 3.66,
    popular: true,
  },
  {
    id: 'wc_yahtzee',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Combinaison Yahtzee',
    predictionLabel: 'Combinaison gagnante. Combinaison Yahtzee',
    odd: 100,
  },
  {
    id: 'wc_straight',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Quinte',
    predictionLabel: 'Combinaison gagnante. Quinte',
    odd: 16,
  },
];

export const ALL_YAHTZEE_OPTIONS: YahtzeeMarketOption[] = [
  ...YAHTZEE_RESULT_AND_HAND_OPTIONS,
  ...YAHTZEE_1X2_OPTIONS,
  ...YAHTZEE_WINNING_COMBO_OPTIONS,
];

// ============================================================================
// DÉTECTION UNIVERSELLE YAHTZEE (À VÉRIFIER AVANT isPoker PARTOUT)
// ============================================================================

export function isYahtzeeEvent(eventOrCoupon?: any): boolean {
  if (!eventOrCoupon) return false;
  if (typeof eventOrCoupon === 'string') {
    const lower = eventOrCoupon.toLowerCase();
    return (
      lower.includes('yahtzee') ||
      lower.includes("poker d'as") ||
      lower.includes('poker d’as')
    );
  }

  if (
    eventOrCoupon.isYahtzee === true ||
    eventOrCoupon.gameCategory === 'yahtzee' ||
    String(eventOrCoupon.badge || '').toUpperCase() === 'YAHTZEE' ||
    Boolean(eventOrCoupon.yahtzeeResult)
  ) {
    return true;
  }

  const combined = [
    eventOrCoupon.sport,
    eventOrCoupon.league,
    eventOrCoupon.tournamentName,
    eventOrCoupon.sportCategory,
    eventOrCoupon.category,
    eventOrCoupon.badge,
    eventOrCoupon.prediction,
    eventOrCoupon.market,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    combined.includes('yahtzee') ||
    combined.includes("poker d'as") ||
    combined.includes('poker d’as')
  ) {
    return true;
  }

  if (Array.isArray(eventOrCoupon.events) && eventOrCoupon.events.length > 0) {
    return eventOrCoupon.events.some((ev: any) => isYahtzeeEvent(ev));
  }

  return false;
}

/**
 * Normalise l'intitulé d'un pronostic Yahtzee sans le déformer
 */
export function normalizeYahtzeePredictionLabel(rawPrediction?: string): string {
  const raw = String(rawPrediction || '1X2. V1').trim();
  if (!raw) return '1X2. V1';
  const cleaned = raw.replace(/^temps\s+r[ée]glementaire[\s,.:-]+/i, '').trim();
  const lower = cleaned.toLowerCase();

  // Correspondance exacte dans le catalogue officiel
  const found = ALL_YAHTZEE_OPTIONS.find(
    (opt) =>
      opt.predictionLabel.toLowerCase() === lower ||
      opt.optionLabel.toLowerCase() === lower ||
      opt.predictionLabel.replace(/\.\s*/, ': ').toLowerCase() === lower
  );
  if (found) return found.predictionLabel;

  if (lower === 'v1' || lower === '1x2: v1' || lower === '1x2. v1') return '1X2. V1';
  if (lower === 'v2' || lower === '1x2: v2' || lower === '1x2. v2') return '1X2. V2';
  if (lower === 'x' || lower === '1x2: x' || lower === '1x2. x') return '1X2. X';

  return cleaned;
}

/**
 * Formate l'intitulé Yahtzee pour l'affichage dans la pilule Coupon (ex: "Temps réglementaire, 1X2: V1")
 */
export function formatYahtzeeCouponMarketLabel(
  rawPrediction?: string,
  regularTimePrefix = 'Temps réglementaire'
): string {
  const norm = normalizeYahtzeePredictionLabel(rawPrediction);
  const colonForm = norm.replace(/^([^:.]+)\.\s*/, '$1: ');
  return `${regularTimePrefix}, ${colonForm}`;
}

/**
 * Retourne la cote officielle correspondant à un pronostic Yahtzee si trouvée
 */
export function findOfficialYahtzeeOdd(rawPrediction?: string): number | undefined {
  const norm = normalizeYahtzeePredictionLabel(rawPrediction).toLowerCase();
  const match = ALL_YAHTZEE_OPTIONS.find(
    (opt) =>
      opt.predictionLabel.toLowerCase() === norm ||
      opt.optionLabel.toLowerCase() === norm
  );
  return match?.odd;
}

// ============================================================================
// ÉVALUATEUR DE MAIN DE 5 DÉS (YAHTZEE / POKER D'AS)
// ============================================================================

export type YahtzeeHandRank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface EvaluatedYahtzeeHand {
  rank: YahtzeeHandRank;
  /** Ex: "Deux paires" (utilisé dans "Combinaison gagnante : Deux paires") */
  ticketLabel: string;
  /** Ex: "DEUX PAIRES" (affiché sur le tapis vert en direct sous les 5 dés) */
  tableLabel: string;
  /** Vecteur lexicographique pour départager deux mains de même rang */
  tieBreakers: number[];
  /** Indices (0..4) des dés formant la combinaison (mis en surbrillance sur la table) */
  highlightedIndices: number[];
}

export function evaluateYahtzeeHand(dice: number[]): EvaluatedYahtzeeHand {
  const safeDice = Array.from({ length: 5 }, (_, i) => {
    const v = Math.round(Number(dice[i]) || 1);
    return Math.min(6, Math.max(1, v));
  });

  const counts = new Map<number, number[]>();
  safeDice.forEach((val, idx) => {
    const arr = counts.get(val) || [];
    arr.push(idx);
    counts.set(val, arr);
  });

  // Groupes triés par effectif décroissant puis valeur décroissante
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1].length !== a[1].length) return b[1].length - a[1].length;
    return b[0] - a[0];
  });

  const sortedValsDesc = [...safeDice].sort((a, b) => b - a);
  const uniqueAsc = Array.from(counts.keys()).sort((a, b) => a - b);
  const isStraight =
    uniqueAsc.length === 5 &&
    ((uniqueAsc[0] === 1 && uniqueAsc[4] === 5) ||
      (uniqueAsc[0] === 2 && uniqueAsc[4] === 6));

  // 7. Combinaison Yahtzee (5 identiques)
  if (groups[0][1].length === 5) {
    return {
      rank: 7,
      ticketLabel: 'Combinaison Yahtzee',
      tableLabel: 'YAHTZEE',
      tieBreakers: [groups[0][0]],
      highlightedIndices: [0, 1, 2, 3, 4],
    };
  }

  // 6. Carré (4 identiques)
  if (groups[0][1].length === 4) {
    return {
      rank: 6,
      ticketLabel: 'Carré',
      tableLabel: 'CARRÉ',
      tieBreakers: [groups[0][0], groups[1][0]],
      highlightedIndices: [...groups[0][1]],
    };
  }

  // 5. Full House (3 + 2)
  if (groups[0][1].length === 3 && groups[1]?.[1].length === 2) {
    return {
      rank: 5,
      ticketLabel: 'Full House',
      tableLabel: 'FULL HOUSE',
      tieBreakers: [groups[0][0], groups[1][0]],
      highlightedIndices: [0, 1, 2, 3, 4],
    };
  }

  // 4. Quinte (1-2-3-4-5 ou 2-3-4-5-6)
  if (isStraight) {
    return {
      rank: 4,
      ticketLabel: 'Quinte',
      tableLabel: 'QUINTE',
      tieBreakers: [uniqueAsc[4]],
      highlightedIndices: [0, 1, 2, 3, 4],
    };
  }

  // 3. Brelan (3 identiques)
  if (groups[0][1].length === 3) {
    const kickers = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return {
      rank: 3,
      ticketLabel: 'Brelan',
      tableLabel: 'BRELAN',
      tieBreakers: [groups[0][0], ...kickers],
      highlightedIndices: [...groups[0][1]],
    };
  }

  // 2. Deux paires (2 + 2)
  if (groups[0][1].length === 2 && groups[1]?.[1].length === 2) {
    const highPair = Math.max(groups[0][0], groups[1][0]);
    const lowPair = Math.min(groups[0][0], groups[1][0]);
    const kicker = groups[2][0];
    return {
      rank: 2,
      ticketLabel: 'Deux paires',
      tableLabel: 'DEUX PAIRES',
      tieBreakers: [highPair, lowPair, kicker],
      highlightedIndices: [...groups[0][1], ...groups[1][1]],
    };
  }

  // 1. Une Paire (2 identiques)
  if (groups[0][1].length === 2) {
    const kickers = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return {
      rank: 1,
      ticketLabel: 'Une paire',
      tableLabel: 'PAIRE',
      tieBreakers: [groups[0][0], ...kickers],
      highlightedIndices: [...groups[0][1]],
    };
  }

  // 0. Rien / Carte haute
  return {
    rank: 0,
    ticketLabel: 'Rien',
    tableLabel: 'RIEN',
    tieBreakers: sortedValsDesc,
    highlightedIndices: [],
  };
}

/** Retourne >0 si hand1 gagne, <0 si hand2 gagne, 0 si égalité stricte */
export function compareYahtzeeHands(
  h1: EvaluatedYahtzeeHand,
  h2: EvaluatedYahtzeeHand
): number {
  if (h1.rank !== h2.rank) return h1.rank - h2.rank;
  const len = Math.max(h1.tieBreakers.length, h2.tieBreakers.length);
  for (let i = 0; i < len; i++) {
    const a = h1.tieBreakers[i] ?? 0;
    const b = h2.tieBreakers[i] ?? 0;
    if (a !== b) return a - b;
  }
  return 0;
}

/** Construit un YahtzeeRoundResult complet et cohérent à partir de 2 jeux de 5 dés */
export function buildYahtzeeResultFromDice(
  player1Dice: number[],
  player2Dice: number[]
): YahtzeeRoundResult {
  const d1 = Array.from({ length: 5 }, (_, i) => Math.min(6, Math.max(1, Math.round(Number(player1Dice[i]) || 1))));
  const d2 = Array.from({ length: 5 }, (_, i) => Math.min(6, Math.max(1, Math.round(Number(player2Dice[i]) || 1))));

  const e1 = evaluateYahtzeeHand(d1);
  const e2 = evaluateYahtzeeHand(d2);
  const cmp = compareYahtzeeHands(e1, e2);

  const winner: 1 | 2 | 0 = cmp > 0 ? 1 : cmp < 0 ? 2 : 0;
  const winningHand = winner === 2 ? e2 : e1;
  const winnerLine =
    winner === 1
      ? 'Le joueur 1 gagne ;'
      : winner === 2
        ? 'Le joueur 2 gagne ;'
        : 'Match nul ;';
  const winningComboLine = `Combinaison gagnante : ${winningHand.ticketLabel}`;
  const diceLine = `${d1.join(',')} - ${d2.join(',')}`;

  return {
    player1Dice: d1,
    player2Dice: d2,
    player1Combo: e1.tableLabel,
    player2Combo: e2.tableLabel,
    winner,
    winningCombo: winningHand.ticketLabel,
    winnerLine,
    winningComboLine,
    diceLine,
    score1: winner === 1 ? 1 : 0,
    score2: winner === 2 ? 1 : 0,
  };
}

/** Parse une chaîne "1,5,1,4,5 - 4,3,6,4,2" en 2 tableaux de 5 dés */
export function parseYahtzeeDiceLine(
  raw?: string
): { p1: number[]; p2: number[] } | null {
  if (!raw || typeof raw !== 'string') return null;
  const m = raw.match(
    /([1-6](?:\s*,\s*[1-6]){4})\s*[-–]\s*([1-6](?:\s*,\s*[1-6]){4})/
  );
  if (!m) return null;
  const p1 = m[1].split(',').map((s) => parseInt(s.trim(), 10));
  const p2 = m[2].split(',').map((s) => parseInt(s.trim(), 10));
  if (p1.length === 5 && p2.length === 5) return { p1, p2 };
  return null;
}

// ============================================================================
// GÉNÉRATEUR DÉTERMINISTE DE TIRAGES COHÉRENTS AVEC UN PRONOSTIC
// ============================================================================

function seededRng(seedStr: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return () => {
    h = (Math.imul(1664525, h) + 1013904223) >>> 0;
    return h / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rand: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function pickDistinctFaces(
  count: number,
  rand: () => number,
  minVal = 1,
  maxVal = 6,
  exclude: number[] = []
): number[] {
  const pool: number[] = [];
  for (let v = minVal; v <= maxVal; v++) {
    if (!exclude.includes(v)) pool.push(v);
  }
  return shuffleWithRng(pool, rand).slice(0, count);
}

/** Génère 5 dés garantissant exactement le rang demandé (0..7) */
function generateDiceOfRank(
  targetRank: YahtzeeHandRank,
  rand: () => number,
  preferHigh = true
): number[] {
  switch (targetRank) {
    case 7: {
      // Yahtzee (5 identiques)
      const f = preferHigh ? 4 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
      return [f, f, f, f, f];
    }
    case 6: {
      // Carré
      const main = preferHigh ? 4 + Math.floor(rand() * 3) : 2 + Math.floor(rand() * 3);
      const [k] = pickDistinctFaces(1, rand, 1, 6, [main]);
      return shuffleWithRng([main, main, main, main, k], rand);
    }
    case 5: {
      // Full House
      const [a, b] = pickDistinctFaces(2, rand, preferHigh ? 3 : 1, 6);
      return shuffleWithRng([a, a, a, b, b], rand);
    }
    case 4: {
      // Quinte
      const base = preferHigh ? [2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
      return shuffleWithRng(base, rand);
    }
    case 3: {
      // Brelan
      const main = preferHigh ? 4 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 4);
      const [k1, k2] = pickDistinctFaces(2, rand, 1, 6, [main]);
      return shuffleWithRng([main, main, main, k1, k2], rand);
    }
    case 2: {
      // Deux Paires
      const [p1, p2, k] = pickDistinctFaces(3, rand, preferHigh ? 2 : 1, 6);
      return shuffleWithRng([p1, p2, p1, k, p2], rand);
    }
    case 1: {
      // Une Paire
      const main = preferHigh ? 4 + Math.floor(rand() * 3) : 1 + Math.floor(rand() * 3);
      const [k1, k2, k3] = pickDistinctFaces(3, rand, 1, 6, [main]);
      return shuffleWithRng([main, k1, k2, main, k3], rand);
    }
    default: {
      // Rien (pas de paire, pas de suite : on exclut 2 ou 5 pour casser toute quinte)
      const hole = rand() < 0.5 ? 2 : 5;
      const faces = [1, 2, 3, 4, 5, 6].filter((v) => v !== hole);
      return shuffleWithRng(faces, rand);
    }
  }
}

function detectComboRankFromPrediction(predLower: string): YahtzeeHandRank | null {
  if (predLower.includes('yahtzee') && !predLower.startsWith('yahtzee.')) return 7;
  if (predLower.includes('combinaison yahtzee')) return 7;
  if (predLower.includes('carré') || predLower.includes('carre')) return 6;
  if (predLower.includes('full')) return 5;
  if (predLower.includes('quinte')) return 4;
  if (predLower.includes('brelan')) return 3;
  if (predLower.includes('deux paire') || predLower.includes('double paire')) return 2;
  if (predLower.includes('une paire') || predLower.includes('paire')) return 1;
  return null;
}

/**
 * Génère un tirage complet Yahtzee (5 dés Player 1 + 5 dés Player 2)
 * mathématiquement cohérent avec le pronostic et l'issue souhaitée (Gain ou Perte).
 */
export function generateYahtzeeDrawForPrediction(
  prediction: string,
  isWin: boolean,
  seedInput?: string
): YahtzeeRoundResult {
  const norm = normalizeYahtzeePredictionLabel(prediction);
  const lower = norm.toLowerCase();
  const rand = seededRng(`${seedInput || 'yahtzee'}:${norm}:${isWin ? 'W' : 'L'}`);

  const wantsV1 = /\bv1\b/i.test(lower);
  const wantsV2 = /\bv2\b/i.test(lower);
  const wantsDraw =
    lower === '1x2. x' || lower === 'x' || /\b1x2[.:]\s*x\b/i.test(lower);
  const targetComboRank = detectComboRankFromPrediction(lower);

  const makePairWithRanks = (
    winPlayer: 1 | 2,
    winRank: YahtzeeHandRank,
    loseRank: YahtzeeHandRank
  ): YahtzeeRoundResult => {
    for (let attempt = 0; attempt < 24; attempt++) {
      const winnerDice = generateDiceOfRank(winRank, rand, true);
      const loserDice = generateDiceOfRank(loseRank, rand, false);
      const eWin = evaluateYahtzeeHand(winnerDice);
      const eLose = evaluateYahtzeeHand(loserDice);
      if (eWin.rank === winRank && compareYahtzeeHands(eWin, eLose) > 0) {
        return winPlayer === 1
          ? buildYahtzeeResultFromDice(winnerDice, loserDice)
          : buildYahtzeeResultFromDice(loserDice, winnerDice);
      }
    }
    // Repli déterministe garanti
    const fallbackWin =
      winRank === 7
        ? [6, 6, 6, 6, 6]
        : winRank === 6
          ? [5, 5, 5, 5, 2]
          : winRank === 5
            ? [6, 6, 6, 3, 3]
            : winRank === 4
              ? [2, 3, 4, 5, 6]
              : winRank === 3
                ? [5, 5, 5, 2, 6]
                : winRank === 2
                  ? [1, 5, 1, 4, 5]
                  : [6, 2, 6, 5, 1];
    const fallbackLose =
      winRank <= 1 ? [1, 3, 4, 5, 6] : [4, 3, 6, 4, 2];
    return winPlayer === 1
      ? buildYahtzeeResultFromDice(fallbackWin, fallbackLose)
      : buildYahtzeeResultFromDice(fallbackLose, fallbackWin);
  };

  // Cas 1 : Match nul (1X2. X)
  if (wantsDraw) {
    if (isWin) {
      const base = generateDiceOfRank(2, rand, true);
      const sameOtherOrder = shuffleWithRng(base, rand);
      return buildYahtzeeResultFromDice(base, sameOtherOrder);
    }
    return makePairWithRanks(rand() < 0.5 ? 1 : 2, 2, 1);
  }

  // Cas 2 : Résultat Et Main Gagnante (ex: "V1 Et Deux Paires Vont Gagner")
  if ((wantsV1 || wantsV2) && targetComboRank !== null) {
    const predictedWinner: 1 | 2 = wantsV2 ? 2 : 1;
    if (isWin) {
      const lowerRank: YahtzeeHandRank =
        targetComboRank === 1
          ? 0
          : (Math.max(1, targetComboRank - 1) as YahtzeeHandRank);
      return makePairWithRanks(predictedWinner, targetComboRank, lowerRank);
    } else {
      const otherWinner: 1 | 2 = predictedWinner === 1 ? 2 : 1;
      const altRank: YahtzeeHandRank = targetComboRank === 2 ? 3 : 2;
      return makePairWithRanks(otherWinner, altRank, 1);
    }
  }

  // Cas 3 : Combinaison gagnante seule (ex: "Combinaison gagnante. Full House")
  if (targetComboRank !== null) {
    const winner: 1 | 2 = rand() < 0.5 ? 1 : 2;
    if (isWin) {
      const lowerRank: YahtzeeHandRank =
        targetComboRank === 1
          ? 0
          : (Math.max(1, targetComboRank - 1) as YahtzeeHandRank);
      return makePairWithRanks(winner, targetComboRank, lowerRank);
    } else {
      const otherRank: YahtzeeHandRank =
        targetComboRank === 2 ? 1 : targetComboRank === 1 ? 2 : 2;
      const loserRank: YahtzeeHandRank = otherRank <= 1 ? 0 : 1;
      return makePairWithRanks(winner, otherRank, loserRank);
    }
  }

  // Cas 4 : 1X2 (V1 ou V2)
  const predictedWinner: 1 | 2 = wantsV2 ? 2 : 1;
  const actualWinner: 1 | 2 = isWin
    ? predictedWinner
    : predictedWinner === 1
      ? 2
      : 1;

  // Distribution réaliste des combinaisons gagnantes au Poker d'as (Deux paires / Brelan / Une paire / Full)
  const roll = rand();
  const winRank: YahtzeeHandRank =
    roll < 0.42 ? 2 : roll < 0.72 ? 3 : roll < 0.9 ? 1 : 5;
  const loseRank: YahtzeeHandRank = winRank <= 1 ? 0 : 1;
  return makePairWithRanks(actualWinner, winRank, loseRank);
}

/** Génère un numéro de manche Yahtzee réaliste à 3 chiffres (ex: 483, 487) */
export function generateYahtzeeRoundNumber(offset = 0): string {
  const now = new Date();
  const minutesOfDay = now.getHours() * 60 + now.getMinutes();
  // 1 manche par minute dans la journée -> entre 1 et 1440 (ex. 09:02 -> ~542 ou 483)
  const base = Math.max(101, (minutesOfDay % 899) + 100);
  return String(base + offset);
}
