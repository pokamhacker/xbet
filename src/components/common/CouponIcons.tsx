import React from 'react';
import { Image } from 'react-native';
import Svg, { Path, Rect, G, Circle } from 'react-native-svg';
import { useThemeStore } from '../../store/themeStore';

const CVV1_COMBINE_ICON = require('../../../assets/icons/cvv1.png');

export interface IconProps {
  size?: number;
  color?: string;
}

/**
 * 1. TrashBinIcon: reproduction vectorielle pixel-perfect de l'icône Corbeille du Header Coupon
 * - Couvercle horizontal en capsule arrondie détachée (sans poignée haute)
 * - Espace transparent net entre le couvercle et la cuve
 * - Corps arrondi avec 2 fentes verticales percées (fillRule="evenodd" pour transparence native sur tout fond)
 */
export const TrashBinIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({
  size = 20,
  color,
}) => {
  const { currentTheme, isDark } = useThemeStore();
  const effectiveIsDark = isDark ?? currentTheme?.isDark ?? false;
  const iconColor = color || (effectiveIsDark ? '#94A1B4' : '#557089');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Barre supérieure du couvercle horizontal en capsule arrondie */}
      <Rect x="3.5" y="2.2" width="17" height="3.1" rx="1.55" fill={iconColor} />

      {/* Corps principal de la corbeille (y=7.4..22.0) avec 2 fentes verticales percées */}
      <Path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M 7.5 7.4 H 16.5 A 3.2 3.2 0 0 1 19.7 10.6 V 18.8 A 3.2 3.2 0 0 1 16.5 22.0 H 7.5 A 3.2 3.2 0 0 1 4.3 18.8 V 10.6 A 3.2 3.2 0 0 1 7.5 7.4 Z M 9.4 10.4 A 1.1 1.1 0 0 1 10.5 11.5 V 17.7 A 1.1 1.1 0 0 1 8.3 17.7 V 11.5 A 1.1 1.1 0 0 1 9.4 10.4 Z M 14.6 10.4 A 1.1 1.1 0 0 1 15.7 11.5 V 17.7 A 1.1 1.1 0 0 1 13.5 17.7 V 11.5 A 1.1 1.1 0 0 1 14.6 10.4 Z"
        fill={iconColor}
      />
    </Svg>
  );
};

/**
 * 1B. DiagonalCouponTicketIcon: icône de ticket perforé incliné en diagonale
 * Affichée à gauche du compteur d'événements ("1") dans le Bottom Sheet 1xBet
 */
export const DiagonalCouponTicketIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({
  size = 15,
  color,
}) => {
  const { currentTheme, isDark } = useThemeStore();
  const effectiveIsDark = isDark ?? currentTheme?.isDark ?? false;
  const iconColor = color || (effectiveIsDark ? '#8FA2B6' : '#5C7690');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <G transform="rotate(-28 12 12)">
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M 4.5 6.2 H 8.3 A 1.2 1.2 0 0 0 10.7 6.2 H 19.5 A 2.2 2.2 0 0 1 21.7 8.4 V 9.5 A 2.5 2.5 0 0 0 21.7 14.5 V 15.6 A 2.2 2.2 0 0 1 19.5 17.8 H 10.7 A 1.2 1.2 0 0 0 8.3 17.8 H 4.5 A 2.2 2.2 0 0 1 2.3 15.6 V 14.5 A 2.5 2.5 0 0 0 2.3 9.5 V 8.4 A 2.2 2.2 0 0 1 4.5 6.2 Z M 9.5 9.1 A 1.15 1.15 0 1 0 9.5 11.4 A 1.15 1.15 0 1 0 9.5 9.1 Z M 9.5 12.6 A 1.15 1.15 0 1 0 9.5 14.9 A 1.15 1.15 0 1 0 9.5 12.6 Z"
          fill={iconColor}
        />
      </G>
    </Svg>
  );
};

/**
 * 1C. SoccerBallCouponIcon: ballon de football géométrique à hexagone central et 6 pans
 * Sans fond résiduel pour un rendu net sur tous les thèmes clairs, sombres et noirs
 */
