import { Feather } from '@expo/vector-icons';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { itemVisual } from '../constants/itemVisuals';
import { colors } from '../theme';
import type { Category } from '../types/price';

type Props = {
  name: string; // the item name only, e.g. "Whole Milk" (no size or brand)
  category?: Category | null;
  imageUri?: string;
  iconSize: number;
  strokeWidth?: number; // icon line thickness in pixels
  style?: StyleProp<ViewStyle>; // size, corner radius, margins of the box
};

// The picture box on item cards and Product Detail: a real photo when there
// is one, otherwise the item's category icon on a soft tint.
// See constants/itemVisuals.ts for how the icon is picked.
export function ItemImage({ name, category, imageUri, iconSize, strokeWidth = 2, style }: Props) {
  if (imageUri) {
    return (
      <View style={[styles.box, { backgroundColor: colors.imageBox }, style]}>
        <Image source={{ uri: imageUri }} style={styles.photo} resizeMode="contain" />
      </View>
    );
  }

  const visual = itemVisual(name, category);
  if (!visual) {
    return (
      <View style={[styles.box, { backgroundColor: colors.imageBox }, style]}>
        <Feather name="shopping-bag" size={iconSize * 0.8} color={colors.textMuted} />
      </View>
    );
  }

  const { Icon, tint, color } = visual;
  return (
    <View style={[styles.box, { backgroundColor: tint }, style]}>
      <Icon size={iconSize} color={color} strokeWidth={strokeWidth} absoluteStrokeWidth />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
});
