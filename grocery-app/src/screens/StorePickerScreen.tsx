import { Feather } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { PickerLayout } from '../components/PickerLayout';
import { PickerRow, PickerRowsSkeleton } from '../components/PickerRow';
import { PlacePinMap } from '../components/PlacePinMap';
import { SearchBar } from '../components/SearchBar';
import { StateMessage } from '../components/StateMessage';
import { StoreMap } from '../components/StoreMap';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useStoreCoordinates } from '../hooks/useStoreCoordinates';
import { useStores } from '../hooks/useStores';
import type { RootStackParamList } from '../navigation/types';
import { getUserCoordinates } from '../services/haversine';
import { createStore, getStoresByLocation } from '../services/storeService';
import { usePickerStore } from '../store/usePickerStore';
import { colors, fonts, spacing } from '../theme';
import type { Store } from '../types/price';
import { formatDistance } from '../utils/format';
import { DEFAULT_CENTER, hasCoordinates, type LatLng } from '../utils/mapRegion';

type Props = NativeStackScreenProps<RootStackParamList, 'StorePicker'>;

const NEARBY_RADIUS_MI = 5; // matches getStoresByLocation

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

// "1250 Amsterdam Ave, New York, NY, 10027" from what the phone's geocoder found.
function formatAddress(address: Location.LocationGeocodedAddress): string {
  return [
    [address.streetNumber, address.street].filter(Boolean).join(' '),
    address.city,
    address.region,
    address.postalCode,
  ]
    .filter(Boolean)
    .join(', ');
}

