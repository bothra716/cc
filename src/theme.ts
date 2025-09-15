import { MD3DarkTheme as PaperDark, MD3LightTheme as PaperLight, configureFonts } from 'react-native-paper';
import { StyleSheet } from 'react-native';

// Modern Design System Color Palette
const modernColors = {
  // Primary Brand Colors
  primary: '#6366F1',        // Indigo 500 - Modern, professional
  primaryDark: '#4F46E5',    // Indigo 600
  primaryLight: '#818CF8',   // Indigo 400
  
  // Secondary Colors
  secondary: '#10B981',      // Emerald 500 - Success, growth
  secondaryDark: '#059669',  // Emerald 600
  secondaryLight: '#34D399', // Emerald 400
  
  // Accent Colors
  accent: '#F59E0B',         // Amber 500 - Premium, highlights
  accentDark: '#D97706',     // Amber 600
  accentLight: '#FBBF24',    // Amber 400
  
  // Neutral Colors
  background: '#FAFAFA',     // Gray 50
  surface: '#FFFFFF',        // White
  surfaceVariant: '#F4F4F5', // Gray 100
  surfaceElevated: '#FFFFFF',
  
  // Text Colors
  onBackground: '#111827',   // Gray 900
  onSurface: '#374151',      // Gray 700
  onSurfaceVariant: '#6B7280', // Gray 500
  
  // Status Colors
  success: '#10B981',        // Emerald 500
  warning: '#F59E0B',        // Amber 500
  error: '#EF4444',          // Red 500
  info: '#3B82F6',           // Blue 500
  
  // Border & Outline
  outline: '#E5E7EB',        // Gray 200
  outlineVariant: '#F3F4F6', // Gray 100
};

const modernDarkColors = {
  // Primary Brand Colors
  primary: '#818CF8',        // Indigo 400
  primaryDark: '#6366F1',    // Indigo 500
  primaryLight: '#A5B4FC',   // Indigo 300
  
  // Secondary Colors
  secondary: '#34D399',      // Emerald 400
  secondaryDark: '#10B981',  // Emerald 500
  secondaryLight: '#6EE7B7', // Emerald 300
  
  // Accent Colors
  accent: '#FBBF24',         // Amber 400
  accentDark: '#F59E0B',     // Amber 500
  accentLight: '#FCD34D',    // Amber 300
  
  // Neutral Colors
  background: '#0F172A',     // Slate 900
  surface: '#1E293B',        // Slate 800
  surfaceVariant: '#334155', // Slate 700
  surfaceElevated: '#1E293B',
  
  // Text Colors
  onBackground: '#F1F5F9',   // Slate 100
  onSurface: '#E2E8F0',      // Slate 200
  onSurfaceVariant: '#94A3B8', // Slate 400
  
  // Status Colors
  success: '#34D399',        // Emerald 400
  warning: '#FBBF24',        // Amber 400
  error: '#F87171',          // Red 400
  info: '#60A5FA',           // Blue 400
  
  // Border & Outline
  outline: '#475569',        // Slate 600
  outlineVariant: '#334155', // Slate 700
};

// Typography Configuration
export const fontConfig = {
  displayLarge: {
    fontSize: 57,
    lineHeight: 64,
    letterSpacing: -0.25,
    fontWeight: '400' as const,
  },
  displayMedium: {
    fontSize: 45,
    lineHeight: 52,
    letterSpacing: 0,
    fontWeight: '400' as const,
  },
  displaySmall: {
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: 0,
    fontWeight: '400' as const,
  },
  headlineLarge: {
    fontSize: 32,
    lineHeight: 40,
    letterSpacing: 0,
    fontWeight: '600' as const,
  },
  headlineMedium: {
    fontSize: 28,
    lineHeight: 36,
    letterSpacing: 0,
    fontWeight: '600' as const,
  },
  headlineSmall: {
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0,
    fontWeight: '600' as const,
  },
  titleLarge: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0,
    fontWeight: '600' as const,
  },
  titleMedium: {
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.15,
    fontWeight: '600' as const,
  },
  titleSmall: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
    fontWeight: '600' as const,
  },
  bodyLarge: {
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    fontWeight: '400' as const,
  },
  bodyMedium: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.25,
    fontWeight: '400' as const,
  },
  bodySmall: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    fontWeight: '400' as const,
  },
  labelLarge: {
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.1,
    fontWeight: '500' as const,
  },
  labelMedium: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    fontWeight: '500' as const,
  },
  labelSmall: {
    fontSize: 11,
    lineHeight: 16,
    letterSpacing: 0.5,
    fontWeight: '500' as const,
  },
};

