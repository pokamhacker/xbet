export type BetStatus = 'Accepté' | 'En cours' | 'Payé' | 'Gagné' | 'Gain' | 'Perdu' | 'Perte' | 'Annulé' | 'Vendu';
export type BetType = 'Simple' | 'Combiné' | 'Système';

export interface PokerHandDistribution {
  id: number;
  cards: string;
}

export interface PokerRoundResult {
  hands: PokerHandDistribution[];
  board: string;
  winnerLabel: string;
  combinationName?: string;
}

export interface MKRoundDetails {
  roundNum: number;
  winner: string;
  victoryType: 'Brutality' | 'Fatality' | 'Normal' | 'Flawless Victory';
}

export interface MKRoundResult {
  rounds: MKRoundDetails[];
  finalWinner: string;
}

export interface YahtzeeRoundResult {
  player1Dice: number[];
  player2Dice: number[];
  player1Combo: string;
  player2Combo: string;
  winner: 1 | 2 | 0; // 1 = Player 1, 2 = Player 2, 0 = Match nul
  winningCombo: string;
  winnerLine: string; // Ex: "Le joueur 1 gagne ;"
  winningComboLine: string; // Ex: "Combinaison gagnante : Deux paires"
  diceLine: string; // Ex: "1,5,1,4,5 - 4,3,6,4,2"
  score1: number;
  score2: number;
}

export interface IndianPokerCard {
  rank: '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A';
  suit: 'S' | 'H' | 'D' | 'C'; // Spades, Hearts, Diamonds, Clubs
}

export interface IndianPokerRoundResult {
  player1Cards: IndianPokerCard[];
  player2Cards: IndianPokerCard[];
  player1Combo: string; // Ex: "Carte haute", "Une Paire", "Couleur", "Quinte", "Brelan", "Quinte flush"
  player2Combo: string;
  winner: 1 | 2; // IndianPoker 1X2 has V1 / V2
  winningCombo: string;
  winnerLine: string; // Ex: "Le joueur 1 gagne ;"
  winningComboLine: string; // Ex: "Combinaison gagnante : Carte haute"
  score1: number;
  score2: number;
}

export interface MatchEvent {
  id: string;
  sport: string;
  league: string;
  date: string;
  startDate?: string;
  matchTime?: string;
  matchDate?: string;
  homeTeam: { name: string; logo?: string };
  awayTeam: { name: string; logo?: string };
  prediction: string;
  odd: number;
  actualScore?: string;
  finalScore?: string;
  scoreFinal?: string;
  halftimeScore?: string;
  scoreDetail?: string;
  status: BetStatus;
  roundCode?: string;
  badge?: string;
  isLive?: boolean;
  isFifa?: boolean;
  isPoker?: boolean;
  isYahtzee?: boolean;
  isIndianPoker?: boolean;
  gameCategory?: 'sports' | 'poker' | 'yahtzee' | 'indianpoker' | 'mortalkombat' | 'apple' | 'crash' | 'esports';
  pokerResult?: PokerRoundResult;
  mkResult?: MKRoundResult;
  yahtzeeResult?: YahtzeeRoundResult;
  indianPokerResult?: IndianPokerRoundResult;
  betId?: string;
  sportCategory?: string;
  tournamentName?: string;
  eventDate?: string;
  elapsed?: number;
  elapsedSeconds?: number;
  durationSeconds?: number;
  fixture?: any;
}

export interface BetSlip {
  id: string; // 11 digits starting with 85
  userId?: string; // ID utilisateur relié (clé étrangère)
  ticketNumber?: string; // Numéro unique de ticket
  createdAt: string;
  startDate?: string;
  matchTime?: string;
  matchDate?: string;
  type: BetType;
  eventsCount: number;
  completedCount: number;
  totalOdds: number;
  stake: number;
  potentialPayout: number;
  actualPayout?: number;
  status: BetStatus;
  events: MatchEvent[];
  isForSale?: boolean;
  canSell?: boolean;
  cashoutAmount?: number;
  sellPrice?: number | string;
  shareCode?: string;
  league?: string;
  badge?: string;
  sport?: string;
  isLive?: boolean;
  gameCategory?: 'sports' | 'poker' | 'yahtzee' | 'indianpoker' | 'mortalkombat' | 'apple' | 'crash' | 'esports';
  drawNumber?: string;
  roundCode?: string;
  pokerResult?: PokerRoundResult;
  mkResult?: MKRoundResult;
  yahtzeeResult?: YahtzeeRoundResult;
  indianPokerResult?: IndianPokerRoundResult;
  isUserCreated?: boolean;
}

export interface CustomLeague {
  id: string;
  name: string;
  sport: string;
  country?: string;
  icon?: string;
  logo?: string;
  category?: string;
}

export interface CustomTeam {
  id: string;
  leagueId: string;
  name: string;
  logo?: string;
  country?: string;
  shortName?: string;
}

