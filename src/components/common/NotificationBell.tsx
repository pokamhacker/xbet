import React, { useState } from 'react';
import { TouchableOpacity, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export interface BellVectorIconProps {
  size?: number;
  color?: string;
}

/**
 * Icône cloche officielle unifiée de l'application :
 * - Trait épais et fluide arrondi (sans anneau supérieur)
 * - Corps galbé aux coins inférieurs bien arrondis et base légèrement bombée
 * - Battant plein en demi-lune centré et détaché sous la base
 */
export const BellVectorIcon: React.FC<BellVectorIconProps> = ({
  size = 20,
  color = '#587A9B',
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 3.6C8.55 3.6 6.95 6.05 6.75 9.2C6.6 11.45 5.6 13.15 4.55 14.5C3.85 15.42 4.38 16.65 5.55 16.85Q12 18.1 18.45 16.85C19.62 16.65 20.15 15.42 19.45 14.5C18.4 13.15 17.4 11.45 17.25 9.2C17.05 6.05 15.45 3.6 12 3.6Z"
      stroke={color}
      strokeWidth={2.55}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9.15 19.75H14.85C14.2 21.35 13.25 22.1 12 22.1C10.75 22.1 9.8 21.35 9.15 19.75Z"
      fill={color}
    />
  </Svg>
);

interface NotificationBellProps {
  size?: number;
  tintColor?: string;
  activeTintColor?: string;
  onPress?: () => void;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  size = 20,
  tintColor = '#587A9B',
  activeTintColor,
  onPress,
}) => {
  const [active, setActive] = useState(false);

  const handlePress = () => {
    setActive(!active);
    if (onPress) onPress();
  };

  const resolvedColor = active ? (activeTintColor || tintColor) : tintColor;

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      style={styles.btn}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    >
      <BellVectorIcon size={size} color={resolvedColor} />
      {active && <View style={styles.badgeDot} />}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  btn: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    padding: 2,
  },
  badgeDot: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
});

export default NotificationBell;