// Design Tokens
export const designTokens = {
  spacing: {
    xs: 4,
    sm: 8,
    md: 18,
    lg: 26,
    xl: 34,
    xxl: 50,
  },
  borderRadius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    round: 9999,
  },
  elevation: {
    none: 0,
    sm: 2,
    md: 4,
    lg: 8,
    xl: 12,
    xxl: 24,
  },
  iconSizes: {
    xs: 16,
    sm: 20,
    md: 24,
    lg: 32,
    xl: 48,
  },
};

// Common Styles
export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: modernColors.background,
  },
  containerDark: {
    flex: 1,
    backgroundColor: modernDarkColors.background,
  },
  card: {
    backgroundColor: modernColors.surface,
    borderRadius: 0,
    padding: designTokens.spacing.md,
    marginVertical: designTokens.spacing.sm,
    marginHorizontal: 0,
    elevation: designTokens.elevation.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  cardDark: {
    backgroundColor: modernDarkColors.surface,
    borderRadius: 0,
    padding: designTokens.spacing.md,
    marginVertical: designTokens.spacing.sm,
    marginHorizontal: 0,
    elevation: designTokens.elevation.sm,
  },
  elevatedCard: {
    backgroundColor: modernColors.surface,
    borderRadius: 0,
    padding: designTokens.spacing.lg,
    marginVertical: designTokens.spacing.md,
    marginHorizontal: 0,
    elevation: designTokens.elevation.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  elevatedCardDark: {
    backgroundColor: modernDarkColors.surface,
    borderRadius: 0,
    padding: designTokens.spacing.lg,
    marginVertical: designTokens.spacing.md,
    marginHorizontal: 0,
    elevation: designTokens.elevation.md,
  },
  gradient: {
    borderRadius: designTokens.borderRadius.md,
  },
  shadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 4,
  },
});

export const lightTheme = {
  ...PaperLight,
  colors: {
    ...PaperLight.colors,
    primary: modernColors.primary,
    primaryContainer: modernColors.primaryLight,
    secondary: modernColors.secondary,
    secondaryContainer: modernColors.secondaryLight,
    tertiary: modernColors.accent,
    tertiaryContainer: modernColors.accentLight,
    surface: modernColors.surface,
    surfaceVariant: modernColors.surfaceVariant,
    background: modernColors.background,
    error: modernColors.error,
    onPrimary: '#FFFFFF',
    onSecondary: '#FFFFFF',
    onTertiary: '#FFFFFF',
    onSurface: modernColors.onSurface,
    onSurfaceVariant: modernColors.onSurfaceVariant,
    onBackground: modernColors.onBackground,
    outline: modernColors.outline,
    outlineVariant: modernColors.outlineVariant,
    // Custom colors
    success: modernColors.success,
    warning: modernColors.warning,
    info: modernColors.info,
  },
  fonts: configureFonts({ config: fontConfig }),
};

export const darkTheme = {
  ...PaperDark,
  colors: {
    ...PaperDark.colors,
    primary: modernDarkColors.primary,
    primaryContainer: modernDarkColors.primaryDark,
    secondary: modernDarkColors.secondary,
    secondaryContainer: modernDarkColors.secondaryDark,
    tertiary: modernDarkColors.accent,
    tertiaryContainer: modernDarkColors.accentDark,
    surface: modernDarkColors.surface,
    surfaceVariant: modernDarkColors.surfaceVariant,
    background: modernDarkColors.background,
    error: modernDarkColors.error,
    onPrimary: '#000000',
    onSecondary: '#000000',
    onTertiary: '#000000',
    onSurface: modernDarkColors.onSurface,
    onSurfaceVariant: modernDarkColors.onSurfaceVariant,
    onBackground: modernDarkColors.onBackground,
    outline: modernDarkColors.outline,
    outlineVariant: modernDarkColors.outlineVariant,
    // Custom colors
    success: modernDarkColors.success,
    warning: modernDarkColors.warning,
    info: modernDarkColors.info,
  },
  fonts: configureFonts({ config: fontConfig }),
};

// Export color palettes for direct use in components
export { modernColors, modernDarkColors };
