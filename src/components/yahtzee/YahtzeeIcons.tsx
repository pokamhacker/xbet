import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, {
  Path,
  Rect,
  Circle,
  G,
  Defs,
  LinearGradient,
  RadialGradient,
  Stop,
  ClipPath,
  Ellipse,
} from 'react-native-svg';

// ============================================================================
// 1. ICÔNE OFFICIELLE YAHTZEE (3 DÉS + GOBELET — fidèle aux captures 1xBet)
// ============================================================================
export const YahtzeeDiceIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
  variant?: 'monochrome' | 'color';
}> = ({
  size = 20,
  color = '#68829A',
  cutoutColor = '#FFFFFF',
  variant = 'monochrome',
}) => {
  if (variant === 'color') {
    // Version couleur dans le badge sombre de la vue match (dés blancs + gobelet rouge)
    return (
      <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
        {/* Dé haut gauche */}
        <G transform="rotate(-14 8 8)">
          <Rect x="3.5" y="3.5" width="9" height="9" rx="2.1" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.6" />
          <Circle cx="6.2" cy="6.2" r="1.05" fill="#1E293B" />
          <Circle cx="9.8" cy="9.8" r="1.05" fill="#1E293B" />
          <Circle cx="8" cy="8" r="1.05" fill="#1E293B" />
        </G>
        {/* Dé haut droite */}
        <G transform="rotate(14 17 7.5)">
          <Rect x="13" y="3" width="8.5" height="8.5" rx="2" fill="#F1F5F9" stroke="#CBD5E1" strokeWidth="0.6" />
          <Circle cx="15.5" cy="5.5" r="0.95" fill="#1E293B" />
          <Circle cx="19" cy="5.5" r="0.95" fill="#1E293B" />
          <Circle cx="15.5" cy="9" r="0.95" fill="#1E293B" />
          <Circle cx="19" cy="9" r="0.95" fill="#1E293B" />
        </G>
        {/* Dé bas gauche */}
        <G transform="rotate(8 9 19)">
          <Rect x="4.5" y="14.5" width="8.8" height="8.8" rx="2" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="0.6" />
          <Circle cx="7" cy="17" r="0.95" fill="#1E293B" />
          <Circle cx="10.8" cy="17" r="0.95" fill="#1E293B" />
          <Circle cx="8.9" cy="18.9" r="0.95" fill="#DC2626" />
          <Circle cx="7" cy="20.8" r="0.95" fill="#1E293B" />
          <Circle cx="10.8" cy="20.8" r="0.95" fill="#1E293B" />
        </G>
        {/* Gobelet rouge incliné en bas droite */}
        <G transform="rotate(-24 19.5 18.5)">
          <Path
            d="M15.2 13.5H23.8L22.5 24C22.3 24.8 21.5 25.3 19.5 25.3C17.5 25.3 16.7 24.8 16.5 24L15.2 13.5Z"
            fill="#DC2626"
          />
          <Ellipse cx="19.5" cy="13.5" rx="4.3" ry="1.45" fill="#991B1B" stroke="#F87171" strokeWidth="0.5" />
        </G>
      </Svg>
    );
  }

  // Version monochrome slate (Coupon, Historique, Détails) — reproduction exacte de yahtzee1.jpg / yz_avatar_zoom.png
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      {/* 1. Dé gauche droit (3 points en L : HG, HD, BG ; coin BD recouvert par le dé losange) */}
      <Rect x="2" y="9" width="10.2" height="10.2" rx="2.3" fill={color} />
      <Circle cx="4.9" cy="11.9" r="1.15" fill={cutoutColor} />
      <Circle cx="9.1" cy="11.9" r="1.15" fill={cutoutColor} />
      <Circle cx="4.9" cy="16.1" r="1.15" fill={cutoutColor} />

      {/* 2. Dé bas-centre incliné à 45° (face 1 point central) */}
      <G transform="rotate(45 13.8 19.6)">
        <Rect
          x="9.3"
          y="15.1"
          width="9"
          height="9"
          rx="2.1"
          fill={color}
          stroke={cutoutColor}
          strokeWidth="1.5"
        />
        <Circle cx="13.8" cy="19.6" r="1.25" fill={cutoutColor} />
      </G>

      {/* 3. Gobelet haut-droite incliné vers le bas-gauche (ouverture ovale blanche face aux dés) */}
      <G transform="rotate(-135 20.2 9.4)">
        <Path
          d="M15.8 4.4H24.6L23.5 13.6C23.3 14.8 22 15.6 20.2 15.6C18.4 15.6 17.1 14.8 16.9 13.6L15.8 4.4Z"
          fill={color}
        />
        <Ellipse
          cx="20.2"
          cy="14.2"
          rx="3.7"
          ry="1.75"
          fill={cutoutColor}
          stroke={color}
          strokeWidth="1.2"
        />
      </G>
    </Svg>
  );
};

