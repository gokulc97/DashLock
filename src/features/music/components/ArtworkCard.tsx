import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {radii} from '@/core/theme/tokens';
import {useTheme} from '@/core/theme/ThemeContext';

interface ArtworkCardProps {
  artworkUri: string | null;
  size?: number;
  title?: string;
  glowColor?: string | null;
}

export const ArtworkCard: React.FC<ArtworkCardProps> = ({
  artworkUri,
  size = 140,
  title,
  glowColor,
}) => {
  const theme = useTheme();

  if (artworkUri) {
    return (
      <View
        style={
          glowColor
            ? {
                shadowColor: glowColor,
                shadowOffset: {width: 0, height: 0},
                shadowOpacity: 0.65,
                shadowRadius: 22,
                elevation: 12,
                borderRadius: radii.md,
              }
            : undefined
        }>
        <Image
          source={{uri: artworkUri}}
          style={[
            styles.image,
            {
              width: size,
              height: size,
              borderRadius: radii.md,
              borderColor: glowColor || theme.cardBorder,
            },
          ]}
          resizeMode="cover"
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width: size,
          height: size,
          borderRadius: radii.md,
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.cardBorder,
        },
      ]}>
      <Text style={[styles.note, {color: theme.accent}]}>♪</Text>
      {title ? (
        <Text numberOfLines={1} style={[styles.fallbackTitle, {color: theme.textMuted}]}>
          {title}
        </Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  image: {
    borderWidth: 1,
  },
  placeholder: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  note: {
    fontSize: 38,
    fontWeight: '700',
  },
  fallbackTitle: {
    fontSize: 11,
    marginTop: 4,
  },
});
