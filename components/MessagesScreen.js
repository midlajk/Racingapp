// MessagesScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Modal,
  Dimensions,
  Animated,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import theme from './theme';
import { useRace } from '../src/context/RaceContext';
import realm from '../db/database';

const { height } = Dimensions.get('window');
  const { COLORS, SPACING, RADIUS, FONTS, SHADOWS } = theme;

const MessagesScreen = () => {
  const { state: raceState } = useRace();
  
  const [rawMessages, setRawMessages] = useState([]);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    loadMessages();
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

  const loadMessages = () => {
    try {
      const messages = realm.objects('RawMessage').sorted('ts', true).slice(0, 100);
      const formattedMessages = Array.from(messages).map(msg => ({
        id: msg.id || Date.now().toString(),
        ts: msg.ts ? msg.ts.toISOString() : new Date().toISOString(),
        raw: typeof msg.raw === 'string' ? msg.raw : JSON.stringify(msg.raw || {}),
        type: extractMessageType(msg.raw),
      }));
      setRawMessages(formattedMessages);
    } catch (error) {
      console.error('Error loading messages:', error);
      setRawMessages([]);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadMessages();
    setTimeout(() => setRefreshing(false), 1000);
  };

  // Helper functions
  const extractMessageType = (rawMessage) => {
    if (!rawMessage) return 'unknown';
    
    try {
      const message = typeof rawMessage === 'string' ? JSON.parse(rawMessage) : rawMessage;
      return message.type || 'unknown';
    } catch {
      if (typeof rawMessage === 'string') {
        if (rawMessage.includes('system_status')) return 'system_status';
        if (rawMessage.includes('falcon')) return 'falcon';
        if (rawMessage.includes('race')) return 'race';
        if (rawMessage.includes('gps')) return 'gps';
        if (rawMessage.includes('motion')) return 'motion';
      }
      return 'unknown';
    }
  };

  const getMessageTypeColor = (type) => {
    switch (type) {
      case 'system_status': return COLORS.primary;
      case 'race': return COLORS.success;
      case 'falcon': return COLORS.secondary;
      case 'motion': return COLORS.warning;
      case 'gps': return '#9C27B0';
      case 'camera_status': return '#00BCD4';
      case 'node_msg': return '#607D8B';
      default: return COLORS.textSecondary;
    }
  };

  const getMessageIcon = (type) => {
    switch (type) {
      case 'system_status': return 'device-hub';
      case 'race': return 'flag-checkered';
      case 'falcon': return 'pets';
      case 'motion': return 'directions-run';
      case 'gps': return 'location-on';
      case 'camera_status': return 'camera-alt';
      case 'node_msg': return 'chat';
      default: return 'message';
    }
  };

  const formatTimestamp = (timestamp) => {
    try {
      const date = new Date(timestamp);
      return date.toLocaleTimeString([], { 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return 'Invalid date';
    }
  };

  const formatMessagePreview = (message) => {
    if (!message) return '';
    
    try {
      const parsed = typeof message === 'string' ? JSON.parse(message) : message;
      return JSON.stringify(parsed, null, 2).substring(0, 150) + '...';
    } catch {
      return message.substring(0, 100) + '...';
    }
  };

  const handleMessagePress = (message) => {
    setSelectedMessage(message);
    setShowModal(true);
  };

  const clearMessages = () => {
    Alert.alert(
      'Clear Messages',
      'Are you sure you want to clear all messages?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear',
          style: 'destructive',
          onPress: () => {
            try {
              realm.write(() => {
                const messages = realm.objects('RawMessage');
                realm.delete(messages);
              });
              setRawMessages([]);
            } catch (error) {
              console.error('Error clearing messages:', error);
            }
          },
        },
      ]
    );
  };

  const MessageCard = ({ message, index }) => (
    <Animated.View 
      style={[
        styles.messageCard,
        {
          opacity: fadeAnim,
          transform: [
            { translateY: slideAnim },
            { scale: fadeAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.9, 1]
            })}
          ]
        }
      ]}
    >
      <TouchableOpacity
        onPress={() => handleMessagePress(message)}
        activeOpacity={0.7}
        style={styles.cardTouchable}
      >
        {/* Message Header */}
        <View style={styles.cardHeader}>
          <View style={styles.typeContainer}>
            <View style={[
              styles.typeIconContainer,
              { backgroundColor: getMessageTypeColor(message.type) + '20' }
            ]}>
              <Icon 
                name={getMessageIcon(message.type)} 
                size={16} 
                color={getMessageTypeColor(message.type)} 
              />
            </View>
            <Text style={styles.messageType}>
              {message.type?.replace('_', ' ') || 'Unknown'}
            </Text>
          </View>
          <Text style={styles.timestamp}>
            {formatTimestamp(message.ts)}
          </Text>
        </View>

        {/* Message Preview */}
        <View style={styles.messagePreview}>
          <Text style={styles.previewText} numberOfLines={3}>
            {formatMessagePreview(message.raw)}
          </Text>
        </View>

        {/* Card Footer */}
        <View style={styles.cardFooter}>
          <View style={styles.viewDetailsContainer}>
            <Text style={styles.viewDetailsText}>View Details</Text>
            <Icon name="arrow-forward" size={14} color={COLORS.primary} />
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );

  return (
    <View style={styles.screenContainer}>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />
      
      {/* Header Section */}
      <Animated.View style={{ opacity: fadeAnim }}>
        <LinearGradient
          colors={[COLORS.primary, COLORS.primaryLight]}
          style={styles.headerContainer}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerContent}>
            <View style={styles.headerIconContainer}>
              <Icon name="message" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.headerTextContainer}>
              <Text style={styles.headerTitle}>Device Messages</Text>
              <Text style={styles.headerSubtitle}>
                {rawMessages.length} message{rawMessages.length !== 1 ? 's' : ''} received
              </Text>
            </View>
            {rawMessages.length > 0 && (
              <TouchableOpacity 
                style={styles.clearButton}
                onPress={clearMessages}
                activeOpacity={0.7}
              >
                <Icon name="delete-sweep" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Messages List */}
      <Animated.ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          rawMessages.length === 0 && styles.emptyScrollContent
        ]}
        onRefresh={onRefresh}
        refreshing={refreshing}
      >
        {rawMessages.length === 0 ? (
          <View style={styles.emptyState}>
            <Icon 
              name="message" 
              size={64} 
              color={COLORS.textSecondary + '30'} 
            />
            <Text style={styles.emptyTitle}>No Messages</Text>
            <Text style={styles.emptyText}>
              Connect to the device to see messages here
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.resultsCount}>
              Latest {Math.min(rawMessages.length, 50)} messages
            </Text>
            {rawMessages.slice(0, 50).map((message, index) => (
              <MessageCard key={message.id || index} message={message} index={index} />
            ))}
          </>
        )}
      </Animated.ScrollView>

      {/* Message Detail Modal */}
      <Modal
        visible={showModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleContainer}>
                <Icon 
                  name={getMessageIcon(selectedMessage?.type)} 
                  size={24} 
                  color={getMessageTypeColor(selectedMessage?.type)} 
                />
                <Text style={styles.modalTitle}>Message Details</Text>
              </View>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowModal(false)}
                activeOpacity={0.7}
              >
                <Icon name="close" size={24} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            {/* Modal Body */}
            <ScrollView 
              style={styles.modalBody}
              showsVerticalScrollIndicator={false}
            >
              {selectedMessage && (
                <>
                  {/* Message Type */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Message Type</Text>
                    <View style={[
                      styles.modalTypeBadge,
                      { backgroundColor: getMessageTypeColor(selectedMessage.type) + '20' }
                    ]}>
                      <Text style={[
                        styles.modalTypeText,
                        { color: getMessageTypeColor(selectedMessage.type) }
                      ]}>
                        {selectedMessage.type?.toUpperCase() || 'UNKNOWN'}
                      </Text>
                    </View>
                  </View>

                  {/* Timestamp */}
                  <View style={styles.modalSection}>
                    <Text style={styles.modalSectionTitle}>Timestamp</Text>
                    <View style={styles.timestampContainer}>
                      <Icon name="access-time" size={16} color={COLORS.textSecondary} />
                      <Text style={styles.modalTimestamp}>
                        {formatTimestamp(selectedMessage.ts)}
                      </Text>
                    </View>
                  </View>

                  {/* Full Message */}
                  <View style={styles.modalSection}>
                    <View style={styles.messageHeader}>
                      <Text style={styles.modalSectionTitle}>Full Message</Text>
                      <TouchableOpacity 
                        style={styles.copyButton}
                        onPress={() => {
                          Alert.alert('Copied', 'Message copied to clipboard');
                        }}
                      >
                        <Icon name="content-copy" size={16} color={COLORS.primary} />
                        <Text style={styles.copyButtonText}>Copy</Text>
                      </TouchableOpacity>
                    </View>
                    <View style={styles.jsonContainer}>
                      <ScrollView 
                        style={styles.jsonScroll}
                        showsVerticalScrollIndicator={false}
                      >
                        <Text style={styles.jsonText}>
                          {selectedMessage.raw}
                        </Text>
                      </ScrollView>
                    </View>
                  </View>
                </>
              )}
            </ScrollView>

            {/* Modal Footer */}
            <View style={styles.modalFooter}>
              <TouchableOpacity 
                style={styles.modalCloseBtn}
                onPress={() => setShowModal(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.modalCloseBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
    justifyContent: 'space-between',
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
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.9)',
    fontFamily: theme.FONTS.body,
  },
  clearButton: {
    padding: theme.SPACING.sm,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: theme.RADIUS.sm,
  },
  
  // Scroll View
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.SPACING.lg,
    paddingBottom: theme.SPACING.xxl,
  },
  emptyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  
  // Results Count
  resultsCount: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.md,
    marginTop: theme.SPACING.xs,
  },
  
  // Message Card
  messageCard: {
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: theme.RADIUS.lg,
    marginBottom: theme.SPACING.md,
    ...theme.SHADOWS.md,
    overflow: 'hidden',
  },
  cardTouchable: {
    padding: theme.SPACING.lg,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.SPACING.md,
  },
  typeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.sm,
  },
  typeIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  messageType: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    textTransform: 'capitalize',
  },
  timestamp: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  messagePreview: {
    backgroundColor: `${theme.COLORS.primary}05`,
    padding: theme.SPACING.md,
    borderRadius: theme.RADIUS.md,
    marginBottom: theme.SPACING.md,
  },
  previewText: {
    fontSize: 12,
    fontFamily: 'monospace',
    color: theme.COLORS.textPrimary,
    lineHeight: 18,
  },
  cardFooter: {
    alignItems: 'flex-end',
  },
  viewDetailsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.xs,
  },
  viewDetailsText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.body,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.SPACING.xxl,
    paddingHorizontal: theme.SPACING.xl,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
    marginTop: theme.SPACING.lg,
    marginBottom: theme.SPACING.sm,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
    lineHeight: 24,
  },
  
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.SPACING.lg,
  },
  modalContent: {
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: theme.RADIUS.lg,
    width: '100%',
    maxHeight: height * 0.8,
    ...theme.SHADOWS.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: theme.SPACING.lg,
    borderBottomWidth: 1,
    borderBottomColor: theme.COLORS.border,
  },
  modalTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.sm,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  modalCloseButton: {
    padding: theme.SPACING.xs,
  },
  modalBody: {
    padding: theme.SPACING.lg,
  },
  modalSection: {
    marginBottom: theme.SPACING.xl,
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: theme.SPACING.md,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  modalTypeBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: theme.SPACING.md,
    paddingVertical: theme.SPACING.sm,
    borderRadius: theme.RADIUS.sm,
  },
  modalTypeText: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  timestampContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.sm,
  },
  modalTimestamp: {
    fontSize: 14,
    fontWeight: '500',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.SPACING.md,
  },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.xs,
    paddingHorizontal: theme.SPACING.sm,
    paddingVertical: theme.SPACING.xs,
    backgroundColor: `${theme.COLORS.primary}10`,
    borderRadius: theme.RADIUS.sm,
  },
  copyButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.body,
  },
  jsonContainer: {
    backgroundColor: '#1E1E1E',
    borderRadius: theme.RADIUS.md,
    padding: theme.SPACING.md,
    minHeight: 200,
  },
  jsonScroll: {
    maxHeight: 300,
  },
  jsonText: {
    fontFamily: 'monospace',
    fontSize: 12,
    color: '#D4D4D4',
    lineHeight: 18,
  },
  modalFooter: {
    padding: theme.SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: theme.COLORS.border,
  },
  modalCloseBtn: {
    backgroundColor: theme.COLORS.primary,
    borderRadius: theme.RADIUS.md,
    paddingVertical: theme.SPACING.md,
    alignItems: 'center',
  },
  modalCloseBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
});

export default MessagesScreen;