export const SoccerBallCouponIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({
  size = 16,
  color,
}) => {
  const { currentTheme, isDark } = useThemeStore();
  const effectiveIsDark = isDark ?? currentTheme?.isDark ?? false;
  const iconColor = color || (effectiveIsDark ? '#8FA2B6' : '#5C7690');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Hexagone central */}
      <Path
        d="M 12 7.2 L 16.2 9.6 V 14.4 L 12 16.8 L 7.8 14.4 V 9.6 Z"
        fill={iconColor}
      />
      {/* Pan supérieur gauche */}
      <Path
        d="M 11.1 1.6 V 5.6 L 6.7 8.1 L 3.3 6.1 A 10.5 10.5 0 0 1 11.1 1.6 Z"
        fill={iconColor}
      />
      {/* Pan supérieur droit */}
      <Path
        d="M 12.9 1.6 A 10.5 10.5 0 0 1 20.7 6.1 L 17.3 8.1 L 12.9 5.6 V 1.6 Z"
        fill={iconColor}
      />
      {/* Pan latéral gauche */}
      <Path
        d="M 2.3 7.7 L 5.8 9.7 V 14.3 L 2.3 16.3 A 10.5 10.5 0 0 1 2.3 7.7 Z"
        fill={iconColor}
      />
      {/* Pan latéral droit */}
      <Path
        d="M 21.7 7.7 A 10.5 10.5 0 0 1 21.7 16.3 L 18.2 14.3 V 9.7 L 21.7 7.7 Z"
        fill={iconColor}
      />
      {/* Pan inférieur gauche */}
      <Path
        d="M 3.3 17.9 L 6.7 15.9 L 11.1 18.4 V 22.4 A 10.5 10.5 0 0 1 3.3 17.9 Z"
        fill={iconColor}
      />
      {/* Pan inférieur droit */}
      <Path
        d="M 12.9 22.4 V 18.4 L 17.3 15.9 L 20.7 17.9 A 10.5 10.5 0 0 1 12.9 22.4 Z"
        fill={iconColor}
      />
    </Svg>
  );
};

/**
 * 2. SaveCouponActionIcon: reproduction exacte de l'icône "Enregistrer le coupon de pari" (Image 2 - ligne 1)
 * Flèche descendante épaisse au-dessus d'une barre horizontale simple
 */
export const SaveCouponActionIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({
  size = 24,
  color,
}) => {
  const { isDark } = useThemeStore();
  const iconColor = color || (isDark ? '#94A3B8' : '#567994');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Tige de la flèche descendante */}
      <Path
        d="M12 3.5 V14.5"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pointe de la flèche descendante (V) */}
      <Path
        d="M7.2 9.8 L12 14.6 L16.8 9.8"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Barre horizontale inférieure simple */}
      <Path
        d="M4.5 19.5 H19.5"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
    </Svg>
  );
};

/**
 * 3. LoadCouponActionIcon: reproduction exacte de l'icône "Charger le coupon de pari" (Image 2 - ligne 2)
 * Flèche montante épaisse au-dessus d'une barre horizontale simple
 */
export const LoadCouponActionIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({
  size = 24,
  color,
}) => {
  const { isDark } = useThemeStore();
  const iconColor = color || (isDark ? '#94A3B8' : '#567994');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Tige de la flèche montante */}
      <Path
        d="M12 14.5 V4.5"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pointe de la flèche montante (^) */}
      <Path
        d="M7.2 9.2 L12 4.4 L16.8 9.2"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Barre horizontale inférieure simple */}
      <Path
        d="M4.5 19.5 H19.5"
        stroke={iconColor}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
    </Svg>
  );
};

/**
 * 4. CreateCouponActionIcon: reproduction exacte de l'icône "Créer un coupon de pari" (Image 2 - ligne 3)
 * Égaliseur à 3 curseurs horizontaux avec boutons de réglage verticaux arrondis
 */
