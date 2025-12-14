
export const COLORS = {
  // Primary Theme Colors
  primary: '#0A1F3A',       // Deep Blue - Main brand color
  primaryLight: '#1A3A5F',  // Lighter blue
  primaryDark: '#051225',   // Darker blue
  
  // Secondary Colors
  secondary: '#FF6B35',     // Orange/Red - Accent for actions
  secondaryLight: '#FF8B5E',
  secondaryDark: '#D45A2C',
  
  // Status Colors
  success: '#10B981',       // Green - Connected/Success
  warning: '#F59E0B',       // Yellow - Warning/Scanning
  error: '#EF4444',         // Red - Error/Disconnected
  
  // Neutral Colors
  background: '#F8FAFC',    // Light gray background
  cardBackground: '#FFFFFF', // White cards
  textPrimary: '#1F2937',   // Dark gray text
  textSecondary: '#6B7280', // Light gray text
  border: '#E5E7EB',        // Light borders
  
  // Data Visualization
  nodeOnline: '#10B981',    // Green for online nodes
  nodeOffline: '#6B7280',   // Gray for offline nodes
  nodeMaster: '#3B82F6',    // Blue for master node
};

export const FONTS = {
  heading: 'System',        
  body: 'System',
  mono: 'Courier New',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  round: 999,
};

export const SHADOWS = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
};

// Reusable components styles
export const COMPONENTS = {
  screenContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  card: {
    backgroundColor: COLORS.cardBackground,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    ...SHADOWS.md,
    marginBottom: SPACING.md,
  },
  headerCard: {
    backgroundColor: COLORS.primary,
    borderRadius: 0,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    padding: SPACING.lg,
    ...SHADOWS.lg,
    marginBottom: SPACING.lg,
  },
  buttonPrimary: {
    backgroundColor: COLORS.secondary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonSecondary: {
    backgroundColor: COLORS.background,
    borderWidth: 2,
    borderColor: COLORS.secondary,
    borderRadius: RADIUS.md,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonTextPrimary: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    fontFamily: FONTS.body,
  },
  buttonTextSecondary: {
    color: COLORS.secondary,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: FONTS.body,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.textPrimary,
    fontFamily: FONTS.heading,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  value: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.round,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '600',
    fontFamily: FONTS.body,
    letterSpacing: 0.5,
  },
};

const theme = {
  COLORS,
  FONTS,
  SPACING,
  RADIUS,
  SHADOWS,
  COMPONENTS,
};

export default theme;