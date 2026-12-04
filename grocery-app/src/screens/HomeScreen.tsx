import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CategoryCard } from '../components/CategoryCard';
import { ProductCard } from '../components/ProductCard';
import { ProductCardListSkeleton } from '../components/Skeleton';
import { CATEGORIES } from '../constants/categories';
import { useHideTabBarOnScroll } from '../hooks/useHideTabBarOnScroll';
import { usePriceDrops } from '../hooks/usePriceDrops';
import { usePullToRefresh } from '../hooks/usePullToRefresh';
import { colors, spacing, typography } from '../theme';
import { formatDistance, formatSize, formatStoreLine } from '../utils/format';

// How many price drops to show on Home.
const MAX_DROPS = 3;

export function HomeScreen() {
  const navigation = useNavigation();
  const drops = usePriceDrops();
  const tabBarHeight = useBottomTabBarHeight();
  const hideTabBarOnScroll = useHideTabBarOnScroll();
  const { refreshing, onRefresh } = usePullToRefresh(drops.refetch);

  const renderDrops = () => {
    if (drops.isLoading) {
      return <ProductCardListSkeleton count={2} />;
    }
    if (drops.isError) {
      return <Text style={typography.meta}>Couldn’t load price drops.</Text>;
    }
    if (!drops.data?.length) {
      return <Text style={typography.meta}>No price drops near you yet.</Text>;
    }

    return drops.data
      .slice(0, MAX_DROPS)
      .map(({ item, price, dropPercent }) => (
        <ProductCard
          key={price.id}
          variant="deal"
          name={[item.name, formatSize(item.size, item.sizeUnit)].filter(Boolean).join(', ')}
          price={price.price}
          store={formatStoreLine(price)}
          dropPercent={dropPercent}
          itemName={item.name}
          category={item.category}
          imageUri={item.imageUri}
          onPress={() =>
            navigation.navigate('ProductDetail', { itemId: item.id })
          }
        />
      ));
  };

  return (
    <ScrollView
      style={styles.screen}
      // Extra bottom space so the last card isn't hidden behind the tab bar.
      contentContainerStyle={[
        styles.content,
        { paddingBottom: tabBarHeight + spacing.xl },
      ]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.textSecondary}
        />
      }
      {...hideTabBarOnScroll}
    >
      <Text style={typography.heading}>Browse categories</Text>
      <View style={styles.list}>
        {CATEGORIES.map((name) => (
          <CategoryCard
            key={name}
            name={name}
            onPress={() => navigation.navigate('Category', { category: name })}
          />
        ))}
      </View>

      <Text style={[typography.heading, styles.sectionGap]}>
        Price drops near you
      </Text>
      <View style={styles.list}>{renderDrops()}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    paddingHorizontal: spacing.gutter,
    paddingTop: spacing.lg,
  },
  list: { gap: 13, marginTop: spacing.md },
  sectionGap: { marginTop: spacing.xl },
});
