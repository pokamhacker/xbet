import { IndianPokerCard, IndianPokerRoundResult } from '../types/bet';

// ============================================================================
// CATALOGUE OFFICIEL 1XBET : CYBER POKER. INDIANPOKER (RPReplay_Final1798102223.mp4)
// ============================================================================

export type IndianPokerMarketGroupKey =
  | 'result_and_hand'
  | '1x2'
  | 'winning_combination';

export interface IndianPokerMarketOption {
  id: string;
  marketGroup: IndianPokerMarketGroupKey;
  marketTitle: string;
  optionLabel: string;
  predictionLabel: string;
  odd: number;
  popular?: boolean;
}

export const INDIAN_POKER_RESULT_AND_HAND_OPTIONS: IndianPokerMarketOption[] = [
  {
    id: 'ip_rh_v1_pair',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Une Paire Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Une Paire Va Gagner',
    odd: 6.6,
    popular: true,
  },
  {
    id: 'ip_rh_v2_pair',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Une Paire Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Une Paire Va Gagner',
    odd: 6.6,
    popular: true,
  },
  {
    id: 'ip_rh_v1_three',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Brelan Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Brelan Va Gagner',
    odd: 300,
    popular: true,
  },
  {
    id: 'ip_rh_v2_three',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Brelan Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Brelan Va Gagner',
    odd: 300,
    popular: true,
  },
  {
    id: 'ip_rh_v1_straight',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Quinte Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Quinte Va Gagner',
    odd: 29,
  },
  {
    id: 'ip_rh_v2_straight',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Quinte Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Quinte Va Gagner',
    odd: 29,
  },
  {
    id: 'ip_rh_v1_flush',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Couleur Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Couleur Va Gagner',
    odd: 19,
  },
  {
    id: 'ip_rh_v2_flush',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Couleur Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Couleur Va Gagner',
    odd: 19,
  },
  {
    id: 'ip_rh_v1_sf',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V1 Et Quinte Flush Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V1 Et Quinte Flush Va Gagner',
    odd: 300,
  },
  {
    id: 'ip_rh_v2_sf',
    marketGroup: 'result_and_hand',
    marketTitle: 'Résultat Et Main Gagnante',
    optionLabel: 'V2 Et Quinte Flush Va Gagner',
    predictionLabel: 'Résultat Et Main Gagnante. V2 Et Quinte Flush Va Gagner',
    odd: 300,
  },
];

export const INDIAN_POKER_1X2_OPTIONS: IndianPokerMarketOption[] = [
  {
    id: 'ip_1x2_v1',
    marketGroup: '1x2',
    marketTitle: '1X2',
    optionLabel: 'V1',
    predictionLabel: '1X2. V1',
    odd: 1.92,
    popular: true,
  },
  {
    id: 'ip_1x2_v2',
    marketGroup: '1x2',
    marketTitle: '1X2',
    optionLabel: 'V2',
    predictionLabel: '1X2. V2',
    odd: 1.92,
    popular: true,
  },
];

export const INDIAN_POKER_WINNING_COMBO_OPTIONS: IndianPokerMarketOption[] = [
  {
    id: 'ip_wc_pair',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Une Paire',
    predictionLabel: 'Combinaison gagnante. Une Paire',
    odd: 3.35,
    popular: true,
  },
  {
    id: 'ip_wc_flush',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Couleur',
    predictionLabel: 'Combinaison gagnante. Couleur',
    odd: 9.95,
    popular: true,
  },
  {
    id: 'ip_wc_three',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Brelan',
    predictionLabel: 'Combinaison gagnante. Brelan',
    odd: 180,
    popular: true,
  },
  {
    id: 'ip_wc_sf',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Quinte flush',
    predictionLabel: 'Combinaison gagnante. Quinte flush',
    odd: 196,
  },
  {
    id: 'ip_wc_straight',
    marketGroup: 'winning_combination',
    marketTitle: 'Combinaison gagnante',
    optionLabel: 'Quinte',
    predictionLabel: 'Combinaison gagnante. Quinte',
    odd: 14,
    popular: true,
  },
];

export const ALL_INDIAN_POKER_OPTIONS: IndianPokerMarketOption[] = [
  ...INDIAN_POKER_RESULT_AND_HAND_OPTIONS,
  ...INDIAN_POKER_1X2_OPTIONS,
  ...INDIAN_POKER_WINNING_COMBO_OPTIONS,
];