// ============================================================================
// 2. AVATAR PLAYER 1 / PLAYER 2 (fidèle aux 3 écrans de référence)
// ============================================================================
export const YahtzeePlayerAvatar: React.FC<{
  size?: number;
  variant?: 'coupon' | 'detail' | 'live';
  isDark?: boolean;
}> = ({ size = 34, variant = 'detail', isDark = false }) => {
  if (variant === 'live') {
    // Avatar sur fond sombre semi-transparent (yahtzee3.jpg & Palette_de_cote.mp4)
    const innerSize = Math.round(size * 0.78);
    return (
      <View
        style={[
          styles.liveAvatarBox,
          {
            width: size,
            height: size,
            borderRadius: Math.round(size * 0.24),
          },
        ]}
      >
        <Svg width={innerSize} height={innerSize} viewBox="0 0 40 40" fill="none">
          <Defs>
            <ClipPath id="liveAvatarClip">
              <Circle cx="20" cy="20" r="18.5" />
            </ClipPath>
          </Defs>
          <Circle cx="20" cy="20" r="18.5" fill="#7D858C" />
          <G clipPath="url(#liveAvatarClip)">
            <Circle cx="20" cy="15.2" r="6.4" fill="#17201C" />
            <Path
              d="M7.5 36C8.8 27.6 13.6 24.4 20 24.4C26.4 24.4 31.2 27.6 32.5 36H7.5Z"
              fill="#17201C"
            />
          </G>
        </Svg>
      </View>
    );
  }

  if (variant === 'coupon') {
    // Silhouette buste blanc dans cercle gris clair (yahtzee.jpg)
    const circleBg = isDark ? '#3B4B5E' : '#C8CFD7';
    const figureColor = isDark ? '#E2E8F0' : '#FFFFFF';
    return (
      <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <Defs>
          <ClipPath id="couponAvatarClip">
            <Circle cx="20" cy="20" r="19" />
          </ClipPath>
        </Defs>
        <Circle cx="20" cy="20" r="19" fill={circleBg} />
        <G clipPath="url(#couponAvatarClip)">
          <Circle cx="20" cy="14.2" r="5.6" fill={figureColor} />
          <Path
            d="M11.8 39.5V27.6C11.8 23.6 15.1 21.4 20 21.4C24.9 21.4 28.2 23.6 28.2 27.6V39.5H11.8Z"
            fill={figureColor}
          />
        </G>
      </Svg>
    );
  }

  // Variante 'detail' : cercle gris-bleu contour + buste blanc (yahtzee1.jpg / yahtzee2.jpg)
  const ringBg = isDark ? '#3A4A5C' : '#B7C4D1';
  const figureColor = isDark ? '#1A2431' : '#FFFFFF';
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <Defs>
        <ClipPath id="detailAvatarClip">
          <Circle cx="20" cy="20" r="18.8" />
        </ClipPath>
      </Defs>
      <Circle cx="20" cy="20" r="18.8" fill={ringBg} />
      <G clipPath="url(#detailAvatarClip)">
        <Circle cx="20" cy="15.3" r="6.3" fill={figureColor} />
        <Path
          d="M7.2 35.8C8.8 27.4 13.7 24.4 20 24.4C26.3 24.4 31.2 27.4 32.8 35.8H7.2Z"
          fill={figureColor}
        />
      </G>
    </Svg>
  );
};

// ============================================================================
// 3. FACE DE DÉ RÉALISTE (BLANC PLAYER 1 / NOIR PLAYER 2 — fidèle à yahtzee3.jpg)
// ============================================================================
const PIP_POSITIONS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [
    [28, 28],
    [72, 72],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [28, 28],
    [72, 28],
    [28, 72],
    [72, 72],
  ],
  5: [
    [27, 27],
    [73, 27],
    [50, 50],
    [27, 73],
    [73, 73],
  ],
  6: [
    [28, 24],
    [72, 24],
    [28, 50],
    [72, 50],
    [28, 76],
    [72, 76],
  ],
};

