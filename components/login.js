import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Alert,
  Image,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import theme from './theme'; 
import realm from '../db/database';
  const { COLORS, SPACING, RADIUS, FONTS, SHADOWS } = theme;

export default function LoginScreen({ navigation }) {
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    setIsLoading(true);

    setTimeout(() => {
      setIsLoading(false);

      if (email && password) {
        try {
          realm.write(() => {
            let existing = realm.objects('UserSession');
            realm.delete(existing);

            realm.create('UserSession', {
              id: 1,
              email: email,
              isLoggedIn: true,
            });
          });

          Alert.alert('Success', 'Welcome back!');
          navigation.reset({
            index: 0,
            routes: [{ name: 'AppNavigator' }],
          });
        } catch (err) {
          console.log('Realm write error:', err);
          Alert.alert('Error', 'Failed to save session');
        }
      } else {
        Alert.alert('Error', 'Invalid credentials');
      }
    }, 1500);
  };

  useEffect(() => {
    const checkSession = () => {
      const session = realm.objects('UserSession').filtered('isLoggedIn == true');
      if (session.length > 0) {
        navigation.replace('AppNavigator');
      }
    };
    checkSession();
  }, []);

  return (
    <KeyboardAvoidingView
      style={styles.screenContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? SPACING.xl : 0}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Section */}
        <View style={styles.headerContainer}>
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryLight]}
            style={styles.headerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.logoContainer}>
              <Image
                source={require('../assets/caninelogo.png')}
                style={styles.logoImage}
                resizeMode="contain"
              />
              <View style={styles.logoTextContainer}>
                <Text style={styles.appName}>Falcon Tracker</Text>
                <Text style={styles.appTagline}>Professional Falcon Management</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Login Form */}
        <View style={styles.formContainer}>
          <View style={styles.formHeader}>
            <Text style={styles.welcomeText}>Welcome Back</Text>
            <Text style={styles.instructionText}>Sign in to continue to your dashboard</Text>
          </View>

          {/* Email Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Email Address</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter your email"
              placeholderTextColor={COLORS.textSecondary + '80'}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              editable={!isLoading}
            />
          </View>

          {/* Password Input */}
          <View style={styles.inputGroup}>
            <Text style={styles.inputLabel}>Password</Text>
            <TextInput
              style={styles.textInput}
              placeholder="Enter your password"
              placeholderTextColor={COLORS.textSecondary + '80'}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              editable={!isLoading}
            />
          </View>

    
          <TouchableOpacity
            style={[
              styles.loginButton,
              (!email || !password || isLoading) && styles.loginButtonDisabled
            ]}
            onPress={handleLogin}
            disabled={!email || !password || isLoading}
            activeOpacity={0.8}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.loginButtonText}>Sign In</Text>
            )}
          </TouchableOpacity>

        
        </View>

        {/* Footer Section */}
        <View style={styles.footerContainer}>
          <Text style={styles.footerText}>
            © 2025 Falcon Tracker. All rights reserved.
          </Text>
          <Text style={styles.footerSubtext}>
            Track race and training performance of your falcon companion
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

// Styles using the theme
const styles = StyleSheet.create({
  // Screen Container
  screenContainer: {
    flex: 1,
    backgroundColor: theme.COLORS.background,
  },
  
  // Scroll Content
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    backgroundColor: theme.COLORS.background,
  },
  
  // Header Section
  headerContainer: {
    borderBottomLeftRadius: theme.RADIUS.xl,
    borderBottomRightRadius: theme.RADIUS.xl,
    overflow: 'hidden',
    ...theme.SHADOWS.lg,
  },
  headerGradient: {
    paddingTop: theme.SPACING.xxl,
    paddingBottom: theme.SPACING.xl,
    paddingHorizontal: theme.SPACING.lg,
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: 70,
    height: 70,
    marginRight: theme.SPACING.md,
    tintColor: '#FFFFFF',
  },
  logoTextContainer: {
    flex: 1,
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
    letterSpacing: 0.5,
    marginBottom: theme.SPACING.xs,
  },
  appTagline: {
    fontSize: 14,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.9)',
    fontFamily: theme.FONTS.body,
  },
  
  // Form Container
  formContainer: {
    flex: 1,
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: theme.RADIUS.lg,
    marginHorizontal: theme.SPACING.lg,
    marginTop: theme.SPACING.xl,
    padding: theme.SPACING.xl,
    ...theme.SHADOWS.md,
  },
  formHeader: {
    marginBottom: theme.SPACING.xl,
    alignItems: 'center',
  },
  welcomeText: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
  },
  instructionText: {
    fontSize: 14,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
  },
  
  // Input Groups
  inputGroup: {
    marginBottom: theme.SPACING.lg,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.sm,
  },
  textInput: {
    backgroundColor: `${theme.COLORS.primary}08`,
    borderRadius: theme.RADIUS.md,
    borderWidth: 1,
    borderColor: theme.COLORS.border,
    paddingHorizontal: theme.SPACING.md,
    paddingVertical: theme.SPACING.md,
    fontSize: 16,
    fontWeight: '400',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
  },
  
  // Forgot Password
  forgotPasswordButton: {
    alignSelf: 'flex-end',
    marginBottom: theme.SPACING.xl,
  },
  forgotPasswordText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.body,
  },
  
  // Login Button
  loginButton: {
    backgroundColor: theme.COLORS.primary,
    borderRadius: theme.RADIUS.md,
    paddingVertical: theme.SPACING.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.SPACING.md,
    ...theme.SHADOWS.sm,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
  
  // Divider
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: theme.SPACING.xl,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: theme.COLORS.border,
  },
  dividerText: {
    fontSize: 14,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginHorizontal: theme.SPACING.md,
  },
  
  // Sign Up Section
  signUpContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: theme.SPACING.md,
  },
  signUpPrompt: {
    fontSize: 14,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginRight: theme.SPACING.xs,
  },
  signUpLink: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.secondary,
    fontFamily: theme.FONTS.body,
  },
  
  // Footer
  footerContainer: {
    alignItems: 'center',
    paddingHorizontal: theme.SPACING.lg,
    paddingVertical: theme.SPACING.xl,
    marginTop: theme.SPACING.xl,
  },
  footerText: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.xs,
    textAlign: 'center',
  },
  footerSubtext: {
    fontSize: 13,
    fontWeight: '400',
    color: theme.COLORS.textSecondary + '80',
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
    lineHeight: 20,
  },
});