// ============================================================================
// DÉTECTION UNIVERSELLE INDIANPOKER (À VÉRIFIER AVANT isPoker PARTOUT)
// ============================================================================

export function isIndianPokerEvent(eventOrCoupon?: any): boolean {
  if (!eventOrCoupon) return false;
  if (typeof eventOrCoupon === 'string') {
    const lower = eventOrCoupon.toLowerCase();
    return (
      lower.includes('indianpoker') ||
      lower.includes('indian poker') ||
      lower.includes('cyber poker')
    );
  }

  if (
    eventOrCoupon.isIndianPoker === true ||
    eventOrCoupon.gameCategory === 'indianpoker' ||
    String(eventOrCoupon.badge || '').toUpperCase() === 'INDIANPOKER' ||
    Boolean(eventOrCoupon.indianPokerResult)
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
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    combined.includes('indianpoker') ||
    combined.includes('indian poker') ||
    combined.includes('cyber poker')
  ) {
    return true;
  }

  return false;
}

/** Vérifie si un coupon (Simple ou Combiné entièrement IndianPoker) est un coupon IndianPoker */
export function isIndianPokerCouponOnly(coupon?: any): boolean {
  if (!coupon) return false;
  if (Array.isArray(coupon.events) && coupon.events.length > 0) {
    return coupon.events.every((ev: any) => isIndianPokerEvent(ev));
  }
  return isIndianPokerEvent(coupon);
}

export function normalizeIndianPokerPredictionLabel(rawPrediction?: string): string {
  const raw = String(rawPrediction || '1X2. V1').trim();
  if (!raw) return '1X2. V1';
  const cleaned = raw.replace(/^temps\s+r[ée]glementaire[\s,.:-]+/i, '').trim();
  const lower = cleaned.toLowerCase();

  const found = ALL_INDIAN_POKER_OPTIONS.find(
    (opt) =>
      opt.predictionLabel.toLowerCase() === lower ||
      opt.optionLabel.toLowerCase() === lower ||
      opt.predictionLabel.replace(/\.\s*/, ': ').toLowerCase() === lower
  );
  if (found) return found.predictionLabel;

  if (lower === 'v1' || lower === '1x2: v1' || lower === '1x2. v1') return '1X2. V1';
  if (lower === 'v2' || lower === '1x2: v2' || lower === '1x2. v2') return '1X2. V2';
  return cleaned;
}

export function formatIndianPokerCouponMarketLabel(
  rawPrediction?: string,
  regularTimePrefix = 'Temps réglementaire'
): string {
  const norm = normalizeIndianPokerPredictionLabel(rawPrediction);
  const colonForm = norm.replace(/^([^:.]+)\.\s*/, '$1: ');
  return `${regularTimePrefix}, ${colonForm}`;
}

export function findOfficialIndianPokerOdd(rawPrediction?: string): number | undefined {
  const norm = normalizeIndianPokerPredictionLabel(rawPrediction).toLowerCase();
  const match = ALL_INDIAN_POKER_OPTIONS.find(
    (opt) =>
      opt.predictionLabel.toLowerCase() === norm ||
      opt.optionLabel.toLowerCase() === norm
  );
  return match?.odd;
}

// ============================================================================
// ÉVALUATEUR DE MAIN DE 3 CARTES (3-CARD INDIANPOKER)
// Hiérarchie conforme aux cotes 1xBet :
// 0: Carte haute < 1: Une Paire (3.35) < 2: Couleur (9.95) < 3: Quinte (14) < 4: Brelan (180) < 5: Quinte flush (196)
// ============================================================================

export type IndianPokerHandRank = 0 | 1 | 2 | 3 | 4 | 5;

const RANK_ORDER: IndianPokerCard['rank'][] = [
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
  'K',
  'A',
];
const SUITS: IndianPokerCard['suit'][] = ['S', 'H', 'D', 'C'];

function rankVal(r: IndianPokerCard['rank']): number {
  return RANK_ORDER.indexOf(r) + 2; // 2..14
}

export interface EvaluatedIndianPokerHand {
  rank: IndianPokerHandRank;
  label: string;
  tieBreakers: number[];
}

