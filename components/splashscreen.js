// screens/SplashScreen.js
import React, { useEffect, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ActivityIndicator, 
  Image,
  Animated 
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import theme from './theme'; 
  const { COLORS, SPACING, RADIUS, FONTS } = theme;

export default function SplashScreen({ navigation }) {
 
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const logoRotate = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    // Start animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        tension: 20,
        friction: 5,
        useNativeDriver: true,
      }),
      Animated.timing(logoRotate, {
        toValue: 1,
        duration: 1200,
        useNativeDriver: true,
      }),
    ]).start();

    // Navigation timer
    const timer = setTimeout(() => {
      navigation.replace('Login');
    }, 2500); // 2.5 sec splash

    return () => clearTimeout(timer);
  }, [navigation]);

  // Rotate interpolation for logo
  const rotateInterpolate = logoRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <LinearGradient
      colors={[COLORS.primary, COLORS.primaryLight]}
      style={styles.container}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    >
      <Animated.View 
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }]
          }
        ]}
      >
        {/* Logo Container */}
        <View style={styles.logoContainer}>
          <Animated.View 
            style={{
              transform: [{ rotate: rotateInterpolate }]
            }}
          >
            <View style={styles.logoBackground}>
              <Image 
                source={require('../assets/caninelogo.png')} 
                style={styles.logo} 
                resizeMode="contain"
              />
            </View>
          </Animated.View>
          
          {/* App Name */}
          <View style={styles.titleContainer}>
            <Text style={styles.appName}>Falcon Tracker</Text>
            <View style={styles.titleUnderline} />
          </View>
          
          {/* App Tagline */}
          <Text style={styles.appTagline}>
            Professional Falcon Management System
          </Text>
        </View>

        {/* Loading Indicator */}
        <View style={styles.loadingContainer}>
          <ActivityIndicator 
            size="large" 
            color="#FFFFFF" 
            style={styles.loadingIndicator}
          />
          <Text style={styles.loadingText}>Loading application...</Text>
        </View>

        {/* Version Info */}
        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Version 1.0.0</Text>
          <Text style={styles.copyrightText}>© 2025 All rights reserved</Text>
        </View>
      </Animated.View>
    </LinearGradient>
  );
}

// Styles using the theme
const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.SPACING.xl, 
  },
  
  // Logo Section
  logoContainer: {
    alignItems: 'center',
    marginBottom: theme.SPACING.xxl, 
  },
  logoBackground: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.SPACING.lg, 
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  logo: {
    width: 90,
    height: 90,
    tintColor: '#FFFFFF',
  },
  
  // Title Section
  titleContainer: {
    alignItems: 'center',
    marginBottom: theme.SPACING.md,
  },
  appName: {
    fontSize: 36,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading, 
    letterSpacing: 1.5,
    textShadowColor: 'rgba(0,0,0,0.2)',
    textShadowOffset: { width: 1, height: 1 },
    textShadowRadius: 3,
  },
  titleUnderline: {
    width: 80,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.7)',
    marginTop: theme.SPACING.sm, 
    borderRadius: 1.5,
  },
  
  // Tagline
  appTagline: {
    fontSize: 14,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.9)',
    fontFamily: theme.FONTS.body, 
    textAlign: 'center',
    marginTop: theme.SPACING.xs,
    letterSpacing: 0.5,
  },
  
  // Loading Section
  loadingContainer: {
    alignItems: 'center',
    marginVertical: theme.SPACING.xl,
  },
  loadingIndicator: {
    marginBottom: theme.SPACING.md,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  
  // Version Info
  versionContainer: {
    position: 'absolute',
    bottom: theme.SPACING.xl,
    alignItems: 'center',
  },
  versionText: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.6)',
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.xs,
  },
  copyrightText: {
    fontSize: 11,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.5)',
    fontFamily: theme.FONTS.body, 
  },
});