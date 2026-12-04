import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View } from 'react-native';

import { colors, fonts } from '../theme';

// Keep the logo up at least this long so the intro animation can play.
const MIN_VISIBLE_MS = 1400;
const FADE_MS = 400;
const DOT_COUNT = 3;

type Props = {
  ready: boolean; // true once everything the first screen needs is loaded
  fontsLoaded: boolean; // the tagline waits for the app font so it doesn't jump
  onFinish: () => void; // called after the fade-out ends
};

// The loading screen: the lemon pops in and floats while three dots pulse
// under "Finding the best prices near you", then everything fades into the app.
// Matches the Figma Splash Screen; Reduce Motion turns off the float and pulse.
export function SplashView({ ready, fontsLoaded, onFinish }: Props) {
  const [opacity] = useState(() => new Animated.Value(1));
  const [logoIn] = useState(() => new Animated.Value(0));
  const [float] = useState(() => new Animated.Value(0));
  const [taglineIn] = useState(() => new Animated.Value(0));
  const [dots] = useState(() => Array.from({ length: DOT_COUNT }, () => new Animated.Value(0.3)));
  const [minTimePassed, setMinTimePassed] = useState(false);
  const leaving = ready && minTimePassed;

  useEffect(() => {
    const timer = setTimeout(() => setMinTimePassed(true), MIN_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, []);

  // Intro: the lemon pops in, then floats gently and the dots pulse in turn.
  useEffect(() => {
    let loops: Animated.CompositeAnimation[] = [];
    let cancelled = false;

    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) {
        logoIn.setValue(1);
        dots.forEach((dot) => dot.setValue(1));
        return;
      }
      Animated.spring(logoIn, {
        toValue: 1,
        friction: 6,
        tension: 60,
        useNativeDriver: true,
      }).start();

      loops = [
        Animated.loop(
          Animated.sequence([
            Animated.timing(float, {
              toValue: 1,
              duration: 900,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
            Animated.timing(float, {
              toValue: 0,
              duration: 900,
              easing: Easing.inOut(Easing.sin),
              useNativeDriver: true,
            }),
          ])
        ),
        ...dots.map((dot, i) =>
          Animated.loop(
            Animated.sequence([
              Animated.delay(i * 160),
              Animated.timing(dot, { toValue: 1, duration: 320, useNativeDriver: true }),
              Animated.timing(dot, { toValue: 0.3, duration: 320, useNativeDriver: true }),
              Animated.delay((DOT_COUNT - 1 - i) * 160),
            ])
          )
        ),
      ];
      loops.forEach((loop) => loop.start());
    });

    return () => {
      cancelled = true;
      loops.forEach((loop) => loop.stop());
    };
  }, [logoIn, float, dots]);

  // The tagline fades in once its font is ready.
  useEffect(() => {
    if (!fontsLoaded) return;
    Animated.timing(taglineIn, {
      toValue: 1,
      duration: 350,
      delay: 250,
      useNativeDriver: true,
    }).start();
  }, [fontsLoaded, taglineIn]);

  useEffect(() => {
    if (!leaving) return;
    Animated.timing(opacity, {
      toValue: 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) onFinish();
    });
  }, [leaving, opacity, onFinish]);

  const logoStyle = {
    opacity: logoIn,
    transform: [
      { scale: logoIn.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
      { translateY: float.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) },
    ],
  };

  return (
    <Animated.View
      style={[styles.container, { opacity }]}
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityLabel="Grocery PricePal is loading"
      // This view is on screen now, so the native splash can go.
      onLayout={() => SplashScreen.hide()}
    >
      <Animated.View style={logoStyle}>
        <Image
          source={require('../../assets/logo-image.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Grocery PricePal"
        />
      </Animated.View>

      <View style={styles.footer}>
        {fontsLoaded && (
          <Animated.Text style={[styles.tagline, { opacity: taglineIn }]}>
            Finding the best prices near you
          </Animated.Text>
        )}
        <View style={styles.dots}>
          {dots.map((dot, i) => (
            <Animated.View key={i} style={[styles.dot, { opacity: dot }]} />
          ))}
        </View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Same size as the logo in the Figma Splash Screen and in app.json.
  logo: { width: 227, height: 216 },
  // Below the logo, so the logo stays exactly where the native splash put it.
  footer: {
    position: 'absolute',
    bottom: '22%',
    alignItems: 'center',
    gap: 14,
  },
  tagline: { fontFamily: fonts.regular, fontSize: 15, color: colors.textBody },
  dots: { flexDirection: 'row', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.positive },
});
