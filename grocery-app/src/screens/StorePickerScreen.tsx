import { Feather } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import * as Location from 'expo-location';
import { PickerLayout } from '../components/PickerLayout';
import { PickerRow, PickerRowsSkeleton } from '../components/PickerRow';
import { SearchBar } from '../components/SearchBar';
import { StateMessage } from '../components/StateMessage';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useStores } from '../hooks/useStores';
import type { RootStackParamList } from '../navigation/types';
import { createStore, getStoresByLocation } from '../services/storeService';
import { getUserCoordinates } from '../services/haversine';
import { usePickerStore } from '../store/usePickerStore';

import { colors, fonts, spacing } from '../theme';
import type { Store } from '../types/price';
import { formatDistance } from '../utils/format';


type Props = NativeStackScreenProps<RootStackParamList, 'StorePicker'>;

// "0.4 mi · Open until 10 PM", skipping whatever we don't know.
function storeDetails(store: Store): string {
  return [
    store.location,
    store.distanceMi != null ? formatDistance(store.distanceMi) : null,
    store.closesAt ? `Open until ${store.closesAt}` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

// Built from the Figma frame "Store Picker". Opened from the Store field on
// the price form (the choice goes back through usePickerStore), or from
// Profile's "Home store" row (the choice is saved in useSettingsStore).
export function StorePickerScreen({ navigation }: Props) {
  const queryClient = useQueryClient();
  const formStore = usePickerStore((s) => s.store);
  const setStore = usePickerStore((s) => s.setStore);


  // Start with the current store checked, so "Use Key Food" works right away.
  const [selected, setSelected] = useState<Store | null>(formStore);
  const [query, setQuery] = useState('');

  const [showAddStore, setShowAddStore] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeLocation, setStoreLocation] = useState('');
  const [savingStore, setSavingStore] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  // Stores retrieved from the database based on the users location
  const [nearbyStores, setNearbyStores] = useState<Store[]>([]);

  // Decide if its displayed
  const [showNearbyStores, setShowNearbyStores] = useState(false);

  const debouncedQuery = useDebouncedValue(query, 250);
  const searching = debouncedQuery.trim().length > 0;

  const {
    data: stores,
    isPending,
    isError,
    refetch,
  } = useStores(debouncedQuery);

  const displayedStores = showNearbyStores ? nearbyStores : (stores ?? []);

  const confirm = () => {
    if (!selected) return;
    setStore(selected, 'user');
    navigation.goBack();
  };

  // // TODO(location): ask for the phone's location (expo-location) and re-sort
  // // by real distance with Dixon's haversine helper. For now: pick the closest.
  // const useCurrentLocation = async () => {
  //   setQuery('');
  //   const nearby = await queryClient.fetchQuery({
  //     queryKey: ['stores', 'nearby', ''],
  //     queryFn: () => getNearbyStores(''),
  //   });
  //   if (nearby[0]) setSelected(nearby[0]);
  // };

  const useCurrentLocation = async () => {
    if (loadingLocation) return;

    setLoadingLocation(true);

    try {
      const coordinates = await getUserCoordinates(true);

      if (!coordinates) {
        Alert.alert('Location unavailable', 'Please enable location access in your phone settings.');
        return;
      }

      if (showAddStore) {
        const addresses = await Location.reverseGeocodeAsync({
          latitude: coordinates.latitude,
          longitude: coordinates.longitude,
        });

        const address = addresses[0];

        if (!address) {
          Alert.alert('Address unavailable', 'Please enter the store address manually.');

          return;
        }
        const formattedAddress = [
          [address.streetNumber, address.street].filter(Boolean).join(' '),
          address.city,
          address.region,
          address.postalCode,
        ].filter(Boolean).join(', ');

        setStoreLocation(formattedAddress);
        setLatitude(coordinates.latitude);
        setLongitude(coordinates.longitude);
      } else {
        // Retrieve stores within 4 miles
        const results = await getStoresByLocation(
          coordinates.latitude,
          coordinates.longitude
        );

        // Save the returned stores, already sorted
        setNearbyStores(results);

        setQuery('');

        setShowNearbyStores(true);

      }
    } catch (error) {
      Alert.alert(
        'Location error', showAddStore ? 'Unable to retrieve your current address.' : 'Unable to retrieve nearby stores. Try again.'
      );
    } finally {
      setLoadingLocation(false);
    }
  };

  // TODO(backend): needs a POST /api/v1/stores endpoint.
  const addStore = () => {
    setStoreName(query.trim());
    setStoreLocation('');
    setLatitude(null);
    setLongitude(null);
    setShowAddStore(true);
  };

  const saveStore = async () => {
    if (!storeName.trim()) {
      Alert.alert('Missing name', 'Please enter a store name.');
      return;
    }

    if (savingStore) return;

    setSavingStore(true);
    try {
      const result = await createStore({
        storeName: storeName.trim(),
        storeLocation: storeLocation.trim() || null,
        latitude: latitude,
        longitude: longitude,
      });
      const newStore: Store = {
        id: result.id,
        name: storeName.trim(),
        location: storeLocation.trim() || null,
        latitude: latitude,
        longitude: longitude,
      };

      // Save the new store as the users selection
      setStore(newStore, 'user');
      // refresh cached store searches
      await queryClient.invalidateQueries({ queryKey: ['stores'] });

      setShowAddStore(false);
      navigation.goBack();

    } catch (error) {
      Alert.alert(
        'Unable to add store',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setSavingStore(false);
    }

  };


  const addStoreLink = (
    <Pressable onPress={addStore} accessibilityRole="button" hitSlop={8}>
      <Text style={styles.addLink}>Can’t find your store? Add it</Text>
    </Pressable>
  );

  let body;
  if (loadingLocation || (!showNearbyStores && isPending)) {
    body = <PickerRowsSkeleton />;
  } else if (!showNearbyStores && isError) {
    body = (
      <StateMessage
        icon="wifi-off"
        title="Couldn’t load stores"
        message="Check your connection and try again."
        action={{ label: 'Try Again', onPress: () => refetch() }}
      />
    );
  } else {
    body = (
      <FlatList
        data={displayedStores}
        keyExtractor={(store) => store.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={RowGap}
        ListHeaderComponent={
          <Text style={styles.sectionLabel}>
            {showNearbyStores
              ? `${displayedStores.length} stores within 5 miles`
              : searching ? matchCount(displayedStores.length,debouncedQuery.trim()) : 'Search for a store!'}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {showNearbyStores
              ? 'No stores found within 5 miles. You can create a store below.'
              : 'Try a different name, or create the store.'
            }
          </Text>
        }
        ListFooterComponent={<View style={styles.footer}>{addStoreLink}</View>}
        renderItem={({ item: store }) => (
          <PickerRow
            lead={{ kind: 'store' }}
            title={store.name}
            subtitle={storeDetails(store)}
            selected={store.id === selected?.id}
            onPress={() => setSelected(store)}
          />
        )}
      />
    );
  }

  return (
    <PickerLayout
      title='Choose a Store'
      leading="close"
      onLeadingPress={() => navigation.goBack()}
      buttonLabel={selected ? `Use ${selected.name}` : 'Choose a store'}
      buttonDisabled={!selected}
      onButtonPress={confirm}
    >
      <View style={styles.top}>
        <SearchBar
          value={query}
          onChangeText={(text) => {
            if (loadingLocation) return;

            setQuery(text);

            //Switch back to regular name based search instead of nearby stores
            setShowNearbyStores(false);
          }}
          placeholder="Search stores"
          accessibilityLabel="Search stores"
        />
        <Pressable
          onPress={useCurrentLocation}
          disabled={loadingLocation || savingStore}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => [
            styles.locationRow,
            pressed && styles.pressed,
          ]}
        >
          {/* <Feather name="navigation" size={18} color={colors.positive} />
          <Text style={styles.locationText}>Use my current location</Text> */}
          {/* Display a loading spinner while getting GPS coordinates/stores/address */}
          {loadingLocation ? (<ActivityIndicator size="small" color={colors.positive} />
          ) : (
            <Feather name="navigation" size={18} color={colors.positive}/>
          )
        }

        <Text style={styles.locationText}>
          {loadingLocation ? showAddStore ?
          'Retrieving location...' : 'Finding nearby stores...' : 'User my current location'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.body}>
        {showAddStore ? (
          <View style={{ gap: 16 }}>
            <Text style={styles.sectionLabel}> Add a New Store</Text>

            <TextInput
              placeholder='Store name'
              value={storeName}
              onChangeText={setStoreName}
              autoCapitalize='words'
              style={styles.storeInput}
            />

            <TextInput
              placeholder='Store location (e.g. Queens, NY)'
              value={storeLocation}
              onChangeText={setStoreLocation}
              style={styles.storeInput}
            />

            <Pressable
              onPress={saveStore}
              disabled={savingStore}
              style={styles.saveStoreButton}
            >
              {savingStore ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveStoreText}>Save Store</Text>
              )}
            </Pressable>

            <Pressable onPress={() => setShowAddStore(false)}>
              <Text style={styles.addLink}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <>{body}</>
        )}
      </View>
    </PickerLayout>
  );
}


function matchCount(count: number, query: string): string {
  return `${count} ${count === 1 ? 'store matches' : 'stores match'} “${query}”`;
}

function RowGap() {
  return <View style={styles.rowGap} />;
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 24, gap: spacing.md },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: spacing.xs,
    alignSelf: 'flex-start',
  },
  locationText: {
    fontFamily: fonts.semibold,
    fontSize: 15,
    color: colors.positive,
  },
  pressed: { opacity: 0.7 },
  body: { flex: 1, paddingTop: spacing.md, paddingHorizontal: 24 },
  list: { paddingBottom: spacing.xl },
  sectionLabel: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  rowGap: { height: spacing.md },
  empty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.lg,
  },
  footer: { marginTop: spacing.md, alignItems: 'center' },
  addLink: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    color: colors.positive,
    textAlign: 'center',
  },
  storeInput: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
  },
  saveStoreButton: {
    backgroundColor: '#222222',
    borderRadius: 25,
    padding: 16,
    alignItems: 'center',
  },
  saveStoreText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
