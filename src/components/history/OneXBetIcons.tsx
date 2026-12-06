import React from 'react';
import Svg, { Circle, Path, Rect, G } from 'react-native-svg';

/**
 * Icône Portefeuille + Bouton Plus vert du bouton "Déposer" (Header Historique 1xBet)
 */
export const OneXBetDepositWalletIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({ size = 28, color = '#4BB960', cutoutColor = '#DDF1E1' }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    {/* Corps du portefeuille arrondi */}
    <Rect x="3" y="4.5" width="16.5" height="13.5" rx="3.4" fill={color} />
    {/* Barre blanche horizontale en haut du portefeuille */}
    <Rect x="6.6" y="7.4" width="9.3" height="2" rx="1" fill={cutoutColor} />
    {/* Anneau de découpe autour de la pastille + */}
    <Circle cx="18.8" cy="18.2" r="7.5" fill={cutoutColor} />
    {/* Pastille verte pleine + */}
    <Circle cx="18.8" cy="18.2" r="5.9" fill={color} />
    {/* Symbole + blanc net */}
    <Rect x="17.85" y="14.7" width="1.9" height="7" rx="0.95" fill="#FFFFFF" />
    <Rect x="15.3" y="17.25" width="7" height="1.9" rx="0.95" fill="#FFFFFF" />
  </Svg>
);

/**
 * Icône Étiquette de prix diagonale du bouton "Vente" (Header Historique 1xBet)
 */
