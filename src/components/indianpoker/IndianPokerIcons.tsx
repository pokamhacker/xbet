import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, {
  Circle,
  Rect,
  Path,
  G,
  Defs,
  RadialGradient,
  LinearGradient,
  Stop,
  Text as SvgText,
} from 'react-native-svg';
import { IndianPokerCard } from '../../types/bet';

// ============================================================================
// 1. ICÔNE OFFICIELLE INDIANPOKER (JETON POKER "1X" / JETON ÉTOILE OR)
//    Fidèle pixel pour pixel aux captures photo_2026-12-24_09-54-54 / 09-55-04
// ============================================================================
export const IndianPokerChipIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
  variant?: 'monochrome' | 'gold-star' | 'slate-star';
}> = ({
  size = 20,
  color = '#68829A',
  cutoutColor = '#FFFFFF',
  variant = 'monochrome',
}) => {
  if (variant === 'gold-star') {
    // Badge sombre vue Live : jeton or vif #F5D01E avec 6 encoches noires et étoile au centre
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Circle cx="14" cy="14" r="12" fill="#F5D01E" />
        {/* 6 encoches noires autour de la couronne */}
        <Rect x="12.5" y="1.8" width="3" height="3.2" rx="0.8" fill="#16211B" />
        <Rect x="12.5" y="23" width="3" height="3.2" rx="0.8" fill="#16211B" />
        <G transform="rotate(60 14 14)">
          <Rect x="12.5" y="1.8" width="3" height="3.2" rx="0.8" fill="#16211B" />
          <Rect x="12.5" y="23" width="3" height="3.2" rx="0.8" fill="#16211B" />
        </G>
        <G transform="rotate(120 14 14)">
          <Rect x="12.5" y="1.8" width="3" height="3.2" rx="0.8" fill="#16211B" />
          <Rect x="12.5" y="23" width="3" height="3.2" rx="0.8" fill="#16211B" />
        </G>
        {/* Disque central sombre + étoile jaune */}
        <Circle cx="14" cy="14" r="7.2" fill="#16211B" stroke="#F5D01E" strokeWidth="1" />
        <Path
          d="M14 8.6L15.55 11.75L19 12.25L16.5 14.7L17.1 18.15L14 16.5L10.9 18.15L11.5 14.7L9 12.25L12.45 11.75L14 8.6Z"
          fill="#F5D01E"
        />
      </Svg>
    );
  }

  if (variant === 'slate-star') {
    // Jeton gris-bleu avec étoile (carte "IndianPoker. 533" en bas de vue match terminé)
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        <Circle cx="14" cy="14" r="11.5" fill={color} />
        <Rect x="12.6" y="2.2" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
        <Rect x="12.6" y="22.7" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
        <G transform="rotate(60 14 14)">
          <Rect x="12.6" y="2.2" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
          <Rect x="12.6" y="22.7" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
        </G>
        <G transform="rotate(120 14 14)">
          <Rect x="12.6" y="2.2" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
          <Rect x="12.6" y="22.7" width="2.8" height="3.1" rx="0.8" fill={cutoutColor} />
        </G>
        <Circle cx="14" cy="14" r="6.7" fill={cutoutColor} />
        <Path
          d="M14 9.2L15.3 11.9L18.2 12.3L16.1 14.35L16.6 17.25L14 15.85L11.4 17.25L11.9 14.35L9.8 12.3L12.7 11.9L14 9.2Z"
          fill={color}
        />
      </Svg>
    );
  }

  // Version monochrome officielle "1X" chip (Coupon, Historique, Détails — ip_avatar_zoom.png)
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      {/* Couronne extérieure du jeton */}
      <Circle cx="14" cy="14" r="11.8" fill={color} />
      {/* 4 encoches rectangulaires blanches à 12h, 3h, 6h, 9h */}
      <Rect x="10.8" y="3.3" width="6.4" height="2.2" rx="1.1" fill={cutoutColor} />
      <Rect x="10.8" y="22.5" width="6.4" height="2.2" rx="1.1" fill={cutoutColor} />
      <Rect x="3.3" y="10.8" width="2.2" height="6.4" rx="1.1" fill={cutoutColor} />
      <Rect x="22.5" y="10.8" width="2.2" height="6.4" rx="1.1" fill={cutoutColor} />
      {/* Disque central clair */}
      <Circle cx="14" cy="14" r="6.9" fill={cutoutColor} />
      {/* Inscription nette "1X" au centre */}
      <SvgText
        x="14"
        y="17.2"
        textAnchor="middle"
        fill={color}
        fontSize="8.8"
        fontWeight="900"
        letterSpacing="-0.3"
      >
        1X
      </SvgText>
    </Svg>
  );
};

// ============================================================================
// 2. CARTE À JOUER INDIANPOKER RÉALISTE (8♠, 7♦, Q♦ | 7♥, J♥, 5♣ — photo 09-55-04)
// ============================================================================
const SuitVector: React.FC<{
  suit: IndianPokerCard['suit'];
  size: number;
  color: string;
}> = ({ suit, size, color }) => {
  if (suit === 'H') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 21.35L10.55 20.03C5.4 15.36 2 12.28 2 8.5C2 5.42 4.42 3 7.5 3C9.24 3 10.91 3.81 12 5.09C13.09 3.81 14.76 3 16.5 3C19.58 3 22 5.42 22 8.5C22 12.28 18.6 15.36 13.45 20.04L12 21.35Z"
          fill={color}
        />
      </Svg>
    );
  }
  if (suit === 'D') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d="M12 2L20 12L12 22L4 12L12 2Z" fill={color} />
      </Svg>
    );
  }
  if (suit === 'S') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2C9.2 6 4 9.8 4 13.8C4 16.4 6 18.2 8.2 18.2C9.5 18.2 10.6 17.6 11.3 16.7C11.1 18.6 10.4 20.2 9 21.5H15C13.6 20.2 12.9 18.6 12.7 16.7C13.4 17.6 14.5 18.2 15.8 18.2C18 18.2 20 16.4 20 13.8C20 9.8 14.8 6 12 2Z"
          fill={color}
        />
      </Svg>
    );
  }
  // Clubs (C)
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="7.2" r="4.2" fill={color} />
      <Circle cx="7.4" cy="13.2" r="4" fill={color} />
      <Circle cx="16.6" cy="13.2" r="4" fill={color} />
      <Path d="M11 13.5H13L14.8 21.2H9.2L11 13.5Z" fill={color} />
    </Svg>
  );
};

