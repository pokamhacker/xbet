import React, { useId, useMemo } from 'react';
import { View } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  ClipPath,
  G,
  Path,
  Rect,
  Circle,
  Polygon,
  Text as SvgText,
} from 'react-native-svg';
import {
  CrestShape,
  CrestPattern,
  CrestSymbol,
  CrestConfig,
  isCrestUri,
  extractCrestMonogram,
  generateDeterministicCrestUri,
  generateRandomCrestUri,
  parseCrestUri,
} from '../../utils/crestUri';

export {
  isCrestUri,
  extractCrestMonogram,
  generateDeterministicCrestUri,
  generateRandomCrestUri,
  parseCrestUri,
};
export type { CrestShape, CrestPattern, CrestSymbol, CrestConfig };

function getShapePath(shape: CrestShape): string {
  switch (shape) {
    case 'modern':
      return 'M20 2 L35 6.5 L33.5 21 C32.2 29.5 26.8 34.8 20 38 C13.2 34.8 7.8 29.5 6.5 21 L5 6.5 Z';
    case 'round':
      return 'M20 2.5 A17.5 17.5 0 1 1 19.99 2.5 Z';
    case 'diamond':
      return 'M20 2 L36 14 L30 31.5 L20 38 L10 31.5 L4 14 Z';
    case 'banner':
      return 'M6 4 H34 V25.5 C34 31.5 27.5 35.8 20 38 C12.5 35.8 6 31.5 6 25.5 Z';
    case 'hexagon':
      return 'M20 2 L35 10.5 V29.5 L20 38 L5 29.5 V10.5 Z';
    case 'classic':
    default:
      return 'M20 2.2 L34.5 7.2 V19.2 C34.5 28.4 28.2 34.8 20 37.8 C11.8 34.8 5.5 28.4 5.5 19.2 V7.2 Z';
  }
}

const CrestSymbolArt: React.FC<{ symbol: CrestSymbol; color: string }> = ({ symbol, color }) => {
  switch (symbol) {
    case 'crown':
      return (
        <Path
          d="M13 15.5 L14.5 9.5 L17.5 12.5 L20 8.5 L22.5 12.5 L25.5 9.5 L27 15.5 Z"
          fill={color}
          stroke="rgba(0,0,0,0.28)"
          strokeWidth="0.6"
        />
      );
    case 'bolt':
      return (
        <Polygon
          points="21.5,7.5 15.5,14.5 19.3,14.5 18.2,19.5 24.5,12.2 20.5,12.2"
          fill={color}
          stroke="rgba(0,0,0,0.28)"
          strokeWidth="0.5"
        />
      );
    case 'ball':
      return (
        <G>
          <Circle cx="20" cy="13" r="4.6" fill="#FFFFFF" stroke="rgba(0,0,0,0.35)" strokeWidth="0.7" />
          <Polygon points="20,10.6 22.1,12.1 21.3,14.5 18.7,14.5 17.9,12.1" fill="#1E293B" />
        </G>
      );
    case 'chevron':
      return (
        <G>
          <Path d="M13.5 13 L20 9 L26.5 13 L26.5 15.6 L20 11.6 L13.5 15.6 Z" fill={color} />
          <Path d="M15 16.2 L20 13.2 L25 16.2 L25 18.2 L20 15.2 L15 18.2 Z" fill={color} opacity={0.85} />
        </G>
      );
    case 'trophy':
      return (
        <G>
          <Path
            d="M15.5 8.5 H24.5 V12.5 C24.5 14.8 22.5 16.2 20 16.2 C17.5 16.2 15.5 14.8 15.5 12.5 Z"
            fill={color}
            stroke="rgba(0,0,0,0.28)"
            strokeWidth="0.6"
          />
          <Rect x="18.8" y="16" width="2.4" height="2.2" fill={color} />
          <Rect x="16.8" y="18" width="6.4" height="1.4" rx="0.6" fill={color} />
        </G>
      );
    case 'star':
    default:
      return (
        <Polygon
          points="20,7.8 21.6,11.6 25.8,11.9 22.5,14.6 23.6,18.6 20,16.4 16.4,18.6 17.5,14.6 14.2,11.9 18.4,11.6"
          fill={color}
          stroke="rgba(0,0,0,0.28)"
          strokeWidth="0.55"
        />
      );
  }
};

export interface RandomCrestBadgeProps {
  uri: string;
  size?: number;
  fallbackName?: string;
}