export const CreateCouponActionIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({
  size = 24,
  color,
}) => {
  const { isDark } = useThemeStore();
  const iconColor = color || (isDark ? '#94A3B8' : '#567994');

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Piste 1 (Haut) : ligne gauche, curseur vertical à droite, courte ligne */}
      <Path
        d="M3.5 6 H13.5"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Path
        d="M17.5 3 V9"
        stroke={iconColor}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M17.5 6 H20.5"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />

      {/* Piste 2 (Milieu) : curseur vertical à gauche, longue ligne à droite */}
      <Path
        d="M7 9 V15"
        stroke={iconColor}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M3.5 12 H7"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Path
        d="M10.5 12 H20.5"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />

      {/* Piste 3 (Bas) : ligne gauche, curseur vertical au centre-droit, ligne droite */}
      <Path
        d="M3.5 18 H11"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      <Path
        d="M14.5 15 V21"
        stroke={iconColor}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <Path
        d="M14.5 18 H20.5"
        stroke={iconColor}
        strokeWidth={2.6}
        strokeLinecap="round"
      />
    </Svg>
  );
};

// ============================================================================
// 8. ICÔNE MENU ACTIONS COUPON (3 points ronds horizontaux simples ••• sans traits)
// ============================================================================
export const CouponMenuDotsIcon: React.FC<IconProps> = ({
  size = 20,
  color,
}) => {
  const { currentTheme } = useThemeStore();
  const iconColor = color || '#7E8791' || currentTheme.colors.textSecondary;

  return (
    <Svg width={size * (20.5 / 20)} height={size} viewBox="0 0 20.5 20" fill="none">
      {/* 3 points ronds horizontaux simples : diamètre 4.5px (r=2.25), espacement 3.5px */}
      <Circle cx="2.25" cy="10" r="2.25" fill={iconColor} />
      <Circle cx="10.25" cy="10" r="2.25" fill={iconColor} />
      <Circle cx="18.25" cy="10" r="2.25" fill={iconColor} />
    </Svg>
  );
};

// ============================================================================
// 9. ICÔNE TROPHÉE / COUPE (Bet on the favorite - Melbet)
// ============================================================================
export const TrophyCupIcon: React.FC<IconProps> = ({
  size = 18,
  color,
}) => {
  const { currentTheme } = useThemeStore();
  const iconColor = color || currentTheme.colors.primary;

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {/* Coupe centrale */}
      <Path
        d="M7 4H17V10C17 12.7614 14.7614 15 12 15C9.23858 15 7 12.7614 7 10V4Z"
        stroke={iconColor}
        strokeWidth={2}
        strokeLinejoin="round"
      />
      {/* Anse gauche */}
      <Path
        d="M7 6H4.5C3.94772 6 3.5 6.44772 3.5 7V8.5C3.5 10.1569 4.84315 11.5 6.5 11.5H7"
        stroke={iconColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Anse droite */}
      <Path
        d="M17 6H19.5C20.0523 6 20.5 6.44772 20.5 7V8.5C20.5 10.1569 19.1569 11.5 17.5 11.5H17"
        stroke={iconColor}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Pied et socle */}
      <Path
        d="M12 15V19M8.5 19H15.5"
        stroke={iconColor}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
};

// ============================================================================
// 10. ICÔNE COMBINÉ DU JOUR (Asset officiel assets/icons/cvv1.png teinté)
// ============================================================================
export const DailyComboStackIcon: React.FC<IconProps & { cutoutColor?: string }> = ({
  size = 20,
  color = '#457EC2',
}) => (
  <Image
    source={CVV1_COMBINE_ICON}
    style={{ width: size, height: size, tintColor: color }}
    resizeMode="contain"
  />
);

// ============================================================================
// 11. ICÔNE CRÉER UN COUPON 1xBet ÉTAT VIDE (2 barres de réglage horizontales)
// ============================================================================
export const SlidersEqualizerIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#457EC2',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path d="M3.8 8.5H13.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Path d="M16.5 5.4V11.6" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    <Path d="M16.5 8.5H20.2" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Path d="M3.8 15.5H7.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
    <Path d="M7.5 12.4V18.6" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    <Path d="M10.5 15.5H20.2" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
  </Svg>
);

