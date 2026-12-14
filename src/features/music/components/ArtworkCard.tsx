import React from 'react';
import {Image, StyleSheet, Text, View} from 'react-native';
import {radii} from '@/core/theme/tokens';
import {useTheme} from '@/core/theme/ThemeContext';

interface ArtworkCardProps {
  artworkUri: string | null;
  size?: number;
  title?: string;
}

export const ArtworkCard: React.FC<ArtworkCardProps> = ({artworkUri, size = 140, title}) => {
  const theme = useTheme();

  if (artworkUri) {
    return (
      <Image
        source={{uri: artworkUri}}
        style={[
          styles.image,
          {
            width: size,
            height: size,
            borderRadius: radii.md,
            borderColor: theme.cardBorder,
          },
        ]}
        resizeMode="cover"
      />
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