// Built from the Figma frames "Store Picker – Map" and "Add a Store – Map".
// Opened from the Store field on the price form; the choice goes back
// through usePickerStore.
//
// Two modes on one screen:
//   - choosing: search bar, map of the stores, "Use my current location",
//     and the list. Tapping a pin or a row selects the store.
//   - adding ("Can't find your store? Add it"): a map with a pin in the
//     middle that the user moves the map under, then name and address.
export function StorePickerScreen({ navigation }: Props) {
  const queryClient = useQueryClient();
  const formStore = usePickerStore((s) => s.store);
  const setStore = usePickerStore((s) => s.setStore);

  // Start with the current store checked, so "Use Key Food" works right away.
  const [selected, setSelected] = useState<Store | null>(formStore);
  const [query, setQuery] = useState('');
  const listRef = useRef<FlatList<Store>>(null);

  // Where the user is, once we know (the blue dot, and distances).
  const [userLocation, setUserLocation] = useState<LatLng | null>(null);
  const [loadingLocation, setLoadingLocation] = useState(false);

  // Stores near the user from "Use my current location".
  const [nearbyStores, setNearbyStores] = useState<Store[]>([]);
  const [showNearbyStores, setShowNearbyStores] = useState(false);

  // "Add a Store" form.
  const [showAddStore, setShowAddStore] = useState(false);
  const [storeName, setStoreName] = useState('');
  const [storeLocation, setStoreLocation] = useState('');
  const [addressFromPin, setAddressFromPin] = useState(false);
  const [pinSpot, setPinSpot] = useState<LatLng | null>(null);
  const [mapStart, setMapStart] = useState<LatLng>(DEFAULT_CENTER);
  const [savingStore, setSavingStore] = useState(false);

  const debouncedQuery = useDebouncedValue(query, 250);
  const searching = debouncedQuery.trim().length > 0;

  const { data: stores, isPending, isError, refetch } = useStores(debouncedQuery);

  // Older stores without coordinates get them from their address, if any.
  const displayedStores = useStoreCoordinates(
    showNearbyStores ? nearbyStores : (stores ?? [])
  );

  // If location is already allowed, show the blue dot right away. Never
  // asks for permission here; only "Use my current location" does.
  useEffect(() => {
    getUserCoordinates(false).then((spot) => {
      if (spot) setUserLocation({ latitude: spot.latitude, longitude: spot.longitude });
    });
  }, []);

  const confirm = () => {
    if (!selected) return;
    setStore(selected, 'user');
    navigation.goBack();
  };

  // Tapping a pin selects the store and scrolls the list to its row.
  const selectFromMap = (store: Store) => {
    setSelected(store);
    const index = displayedStores.findIndex((s) => s.id === store.id);
    if (index >= 0) listRef.current?.scrollToIndex({ index, viewPosition: 0.5, animated: true });
  };

  // Asks for the location if needed. Returns null when it isn't available.
  const locateUser = async (): Promise<LatLng | null> => {
    const spot = await getUserCoordinates(true);
    if (!spot) {
      Alert.alert('Location unavailable', 'Please enable location access in your phone settings.');
      return null;
    }
    const here = { latitude: spot.latitude, longitude: spot.longitude };
    setUserLocation(here);
    return here;
  };

  const useCurrentLocation = async () => {
    if (loadingLocation) return;
    setLoadingLocation(true);
    try {
      const here = await locateUser();
      if (!here) return;
      // Stores within 5 miles, closest first.
      const results = await getStoresByLocation(here.latitude, here.longitude);
      setNearbyStores(results);
      setQuery('');
      setShowNearbyStores(true);
    } catch {
      Alert.alert('Location error', 'Unable to retrieve nearby stores. Try again.');
    } finally {
      setLoadingLocation(false);
    }
  };

  // ---- Add a Store ----

  const openAddStore = () => {
    setStoreName(query.trim());
    setStoreLocation('');
    setAddressFromPin(false);
    setPinSpot(null);
    // Start the map on the user, else the picked store, else Hunter College.
    const start =
      userLocation ?? (selected && hasCoordinates(selected) ? selected : null) ?? DEFAULT_CENTER;
    setMapStart({ latitude: start.latitude, longitude: start.longitude });
    setShowAddStore(true);
    // Most new stores are added while standing in them: try to start there.
    if (!userLocation) {
      getUserCoordinates(true).then((spot) => {
        if (!spot) return;
        const here = { latitude: spot.latitude, longitude: spot.longitude };
        setUserLocation(here);
        setMapStart(here);
      });
    }
  };

  const closeAddStore = () => setShowAddStore(false);

  // When the map stops moving, the spot under the pin is the store's
  // location. Fill in its address, unless the user typed one themselves.
  const addressRequest = useRef(0);
  const onPinMove = useCallback(
    async (spot: LatLng) => {
      setPinSpot(spot);
      const request = ++addressRequest.current;
      try {
        const [address] = await Location.reverseGeocodeAsync(spot);
        // Ignore answers for spots the map has already moved away from.
        if (request !== addressRequest.current || !address) return;
        setStoreLocation(formatAddress(address));
        setAddressFromPin(true);
      } catch {
        // No address for this spot; the user can type one.
      }
    },
    []
  );

  const recenterOnUser = async () => {
    const here = await locateUser();
    if (here) setMapStart({ ...here });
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
        latitude: pinSpot?.latitude ?? null,
        longitude: pinSpot?.longitude ?? null,
      });
      const newStore: Store = {
        id: result.id,
        name: storeName.trim(),
        location: storeLocation.trim() || null,
        latitude: pinSpot?.latitude ?? null,
        longitude: pinSpot?.longitude ?? null,
      };

      // Save the new store as the user's selection.
      setStore(newStore, 'user');
      // Refresh cached store searches.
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

  if (showAddStore) {
    return (
      <PickerLayout
        title="Add a Store"
        leading="back"
        onLeadingPress={closeAddStore}
        buttonLabel={savingStore ? 'Saving…' : 'Save Store'}
        buttonDisabled={savingStore || !storeName.trim()}
        onButtonPress={saveStore}
      >
        <ScrollView
          contentContainerStyle={styles.addForm}
          keyboardShouldPersistTaps="handled"
        >
          <PlacePinMap
            center={mapStart}
            onPinMove={onPinMove}
            showsUserLocation={userLocation != null}
            onRecenter={recenterOnUser}
          />

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Store name</Text>
            <TextInput
              placeholder="e.g. C-Town"
              placeholderTextColor={colors.placeholder}
              value={storeName}
              onChangeText={setStoreName}
              autoCapitalize="words"
              style={styles.input}
              accessibilityLabel="Store name"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>Address</Text>
            <TextInput
              placeholder="Move the map, or type the address"
              placeholderTextColor={colors.placeholder}
              value={storeLocation}
              onChangeText={(text) => {
                setStoreLocation(text);
                setAddressFromPin(false);
              }}
              style={styles.input}
              accessibilityLabel="Store address"
            />
            {addressFromPin && (
              <Text style={styles.fieldNote}>Auto-filled from pin — adjust if needed</Text>
            )}
          </View>
        </ScrollView>
      </PickerLayout>
    );
  }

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
        ref={listRef}
        data={displayedStores}
        keyExtractor={(store) => store.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={RowGap}
        // Rows are about the same height; scrollToIndex needs a fallback
        // for rows that haven't been drawn yet.
        onScrollToIndexFailed={({ index }) =>
          listRef.current?.scrollToOffset({ offset: index * 78, animated: true })
        }
        ListHeaderComponent={
          <Text style={styles.sectionLabel}>
            {showNearbyStores
              ? `${displayedStores.length} ${displayedStores.length === 1 ? 'store' : 'stores'} within ${NEARBY_RADIUS_MI} miles`
              : searching
                ? matchCount(displayedStores.length, debouncedQuery.trim())
                : 'Search for a store!'}
          </Text>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {showNearbyStores
              ? `No stores found within ${NEARBY_RADIUS_MI} miles. You can add one below.`
              : 'Try a different name, or add the store.'}
          </Text>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            <Pressable onPress={openAddStore} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.addLink}>Can’t find your store? Add it</Text>
            </Pressable>
          </View>
        }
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
      title="Choose a Store"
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
            // Typing switches back from nearby stores to a name search.
            setShowNearbyStores(false);
          }}
          placeholder="Search stores"
          accessibilityLabel="Search stores"
        />

        <StoreMap
          stores={displayedStores}
          selectedId={selected?.id}
          onSelectStore={selectFromMap}
          userLocation={userLocation}
          // The map handles the move; this only asks for the location the
          // first time, so the blue dot can appear.
          onRecenter={() => {
            if (!userLocation) locateUser();
          }}
        />

        <Pressable
          onPress={useCurrentLocation}
          disabled={loadingLocation || savingStore}
          accessibilityRole="button"
          hitSlop={6}
          style={({ pressed }) => [styles.locationRow, pressed && styles.pressed]}
        >
          {loadingLocation ? (
            <ActivityIndicator size="small" color={colors.positive} />
          ) : (
            <Feather name="navigation" size={18} color={colors.positive} />
          )}
          <Text style={styles.locationText}>
            {loadingLocation ? 'Finding nearby stores…' : 'Use my current location'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.body}>{body}</View>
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
  body: { flex: 1, paddingTop: spacing.sm, paddingHorizontal: 24 },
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
  // Add a Store
  addForm: { paddingHorizontal: 24, paddingBottom: spacing.xl, gap: spacing.lg },
  field: { gap: 6 },
  fieldLabel: { fontFamily: fonts.semibold, fontSize: 14, color: colors.dark },
  input: {
    height: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.mapBorder,
    backgroundColor: colors.field,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.dark,
  },
  fieldNote: { fontFamily: fonts.medium, fontSize: 12, color: colors.positive },
});