export const RandomCrestBadge: React.FC<RandomCrestBadgeProps> = ({
  uri,
  size = 36,
  fallbackName,
}) => {
  const rawUid = useId();
  const safeUid = useMemo(() => rawUid.replace(/[^a-zA-Z0-9]/g, ''), [rawUid]);

  const config = useMemo(() => {
    const parsed = parseCrestUri(uri);
    if (parsed) return parsed;
    return parseCrestUri(generateDeterministicCrestUri(fallbackName || 'FC'))!;
  }, [uri, fallbackName]);

  const shapePath = useMemo(() => getShapePath(config.shape), [config.shape]);
  const clipId = `crestClip_${safeUid}`;
  const glossId = `crestGloss_${safeUid}`;

  const renderPattern = () => {
    switch (config.pattern) {
      case 'vstripes':
        return (
          <>
            <Rect x="0" y="0" width="40" height="40" fill={config.primary} />
            <Rect x="9" y="0" width="5.5" height="40" fill={config.secondary} opacity={0.92} />
            <Rect x="17.25" y="0" width="5.5" height="40" fill={config.secondary} opacity={0.92} />
            <Rect x="25.5" y="0" width="5.5" height="40" fill={config.secondary} opacity={0.92} />
          </>
        );
      case 'hstripes':
        return (
          <>
            <Rect x="0" y="0" width="40" height="40" fill={config.primary} />
            <Rect x="0" y="9" width="40" height="5.5" fill={config.secondary} opacity={0.92} />
            <Rect x="0" y="19" width="40" height="5.5" fill={config.secondary} opacity={0.92} />
            <Rect x="0" y="29" width="40" height="5.5" fill={config.secondary} opacity={0.92} />
          </>
        );
      case 'diagonal':
        return (
          <>
            <Rect x="0" y="0" width="40" height="40" fill={config.primary} />
            <Polygon points="-4,34 34,-4 44,6 6,44" fill={config.secondary} opacity={0.92} />
          </>
        );
      case 'halves':
        return (
          <>
            <Rect x="0" y="0" width="20" height="40" fill={config.primary} />
            <Rect x="20" y="0" width="20" height="40" fill={config.secondary} />
          </>
        );
      case 'quarters':
        return (
          <>
            <Rect x="0" y="0" width="20" height="20" fill={config.primary} />
            <Rect x="20" y="20" width="20" height="20" fill={config.primary} />
            <Rect x="20" y="0" width="20" height="20" fill={config.secondary} />
            <Rect x="0" y="20" width="20" height="20" fill={config.secondary} />
          </>
        );
      case 'solid':
      default:
        return <Rect x="0" y="0" width="40" height="40" fill={config.primary} />;
    }
  };

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} viewBox="0 0 40 40">
        <Defs>
          <ClipPath id={clipId}>
            <Path d={shapePath} />
          </ClipPath>
          <LinearGradient id={glossId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.34" />
            <Stop offset="48%" stopColor="#FFFFFF" stopOpacity="0.04" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
          </LinearGradient>
        </Defs>

        {/* Corps clippé avec motif de club */}
        <G clipPath={`url(#${clipId})`}>
          {renderPattern()}
          {/* Bandeau sombre élégant pour la lisibilité du monogramme */}
          <Rect x="2" y="21" width="36" height="10.5" fill="rgba(10, 15, 28, 0.78)" />
          <Rect x="2" y="20.5" width="36" height="0.9" fill={config.accent} />
          <Rect x="2" y="31.2" width="36" height="0.8" fill={config.accent} opacity={0.8} />
          {/* Reflet glossy subtil */}
          <Rect x="0" y="0" width="40" height="40" fill={`url(#${glossId})`} />
        </G>

        {/* Symbole en haut du blason */}
        <CrestSymbolArt symbol={config.symbol} color={config.accent} />

        {/* Monogramme 2-3 lettres */}
        <SvgText
          x="20"
          y="29"
          fill="#FFFFFF"
          fontSize={config.label.length >= 3 ? '8.6' : '9.8'}
          fontWeight="900"
          textAnchor="middle"
          letterSpacing="0.5"
        >
          {config.label}
        </SvgText>

        {/* Contour métallique / doré du blason */}
        <Path
          d={shapePath}
          fill="none"
          stroke={config.accent}
          strokeWidth="1.9"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
};

export default RandomCrestBadge;