export const OneXBetPriceTagIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({ size = 25, color = '#4381C5', cutoutColor = '#E8EBF2' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3.8 6.4C3.8 4.96 4.96 3.8 6.4 3.8H11.3C12.04 3.8 12.75 4.09 13.28 4.62L20.12 11.46C21.22 12.56 21.22 14.34 20.12 15.44L15.44 20.12C14.34 21.22 12.56 21.22 11.46 20.12L4.62 13.28C4.09 12.75 3.8 12.04 3.8 11.3V6.4Z"
      fill={color}
    />
    <Circle cx="8.4" cy="8.4" r="1.75" fill={cutoutColor} />
  </Svg>
);

/**
 * Icône Entonnoir Filtres (Header Historique 1xBet)
 */
export const OneXBetFilterFunnelIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({ size = 24, color = '#4381C5' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Barre supérieure détachée */}
    <Rect x="3.5" y="4" width="17" height="2.4" rx="1.1" fill={color} />
    {/* Cône de l'entonnoir avec bec biseauté */}
    <Path
      d="M4.2 8H19.8L13.7 14.5V19.2L10.3 21.2V14.5L4.2 8Z"
      fill={color}
    />
  </Svg>
);

/**
 * Icône Relevé / Carte (Coin supérieur droit du Header Historique 1xBet)
 */
export const OneXBetStatementCardIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({ size = 24, color = '#517391', cutoutColor = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Rect x="2.5" y="3" width="19" height="2" rx="1" fill={color} />
    <Rect x="2.5" y="6.6" width="19" height="10.8" rx="2.4" fill={color} />
    <Rect x="5.8" y="9.4" width="6.2" height="1.9" rx="0.95" fill={cutoutColor} />
    <Rect x="5.8" y="12.7" width="6.2" height="1.9" rx="0.95" fill={cutoutColor} />
    <Rect x="2.5" y="19" width="19" height="2" rx="1" fill={color} />
  </Svg>
);

/**
 * Icône Combiné exacte 1xBet (2 barres pilules empilées avec point blanc gauche + trait blanc droite)
 */
export const OneXBetCombineIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({ size = 24, color = '#7990A6', cutoutColor = '#E8EBF2' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Barre supérieure */}
    <Rect x="2.5" y="3.5" width="19" height="7.5" rx="3.4" fill={color} />
    <Circle cx="6.7" cy="7.25" r="1.65" fill={cutoutColor} />
    <Rect x="10.3" y="6.25" width="7.8" height="2" rx="1" fill={cutoutColor} />
    {/* Barre inférieure */}
    <Rect x="2.5" y="13" width="19" height="7.5" rx="3.4" fill={color} />
    <Circle cx="6.7" cy="16.75" r="1.65" fill={cutoutColor} />
    <Rect x="10.3" y="15.75" width="7.8" height="2" rx="1" fill={cutoutColor} />
  </Svg>
);

/**
 * Icône Ballon de Football géométrique exact 1xBet (Hexagone central + 6 panneaux extérieurs nets)
 */
export const OneXBetFootballIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({ size = 24, color = '#7C92A8' }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    {/* Hexagone central */}
    <Path
      d="M12 7.9L15.6 10V14L12 16.1L8.4 14V10L12 7.9Z"
      fill={color}
    />
    {/* 6 segments extérieurs autour de l'hexagone central */}
    {/* Haut-gauche */}
    <Path
      d="M11.1 2.15C8.2 2.4 5.6 3.85 3.9 6.1L7.3 8.1L11.1 5.95V2.15Z"
      fill={color}
    />
    {/* Haut-droit */}
    <Path
      d="M12.9 2.15V5.95L16.7 8.1L20.1 6.1C18.4 3.85 15.8 2.4 12.9 2.15Z"
      fill={color}
    />
    {/* Droit */}
    <Path
      d="M21.05 7.75L17.45 9.85V14.15L21.05 16.25C21.65 14.95 22 13.5 22 12C22 10.5 21.65 9.05 21.05 7.75Z"
      fill={color}
    />
    {/* Bas-droit */}
    <Path
      d="M20.1 17.9L16.7 15.9L12.9 18.05V21.85C15.8 21.6 18.4 20.15 20.1 17.9Z"
      fill={color}
    />
    {/* Bas-gauche */}
    <Path
      d="M11.1 21.85V18.05L7.3 15.9L3.9 17.9C5.6 20.15 8.2 21.6 11.1 21.85Z"
      fill={color}
    />
    {/* Gauche */}
    <Path
      d="M2.95 16.25L6.55 14.15V9.85L2.95 7.75C2.35 9.05 2 10.5 2 12C2 13.5 2.35 14.95 2.95 16.25Z"
      fill={color}
    />
  </Svg>
);

/**
 * Icône Cartes Poker exacte 1xBet (2 cartes inclinées superposées avec losange blanc)
 */
export const OneXBetPokerCardsIcon: React.FC<{
  size?: number;
  color?: string;
  cutoutColor?: string;
}> = ({ size = 26, color = '#5D7690', cutoutColor = '#FFFFFF' }) => (
  <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
    {/* Carte arrière droite inclinée */}
    <G transform="rotate(14 17 13)">
      <Rect x="11.5" y="4.5" width="11" height="15.5" rx="2.2" fill={color} />
      <Circle cx="18.2" cy="9.2" r="1.4" fill={cutoutColor} />
    </G>
    {/* Découpe blanche autour de la carte avant */}
    <G transform="rotate(-12 11 14)">
      <Rect x="3.8" y="5.6" width="13.4" height="17.8" rx="2.8" fill={cutoutColor} />
      {/* Carte avant gauche */}
      <Rect x="5" y="6.8" width="11" height="15.4" rx="2.1" fill={color} />
      {/* Losange blanc central */}
      <Path d="M10.5 11.3L13.2 14.5L10.5 17.7L7.8 14.5L10.5 11.3Z" fill={cutoutColor} />
    </G>
  </Svg>
);

/**
 * Icône Boîte Cadeau Ouverte avec 3 Étoiles (Carte "Bonus" dans Détail du ticket)
 */
export const OneXBetBonusGiftIcon: React.FC<{
  size?: number;
  color?: string;
}> = ({ size = 24, color = '#7C92A8' }) => (
  <Svg width={size} height={size} viewBox="0 0 26 26" fill="none">
    {/* Grande étoile centrale */}
    <Path
      d="M13 2.2L14.2 5L17.2 5.3L14.9 7.3L15.6 10.2L13 8.7L10.4 10.2L11.1 7.3L8.8 5.3L11.8 5L13 2.2Z"
      fill={color}
    />
    {/* Petite étoile gauche */}
    <Path
      d="M6.3 6.2L7 7.8L8.7 8L7.4 9.1L7.8 10.8L6.3 9.9L4.8 10.8L5.2 9.1L3.9 8L5.6 7.8L6.3 6.2Z"
      fill={color}
    />
    {/* Petite étoile droite */}
    <Path
      d="M19.7 6.2L20.4 7.8L22.1 8L20.8 9.1L21.2 10.8L19.7 9.9L18.2 10.8L18.6 9.1L17.3 8L19 7.8L19.7 6.2Z"
      fill={color}
    />
    {/* Rabats ouverts de la boîte (gauche et droite) */}
    <Path d="M4.2 12.2L12.4 11.4L11.3 15.2L2.4 16L4.2 12.2Z" fill={color} />
    <Path d="M21.8 12.2L13.6 11.4L14.7 15.2L23.6 16L21.8 12.2Z" fill={color} />
    {/* Corps inférieur de la boîte en 3D douce */}
    <Path
      d="M5.4 16.8L13 18.4L20.6 16.8V21.5C20.6 22.1 20.2 22.6 19.6 22.8L13.5 24.4C13.18 24.5 12.82 24.5 12.5 24.4L6.4 22.8C5.8 22.6 5.4 22.1 5.4 21.5V16.8Z"
      fill={color}
    />
  </Svg>
);

/**
 * Illustration vectorielle des liasses de billets verts de la bannière "Bien joué !"
 */
export const OneXBetBanknotesArt: React.FC<{
  width?: number;
  height?: number;
}> = ({ width = 104, height = 64 }) => (
  <Svg width={width} height={height} viewBox="0 0 112 68" fill="none">
    {/* Liasse arrière droite (bande bleue) */}
    <G transform="translate(38, 12) rotate(-24 30 24)">
      {/* Épaisseur de la liasse */}
      <Rect x="2" y="13" width="56" height="28" rx="4" fill="#1F7533" />
      <Rect x="2" y="9" width="56" height="28" rx="4" fill="#2A9340" />
      {/* Billet supérieur */}
      <Rect x="2" y="5" width="56" height="28" rx="4" fill="#59D667" />
      <Rect x="6" y="9" width="48" height="20" rx="2.5" stroke="#36A949" strokeWidth="1.6" fill="#7BF07F" />
      <Circle cx="30" cy="19" r="6" fill="#46BE58" />
      {/* Bandeau bleu */}
      <Rect x="24" y="4.5" width="12" height="36.5" rx="1.5" fill="#3B89E0" />
      <Rect x="24" y="4.5" width="12" height="6" rx="1" fill="#5CA6F5" />
    </G>

    {/* Liasse avant gauche (bande orange/or) */}
    <G transform="translate(8, 10) rotate(-32 30 24)">
      {/* Épaisseur de la liasse */}
      <Rect x="2" y="13" width="58" height="29" rx="4" fill="#1B6E2E" />
      <Rect x="2" y="9" width="58" height="29" rx="4" fill="#278E3D" />
      {/* Billet supérieur */}
      <Rect x="2" y="5" width="58" height="29" rx="4" fill="#63DF6D" />
      <Rect x="6.5" y="9.5" width="49" height="20" rx="2.5" stroke="#38AB4B" strokeWidth="1.6" fill="#89F58B" />
      <Circle cx="31" cy="19.5" r="6.2" fill="#4DC65E" />
      {/* Bandeau orange/doré */}
      <Rect x="25" y="4.5" width="12" height="37.5" rx="1.5" fill="#F29932" />
      <Rect x="25" y="4.5" width="12" height="6" rx="1" fill="#FFB85C" />
    </G>
  </Svg>
);
