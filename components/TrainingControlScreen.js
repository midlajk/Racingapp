// TrainingControlScreen.js
import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  Alert,
  StyleSheet,
  TextInput,
  Animated,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import theme from './theme';
import { useRace } from '../src/context/RaceContext';
import { useBle } from '../src/ble/BleProvider';
import realm from '../db/database';
import uuid from 'react-native-uuid';

const { width } = Dimensions.get('window');
  const { COLORS, SPACING, RADIUS, FONTS, SHADOWS } = theme;

const TrainingControlScreen = () => {
  const { state: raceState } = useRace();
  const { connectedDevice, write } = useBle();

  // Core State
  const [selectedFalcon, setSelectedFalcon] = useState(null);
  const [isSessionActive, setIsSessionActive] = useState(false);
  const [sessionStartTime, setSessionStartTime] = useState(null);
  const [falcons, setFalcons] = useState([]);
  const [todaysTrials, setTodaysTrials] = useState([]);

  // Input State
  const [inputs, setInputs] = useState({
    weight: '',
    temp: '',
    wind: '',
    humidity: ''
  });

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  // Load Falcons
  useEffect(() => {
    const falconsFromRealm = realm.objects('FalconRegistration');
    setFalcons(Array.from(falconsFromRealm));
    startAnimations();
  }, []);

  const startAnimations = () => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 20,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start();
  };

  // Load Today's Trials
  useEffect(() => {
    if (selectedFalcon) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const sessions = realm.objects('TrainingSession')
        .filtered('falconId == $0 AND sessionDate >= $1', selectedFalcon.id, today)
        .sorted('sessionDate', true);
      setTodaysTrials(Array.from(sessions));
    } else {
      setTodaysTrials([]);
    }
  }, [selectedFalcon, isSessionActive]);

  // Live Telemetry Data
  const sessionDetections = useMemo(() => {
    if (!isSessionActive || !sessionStartTime) return [];
    return raceState.detections.filter(d => {
      const ts = d.ts_iso ? Date.parse(d.ts_iso) : Date.now();
      return ts >= sessionStartTime;
    });
  }, [raceState.detections, isSessionActive, sessionStartTime]);

  const sectorAnalysis = useMemo(() => {
    const sorted = [...sessionDetections].sort((a, b) => (a.nodeId || 0) - (b.nodeId || 0));
    const sectors = [];
    let maxSpeed = 0;
    let totalSpeed = 0;
    let validSectors = 0;
    const SECTOR_DIST = 100;

    for (let i = 0; i < sorted.length; i++) {
      let prevTime = sessionStartTime;
      if (i > 0) prevTime = Date.parse(sorted[i-1].ts_iso) || sessionStartTime;
      const currTime = Date.parse(sorted[i].ts_iso) || sessionStartTime;
      const timeDiff = (currTime - prevTime) / 1000;

      if (timeDiff > 0) {
        const speedKmh = ((SECTOR_DIST / timeDiff) * 3.6).toFixed(1);
        if (speedKmh < 200) {
          const speed = parseFloat(speedKmh);
          if (speed > maxSpeed) maxSpeed = speed;
          totalSpeed += speed;
          validSectors++;
          sectors.push({
            id: i + 1,
            label: i === 0 ? "LAUNCH" : `${i * 100}m`,
            speed: speedKmh,
            time: timeDiff.toFixed(2)
          });
        }
      }
    }

    const avgSpeed = validSectors > 0 ? (totalSpeed / validSectors).toFixed(1) : '0.0';
    const totalTime = sorted.length > 0 
      ? ((Date.parse(sorted[sorted.length-1].ts_iso) - sessionStartTime) / 1000).toFixed(2) 
      : "0.00";

    return {
      sectors,
      topSpeed: maxSpeed.toFixed(1),
      avgSpeed,
      totalTime,
      sectorCount: validSectors
    };
  }, [sessionDetections, sessionStartTime]);

  // Calculate total distance
  const totalDistance = useMemo(() => {
    const nodeIds = sessionDetections.map(d => parseInt(d.nodeId) || 0);
    const maxNodeId = nodeIds.length > 0 ? Math.max(...nodeIds) : 0;
    return maxNodeId > 1 ? (maxNodeId - 1) * 100 : 0;
  }, [sessionDetections]);

  // Action Handlers
  const handleStart = async () => {
    if (!selectedFalcon) {
      Alert.alert('Missing Information', 'Select a falcon to begin training.');
      return;
    }
    if (!inputs.weight) {
      Alert.alert('Missing Information', 'Enter flying weight for accurate analysis.');
      return;
    }
    if (!inputs.wind || !inputs.temp) {
      Alert.alert('Missing Information', 'Enter wind and temperature for environmental tracking.');
      return;
    }
    if (!connectedDevice) {
      Alert.alert('Device Not Connected', 'Connect to master node from Dashboard first.');
      return;
    }

    console.log('🚀 Starting training session...');
    
    try {
      if (write) {
        const success = await write('start_race');
        if (!success) {
          Alert.alert('Command Failed', 'Could not start training session. Please try again.');
          return;
        }
      } else {
        Alert.alert('Error', 'BLE connection not available. Please reconnect.');
        return;
      }
    } catch (err) {
      console.error('❌ Failed to send start command:', err);
      Alert.alert('Command Failed', 'Could not send start command to device.');
      return;
    }
    
    setIsSessionActive(true);
    setSessionStartTime(Date.now());
  };

  const handleStop = async () => {
    console.log('🛑 Stopping training session...');
    
    try {
      if (write) {
        await write('stop_race');
      }
    } catch (err) {
      console.error('❌ Failed to send stop command:', err);
    }
    
    setIsSessionActive(false);

    // Save Training Session
    const trialNumber = todaysTrials.length + 1;
    const durationSeconds = sectorAnalysis.totalTime ? parseFloat(sectorAnalysis.totalTime) : 0;
    
    const result = {
      id: uuid.v4(),
      falconId: selectedFalcon.id,
      animalId: selectedFalcon.animalId || selectedFalcon.id,
      falconName: selectedFalcon.falconName,
      sessionType: 'speed_training',
      sessionDate: new Date(),
      duration: durationSeconds,
      totalDistance: totalDistance,
      focusArea: 'acceleration',
      trainingNotes: `Trial #${trialNumber} | Weight: ${inputs.weight}g | Wind: ${inputs.wind}km/h | Temp: ${inputs.temp}°C`,
      weatherConditions: `Temperature: ${inputs.temp}°C | Wind: ${inputs.wind}km/h | Humidity: ${inputs.humidity}%`,
      trackConditions: 'Good',
      trainerName: '',
      sessionRating: null,
      heartRateData: [],
      performanceMetrics: {
        id: uuid.v4(),
        averageSpeed: parseFloat(sectorAnalysis.avgSpeed) || 0,
        maxSpeed: parseFloat(sectorAnalysis.topSpeed) || 0,
        accelerationTime: null,
        decelerationPoints: null,
        consistencyScore: null,
        enduranceIndex: null,
      },
      drills: [],
      synced: false,
      createdAt: new Date(),
    };

    try {
      realm.write(() => {
        realm.create('TrainingSession', result);
      });
      Alert.alert(
        'Training Session Saved',
        `Trial #${trialNumber} recorded successfully for ${selectedFalcon.falconName}.`,
        [{ text: 'OK', onPress: () => {} }]
      );
    } catch (error) {
      console.error('❌ Error saving training session:', error);
      Alert.alert('Save Failed', 'Could not save training session.');
    }
  };

  const handleResetTrials = () => {
    if (!selectedFalcon) {
      Alert.alert('No Falcon Selected', 'Please select a falcon first.');
      return;
    }
    
    Alert.alert(
      'Reset Today\'s Trials',
      `This will delete all of today's trials for ${selectedFalcon.falconName}. This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            try {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              
              realm.write(() => {
                const trialsToDelete = realm.objects('TrainingSession')
                  .filtered('falconId == $0 AND sessionDate >= $1', selectedFalcon.id, today);
                realm.delete(trialsToDelete);
              });
              
              setTodaysTrials([]);
              Alert.alert('Reset Complete', 'Today\'s trials have been cleared.');
            } catch (error) {
              console.error('Reset error:', error);
              Alert.alert('Reset Failed', error.message);
            }
          }
        }
      ]
    );
  };

  const updateInput = (field, value) => {
    setInputs(prev => ({
      ...prev,
      [field]: value
    }));
  };

  // UI Components
  const FalconCard = ({ falcon }) => (
    <TouchableOpacity 
      onPress={() => {
        if (!isSessionActive) {
          setSelectedFalcon(falcon);
        }
      }}
      style={[
        styles.falconCard,
        selectedFalcon?.id === falcon.id && styles.falconCardSelected,
        isSessionActive && selectedFalcon?.id !== falcon.id && { opacity: 0.5 }
      ]}
      disabled={isSessionActive}
      activeOpacity={0.7}
    >
      <View style={styles.falconAvatar}>
        <Icon name="pets" size={24} color={selectedFalcon?.id === falcon.id ? '#FFFFFF' : COLORS.primary} />
      </View>
      <View style={styles.falconInfo}>
        <Text style={styles.falconName} numberOfLines={1}>
          {falcon.falconName || 'Unnamed Falcon'}
        </Text>
        <Text style={styles.falconId}>
          ID: {falcon.animalId || 'N/A'}
        </Text>
      </View>
      {selectedFalcon?.id === falcon.id && (
        <View style={styles.selectedIndicator}>
          <Icon name="check" size={16} color="#FFFFFF" />
        </View>
      )}
    </TouchableOpacity>
  );

  const InputBox = ({ label, value, onChange, placeholder, unit, icon }) => (
    <View style={styles.inputGroup}>
      <Text style={styles.inputLabel}>
        {icon && <Icon name={icon} size={14} color={COLORS.textSecondary} style={{ marginRight: 4 }} />}
        {label}
      </Text>
      <View style={styles.inputWrapper}>
        <TextInput 
          style={styles.textInput}
          value={value}
          onChangeText={onChange}
          placeholder={placeholder}
          placeholderTextColor={COLORS.textSecondary + '60'}
          keyboardType="numeric"
          editable={!isSessionActive}
        />
        <Text style={styles.unitText}>{unit}</Text>
      </View>
    </View>
  );

  const TrialRow = ({ trial, index }) => (
    <View style={styles.trialRow}>
      <View style={styles.trialNumber}>
        <Text style={styles.trialNumberText}>{index + 1}</Text>
      </View>
      <View style={styles.trialData}>
        <Text style={styles.trialDistance}>{trial.totalDistance || 0}m</Text>
        <Text style={styles.trialTime}>
          {trial.duration ? trial.duration.toFixed(1) + 's' : '--'}
        </Text>
      </View>
      <View style={styles.trialSpeed}>
        <Text style={styles.speedValue}>
          {trial.performanceMetrics?.maxSpeed?.toFixed(1) || '--'}
        </Text>
        <Text style={styles.speedLabel}>km/h</Text>
      </View>
    </View>
  );

  return (
    <Animated.View style={[styles.screenContainer, { opacity: fadeAnim }]}>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />
      
      {/* Header Section */}
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryLight]}
        style={styles.headerContainer}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerIconContainer}>
            <Icon name="fitness-center" size={28} color="#FFFFFF" />
          </View>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>Performance Training</Text>
            <View style={styles.headerStatusRow}>
              <View style={[
                styles.statusBadge,
                { backgroundColor: connectedDevice ? COLORS.success : COLORS.error }
              ]}>
                <Text style={styles.statusText}>
                  {connectedDevice ? 'CONNECTED' : 'OFFLINE'}
                </Text>
              </View>
              <Text style={styles.sessionCount}>
                {selectedFalcon ? `${todaysTrials.length} trials today` : 'Select a falcon'}
              </Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* Main Content */}
      <ScrollView 
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Animated.View 
          style={[
            styles.animatedContent,
            { transform: [{ translateY: slideAnim }] }
          ]}
        >
          {/* Falcon Selection */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name="pets" size={20} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Select Falcon</Text>
            </View>
            
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.falconScroll}
              contentContainerStyle={styles.falconScrollContent}
            >
              {falcons.map(falcon => (
                <FalconCard key={falcon.id} falcon={falcon} />
              ))}
            </ScrollView>
          </View>

          {/* Environmental Setup */}
          {selectedFalcon && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Icon name="cloud" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Flight Conditions</Text>
              </View>
              
              <View style={styles.inputGrid}>
                <InputBox 
                  label="Weight" 
                  value={inputs.weight} 
                  onChange={(text) => updateInput('weight', text)} 
                  placeholder="000" 
                  unit="g" 
                  icon="scale"
                />
                <InputBox 
                  label="Wind Speed" 
                  value={inputs.wind} 
                  onChange={(text) => updateInput('wind', text)} 
                  placeholder="00" 
                  unit="km/h" 
                  icon="air"
                />
                <InputBox 
                  label="Temperature" 
                  value={inputs.temp} 
                  onChange={(text) => updateInput('temp', text)} 
                  placeholder="00" 
                  unit="°C" 
                  icon="thermostat"
                />
                <InputBox 
                  label="Humidity" 
                  value={inputs.humidity} 
                  onChange={(text) => updateInput('humidity', text)} 
                  placeholder="00" 
                  unit="%" 
                  icon="water-drop"
                />
              </View>
            </View>
          )}

          {/* Live Telemetry */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name="speed" size={20} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Live Telemetry</Text>
              {isSessionActive && (
                <View style={styles.liveIndicator}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveText}>RECORDING</Text>
                </View>
              )}
            </View>
            
            <View style={styles.telemetryGrid}>
              <View style={[styles.telemetryCard, { backgroundColor: `${COLORS.primary}10` }]}>
                <Text style={styles.telemetryValue}>{sectorAnalysis.totalTime}s</Text>
                <Text style={styles.telemetryLabel}>Total Time</Text>
              </View>
              <View style={[styles.telemetryCard, { backgroundColor: `${COLORS.success}10` }]}>
                <Text style={[styles.telemetryValue, { color: COLORS.success }]}>
                  {sectorAnalysis.topSpeed}
                </Text>
                <Text style={styles.telemetryLabel}>Top Speed</Text>
              </View>
              <View style={[styles.telemetryCard, { backgroundColor: `${COLORS.secondary}10` }]}>
                <Text style={[styles.telemetryValue, { color: COLORS.secondary }]}>
                  {sectorAnalysis.avgSpeed}
                </Text>
                <Text style={styles.telemetryLabel}>Avg Speed</Text>
              </View>
              <View style={[styles.telemetryCard, { backgroundColor: `${COLORS.warning}10` }]}>
                <Text style={[styles.telemetryValue, { color: COLORS.warning }]}>
                  {totalDistance}m
                </Text>
                <Text style={styles.telemetryLabel}>Distance</Text>
              </View>
            </View>
          </View>

          {/* Today's Trials */}
          {selectedFalcon && todaysTrials.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Icon name="history" size={20} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>Today's Trials ({todaysTrials.length})</Text>
                <TouchableOpacity 
                  style={styles.resetButton}
                  onPress={handleResetTrials}
                  activeOpacity={0.7}
                >
                  <Icon name="delete" size={16} color={COLORS.error} />
                  <Text style={styles.resetButtonText}>Clear All</Text>
                </TouchableOpacity>
              </View>
              
              <View style={styles.trialsContainer}>
                {todaysTrials.map((trial, index) => (
                  <TrialRow key={trial.id} trial={trial} index={index} />
                ))}
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={styles.actionsContainer}>
            {!isSessionActive ? (
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  styles.startButton,
                  (!selectedFalcon || !inputs.weight || !inputs.wind || !inputs.temp) && styles.buttonDisabled
                ]}
                onPress={handleStart}
                disabled={!selectedFalcon || !inputs.weight || !inputs.wind || !inputs.temp}
                activeOpacity={0.8}
              >
                <Icon name="play-arrow" size={20} color="#FFFFFF" />
                <Text style={styles.actionButtonText}>START TRAINING SESSION</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.actionButton, styles.stopButton]}
                onPress={handleStop}
                activeOpacity={0.8}
              >
                <Icon name="stop" size={20} color="#FFFFFF" />
                <Text style={styles.actionButtonText}>STOP & SAVE SESSION</Text>
              </TouchableOpacity>
            )}
          </View>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  // Screen Container
  screenContainer: {
    flex: 1,
    backgroundColor: theme.COLORS.background,
  },
  
  // Header Section
  headerContainer: {
    borderBottomLeftRadius: theme.RADIUS.xl,
    borderBottomRightRadius: theme.RADIUS.xl,
    paddingVertical: theme.SPACING.lg,
    paddingHorizontal: theme.SPACING.lg,
    ...theme.SHADOWS.lg,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.SPACING.md,
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
  },
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.sm,
  },
  statusBadge: {
    paddingHorizontal: theme.SPACING.sm,
    paddingVertical: theme.SPACING.xs,
    borderRadius: theme.RADIUS.sm,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  sessionCount: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.9)',
    fontFamily: theme.FONTS.body,
  },
  
  // Scroll View
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.SPACING.lg,
    paddingBottom: theme.SPACING.xxl,
  },
  animatedContent: {
    flex: 1,
  },
  
  // Sections
  section: {
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: theme.RADIUS.lg,
    padding: theme.SPACING.lg,
    marginBottom: theme.SPACING.lg,
    ...theme.SHADOWS.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.SPACING.lg,
    gap: theme.SPACING.sm,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  
  // Falcon Selection
  falconScroll: {
    marginHorizontal: -theme.SPACING.xs,
  },
  falconScrollContent: {
    paddingHorizontal: theme.SPACING.xs,
    gap: theme.SPACING.sm,
  },
  falconCard: {
    width: 140,
    backgroundColor: `${theme.COLORS.primary}08`,
    borderRadius: theme.RADIUS.md,
    padding: theme.SPACING.md,
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  falconCardSelected: {
    borderColor: theme.COLORS.primary,
    backgroundColor: `${theme.COLORS.primary}15`,
  },
  falconAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: `${theme.COLORS.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.SPACING.sm,
  },
  falconInfo: {
    flex: 1,
  },
  falconName: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.xs,
  },
  falconId: {
    fontSize: 11,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  selectedIndicator: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  // Input Grid
  inputGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.SPACING.md,
  },
  inputGroup: {
    width: (width - theme.SPACING.lg * 2 - theme.SPACING.md) / 2 - theme.SPACING.md,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${theme.COLORS.primary}08`,
    borderRadius: theme.RADIUS.md,
    borderWidth: 1,
    borderColor: theme.COLORS.border,
  },
  textInput: {
    flex: 1,
    padding: theme.SPACING.md,
    fontSize: 16,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  unitText: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    paddingRight: theme.SPACING.md,
  },
  
  // Live Telemetry
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.xs,
    marginLeft: 'auto',
    backgroundColor: `${theme.COLORS.error}20`,
    paddingHorizontal: theme.SPACING.sm,
    paddingVertical: theme.SPACING.xs,
    borderRadius: theme.RADIUS.sm,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.COLORS.error,
  },
  liveText: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.COLORS.error,
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  telemetryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.SPACING.md,
  },
  telemetryCard: {
    width: (width - theme.SPACING.lg * 2 - theme.SPACING.md) / 2 - theme.SPACING.md,
    borderRadius: theme.RADIUS.md,
    padding: theme.SPACING.md,
    alignItems: 'center',
  },
  telemetryValue: {
    fontSize: 24,
    fontWeight: '700',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
  },
  telemetryLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  
  // Trials Section
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.xs,
    marginLeft: 'auto',
    paddingHorizontal: theme.SPACING.sm,
    paddingVertical: theme.SPACING.xs,
    backgroundColor: `${theme.COLORS.error}10`,
    borderRadius: theme.RADIUS.sm,
    borderWidth: 1,
    borderColor: `${theme.COLORS.error}30`,
  },
  resetButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.COLORS.error,
    fontFamily: theme.FONTS.body,
  },
  trialsContainer: {
    gap: theme.SPACING.sm,
  },
  trialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${theme.COLORS.primary}05`,
    borderRadius: theme.RADIUS.md,
    padding: theme.SPACING.md,
  },
  trialNumber: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: theme.SPACING.md,
  },
  trialNumberText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
  },
  trialData: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trialDistance: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
  },
  trialTime: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  trialSpeed: {
    alignItems: 'center',
  },
  speedValue: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.COLORS.success,
    fontFamily: theme.FONTS.heading,
  },
  speedLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  
  // Actions Container
  actionsContainer: {
    marginTop: theme.SPACING.md,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.SPACING.sm,
    paddingVertical: theme.SPACING.lg,
    borderRadius: theme.RADIUS.md,
    ...theme.SHADOWS.sm,
  },
  startButton: {
    backgroundColor: theme.COLORS.primary,
  },
  stopButton: {
    backgroundColor: theme.COLORS.error,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
});

export default TrainingControlScreen;