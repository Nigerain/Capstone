import { MapPin } from 'lucide-react-native';
import { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { colors, fonts } from '../theme';
import type { Store } from '../types/price';
import { formatDistance } from '../utils/format';
import { CLOSE_ZOOM, hasCoordinates, regionFor, type LatLng } from '../utils/mapRegion';
import { MapRecenterButton } from './MapRecenterButton';
import { StorePin } from './StorePin';

type Props = {
  stores: Store[]; // the stores in the list; those with coordinates get a pin
  selectedId?: string;
  onSelectStore: (store: Store) => void;
  userLocation: LatLng | null; // the blue dot, once we know where the user is
  onRecenter: () => void; // asks for the location if we don't have it yet
  height?: number;
};

// The map on the Store Picker (Figma "Store Picker – Map"). Shows a pin for
// each store in the list. Tapping a pin selects that store; picking a row in
// the list moves the map to its pin. Uses Apple Maps on iPhone (no API key)
// and works in Expo Go.
export function StoreMap({
  stores,
  selectedId,
  onSelectStore,
  userLocation,
  onRecenter,
  height = 200,
}: Props) {
  const mapRef = useRef<MapView>(null);
  const pinned = useMemo(() => stores.filter(hasCoordinates), [stores]);

  // Points to fit on screen: every pin, plus the user. Compared as a string
  // so the map only moves when the set of pins really changes.
  const points: LatLng[] = useMemo(
    () => [...pinned, ...(userLocation ? [userLocation] : [])],
    [pinned, userLocation]
  );
  const pointsKey = points.map((p) => `${p.latitude},${p.longitude}`).join('|');

  // Fit the map to the pins whenever the list changes (a search, or "Use my
  // current location"). The first fit comes from initialRegion below.
  const firstFit = useRef(true);
  useEffect(() => {
    if (firstFit.current) {
      firstFit.current = false;
      return;
    }
    if (points.length === 0) return;
    mapRef.current?.animateToRegion(regionFor(points), 400);
    // pointsKey stands in for points: same pins, same key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pointsKey]);

  // Picking a row moves the map to that store's pin.
  const firstSelect = useRef(true);
  useEffect(() => {
    if (firstSelect.current) {
      firstSelect.current = false;
      return;
    }
    const store = pinned.find((s) => s.id === selectedId);
    if (store) {
      mapRef.current?.animateCamera(
        { center: { latitude: store.latitude, longitude: store.longitude } },
        { duration: 350 }
      );
    }
    // Only when the selection changes, not when the list does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  const recenter = () => {
    if (userLocation) {
      mapRef.current?.animateToRegion({ ...userLocation, ...CLOSE_ZOOM }, 400);
    }
    onRecenter();
  };

  return (
    <View style={[styles.frame, { height }]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={regionFor(points)}
        showsUserLocation={userLocation != null}
        showsMyLocationButton={false}
        showsPointsOfInterests={false}
        toolbarEnabled={false}
        accessibilityLabel={`Map of ${pinned.length} stores`}
      >
        {pinned.map((store) => {
          const selected = store.id === selectedId;
          return (
            <Marker
              // A new key when the pin changes, so the map redraws it.
              key={`${store.id}-${selected ? 'selected' : 'pin'}`}
              coordinate={{ latitude: store.latitude, longitude: store.longitude }}
              anchor={{ x: 0.5, y: 1 }}
              zIndex={selected ? 2 : 1}
              onPress={() => onSelectStore(store)}
              accessibilityLabel={store.name}
            >
              <StorePin
                selected={selected}
                label={
                  selected
                    ? {
                        name: store.name,
                        detail:
                          store.distanceMi != null ? formatDistance(store.distanceMi) : undefined,
                      }
                    : undefined
                }
              />
            </Marker>
          );
        })}
      </MapView>

      {pinned.length === 0 && (
        <View style={styles.hint} pointerEvents="none">
          <MapPin size={14} color={colors.positive} strokeWidth={2} absoluteStrokeWidth />
          <Text style={styles.hintText}>
            {stores.length > 0
              ? 'These stores aren’t on the map yet'
              : 'Search or use your location to see stores'}
          </Text>
        </View>
      )}

      <MapRecenterButton onPress={recenter} />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.mapBorder,
    backgroundColor: colors.field,
  },
  hint: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  hintText: { fontFamily: fonts.medium, fontSize: 12, color: colors.dark },
});