export const YahtzeeDieFace: React.FC<{
  value: number;
  side: 'white' | 'black';
  highlighted?: boolean;
  size?: number;
}> = ({ value, side, highlighted = true, size = 32 }) => {
  const safeVal = Math.min(6, Math.max(1, Math.round(value || 1)));
  const pips = PIP_POSITIONS[safeVal] || PIP_POSITIONS[1];
  const slotPad = Math.max(2.5, Math.round(size * 0.1));
  const outerSize = size + slotPad * 2;

  const isWhite = side === 'white';

  const dieBg = highlighted
    ? isWhite
      ? '#F8FAFC'
      : '#14171A'
    : isWhite
      ? 'rgba(255, 255, 255, 0.11)'
      : 'rgba(6, 24, 16, 0.42)';

  const dieBorder = highlighted
    ? isWhite
      ? '#E2E8F0'
      : '#3B4249'
    : 'rgba(255, 255, 255, 0.08)';

  const pipColor = highlighted
    ? isWhite
      ? '#111827'
      : '#F8FAFC'
    : isWhite
      ? 'rgba(255, 255, 255, 0.28)'
      : 'rgba(255, 255, 255, 0.18)';

  const slotBorder = highlighted
    ? isWhite
      ? 'rgba(134, 239, 172, 0.42)'
      : 'rgba(148, 163, 184, 0.34)'
    : 'rgba(255, 255, 255, 0.09)';

  const slotBg = highlighted
    ? isWhite
      ? 'rgba(10, 54, 34, 0.58)'
      : 'rgba(10, 38, 26, 0.58)'
    : 'rgba(9, 44, 29, 0.42)';

  return (
    <View
      style={[
        styles.dieSlot,
        {
          width: outerSize,
          height: outerSize,
          borderRadius: Math.round(outerSize * 0.22),
          borderColor: slotBorder,
          backgroundColor: slotBg,
          padding: slotPad,
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <Rect
          x="3"
          y="3"
          width="94"
          height="94"
          rx="18"
          fill={dieBg}
          stroke={dieBorder}
          strokeWidth="3.5"
        />
        {highlighted && (
          <Rect
            x="9"
            y="8"
            width="82"
            height="18"
            rx="9"
            fill={isWhite ? '#FFFFFF' : 'rgba(255,255,255,0.09)'}
            opacity={isWhite ? 0.85 : 0.7}
          />
        )}
        {pips.map(([cx, cy], idx) => (
          <Circle
            key={idx}
            cx={cx}
            cy={cy}
            r={safeVal === 1 ? 10.5 : 8.5}
            fill={pipColor}
          />
        ))}
      </Svg>
    </View>
  );
};

// ============================================================================
// 4. GOBELETS BLANC (GAUCHE) & NOIR (DROITE) SUR LE TAPIS VERT (yahtzee3.jpg)
// ============================================================================
export const YahtzeeDiceCup: React.FC<{
  side: 'left' | 'right';
  size?: number;
}> = ({ side, size = 76 }) => {
  const isLeft = side === 'left';
  const gradId = isLeft ? 'whiteCupGrad' : 'blackCupGrad';
  const rimId = isLeft ? 'whiteCupRim' : 'blackCupRim';

  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="none"
      style={{
        transform: [{ rotate: isLeft ? '28deg' : '-28deg' }],
      }}
    >
      <Defs>
        <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor={isLeft ? '#D4DCE3' : '#090B0E'} />
          <Stop offset="35%" stopColor={isLeft ? '#FFFFFF' : '#3B424A'} />
          <Stop offset="75%" stopColor={isLeft ? '#E2E8F0' : '#171A1F'} />
          <Stop offset="100%" stopColor={isLeft ? '#94A3B8' : '#050709'} />
        </LinearGradient>
        <LinearGradient id={rimId} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={isLeft ? '#94A3B8' : '#050709'} />
          <Stop offset="100%" stopColor={isLeft ? '#CBD5E1' : '#2A3038'} />
        </LinearGradient>
      </Defs>

      {/* Corps du gobelet */}
      <Path
        d="M22 24H78L70 86C69.2 91 60.5 94 50 94C39.5 94 30.8 91 30 86L22 24Z"
        fill={`url(#${gradId})`}
      />
      {/* Rebord supérieur épais */}
      <Ellipse
        cx="50"
        cy="24"
        rx="28.5"
        ry="9.5"
        fill={isLeft ? '#F1F5F9' : '#2E343C'}
      />
      {/* Intérieur du gobelet */}
      <Ellipse
        cx="50"
        cy="24"
        rx="23.5"
        ry="6.6"
        fill={`url(#${rimId})`}
      />
      {/* Ligne décorative du col */}
      <Path
        d="M23.5 34C32 38 68 38 76.5 34"
        stroke={isLeft ? 'rgba(100,116,139,0.28)' : 'rgba(255,255,255,0.12)'}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </Svg>
  );
};

// ============================================================================
// 5. ILLUSTRATION D'EN-TÊTE CASINO VERT + DÉS + GOBELET (yahtzee3.jpg & f_01)
// ============================================================================
export const YahtzeeCasinoHeaderArt: React.FC<{
  width: number;
  height: number;
}> = ({ width, height }) => (
  <Svg
    width={width}
    height={height}
    viewBox="0 0 400 260"
    preserveAspectRatio="xMidYMid slice"
    style={StyleSheet.absoluteFill}
  >
    <Defs>
      <RadialGradient id="casinoBgGlow" cx="50%" cy="22%" r="72%">
        <Stop offset="0%" stopColor="#266B48" stopOpacity="1" />
        <Stop offset="55%" stopColor="#15472E" stopOpacity="1" />
        <Stop offset="100%" stopColor="#0D3120" stopOpacity="1" />
      </RadialGradient>
      <LinearGradient id="bgCupGrad" x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0%" stopColor="#5C6B43" stopOpacity="0.58" />
        <Stop offset="100%" stopColor="#1B3A26" stopOpacity="0.22" />
      </LinearGradient>
    </Defs>

    <Rect x="0" y="0" width="400" height="260" fill="url(#casinoBgGlow)" />

    {/* Silhouette gobelet incliné en haut gauche */}
    <G transform="rotate(-18 75 45)" opacity={0.62}>
      <Path
        d="M-15 -10 L130 -10 L118 115 C115 135 55 142 15 128 L-20 85 Z"
        fill="url(#bgCupGrad)"
      />
      <Ellipse cx="122" cy="54" rx="22" ry="62" fill="#0B2719" opacity={0.55} />
    </G>

    {/* Grand dé stylisé centre-gauche */}
    <G transform="rotate(14 155 68)" opacity={0.42}>
      <Rect x="112" y="24" width="84" height="84" rx="16" fill="#DCE8F2" />
      <Circle cx="136" cy="48" r="7" fill="#1D4ED8" />
      <Circle cx="172" cy="48" r="7" fill="#1D4ED8" />
      <Circle cx="154" cy="66" r="7" fill="#1D4ED8" />
      <Circle cx="136" cy="84" r="7" fill="#1D4ED8" />
      <Circle cx="172" cy="84" r="7" fill="#1D4ED8" />
    </G>

    {/* Grand dé stylisé centre-droit (points rouges & bleus) */}
    <G transform="rotate(-12 268 74)" opacity={0.42}>
      <Rect x="228" y="34" width="80" height="80" rx="16" fill="#E2E8F0" />
      <Circle cx="250" cy="56" r="6.8" fill="#DC2626" />
      <Circle cx="286" cy="56" r="6.8" fill="#DC2626" />
      <Circle cx="250" cy="92" r="6.8" fill="#DC2626" />
      <Circle cx="286" cy="92" r="6.8" fill="#DC2626" />
    </G>

    {/* Dé haut droite */}
    <G transform="rotate(26 346 38)" opacity={0.46}>
      <Rect x="304" y="-6" width="84" height="84" rx="16" fill="#CBD5E1" />
      <Circle cx="326" cy="14" r="6.5" fill="#1D4ED8" />
      <Circle cx="364" cy="14" r="6.5" fill="#1D4ED8" />
      <Circle cx="326" cy="36" r="6.5" fill="#1D4ED8" />
      <Circle cx="364" cy="36" r="6.5" fill="#1D4ED8" />
      <Circle cx="326" cy="58" r="6.5" fill="#1D4ED8" />
      <Circle cx="364" cy="58" r="6.5" fill="#1D4ED8" />
    </G>

    {/* Dé bas droite en filigrane */}
    <G transform="rotate(-20 335 168)" opacity={0.2}>
      <Rect x="292" y="128" width="76" height="76" rx="14" fill="#CBD5E1" />
      <Circle cx="330" cy="166" r="8" fill="#DC2626" />
    </G>
  </Svg>
);

const styles = StyleSheet.create({
  liveAvatarBox: {
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    backgroundColor: 'rgba(0, 0, 0, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dieSlot: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