export function evaluateIndianPokerHand(
  cards: IndianPokerCard[]
): EvaluatedIndianPokerHand {
  const safe = cards.slice(0, 3);
  const vals = safe.map((c) => rankVal(c.rank)).sort((a, b) => b - a);
  const suits = safe.map((c) => c.suit);
  const isFlush = suits.length === 3 && suits[0] === suits[1] && suits[1] === suits[2];

  const isRegularStraight =
    vals.length === 3 && vals[0] - vals[1] === 1 && vals[1] - vals[2] === 1;
  const isWheelStraight =
    vals.length === 3 && vals[0] === 14 && vals[1] === 3 && vals[2] === 2;
  const isStraight = isRegularStraight || isWheelStraight;
  const straightHigh = isWheelStraight ? 3 : vals[0];

  const isThree = vals.length === 3 && vals[0] === vals[1] && vals[1] === vals[2];

  // 5. Quinte flush
  if (isFlush && isStraight) {
    return { rank: 5, label: 'Quinte flush', tieBreakers: [straightHigh] };
  }
  // 4. Brelan
  if (isThree) {
    return { rank: 4, label: 'Brelan', tieBreakers: [vals[0]] };
  }
  // 3. Quinte
  if (isStraight) {
    return { rank: 3, label: 'Quinte', tieBreakers: [straightHigh] };
  }
  // 2. Couleur
  if (isFlush) {
    return { rank: 2, label: 'Couleur', tieBreakers: vals };
  }
  // 1. Une Paire
  if (vals.length === 3 && (vals[0] === vals[1] || vals[1] === vals[2])) {
    const pairVal = vals[1];
    const kicker = vals[0] === vals[1] ? vals[2] : vals[0];
    return { rank: 1, label: 'Une Paire', tieBreakers: [pairVal, kicker] };
  }
  // 0. Carte haute
  return { rank: 0, label: 'Carte haute', tieBreakers: vals };
}

