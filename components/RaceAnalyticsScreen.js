import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  StyleSheet,
  Dimensions,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import realm from '../db/database';
import theme from './theme';
import { formatTime } from '../src/utils/parser';

const { COLORS, FONTS, SPACING, RADIUS, SHADOWS, COMPONENTS } = theme;
const { width: SCREEN_WIDTH } = Dimensions.get('window');

const RaceAnalyticsScreen = ({ navigation }) => {
  const [races, setRaces] = useState([]);
  const [selectedFalcon, setSelectedFalcon] = useState(null);
  const [falconList, setFalconList] = useState([]);
  const [timeFilter, setTimeFilter] = useState('week'); 
  const [stats, setStats] = useState({
    totalRaces: 0,
    avgSpeed: 0,
    bestTime: null,
    totalDistance: 0,
    improvement: 0,
  });

  useFocusEffect(
    useCallback(() => {
      loadRaces();
      loadFalcons();
    }, [timeFilter, selectedFalcon])
  );

  const loadFalcons = () => {
    try {
      const falcons = realm.objects('FalconRegistration').sorted('falconName');
      setFalconList([...falcons]);
    } catch (err) {
      console.error('❌ Failed to load falcons:', err);
    }
  };

  const loadRaces = () => {
    try {
      let query = realm.objects('RaceResults').sorted('raceDate', true);
      
      if (selectedFalcon) {
        query = query.filtered('falconName == $0', selectedFalcon);
      }
      
      const now = new Date();
      if (timeFilter === 'week') {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        query = query.filtered('raceDate >= $0', weekAgo);
      } else if (timeFilter === 'month') {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        query = query.filtered('raceDate >= $0', monthAgo);
      }
      
      const raceData = [...query];
      setRaces(raceData);
      calculateStats(raceData);
    } catch (err) {
      console.error('❌ Failed to load races:', err);
    }
  };

  const calculateStats = (raceData) => {
    if (raceData.length === 0) {
      setStats({ totalRaces: 0, avgSpeed: 0, bestTime: null, totalDistance: 0, improvement: 0 });
      return;
    }

    const totalRaces = raceData.length;
    const avgSpeed = raceData.reduce((sum, r) => sum + (r.averageSpeed || 0), 0) / totalRaces;
    const bestTime = Math.min(...raceData.map(r => r.completionTime || Infinity));
    const totalDistance = raceData.reduce((sum, r) => sum + (r.trackLength || 0), 0);
    
    let improvement = 0;
    if (raceData.length >= 2) {
      const sortedByDate = [...raceData].sort((a, b) => new Date(a.raceDate) - new Date(b.raceDate));
      const midpoint = Math.floor(sortedByDate.length / 2);
      const firstHalf = sortedByDate.slice(0, midpoint);
      const secondHalf = sortedByDate.slice(midpoint);
      
      const firstAvg = firstHalf.reduce((sum, r) => sum + (r.averageSpeed || 0), 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, r) => sum + (r.averageSpeed || 0), 0) / secondHalf.length;
      
      if (firstAvg > 0) {
        improvement = ((secondAvg - firstAvg) / firstAvg) * 100;
      }
    }

    setStats({
      totalRaces,
      avgSpeed,
      bestTime: bestTime === Infinity ? null : bestTime,
      totalDistance,
      improvement,
    });
  };

  // Get daily race counts for the bar chart
  const getDailyRaceCounts = () => {
    const dailyCounts = {};
    const days = timeFilter === 'week' ? 7 : timeFilter === 'month' ? 30 : 60;
    
    // Initialize all days with 0
    for (let i = 0; i < days; i++) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      const key = date.toISOString().split('T')[0];
      dailyCounts[key] = { count: 0, avgSpeed: 0, speeds: [] };
    }
    
    // Count races per day
    races.forEach(race => {
      const key = new Date(race.raceDate).toISOString().split('T')[0];
      if (dailyCounts[key]) {
        dailyCounts[key].count++;
        dailyCounts[key].speeds.push(race.averageSpeed || 0);
      }
    });
    
    // Calculate average speed per day
    Object.keys(dailyCounts).forEach(key => {
      if (dailyCounts[key].speeds.length > 0) {
        dailyCounts[key].avgSpeed = dailyCounts[key].speeds.reduce((a, b) => a + b, 0) / dailyCounts[key].speeds.length;
      }
    });
    
    return Object.entries(dailyCounts)
      .sort((a, b) => new Date(a[0]) - new Date(b[0]))
      .slice(-7); // Show last 7 days
  };

  // Get speed trend data
  const getSpeedTrend = () => {
    return races
      .slice(0, 10)
      .reverse()
      .map((race, index) => ({
        index,
        speed: race.averageSpeed || 0,
        date: new Date(race.raceDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      }));
  };

  const dailyData = getDailyRaceCounts();
  const speedTrend = getSpeedTrend();
  const maxSpeed = Math.max(...speedTrend.map(d => d.speed), 1);
  const maxDailyCount = Math.max(...dailyData.map(([_, d]) => d.count), 1);

  return (
    <View style={styles.screen}>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />
      
      {/* Header */}
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryDark]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerTextContainer}>
            <Text style={styles.headerTitle}>📊 Race Analytics</Text>
            <Text style={styles.headerSubtitle}>Performance Insights & Trends</Text>
          </View>
          <View style={styles.headerStats}>
            <View style={styles.totalRacesBadge}>
              <Text style={styles.totalRacesValue}>{stats.totalRaces}</Text>
              <Text style={styles.totalRacesLabel}>RACES</Text>
            </View>
          </View>
        </View>
      </LinearGradient>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
        
        {/* Time Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionLabel}>TIME RANGE</Text>
          <View style={styles.filterRow}>
            {['week', 'month', 'all'].map((filter) => (
              <TouchableOpacity
                key={filter}
                style={[styles.filterButton, timeFilter === filter && styles.filterButtonActive]}
                onPress={() => setTimeFilter(filter)}
              >
                <Text style={[styles.filterText, timeFilter === filter && styles.filterTextActive]}>
                  {filter === 'week' ? '7 Days' : filter === 'month' ? '30 Days' : 'All'}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Falcon Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionLabel}>FALCON SELECTION</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.falconFilterScroll}>
            <TouchableOpacity
              style={[styles.falconChip, !selectedFalcon && styles.falconChipActive]}
              onPress={() => setSelectedFalcon(null)}
            >
              <Text style={[styles.falconChipText, !selectedFalcon && styles.falconChipTextActive]}>
                All Falcons
              </Text>
            </TouchableOpacity>
            {falconList.map((falcon) => (
              <TouchableOpacity
                key={falcon.id}
                style={[styles.falconChip, selectedFalcon === falcon.falconName && styles.falconChipActive]}
                onPress={() => setSelectedFalcon(falcon.falconName)}
              >
                <Text style={[styles.falconChipText, selectedFalcon === falcon.falconName && styles.falconChipTextActive]}>
                  {falcon.falconName}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Performance Stats */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Performance Overview</Text>
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statIcon}>⚡</Text>
                <Text style={styles.statValue}>{stats.avgSpeed.toFixed(1)}</Text>
              </View>
              <Text style={styles.statLabel}>Avg Speed (km/h)</Text>
              <View style={[styles.statTrend, stats.avgSpeed > 0 && styles.statTrendPositive]}>
                <Text style={styles.statTrendText}>
                  {stats.avgSpeed > 0 ? 'Consistent' : 'No data'}
                </Text>
              </View>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statIcon}>🏆</Text>
                <Text style={styles.statValue}>{stats.bestTime ? formatTime(stats.bestTime) : '--:--'}</Text>
              </View>
              <Text style={styles.statLabel}>Best Time</Text>
              <View style={styles.statTrend}>
                <Text style={styles.statTrendText}>
                  {stats.bestTime ? 'Record' : 'No record'}
                </Text>
              </View>
            </View>

            <View style={styles.statCard}>
              <View style={styles.statHeader}>
                <Text style={styles.statIcon}>📏</Text>
                <Text style={styles.statValue}>{(stats.totalDistance / 1000).toFixed(1)}</Text>
              </View>
              <Text style={styles.statLabel}>Total Distance (km)</Text>
              <View style={styles.statTrend}>
                <Text style={styles.statTrendText}>
                  {stats.totalDistance > 0 ? `${(stats.totalDistance / 1000).toFixed(1)} km` : 'No distance'}
                </Text>
              </View>
            </View>

            <View style={[styles.statCard, stats.improvement >= 0 ? styles.statCardImprovement : styles.statCardDecline]}>
              <View style={styles.statHeader}>
                <Text style={styles.statIcon}>{stats.improvement >= 0 ? '📈' : '📉'}</Text>
                <Text style={styles.statValue}>
                  {stats.improvement >= 0 ? '+' : ''}{stats.improvement.toFixed(1)}%
                </Text>
              </View>
              <Text style={styles.statLabel}>Progress Trend</Text>
              <View style={[styles.statTrend, stats.improvement >= 0 ? styles.statTrendPositive : styles.statTrendNegative]}>
                <Text style={styles.statTrendText}>
                  {stats.improvement >= 0 ? 'Improving' : 'Needs work'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Daily Activity Chart */}
        <View style={styles.chartSection}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Daily Race Activity</Text>
            <Text style={styles.chartSubtitle}>Last 7 days</Text>
          </View>
          <View style={styles.barChart}>
            {dailyData.map(([date, data], index) => {
              const height = maxDailyCount > 0 ? (data.count / maxDailyCount) * 80 : 0;
              const dayLabel = new Date(date).toLocaleDateString('en-US', { weekday: 'short' });
              const dateLabel = new Date(date).toLocaleDateString('en-US', { day: 'numeric' });
              return (
                <View key={date} style={styles.barColumn}>
                  <Text style={styles.barCount}>{data.count > 0 ? data.count : ''}</Text>
                  <View style={styles.barContainer}>
                    <LinearGradient
                      colors={[COLORS.secondary, COLORS.primaryLight]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={[styles.bar, { height: Math.max(height, 4) }]}
                    />
                  </View>
                  <View style={styles.barLabels}>
                    <Text style={styles.barDay}>{dayLabel}</Text>
                    <Text style={styles.barDate}>{dateLabel}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Speed Trend Chart */}
        <View style={styles.chartSection}>
          <View style={styles.chartHeader}>
            <Text style={styles.chartTitle}>Speed Trend</Text>
            <Text style={styles.chartSubtitle}>Last 10 races</Text>
          </View>
          {speedTrend.length > 0 ? (
            <View style={styles.lineChart}>
              {speedTrend.map((data, index) => {
                const height = maxSpeed > 0 ? (data.speed / maxSpeed) * 100 : 0;
                const isPeak = data.speed === maxSpeed;
                return (
                  <View key={index} style={styles.lineChartColumn}>
                    <View style={styles.speedValueContainer}>
                      <Text style={[styles.speedValue, isPeak && styles.speedValuePeak]}>
                        {data.speed.toFixed(0)}
                      </Text>
                    </View>
                    <View style={styles.lineChartBarContainer}>
                      <LinearGradient
                        colors={isPeak ? [COLORS.success, COLORS.secondaryLight] : [COLORS.primaryLight, COLORS.primary]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={[styles.lineChartBar, { height: Math.max(height, 8) }]}
                      />
                    </View>
                    <Text style={styles.lineChartLabel}>{data.date}</Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>📊</Text>
              <Text style={styles.emptyStateText}>No race data available</Text>
              <Text style={styles.emptyStateSubtext}>Complete races to see performance trends</Text>
            </View>
          )}
        </View>

        {/* Recent Races */}
        <View style={styles.recentRacesSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Races</Text>
            {races.length > 0 && (
              <TouchableOpacity>
                <Text style={styles.viewAllText}>View All →</Text>
              </TouchableOpacity>
            )}
          </View>
          
          {races.slice(0, 5).map((race, index) => (
            <View key={race.id || index} style={styles.raceCard}>
              <View style={styles.raceHeader}>
                <View style={styles.raceRankContainer}>
                  <View style={[styles.raceRankBadge, index < 3 && styles.raceRankTop]}>
                    <Text style={[styles.raceRankText, index < 3 && styles.raceRankTextTop]}>
                      {index + 1}
                    </Text>
                  </View>
                  <View>
                    <Text style={styles.raceFalconName}>{race.falconName || 'Unknown Falcon'}</Text>
                    <Text style={styles.raceDateTime}>
                      {new Date(race.raceDate).toLocaleDateString('en-US', { 
                        month: 'short', 
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </Text>
                  </View>
                </View>
                <View style={styles.raceStats}>
                  <Text style={styles.raceTime}>{formatTime(race.completionTime)}</Text>
                  <Text style={styles.raceSpeed}>{(race.averageSpeed || 0).toFixed(1)} km/h</Text>
                </View>
              </View>
              <View style={styles.raceFooter}>
                <View style={styles.raceStatItem}>
                  <Text style={styles.raceStatLabel}>Track Length</Text>
                  <Text style={styles.raceStatValue}>{(race.trackLength || 0).toFixed(0)} m</Text>
                </View>
                <View style={styles.raceStatItem}>
                  <Text style={styles.raceStatLabel}>Weather</Text>
                  <Text style={styles.raceStatValue}>{race.weatherConditions || 'Clear'}</Text>
                </View>
              </View>
            </View>
          ))}
          
          {races.length === 0 && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>🏁</Text>
              <Text style={styles.emptyStateText}>No races completed yet</Text>
              <Text style={styles.emptyStateSubtext}>Start training to see your analytics</Text>
            </View>
          )}
        </View>

        <View style={{ height: SPACING.xl }} />
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  
  // Header
  header: {
    ...COMPONENTS.headerCard,
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerTextContainer: {
    flex: 1,
  },
  headerTitle: {
    ...COMPONENTS.title,
    color: '#FFFFFF',
    fontSize: 24,
    marginBottom: SPACING.xs,
  },
  headerSubtitle: {
    ...COMPONENTS.subtitle,
    color: 'rgba(255,255,255,0.85)',
    fontSize: 14,
  },
  headerStats: {
    marginLeft: SPACING.md,
  },
  totalRacesBadge: {
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.round,
    alignItems: 'center',
    minWidth: 60,
  },
  totalRacesValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: FONTS.heading,
  },
  totalRacesLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
    fontFamily: FONTS.body,
    letterSpacing: 0.5,
    marginTop: 2,
  },
  
  scrollView: {
    flex: 1,
    paddingHorizontal: SPACING.md,
  },
  
  // Filter Sections
  filterSection: {
    marginBottom: SPACING.lg,
  },
  sectionLabel: {
    ...COMPONENTS.label,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    fontSize: 11,
  },
  filterRow: {
    flexDirection: 'row',
    backgroundColor: COLORS.cardBackground,
    borderRadius: RADIUS.md,
    padding: SPACING.xs,
    ...SHADOWS.sm,
  },
  filterButton: {
    flex: 1,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADIUS.sm,
  },
  filterButtonActive: {
    backgroundColor: COLORS.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
  },
  filterTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  
  // Falcon Filter
  falconFilterScroll: {
    marginHorizontal: -SPACING.md,
    paddingHorizontal: SPACING.md,
  },
  falconChip: {
    backgroundColor: COLORS.cardBackground,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.round,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    marginRight: SPACING.sm,
    ...SHADOWS.sm,
  },
  falconChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  falconChipText: {
    fontSize: 13,
    fontWeight: '500',
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
  },
  falconChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  
  // Stats Section
  statsSection: {
    ...COMPONENTS.card,
    marginBottom: SPACING.lg,
  },
  sectionTitle: {
    ...COMPONENTS.title,
    fontSize: 18,
    marginBottom: SPACING.lg,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -SPACING.xs,
  },
  statCard: {
    width: '48%',
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    marginHorizontal: '1%',
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  statCardImprovement: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  statCardDecline: {
    borderLeftWidth: 4,
    borderLeftColor: COLORS.error,
  },
  statHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  statIcon: {
    fontSize: 20,
    marginRight: SPACING.sm,
  },
  statValue: {
    ...COMPONENTS.value,
    fontSize: 20,
    fontWeight: '700',
  },
  statLabel: {
    ...COMPONENTS.label,
    color: COLORS.textSecondary,
    marginBottom: SPACING.xs,
    fontSize: 11,
  },
  statTrend: {
    backgroundColor: 'rgba(107, 114, 128, 0.1)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: 2,
    borderRadius: RADIUS.round,
    alignSelf: 'flex-start',
  },
  statTrendPositive: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
  },
  statTrendNegative: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
  },
  statTrendText: {
    fontSize: 9,
    fontWeight: '600',
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
  },
  
  // Chart Sections
  chartSection: {
    ...COMPONENTS.card,
    marginBottom: SPACING.lg,
  },
  chartHeader: {
    marginBottom: SPACING.lg,
  },
  chartTitle: {
    ...COMPONENTS.title,
    fontSize: 16,
    marginBottom: SPACING.xs,
  },
  chartSubtitle: {
    ...COMPONENTS.subtitle,
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  
  // Bar Chart
  barChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 120,
  },
  barColumn: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 2,
  },
  barCount: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.primary,
    fontFamily: FONTS.body,
    marginBottom: 4,
    height: 16,
  },
  barContainer: {
    width: '70%',
    height: 80,
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: RADIUS.sm,
    minHeight: 4,
  },
  barLabels: {
    marginTop: SPACING.xs,
    alignItems: 'center',
  },
  barDay: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
  },
  barDate: {
    fontSize: 9,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    marginTop: 1,
  },
  
  // Line Chart
  lineChart: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 140,
  },
  lineChartColumn: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: 1,
  },
  speedValueContainer: {
    marginBottom: 4,
    height: 20,
    justifyContent: 'center',
  },
  speedValue: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.primary,
    fontFamily: FONTS.body,
    textAlign: 'center',
  },
  speedValuePeak: {
    color: COLORS.secondary,
    fontWeight: '700',
  },
  lineChartBarContainer: {
    width: '80%',
    height: 100,
    justifyContent: 'flex-end',
  },
  lineChartBar: {
    width: '100%',
    borderRadius: RADIUS.sm,
    minHeight: 8,
  },
  lineChartLabel: {
    fontSize: 9,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  
  // Recent Races
  recentRacesSection: {
    ...COMPONENTS.card,
    marginBottom: SPACING.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.secondary,
    fontFamily: FONTS.body,
  },
  raceCard: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.sm,
  },
  raceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: SPACING.sm,
  },
  raceRankContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  raceRankBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(10, 31, 58, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  raceRankTop: {
    backgroundColor: COLORS.secondary,
  },
  raceRankText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: FONTS.body,
  },
  raceRankTextTop: {
    color: '#FFFFFF',
  },
  raceFalconName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
  },
  raceDateTime: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    marginTop: 2,
  },
  raceStats: {
    alignItems: 'flex-end',
  },
  raceTime: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.primary,
    fontFamily: FONTS.heading,
  },
  raceSpeed: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    marginTop: 2,
  },
  raceFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: SPACING.sm,
  },
  raceStatItem: {
    alignItems: 'center',
  },
  raceStatLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    marginBottom: 2,
  },
  raceStatValue: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textPrimary,
    fontFamily: FONTS.body,
  },
  
  // Empty States
  emptyState: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
  },
  emptyStateIcon: {
    fontSize: 48,
    color: COLORS.textSecondary,
    marginBottom: SPACING.md,
  },
  emptyStateText: {
    ...COMPONENTS.subtitle,
    fontSize: 15,
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  emptyStateSubtext: {
    fontSize: 13,
    color: COLORS.textSecondary,
    fontFamily: FONTS.body,
    textAlign: 'center',
  },
});

export default RaceAnalyticsScreen;