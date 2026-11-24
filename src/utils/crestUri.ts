export type CrestShape = 'classic' | 'modern' | 'round' | 'diamond' | 'banner' | 'hexagon';
export type CrestPattern = 'solid' | 'vstripes' | 'hstripes' | 'diagonal' | 'halves' | 'quarters';
export type CrestSymbol = 'star' | 'crown' | 'bolt' | 'ball' | 'chevron' | 'trophy';

export interface CrestConfig {
  shape: CrestShape;
  pattern: CrestPattern;
  primary: string;
  secondary: string;
  accent: string;
  symbol: CrestSymbol;
  label: string;
}

const CREST_SHAPES: CrestShape[] = ['classic', 'modern', 'round', 'diamond', 'banner', 'hexagon'];
const CREST_PATTERNS: CrestPattern[] = ['vstripes', 'diagonal', 'halves', 'quarters', 'hstripes', 'solid'];
const CREST_SYMBOLS: CrestSymbol[] = ['star', 'crown', 'bolt', 'ball', 'chevron', 'trophy'];

const CREST_PALETTES: Array<{ primary: string; secondary: string; accent: string }> = [
  { primary: '1D4ED8', secondary: 'FFFFFF', accent: 'FBBF24' },
  { primary: 'B91C1C', secondary: 'FFFFFF', accent: 'FDE047' },
  { primary: '047857', secondary: 'F8FAFC', accent: 'FCD34D' },
  { primary: '111827', secondary: 'D97706', accent: 'FDE68A' },
  { primary: '6D28D9', secondary: 'F8FAFC', accent: '38BDF8' },
  { primary: '0F172A', secondary: '0EA5E9', accent: 'FACC15' },
  { primary: 'C2410C', secondary: '1E293B', accent: 'FED7AA' },
  { primary: '881337', secondary: 'FDE68A', accent: 'FFFFFF' },
  { primary: '0F766E', secondary: 'F0FDFA', accent: 'F59E0B' },
  { primary: '1E3A8A', secondary: 'DC2626', accent: 'FDE047' },
  { primary: '15803D', secondary: '14532D', accent: 'BEF264' },
  { primary: '312E81', secondary: 'E0E7FF', accent: 'F472B6' },
  { primary: '991B1B', secondary: '111827', accent: 'FBBF24' },
  { primary: '0369A1', secondary: 'BAE6FD', accent: 'FFFFFF' },
  { primary: 'A16207', secondary: '1C1917', accent: 'FEF08A' },
  { primary: '4338CA', secondary: 'F97316', accent: 'FFFFFF' },
  { primary: '701A75', secondary: 'FDF4FF', accent: 'F59E0B' },
  { primary: '166534', secondary: 'FFFFFF', accent: 'EF4444' },
];

export function isCrestUri(uri?: string | null): boolean {
  return typeof uri === 'string' && uri.trim().startsWith('crest:');
}

export function extractCrestMonogram(name: string, shortName?: string): string {
  const cleanShort = (shortName || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 3);
  if (cleanShort.length >= 2) return cleanShort;
  const cleaned = (name || 'FC')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(FC|AC|SC|AS|CD|US|CS|RC|CA|UD|CF|IF|BK|SK|ES|JS|Club|Stade|Ligue|Coupe|Division|Super|Trophee)\b/gi, '')
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  const fallback = (cleaned || name || 'FC').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return fallback.slice(0, 3) || 'FC';
}

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/**
 * Génère une URI de blason SVG aléatoire déterministe (cohérente entre redémarrages)
 */
export function generateDeterministicCrestUri(
  name: string,
  shortName?: string,
  salt: number = 0,
  isLeague: boolean = false
): string {
  const seed = hashString(`${name.toLowerCase()}::${shortName || ''}::${salt}`);
  const shape = isLeague
    ? CREST_SHAPES[(seed + 2) % CREST_SHAPES.length]
    : CREST_SHAPES[seed % CREST_SHAPES.length];
  const pattern = CREST_PATTERNS[(seed >>> 4) % CREST_PATTERNS.length];
  const palette = CREST_PALETTES[(seed >>> 8) % CREST_PALETTES.length];
  const symbol: CrestSymbol = isLeague
    ? (['trophy', 'crown', 'star', 'ball'] as CrestSymbol[])[(seed >>> 13) % 4]
    : CREST_SYMBOLS[(seed >>> 13) % CREST_SYMBOLS.length];
  const label = extractCrestMonogram(name, shortName);

  return `crest:${shape}:${pattern}:${palette.primary}:${palette.secondary}:${palette.accent}:${symbol}:${label}`;
}

/**
 * Génère une URI de blason SVG purement aléatoire
 */
export function generateRandomCrestUri(
  name: string,
  shortName?: string,
  isLeague: boolean = false
): string {
  const randomSalt = Math.floor(Math.random() * 1_000_000);
  return generateDeterministicCrestUri(name, shortName, randomSalt, isLeague);
}

export function parseCrestUri(uri: string): CrestConfig | null {
  if (!isCrestUri(uri)) return null;
  const parts = uri.trim().split(':');
  if (parts.length < 8) return null;
  const shape = (CREST_SHAPES.includes(parts[1] as CrestShape) ? parts[1] : 'classic') as CrestShape;
  const pattern = (CREST_PATTERNS.includes(parts[2] as CrestPattern) ? parts[2] : 'vstripes') as CrestPattern;
  const primary = `#${parts[3].replace(/[^0-9a-fA-F]/g, '').slice(0, 6) || '1D4ED8'}`;
  const secondary = `#${parts[4].replace(/[^0-9a-fA-F]/g, '').slice(0, 6) || 'FFFFFF'}`;
  const accent = `#${parts[5].replace(/[^0-9a-fA-F]/g, '').slice(0, 6) || 'FBBF24'}`;
  const symbol = (CREST_SYMBOLS.includes(parts[6] as CrestSymbol) ? parts[6] : 'star') as CrestSymbol;
  const label = (parts[7] || 'FC').slice(0, 3).toUpperCase();

  return { shape, pattern, primary, secondary, accent, symbol, label };
}