export function compareIndianPokerHands(
  h1: EvaluatedIndianPokerHand,
  h2: EvaluatedIndianPokerHand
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

export function buildIndianPokerResultFromCards(
  player1Cards: IndianPokerCard[],
  player2Cards: IndianPokerCard[]
): IndianPokerRoundResult {
  const e1 = evaluateIndianPokerHand(player1Cards);
  const e2 = evaluateIndianPokerHand(player2Cards);
  const cmp = compareIndianPokerHands(e1, e2);
  const winner: 1 | 2 = cmp >= 0 ? 1 : 2;
  const winningHand = winner === 1 ? e1 : e2;

  return {
    player1Cards: player1Cards.slice(0, 3),
    player2Cards: player2Cards.slice(0, 3),
    player1Combo: e1.label,
    player2Combo: e2.label,
    winner,
    winningCombo: winningHand.label,
    winnerLine: winner === 1 ? 'Le joueur 1 gagne ;' : 'Le joueur 2 gagne ;',
    winningComboLine: `Combinaison gagnante : ${winningHand.label}`,
    score1: winner === 1 ? 1 : 0,
    score2: winner === 2 ? 1 : 0,
  };
}

// ============================================================================
// GÉNÉRATEUR DÉTERMINISTE DE 6 CARTES DISTINCTES COHÉRENTES AVEC LE PRONOSTIC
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

function cardKey(c: IndianPokerCard): string {
  return `${c.rank}${c.suit}`;
}

function generate3CardHandOfRank(
  targetRank: IndianPokerHandRank,
  used: Set<string>,
  rand: () => number,
  preferHigh: boolean
): IndianPokerCard[] | null {
  const pickSuit = (exclude: IndianPokerCard['suit'][] = []): IndianPokerCard['suit'] => {
    const avail = SUITS.filter((s) => !exclude.includes(s));
    return avail[Math.floor(rand() * avail.length)] || 'S';
  };

  for (let attempt = 0; attempt < 40; attempt++) {
    let cards: IndianPokerCard[] = [];

    if (targetRank === 5) {
      // Quinte flush
      const suit = pickSuit();
      const startIdx = preferHigh
        ? 5 + Math.floor(rand() * 6) // 7-8-9 .. Q-K-A
        : Math.floor(rand() * 6);
      cards = [
        { rank: RANK_ORDER[startIdx], suit },
        { rank: RANK_ORDER[startIdx + 1], suit },
        { rank: RANK_ORDER[startIdx + 2], suit },
      ];
    } else if (targetRank === 4) {
      // Brelan
      const rIdx = preferHigh
        ? 6 + Math.floor(rand() * 7)
        : Math.floor(rand() * 6);
      const r = RANK_ORDER[rIdx];
      const dropSuit = Math.floor(rand() * 4);
      cards = SUITS.filter((_, i) => i !== dropSuit).map((suit) => ({ rank: r, suit }));
    } else if (targetRank === 3) {
      // Quinte (pas couleur)
      const startIdx = preferHigh
        ? 5 + Math.floor(rand() * 6)
        : Math.floor(rand() * 6);
      const s1 = pickSuit();
      const s2 = pickSuit([s1]);
      const s3 = pickSuit();
      cards = [
        { rank: RANK_ORDER[startIdx], suit: s1 },
        { rank: RANK_ORDER[startIdx + 1], suit: s2 },
        { rank: RANK_ORDER[startIdx + 2], suit: s3 },
      ];
    } else if (targetRank === 2) {
      // Couleur (non-quinte)
      const suit = pickSuit();
      const idxs: number[] = [];
      const minI = preferHigh ? 3 : 0;
      const maxI = preferHigh ? 12 : 9;
      while (idxs.length < 3) {
        const candidate = minI + Math.floor(rand() * (maxI - minI + 1));
        if (!idxs.includes(candidate)) idxs.push(candidate);
      }
      cards = idxs.map((i) => ({ rank: RANK_ORDER[i], suit }));
    } else if (targetRank === 1) {
      // Une Paire
      const pairIdx = preferHigh
        ? 6 + Math.floor(rand() * 7)
        : Math.floor(rand() * 6);
      let kickIdx = Math.floor(rand() * 13);
      while (kickIdx === pairIdx) kickIdx = (kickIdx + 1) % 13;
      const s1 = pickSuit();
      const s2 = pickSuit([s1]);
      const s3 = pickSuit();
      cards = [
        { rank: RANK_ORDER[pairIdx], suit: s1 },
        { rank: RANK_ORDER[kickIdx], suit: s3 },
        { rank: RANK_ORDER[pairIdx], suit: s2 },
      ];
    } else {
      // Carte haute (3 rangs distincts, ni couleur, ni quinte)
      const minI = preferHigh ? 4 : 0;
      const maxI = preferHigh ? 12 : 9;
      const idxs: number[] = [];
      while (idxs.length < 3) {
        const c = minI + Math.floor(rand() * (maxI - minI + 1));
        if (!idxs.includes(c)) idxs.push(c);
      }
      const s1 = pickSuit();
      const s2 = pickSuit([s1]);
      const s3 = pickSuit();
      cards = [
        { rank: RANK_ORDER[idxs[0]], suit: s1 },
        { rank: RANK_ORDER[idxs[1]], suit: s2 },
        { rank: RANK_ORDER[idxs[2]], suit: s3 },
      ];
    }

    if (cards.some((c) => used.has(cardKey(c)))) continue;
    const keys = new Set(cards.map(cardKey));
    if (keys.size !== 3) continue;
    const ev = evaluateIndianPokerHand(cards);
    if (ev.rank === targetRank) return cards;
  }

  return null;
}

function detectRankFromIndianPokerPred(predLower: string): IndianPokerHandRank | null {
  if (predLower.includes('quinte flush')) return 5;
  if (predLower.includes('brelan')) return 4;
  if (predLower.includes('quinte')) return 3;
  if (predLower.includes('couleur')) return 2;
  if (predLower.includes('une paire') || predLower.includes('paire')) return 1;
  if (predLower.includes('carte haute')) return 0;
  return null;
}

export function generateIndianPokerDrawForPrediction(
  prediction: string,
  isWin: boolean,
  seedInput?: string
): IndianPokerRoundResult {
  const norm = normalizeIndianPokerPredictionLabel(prediction);
  const lower = norm.toLowerCase();
  const rand = seededRng(`${seedInput || 'indianpoker'}:${norm}:${isWin ? 'W' : 'L'}`);

  const wantsV1 = /\bv1\b/i.test(lower);
  const wantsV2 = /\bv2\b/i.test(lower);
  const targetRank = detectRankFromIndianPokerPred(lower);

  const buildMatch = (
    winPlayer: 1 | 2,
    winRank: IndianPokerHandRank,
    loseRank: IndianPokerHandRank
  ): IndianPokerRoundResult => {
    for (let attempt = 0; attempt < 25; attempt++) {
      const used = new Set<string>();
      const wCards = generate3CardHandOfRank(winRank, used, rand, true);
      if (!wCards) continue;
      wCards.forEach((c) => used.add(cardKey(c)));
      const lCards = generate3CardHandOfRank(loseRank, used, rand, false);
      if (!lCards) continue;
      const ew = evaluateIndianPokerHand(wCards);
      const el = evaluateIndianPokerHand(lCards);
      if (ew.rank === winRank && compareIndianPokerHands(ew, el) > 0) {
        return winPlayer === 1
          ? buildIndianPokerResultFromCards(wCards, lCards)
          : buildIndianPokerResultFromCards(lCards, wCards);
      }
    }

    // Fallback garanti sans collision
    const fallbackWin: IndianPokerCard[] =
      winRank === 5
        ? [
            { rank: 'Q', suit: 'H' },
            { rank: 'K', suit: 'H' },
            { rank: 'A', suit: 'H' },
          ]
        : winRank === 4
          ? [
              { rank: 'K', suit: 'S' },
              { rank: 'K', suit: 'H' },
              { rank: 'K', suit: 'D' },
            ]
          : winRank === 3
            ? [
                { rank: '10', suit: 'S' },
                { rank: 'J', suit: 'D' },
                { rank: 'Q', suit: 'C' },
              ]
            : winRank === 2
              ? [
                  { rank: 'A', suit: 'D' },
                  { rank: '9', suit: 'D' },
                  { rank: '4', suit: 'D' },
                ]
              : winRank === 1
                ? [
                    { rank: 'Q', suit: 'S' },
                    { rank: 'Q', suit: 'H' },
                    { rank: '8', suit: 'C' },
                  ]
                : [
                    { rank: '8', suit: 'S' },
                    { rank: '7', suit: 'D' },
                    { rank: 'Q', suit: 'D' },
                  ];
    const fallbackLose: IndianPokerCard[] = [
      { rank: '7', suit: 'H' },
      { rank: 'J', suit: 'H' },
      { rank: '5', suit: 'C' },
    ];
    return winPlayer === 1
      ? buildIndianPokerResultFromCards(fallbackWin, fallbackLose)
      : buildIndianPokerResultFromCards(fallbackLose, fallbackWin);
  };

  // Cas 1 : Résultat Et Main Gagnante
  if ((wantsV1 || wantsV2) && targetRank !== null) {
    const predWinner: 1 | 2 = wantsV2 ? 2 : 1;
    if (isWin) {
      const loseRank: IndianPokerHandRank =
        targetRank === 0 ? 0 : ((targetRank - 1) as IndianPokerHandRank);
      return buildMatch(predWinner, targetRank, loseRank);
    }
    const otherWinner: 1 | 2 = predWinner === 1 ? 2 : 1;
    const altRank: IndianPokerHandRank = targetRank === 1 ? 0 : 1;
    return buildMatch(otherWinner, altRank, 0);
  }

  // Cas 2 : Combinaison gagnante seule
  if (targetRank !== null) {
    const winner: 1 | 2 = rand() < 0.5 ? 1 : 2;
    if (isWin) {
      const loseRank: IndianPokerHandRank =
        targetRank === 0 ? 0 : ((targetRank - 1) as IndianPokerHandRank);
      return buildMatch(winner, targetRank, loseRank);
    }
    const otherRank: IndianPokerHandRank = targetRank === 0 ? 1 : 0;
    return buildMatch(winner, otherRank, 0);
  }

  // Cas 3 : 1X2 (V1 / V2)
  const predWinner: 1 | 2 = wantsV2 ? 2 : 1;
  const actualWinner: 1 | 2 = isWin ? predWinner : predWinner === 1 ? 2 : 1;
  const r = rand();
  const winRank: IndianPokerHandRank = r < 0.52 ? 0 : r < 0.84 ? 1 : r < 0.94 ? 2 : 3;
  const loseRank: IndianPokerHandRank = 0;
  return buildMatch(actualWinner, winRank, loseRank);
}

export function generateIndianPokerRoundNumber(offset = 0): string {
  const now = new Date();
  const mins = now.getHours() * 60 + now.getMinutes();
  const base = Math.max(101, (mins % 899) + 120);
  return String(base + offset);
}