export const IndianPokerPlayingCard: React.FC<{
  card: IndianPokerCard;
  width?: number;
  height?: number;
}> = ({ card, width = 44, height = 62 }) => {
  const isRed = card.suit === 'H' || card.suit === 'D';
  const ink = isRed ? '#DC2626' : '#111827';
  const rankFont = card.rank === '10' ? Math.round(width * 0.27) : Math.round(width * 0.31);

  return (
    <View style={[styles.playingCard, { width, height }]}>
      {/* Coin haut-gauche : rang + petite enseigne */}
      <View style={styles.cardCorner}>
        <Text
          style={[
            styles.cardRank,
            { color: ink, fontSize: rankFont, lineHeight: rankFont + 1 },
          ]}
          allowFontScaling={false}
        >
          {card.rank}
        </Text>
        <SuitVector suit={card.suit} size={Math.round(width * 0.22)} color={ink} />
      </View>

      {/* Grande enseigne centrée en bas-droite */}
      <View style={styles.cardCenterSuit}>
        <SuitVector suit={card.suit} size={Math.round(width * 0.52)} color={ink} />
      </View>
    </View>
  );
};

// ============================================================================
// 3. EN-TÊTE CASINO VERT CYBER POKER (JETONS 25 / 100 / 500 + CARTES EN FILIGRANE)
// ============================================================================
export const IndianPokerCasinoHeaderArt: React.FC<{
  width: number;
  height: number;
}> = ({ width, height }) => (
  <Svg
    width={width}
    height={height}
    viewBox="0 0 400 280"
    preserveAspectRatio="xMidYMid slice"
    style={StyleSheet.absoluteFill}
  >
    <Defs>
      <LinearGradient id="ipBgGrad" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0%" stopColor="#2E7D54" stopOpacity="1" />
        <Stop offset="55%" stopColor="#1F6F49" stopOpacity="1" />
        <Stop offset="100%" stopColor="#2BC184" stopOpacity="1" />
      </LinearGradient>
      <RadialGradient id="ipChipGlow" cx="50%" cy="28%" r="65%">
        <Stop offset="0%" stopColor="#55B985" stopOpacity="0.32" />
        <Stop offset="100%" stopColor="#14442C" stopOpacity="0" />
      </RadialGradient>
    </Defs>

    <Rect x="0" y="0" width="400" height="280" fill="url(#ipBgGrad)" />
    <Rect x="0" y="0" width="400" height="280" fill="url(#ipChipGlow)" />

    {/* Cartes à jouer en éventail en arrière-plan */}
    <G transform="rotate(-14 230 95)" opacity={0.22}>
      <Rect x="165" y="10" width="90" height="135" rx="10" fill="#E2F5EB" />
      <Path d="M210 54L224 72L210 90L196 72Z" fill="#0F3B26" />
    </G>
    <G transform="rotate(11 305 105)" opacity={0.22}>
      <Rect x="255" y="18" width="90" height="135" rx="10" fill="#D5EFE1" />
      <Path
        d="M300 68C294 58 282 62 284 74C286 82 296 89 300 94C304 89 314 82 316 74C318 62 306 58 300 68Z"
        fill="#7F1D1D"
      />
    </G>

    {/* Jeton 25 en haut gauche */}
    <G opacity={0.34}>
      <Circle cx="110" cy="36" r="52" fill="#84A939" stroke="#C5E063" strokeWidth="6" strokeDasharray="12 10" />
      <Circle cx="110" cy="36" r="34" fill="#2A5B37" />
      <SvgText x="110" y="45" textAnchor="middle" fill="#D9F0B8" fontSize="24" fontWeight="900">
        25
      </SvgText>
    </G>

    {/* Jeton 500 au centre */}
    <G opacity={0.24}>
      <Circle cx="164" cy="148" r="54" fill="#1E5F47" stroke="#62B593" strokeWidth="6" strokeDasharray="14 10" />
      <Circle cx="164" cy="148" r="36" fill="#154735" />
      <SvgText x="164" y="157" textAnchor="middle" fill="#9BDCC0" fontSize="22" fontWeight="900">
        500
      </SvgText>
    </G>

    {/* Jeton 50 à droite */}
    <G opacity={0.22}>
      <Circle cx="352" cy="126" r="46" fill="#1D5942" stroke="#5EAE8C" strokeWidth="5" strokeDasharray="11 9" />
      <SvgText x="352" y="135" textAnchor="middle" fill="#A5E0C6" fontSize="21" fontWeight="900">
        50
      </SvgText>
    </G>
  </Svg>
);

const styles = StyleSheet.create({
  playingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 6,
    padding: 3.5,
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1.5 },
    shadowOpacity: 0.22,
    shadowRadius: 3,
    elevation: 2,
  },
  cardCorner: {
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 1,
  },
  cardRank: {
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  cardCenterSuit: {
    alignSelf: 'flex-end',
    marginRight: 2,
    marginBottom: 1,
  },
});
