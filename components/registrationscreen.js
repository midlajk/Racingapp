// RegistrationScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  StyleSheet,
  Alert,
  Animated,
  Easing,
  ActivityIndicator,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { launchImageLibrary } from 'react-native-image-picker';
import RNFS from 'react-native-fs';
import uuid from 'react-native-uuid';
import theme from './theme'; 
import realm from '../db/database';
  const { COLORS, SPACING, RADIUS, FONTS, SHADOWS } = theme;

const RegistrationScreen = () => {
  
  const [formData, setFormData] = useState({
    animalId: '',
    falconName: '',
    weight: '',
    distinguishingMarks: '',
  });

  const [profileImage, setProfileImage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Start animations when component mounts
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
  }, []);

  const updateFormData = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const generateAnimalId = (falconName) => {
    if (!falconName || falconName.length < 3) return '';
    const namePrefix = falconName.substring(0, 3).toUpperCase();
    const timestamp = new Date().getTime().toString().slice(-6);
    const randomSuffix = Math.floor(Math.random() * 100).toString().padStart(2, '0');
    return `${namePrefix}-${timestamp}${randomSuffix}`;
  };

  useEffect(() => {
    if (formData.falconName && formData.falconName.length >= 3) {
      const generatedId = generateAnimalId(formData.falconName);
      setFormData(prev => ({
        ...prev,
        animalId: generatedId
      }));
    }
  }, [formData.falconName]);

  const handleImageUpload = async () => {
    try {
      const result = await launchImageLibrary({
        mediaType: 'photo',
        quality: 0.8,
        maxWidth: 800,
        maxHeight: 800,
      });

      if (result.assets && result.assets[0]) {
        const sourcePath = result.assets[0].uri;
        const newFileName = `${uuid.v4()}.jpg`;
        const destinationPath = `${RNFS.DocumentDirectoryPath}/${newFileName}`;

        await RNFS.copyFile(sourcePath, destinationPath);
        setProfileImage(`file://${destinationPath}`);
      }
    } catch (err) {
      console.error('Error saving image:', err);
      Alert.alert('Upload Failed', 'Could not upload image. Please try again.');
    }
  };

  const handleSubmit = async () => {
    if (!formData.animalId || !formData.falconName || !formData.weight) {
      Alert.alert('Missing Information', 'Please fill in all required fields');
      return;
    }

    setIsSubmitting(true);
    
    // Button press animation
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    try {
      realm.write(() => {
        realm.create('FalconRegistration', {
          id: uuid.v4(),
          animalId: formData.animalId,
          falconName: formData.falconName.trim(),
          weight: formData.weight,
          distinguishingMarks: formData.distinguishingMarks.trim(),
          imagePath: profileImage || '',
          synced: false,
          createdAt: new Date(),
        });
      });

      Alert.alert(
        'Success! 🎉',
        'Falcon registration saved successfully!',
        [
          { 
            text: 'OK', 
            onPress: () => {
              resetForm();
              
            }
          }
        ]
      );
    } catch (error) {
      console.error('Error saving registration:', error);
      Alert.alert('Error', 'Could not save registration. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      animalId: '',
      falconName: '',
      weight: '',
      distinguishingMarks: '',
    });
    setProfileImage(null);
  };

  const handleManualAnimalIdChange = (text) => {
    setFormData(prev => ({
      ...prev,
      animalId: text.toUpperCase()
    }));
  };

  return (
    <ScrollView 
      style={styles.screenContainer}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
    >
      <Animated.View 
        style={[
          styles.animatedContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }]
          }
        ]}
      >
        {/* Header Section */}
        <LinearGradient
          colors={[COLORS.primary, COLORS.primaryLight]}
          style={styles.headerContainer}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerContent}>
            <View style={styles.headerIconContainer}>
              <Icon name="pets" size={32} color="#FFFFFF" />
            </View>
            <Text style={styles.headerTitle}>Falcon Registration</Text>
            <Text style={styles.headerSubtitle}>Register new falcon for racing</Text>
          </View>
        </LinearGradient>

        {/* Main Form */}
        <View style={styles.formContainer}>
          {/* Profile Image Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name="photo-camera" size={20} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Profile Image</Text>
            </View>
            
            <TouchableOpacity 
              style={styles.uploadContainer}
              onPress={handleImageUpload}
              activeOpacity={0.7}
              disabled={isSubmitting}
            >
              {profileImage ? (
                <View style={styles.imageContainer}>
                  <Image 
                    source={{ uri: profileImage }} 
                    style={styles.imagePreview} 
                  />
                  <View style={styles.imageOverlay}>
                    <Icon name="edit" size={24} color="#FFFFFF" />
                    <Text style={styles.editText}>Change Photo</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <Icon name="add-a-photo" size={40} color={COLORS.textSecondary + '60'} />
                  <Text style={styles.uploadText}>Tap to upload photo</Text>
                  <Text style={styles.uploadSubtext}>JPG, PNG • Max 5MB</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          {/* Falcon Details Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Icon name="pets" size={20} color={COLORS.primary} />
              <Text style={styles.sectionTitle}>Falcon Details</Text>
            </View>

            {/* Falcon Name */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Falcon's Name <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <Icon 
                  name="badge" 
                  size={20} 
                  color={COLORS.textSecondary + '60'} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter falcon name (min 3 characters)"
                  placeholderTextColor={COLORS.textSecondary + '60'}
                  value={formData.falconName}
                  onChangeText={(text) => updateFormData('falconName', text)}
                  editable={!isSubmitting}
                />
              </View>
            </View>

            {/* Animal ID */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Animal ID <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <Icon 
                  name="fingerprint" 
                  size={20} 
                  color={COLORS.textSecondary + '60'} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="Auto-generated from name"
                  placeholderTextColor={COLORS.textSecondary + '60'}
                  value={formData.animalId}
                  onChangeText={handleManualAnimalIdChange}
                  editable={!isSubmitting}
                />
              </View>
              {formData.animalId && (
                <View style={styles.generatedIdContainer}>
                  <Icon name="check-circle" size={16} color={COLORS.success} />
                  <Text style={styles.generatedIdText}>Generated ID: {formData.animalId}</Text>
                </View>
              )}
            </View>

            {/* Weight */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                Weight (kg) <Text style={styles.requiredStar}>*</Text>
              </Text>
              <View style={styles.inputWrapper}>
                <Icon 
                  name="fitness-center" 
                  size={20} 
                  color={COLORS.textSecondary + '60'} 
                  style={styles.inputIcon} 
                />
                <TextInput
                  style={styles.textInput}
                  placeholder="Enter weight in kilograms"
                  placeholderTextColor={COLORS.textSecondary + '60'}
                  value={formData.weight}
                  onChangeText={(text) => updateFormData('weight', text)}
                  keyboardType="numeric"
                  editable={!isSubmitting}
                />
              </View>
            </View>

            {/* Distinguishing Marks */}
            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>
                <Icon name="visibility" size={16} color={COLORS.textSecondary} />{' '}
                Distinguishing Marks
              </Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                placeholder="Enter distinguishing marks or features"
                placeholderTextColor={COLORS.textSecondary + '60'}
                multiline
                numberOfLines={3}
                value={formData.distinguishingMarks}
                onChangeText={(text) => updateFormData('distinguishingMarks', text)}
                editable={!isSubmitting}
              />
            </View>
          </View>

          {/* Form Actions */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity 
              style={[styles.clearButton, isSubmitting && styles.buttonDisabled]}
              onPress={resetForm}
              disabled={isSubmitting}
              activeOpacity={0.7}
            >
              <Icon name="clear" size={20} color={COLORS.error} />
              <Text style={styles.clearButtonText}>Clear Form</Text>
            </TouchableOpacity>

            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
              <TouchableOpacity 
                style={[
                  styles.submitButton,
                  (!formData.animalId || !formData.falconName || !formData.weight || isSubmitting) && styles.buttonDisabled
                ]}
                onPress={handleSubmit}
                disabled={!formData.animalId || !formData.falconName || !formData.weight || isSubmitting}
                activeOpacity={0.8}
              >
                {isSubmitting ? (
                  <View style={styles.buttonLoading}>
                    <ActivityIndicator size="small" color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Registering...</Text>
                  </View>
                ) : (
                  <View style={styles.buttonContent}>
                    <Icon name="how-to-reg" size={20} color="#FFFFFF" />
                    <Text style={styles.submitButtonText}>Register Falcon</Text>
                  </View>
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Footer Note */}
          <View style={styles.footerNote}>
            <Icon name="info" size={14} color={COLORS.textSecondary + '60'} />
            <Text style={styles.footerText}>
              All information is stored securely. Required fields are marked with *
            </Text>
          </View>
        </View>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  // Screen Container
  screenContainer: {
    flex: 1,
    backgroundColor: theme.COLORS.background,
  },
  
  // Scroll Content
  scrollContent: {
    flexGrow: 1,
    paddingBottom: theme.SPACING.xxl,
  },
  
  // Animated Container
  animatedContainer: {
    flex: 1,
  },
  
  // Header Section
  headerContainer: {
    borderBottomLeftRadius: theme.RADIUS.xl,
    borderBottomRightRadius: theme.RADIUS.xl,
    paddingVertical: theme.SPACING.xl,
    paddingHorizontal: theme.SPACING.lg,
    marginBottom: theme.SPACING.lg,
    ...theme.SHADOWS.lg,
  },
  headerContent: {
    alignItems: 'center',
  },
  headerIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: theme.SPACING.md,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
    marginBottom: theme.SPACING.xs,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.9)',
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
  },
  
  // Form Container
  formContainer: {
    paddingHorizontal: theme.SPACING.lg,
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
    fontSize: 18,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  
  // Upload Section
  uploadContainer: {
    height: 140,
    borderWidth: 2,
    borderColor: theme.COLORS.border,
    borderStyle: 'dashed',
    borderRadius: theme.RADIUS.lg,
    backgroundColor: `${theme.COLORS.primary}05`,
    overflow: 'hidden',
  },
  uploadPlaceholder: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.SPACING.md,
  },
  uploadText: {
    fontSize: 16,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginTop: theme.SPACING.sm,
  },
  uploadSubtext: {
    fontSize: 12,
    fontWeight: '400',
    color: theme.COLORS.textSecondary + '60',
    fontFamily: theme.FONTS.body,
    marginTop: theme.SPACING.xs,
  },
  imageContainer: {
    width: '100%',
    height: '100%',
    position: 'relative',
  },
  imagePreview: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  editText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
    marginTop: theme.SPACING.xs,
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
  requiredStar: {
    color: theme.COLORS.error,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: `${theme.COLORS.primary}05`,
    borderRadius: theme.RADIUS.md,
    borderWidth: 1,
    borderColor: theme.COLORS.border,
  },
  inputIcon: {
    padding: theme.SPACING.md,
    paddingRight: 0,
  },
  textInput: {
    flex: 1,
    padding: theme.SPACING.md,
    fontSize: 16,
    fontWeight: '400',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    minHeight: 50,
  },
  textArea: {
    minHeight: 100,
    textAlignVertical: 'top',
    paddingTop: theme.SPACING.md,
  },
  
  // Generated ID
  generatedIdContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.SPACING.xs,
    marginTop: theme.SPACING.xs,
    paddingLeft: theme.SPACING.xs,
  },
  generatedIdText: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.success,
    fontFamily: theme.FONTS.body,
  },
  
  // Actions Container
  actionsContainer: {
    flexDirection: 'row',
    gap: theme.SPACING.md,
    marginBottom: theme.SPACING.lg,
  },
  clearButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.SPACING.sm,
    backgroundColor: `${theme.COLORS.error}10`,
    borderWidth: 1,
    borderColor: theme.COLORS.error + '30',
    paddingVertical: theme.SPACING.md,
    borderRadius: theme.RADIUS.md,
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.error,
    fontFamily: theme.FONTS.body,
  },
  
  // Submit Button
  submitButton: {
    flex: 2,
    backgroundColor: theme.COLORS.primary,
    paddingVertical: theme.SPACING.md,
    borderRadius: theme.RADIUS.md,
    ...theme.SHADOWS.sm,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.SPACING.sm,
  },
  buttonLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.SPACING.sm,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
  
  // Footer Note
  footerNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.SPACING.sm,
    paddingVertical: theme.SPACING.md,
    backgroundColor: `${theme.COLORS.primary}05`,
    borderRadius: theme.RADIUS.md,
    paddingHorizontal: theme.SPACING.md,
  },
  footerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '400',
    color: theme.COLORS.textSecondary + '80',
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
  },
});

export default RegistrationScreen;