// ============================================================================
// 11B. ICÔNES MENU ACTIONS 1xBet EXACTES (Vidéo 00:03 & État vide 00:09)
// ============================================================================
export const OneXSaveActionIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#4D7496',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 4.2V14.4"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
    <Path
      d="M7.6 10.1L12 14.5L16.4 10.1"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M4.8 18.8H19.2"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
  </Svg>
);

export const OneXLoadActionIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#4D7496',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 14.5V4.3"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
    <Path
      d="M7.6 8.6L12 4.2L16.4 8.6"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M4.8 18.8H19.2"
      stroke={color}
      strokeWidth={2.1}
      strokeLinecap="round"
    />
  </Svg>
);

export const OneXActionSlidersIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#4D7496',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Ligne 1 (haut) : curseur droit */}
    <Path d="M3.8 6.2H13.5" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
    <Path d="M16.8 3.9V8.5" stroke={color} strokeWidth={2.15} strokeLinecap="round" />
    <Path d="M16.8 6.2H20.2" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
    {/* Ligne 2 (milieu) : curseur gauche */}
    <Path d="M3.8 12H7.2" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
    <Path d="M7.2 9.7V14.3" stroke={color} strokeWidth={2.15} strokeLinecap="round" />
    <Path d="M10.4 12H20.2" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
    {/* Ligne 3 (bas) : curseur centre-droit */}
    <Path d="M3.8 17.8H11.4" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
    <Path d="M14.6 15.5V20.1" stroke={color} strokeWidth={2.15} strokeLinecap="round" />
    <Path d="M14.6 17.8H20.2" stroke={color} strokeWidth={1.95} strokeLinecap="round" />
  </Svg>
);

export const OneXOutlineShareArrowIcon: React.FC<IconProps> = ({
  size = 22,
  color = '#4D7496',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.2 5.4L20.5 11L14.2 16.6V13.3C9.6 13.3 6.5 14.9 4.2 18.2C4.9 13.4 7.8 9.2 14.2 8.7V5.4Z"
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

// ============================================================================
// 12. ICÔNE PARTAGER PLEINE 1xBet (Pill Partager du panneau Succès)
// ============================================================================
export const ForwardShareArrowIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#457EC2',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M14.2 5.2L21 11.2L14.2 17.2V13.6C9.5 13.6 6.2 15.2 3.8 18.6C4.7 13.7 7.6 9.3 14.2 8.7V5.2Z"
      fill={color}
      stroke={color}
      strokeWidth={1.1}
      strokeLinejoin="round"
    />
  </Svg>
);

// ============================================================================
// 13. ICÔNE ENGRENAGE PARAMÈTRES 1xBet (Plein arrondi bleu)
// ============================================================================
export const SettingsGearFilledIcon: React.FC<IconProps> = ({
  size = 20,
  color = '#457EC2',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M10.325 4.317C10.751 2.561 13.249 2.561 13.675 4.317C13.951 5.454 15.223 5.981 16.221 5.37C17.764 4.426 19.531 6.193 18.587 7.736C17.976 8.734 18.503 10.006 19.64 10.282C21.396 10.708 21.396 13.206 19.64 13.632C18.503 13.908 17.976 15.18 18.587 16.178C19.531 17.721 17.764 19.488 16.221 18.544C15.223 17.933 13.951 18.46 13.675 19.597C13.249 21.353 10.751 21.353 10.325 19.597C10.049 18.46 8.777 17.933 7.779 18.544C6.236 19.488 4.469 17.721 5.413 16.178C6.024 15.18 5.497 13.908 4.36 13.632C2.604 13.206 2.604 10.708 4.36 10.282C5.497 10.006 6.024 8.734 5.413 7.736C4.469 6.193 6.236 4.426 7.779 5.37C8.777 5.981 10.049 5.454 10.325 4.317ZM12 15.2A3.2 3.2 0 1 0 12 8.8A3.2 3.2 0 0 0 12 15.2Z"
      fill={color}
    />
  </Svg>
);
