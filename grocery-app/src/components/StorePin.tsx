import { Store as StoreIcon } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { colors, fonts } from '../theme';

type Props = {
  selected: boolean;
  // Shown above the selected pin: "Key Food · 0.4 mi"
  label?: { name: string; detail?: string };
};

// A store on the Store Picker map (Figma "Map Pin / Store" and
// "Map Pin / Selected"): a white pin with a shop icon, or a bigger green one
// with the store's name above it when that store is picked.
export function StorePin({ selected, label }: Props) {
  const width = selected ? 40 : 30;
  const height = selected ? 51 : 38;
  const iconSize = selected ? 19 : 15;

  return (
    <View style={styles.wrap}>
      {label ? (
        <View style={styles.label}>
          <Text style={styles.labelName} numberOfLines={1}>
            {label.name}
          </Text>
          {label.detail ? <Text style={styles.labelDetail}> · {label.detail}</Text> : null}
        </View>
      ) : null}
      <View style={[styles.pin, { width, height }]}>
        <Svg width={width} height={height} viewBox="0 0 30 38">
          <Path
            d="M15 37C15 37 2 24 2 15A13 13 0 1 1 28 15C28 24 15 37 15 37Z"
            fill={selected ? colors.positive : colors.surface}
            stroke={selected ? colors.pinSelectedStroke : colors.pinStroke}
            strokeWidth={1.5}
          />
        </Svg>
        <View style={[styles.icon, { top: width / 2 - iconSize / 2 - 1 }]}>
          <StoreIcon
            size={iconSize}
            color={selected ? colors.onDark : colors.dark}
            strokeWidth={1.75}
            absoluteStrokeWidth
          />
        </View>
      </View>
    </View>
  );
}

const shadow = {
  shadowColor: '#000',
  shadowOffset: { width: 0, height: 2 },
  shadowOpacity: 0.18,
  shadowRadius: 3,
  elevation: 3,
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 6 },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: 200,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: colors.surface,
    ...shadow,
  },
  labelName: { fontFamily: fonts.semibold, fontSize: 12, color: colors.dark, flexShrink: 1 },
  labelDetail: { fontFamily: fonts.regular, fontSize: 12, color: colors.textBody },
  pin: { alignItems: 'center', ...shadow },
  icon: { position: 'absolute', alignSelf: 'center' },
});
