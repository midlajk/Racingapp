// AppNavigator.js
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  SafeAreaView,
  StatusBar,
  Image,
  StyleSheet,
} from 'react-native';
import { createDrawerNavigator, DrawerContentScrollView } from '@react-navigation/drawer';
import Icon from 'react-native-vector-icons/FontAwesome5';
import theme from './theme'; 
import realm from '../db/database';

import RegistrationScreen from './registrationscreen';
import DashboardScreen from './dashboard';
import RaceControlScreen from './racecontrol';
import TrainingControl from './TrainingControlScreen';
import Animals from './RegisteredAnimals';
import MessagesScreen from './MessagesScreen';
import RaceAnalyticsScreen from './RaceAnalyticsScreen';

const Drawer = createDrawerNavigator();
  const { COLORS, SPACING, RADIUS, FONTS, SHADOWS } = theme;

function CustomDrawerContent(props) {
  const [activeRoute, setActiveRoute] = useState('Dashboard');

  const menuItems = [
    { name: 'Dashboard', icon: 'tachometer-alt', screen: 'Dashboard' },
    { name: 'Registration', icon: 'user-plus', screen: 'Registration' },
    { name: 'Registered Falcons', icon: 'paw', screen: 'Registered Falcons' },
    { name: 'Race Control', icon: 'flag-checkered', screen: 'Race Control' },
    { name: 'Race Analytics', icon: 'chart-line', screen: 'Race Analytics' },
    { name: 'Training Control', icon: 'dumbbell', screen: 'Training Control' },
    { name: 'Messages', icon: 'envelope', screen: 'Messages' },
  ];

  const handleLogout = () => {
    realm.write(() => {
      const sessions = realm.objects('UserSession');
      realm.delete(sessions);
    });
    props.navigation.navigate('Login');
  };

  return (
    <DrawerContentScrollView 
      {...props} 
      contentContainerStyle={styles.drawerContainer}
      showsVerticalScrollIndicator={false}
    >
      {/* Drawer Header */}
      <View style={styles.drawerHeader}>
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/caninelogo.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.appName}>Falcon Tracker</Text>
        <Text style={styles.appTagline}>Professional Falcon Management System</Text>
      </View>

      {/* Navigation Menu */}
      <View style={styles.menuContainer}>
        <Text style={styles.menuTitle}>NAVIGATION</Text>
        {menuItems.map((item) => {
          const isActive = activeRoute === item.screen;
          return (
            <TouchableOpacity
              key={item.screen}
              style={[
                styles.menuItem,
                isActive && styles.menuItemActive
              ]}
              onPress={() => {
                setActiveRoute(item.screen);
                props.navigation.navigate(item.screen);
              }}
              activeOpacity={0.7}
            >
              <View style={styles.menuIconContainer}>
                <Icon
                  name={item.icon}
                  size={18}
                  color={isActive ? COLORS.primary : COLORS.textSecondary}
                />
              </View>
              <Text style={[
                styles.menuText,
                isActive && styles.menuTextActive
              ]}>
                {item.name}
              </Text>
              {isActive && (
                <View style={styles.activeIndicator} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Drawer Footer */}
      <View style={styles.footer}>
        <View style={styles.userInfoSection}>
          <View style={styles.userAvatar}>
            <Icon
              name="user-circle"
              size={32}
              color={COLORS.primary}
            />
          </View>
          <View style={styles.userDetails}>
            <Text style={styles.userName}>Admin User</Text>
            <Text style={styles.userRole}>Canine Manager</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Icon 
            name="sign-out-alt" 
            size={16} 
            color={COLORS.error} 
          />
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </View>
    </DrawerContentScrollView>
  );
}

export default function AppNavigator() {
  const { COLORS, SPACING } = theme;

  return (
    <>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />
      <Drawer.Navigator
        drawerContent={(props) => <CustomDrawerContent {...props} />}
        screenOptions={{
          // Header styling
          headerShown: true,
          headerStyle: {
            backgroundColor: COLORS.primary,
            elevation: 0,
            shadowOpacity: 0,
            borderBottomWidth: 0,
          },
          headerTintColor: '#FFFFFF',
          headerTitleAlign: 'center',
          headerTitleStyle: {
            fontFamily: FONTS.heading,
            fontSize: 18,
            fontWeight: '600',
          },
          
          // Drawer styling
          drawerStyle: {
            width: 300,
            backgroundColor: COLORS.cardBackground,
          },
          drawerType: 'front',
          drawerActiveTintColor: COLORS.primary,
          drawerInactiveTintColor: COLORS.textSecondary,
          drawerLabelStyle: {
            fontFamily: FONTS.body,
            fontSize: 14,
            marginLeft: -16,
          },
          overlayColor: 'rgba(0,0,0,0.5)',
        }}
        initialRouteName="Dashboard"
      >
        <Drawer.Screen 
          name="Dashboard" 
          component={DashboardScreen}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="tachometer-alt" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Registration" 
          component={RegistrationScreen}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="user-plus" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Registered Falcons" 
          component={Animals}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="paw" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Race Control" 
          component={RaceControlScreen}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="flag-checkered" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Race Analytics" 
          component={RaceAnalyticsScreen}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="chart-line" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Training Control" 
          component={TrainingControl}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="dumbbell" size={size} color={color} />
            ),
          }}
        />
        <Drawer.Screen 
          name="Messages" 
          component={MessagesScreen}
          options={{
            drawerIcon: ({ color, size }) => (
              <Icon name="envelope" size={size} color={color} />
            ),
          }}
        />
      </Drawer.Navigator>
    </>
  );
}

// Styles using the theme
const styles = StyleSheet.create({
  drawerContainer: {
    flexGrow: 1,
    backgroundColor: theme.COLORS.cardBackground,
  },
  
  // Drawer Header
  drawerHeader: {
    alignItems: 'center',
    paddingVertical: theme.SPACING.xl,
    paddingHorizontal: theme.SPACING.lg,
    backgroundColor: theme.COLORS.primary,
    borderBottomLeftRadius: theme.RADIUS.lg,
    borderBottomRightRadius: theme.RADIUS.lg,
    marginBottom: theme.SPACING.lg,
    ...theme.SHADOWS.md,
  },
  logoContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.SPACING.md,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  logoImage: {
    width: 60,
    height: 60,
    tintColor: '#FFFFFF',
  },
  appName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
    letterSpacing: 0.5,
  },
  appTagline: {
    fontSize: 12,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.8)',
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
  },
  
  // Navigation Menu
  menuContainer: {
    flex: 1,
    paddingHorizontal: theme.SPACING.md,
  },
  menuTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.md,
    marginLeft: theme.SPACING.sm,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: theme.SPACING.sm,
    paddingHorizontal: theme.SPACING.sm,
    borderRadius: theme.RADIUS.md,
    marginBottom: theme.SPACING.xs,
    position: 'relative',
  },
  menuItemActive: {
    backgroundColor: `${theme.COLORS.primary}10`,
  },
  menuIconContainer: {
    width: 36,
    alignItems: 'center',
  },
  menuText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginLeft: theme.SPACING.xs,
  },
  menuTextActive: {
    color: theme.COLORS.primary,
    fontWeight: '600',
  },
  activeIndicator: {
    position: 'absolute',
    left: 0,
    top: '20%',
    bottom: '20%',
    width: 4,
    backgroundColor: theme.COLORS.primary,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  
  // Footer Section
  footer: {
    padding: theme.SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: theme.COLORS.border,
    backgroundColor: theme.COLORS.cardBackground,
  },
  userInfoSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.SPACING.lg,
  },
  userAvatar: {
    marginRight: theme.SPACING.md,
  },
  userDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
  },
  userRole: {
    fontSize: 12,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${theme.COLORS.error}10`,
    paddingVertical: theme.SPACING.md,
    borderRadius: theme.RADIUS.md,
    borderWidth: 1,
    borderColor: `${theme.COLORS.error}20`,
    gap: theme.SPACING.sm,
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.error,
    fontFamily: theme.FONTS.body,
  },
});