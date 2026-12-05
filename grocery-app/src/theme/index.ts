import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const colors = {
  background: '#F2F0EF', // screen + header + tab bar
  border: '#F0E9E9', // header/tab bar edges, active tab
  card: '#D9D9D9', // gray cards (categories, results)
  field: '#FAFAFA', // inputs, search bar
  imageBox: '#FCFBFB', // white box behind product images
  surface: '#FFFFFF', // suggestion panel, icon circles
  text: '#000000',
  textSecondary: '#716B6B', // "Key Food · 0.4 mi"
  textMuted: '#8C8787', // placeholders, "0.4 mi"
  textBody: '#676464', // Inter subtitles
  link: '#81B16A', // "See all", "Clear"
  positive: '#799F56', // price drop %, store line
  badge: '#77B75D', // BEST badge
  dark: '#1F1E1E', // Submit / Add a Price buttons
  darkButton: '#1D1919', // center + button
  onDark: '#FFFFFF',
  placeholder: '#817979', // form input placeholders
  error: '#B3261E', // form validation messages (not in Figma yet)
  // Scan screen
  camera: '#353331', // behind the camera preview
  cameraControl: '#211F1E', // round X / flash buttons
  scanFrame: '#F7EF54', // yellow frame corners
  scanTitle: '#FEFBFB', // "Scan Tag"
  onDarkMuted: '#C7C2BF', // "Finding the price, item and size"
  // Confirm Details screen
  scanBanner: '#FBF0D6', // "Scanned from your photo…" banner
  scanBannerText: '#8A6A1F',
  scanned: '#F3C33C', // outline + dots on fields OCR filled in
  scannedBadge: '#949352', // "SCANNED" label
  needsInput: '#D98A2B', // outline on fields OCR couldn't fill (not in Figma yet)
  change: '#277C3E', // "Change" link
  // Store / Item Picker rows
  pickerRow: '#FBFBFB',
  pickerRowBorder: '#E4E0DE',
  pickerSelected: '#FFFBF0', // selected row fill; outline is `scanned`
  radioBorder: '#CFCACA', // empty radio circle
  // Price Posted screen
  closeButton: '#DCDBDB', // round X button
  successRing: '#D7EDCB', // light green ring around the check
  // Vote sheet
  confirmedText: '#30562A', // "12 shoppers confirmed"
  warningText: '#9A6A12', // "May be outdated", own-price banner
  // Thumbs vote pill (Figma "VoteControl")
  voteBorder: '#D9D6D1', // pill outline on Product Detail
  voteIcon: '#6B6863', // thumbs before voting
  voteActive: '#2E8B57', // thumbs up picked, pill outline in Compare Prices
  voteActiveBg: '#E3F4E6', // pill fill after a thumbs up
  accurateLabel: '#5E5A55', // "Accurate?"
  // Activity tab
  incorrectText: '#B3412F', // "3 voters marked this as incorrect"
  incorrectBg: '#F6DCD6', // icon circle on that row
  // Store Picker map (Figma "Store Picker – Map")
  mapBorder: '#D9D9D9',
  pinStroke: '#D9D5CE', // outline of a white store pin
  pinSelectedStroke: '#5E8240', // outline of the green selected pin
} as const;

export const fonts = {
  heading: 'Fraunces_700Bold',
  headingRegular: 'Fraunces_400Regular', // signup subtitle, terms line
  headingSemibold: 'Fraunces_600SemiBold', // "Scan Tag"
  semibold: 'WorkSans_600SemiBold',
  medium: 'WorkSans_500Medium',
  regular: 'WorkSans_400Regular',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium', // scan frame hint
  bodySemibold: 'Inter_600SemiBold', // large dark buttons ("Add a Price"), input text
  bodyBold: 'Inter_700Bold', // auth buttons, "Log in"
  badge: 'Unna_700Bold',
} as const;

export const typography = {
  heading: { fontFamily: fonts.heading, fontSize: 24, color: colors.text }, // "Browse categories"
  label: { fontFamily: fonts.heading, fontSize: 15, color: colors.text }, // form labels "Store", "Price"
  title: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text }, // category names
  cardTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.text }, // product name, price
  meta: { fontFamily: fonts.medium, fontSize: 13, color: colors.textSecondary }, // store · distance
  input: { fontFamily: fonts.medium, fontSize: 15, color: colors.text },
  small: { fontFamily: fonts.regular, fontSize: 10, color: colors.textSecondary }, // unit price, %
  subtitle: { fontFamily: fonts.body, fontSize: 15, color: colors.textBody },
  link: { fontFamily: fonts.semibold, fontSize: 14, color: colors.link },
  badge: { fontFamily: fonts.badge, fontSize: 10, color: colors.onDark },
} satisfies Record<string, TextStyle>;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, gutter: 24 } as const;

export const radius = { image: 9, field: 11, card: 12, chip: 20, round: 999 } as const;

export const shadow: ViewStyle = Platform.select({
  ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 4 },
  default: { elevation: 4 },
});