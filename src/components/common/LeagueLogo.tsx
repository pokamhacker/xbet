import React, { useState, useEffect, useMemo } from 'react';
import { View, Image, Text, StyleSheet } from 'react-native';
import { useThemeStore } from '../../stores/themeStore';
import { resolveCompetitionLogo } from '../../data/sportsCatalog';
import { footballLogoRegistry } from '../../services/footballLogoRegistry';
import { RandomCrestBadge, isCrestUri } from './RandomCrestBadge';

interface LeagueLogoProps {
  leagueName: string;
  logoUrl?: string;
  size?: number; // Défaut : 28px
}

function isOfficialHttpUrl(url?: string | null): url is string {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    (trimmed.startsWith('https://') || trimmed.startsWith('http://')) &&
    !trimmed.includes('ui-avatars.com')
  );
}

export const LeagueLogo: React.FC<LeagueLogoProps> = ({
  leagueName,
  logoUrl,
  size = 28,
}) => {
  const { currentTheme } = useThemeStore();
  const [failedStage, setFailedStage] = useState(0);

  useEffect(() => {
    setFailedStage(0);
  }, [logoUrl, leagueName]);

  // Chaîne ordonnée : logo officiel API-Football passé en prop -> registre API-Football -> catalogue local -> blason crest
  const candidateLogos = useMemo(() => {
    const list: string[] = [];
    const pushIfValid = (uri?: string | null) => {
      if (!uri || typeof uri !== 'string') return;
      const trimmed = uri.trim();
      if (!trimmed || trimmed.includes('ui-avatars.com')) return;
      if (!isCrestUri(trimmed) && footballLogoRegistry.isUrlFailed(trimmed)) return;
      if (!list.includes(trimmed)) {
        list.push(trimmed);
      }
    };

    if (isOfficialHttpUrl(logoUrl)) {
      pushIfValid(logoUrl);
    }
    pushIfValid(footballLogoRegistry.resolveOfficialLeagueLogo(leagueName));
    pushIfValid(resolveCompetitionLogo(leagueName));
    if (logoUrl && isCrestUri(logoUrl)) {
      pushIfValid(logoUrl);
    }

    return list;
  }, [logoUrl, leagueName]);

  const activeLogo = failedStage < candidateLogos.length ? candidateLogos[failedStage] : null;

  const handleImageError = () => {
    if (activeLogo && !isCrestUri(activeLogo)) {
      footballLogoRegistry.markUrlFailed(activeLogo);
    }
    setFailedStage((prev) => prev + 1);
  };

  // Initiales courtes pour le remplacement visuel uniquement si aucun logo n'est disponible
  const getInitials = (name: string) => {
    if (!name) return 'LG';
    const clean = name.replace(/(FIFA|UEFA|CAF|CONCACAF|CONMEBOL|AFC|OFC)\s*[\.\-·:]\s*/gi, '').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return (clean || name).slice(0, 2).toUpperCase();
  };

  const isDark = currentTheme?.name === 'melbet' || currentTheme?.isDark;
  const badgeBg = isDark ? '#2D3742' : '#E2E8F0';
  const textColor = isDark ? (currentTheme?.colors?.primary || '#F49C00') : '#1E293B';

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
      ]}
    >
      {activeLogo ? (
        isCrestUri(activeLogo) ? (
          <RandomCrestBadge uri={activeLogo} size={size} fallbackName={leagueName} />
        ) : (
          <Image
            source={{ uri: activeLogo }}
            style={{
              width: size - 2,
              height: size - 2,
              borderRadius: (size - 2) / 2,
            }}
            resizeMode="contain"
            onError={handleImageError}
          />
        )
      ) : (
        <View
          style={[
            styles.fallbackBadge,
            {
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: badgeBg,
            },
          ]}
        >
          <Text
            style={[
              styles.initialsText,
              {
                fontSize: size * 0.36,
                color: textColor,
              },
            ]}
          >
            {getInitials(leagueName)}
          </Text>
        </View>
      )}
    </View>
  );
};

export default LeagueLogo;

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fallbackBadge: {
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  initialsText: {
    fontWeight: '800',
  },
});
