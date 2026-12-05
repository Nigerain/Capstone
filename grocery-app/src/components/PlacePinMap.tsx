import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import MapView from 'react-native-maps';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors, fonts } from '../theme';
import { type LatLng } from '../utils/mapRegion';
import { MapRecenterButton } from './MapRecenterButton';

type Props = {
  center: LatLng; // where the map starts; changing it moves the map there
  onPinMove: (spot: LatLng) => void; // after the user stops moving the map
  showsUserLocation: boolean;
  onRecenter: () => void;
  height?: number;
};

// The map on "Add a Store" (Figma "Add a Store – Map"). The green pin stays in
// the middle and the user moves the map under it, like placing a pickup spot
// in a ride app. The spot under the pin becomes the new store's location.
export function PlacePinMap({ center, onPinMove, showsUserLocation, onRecenter, height = 250 }: Props) {
  const mapRef = useRef<MapView>(null);

  // Move the map when the screen gets a better starting point (the user's
  // location arriving after the map is already up).
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    mapRef.current?.animateToRegion({ ...center, ...STREET_ZOOM }, 400);
  }, [center]);

  return (
    <View style={[styles.frame, { height }]}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...center, ...STREET_ZOOM }}
        onRegionChangeComplete={(region) =>
          onPinMove({ latitude: region.latitude, longitude: region.longitude })
        }
        showsUserLocation={showsUserLocation}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        accessibilityLabel="Map. Move it to place the store under the pin."
      />

      {/* The pin's tip sits exactly on the middle of the map. */}
      <View style={[styles.centerPin, { top: height / 2 - PIN_TIP }]} pointerEvents="none">
        <Svg width={PIN} height={PIN} viewBox="0 0 24 24">
          <Path
            d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"
            fill={colors.positive}
            stroke={colors.pinSelectedStroke}
            strokeWidth={0.8}
          />
          <Circle cx={12} cy={10} r={3} fill={colors.surface} />
        </Svg>
      </View>

      <View style={styles.hint} pointerEvents="none">
        <Text style={styles.hintText}>Move the map to place the store</Text>
      </View>

      <MapRecenterButton onPress={onRecenter} />
    </View>
  );
}

// About two blocks across: close enough to pick the right storefront.
const STREET_ZOOM = { latitudeDelta: 0.004, longitudeDelta: 0.004 };
const PIN = 44;
const PIN_TIP = PIN * (22 / 24); // the pin's point is near the bottom of its box

const styles = StyleSheet.create({
  frame: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.mapBorder,
    backgroundColor: colors.field,
  },
  centerPin: {
    position: 'absolute',
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
  },
  hint: {
    position: 'absolute',
    top: 12,
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  hintText: { fontFamily: fonts.medium, fontSize: 12, color: colors.dark },
});
