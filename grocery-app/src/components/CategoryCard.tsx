import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CATEGORY_VISUALS } from '../constants/itemVisuals';
import { colors, spacing, typography } from '../theme';
import type { Category } from '../types/price';

type Props = {
  name: Category;
  onPress?: () => void;
};

// A row in Home's "Browse categories" (Figma "Home Screen – v3b"):
// the whole row in the category's tint, with its icon in a white square.
export function CategoryCard({ name, onPress }: Props) {
  const { tint, color, Icon } = CATEGORY_VISUALS[name];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Browse ${name}`}
      style={({ pressed }) => [styles.card, { backgroundColor: tint }, pressed && styles.pressed]}
    >
      <View style={styles.iconBox}>
        <Icon size={28} color={color} strokeWidth={2} absoluteStrokeWidth />
      </View>
      <Text style={typography.title}>{name}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    height: 71,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: 14,
    borderRadius: 16,
  },
  pressed: { opacity: 0.8 },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
