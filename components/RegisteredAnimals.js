import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  StyleSheet,
  Animated,
  RefreshControl,
  Alert,
  FlatList,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';
import theme from './theme';
import realm from '../db/database';

const FalconCard = React.memo(({ item, onDelete, formatDate }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(20)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.card,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <View style={styles.cardContent}>
        {/* Delete */}
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => onDelete(item.id)}
        >
          <Icon name="delete-outline" size={20} color="#999" />
        </TouchableOpacity>

        {/* Header */}
        <View style={styles.cardHeader}>
          <Text style={styles.falconName} numberOfLines={1}>
            {item.falconName || 'Unnamed Falcon'}
          </Text>
          <View style={styles.idBadge}>
            <Text style={styles.idText}>{item.animalId || 'No ID'}</Text>
          </View>
        </View>

        {/* Body */}
        <View style={styles.cardBody}>
          {item.imagePath ? (
            <Image
              source={{ uri: item.imagePath }}
              style={styles.falconImage}
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Icon name="pets" size={40} color="#aaa" />
            </View>
          )}

          <View style={styles.falconDetails}>
            {!!item.weight && (
              <Text style={styles.detailText}>⚖ {item.weight} kg</Text>
            )}
            {!!item.breed && (
              <Text style={styles.detailText}>🌿 {item.breed}</Text>
            )}
            <Text style={styles.detailText}>
              📅 {formatDate(item.createdAt)}
            </Text>
            {!!item.distinguishingMarks && (
              <Text style={styles.detailText} numberOfLines={1}>
                👁 {item.distinguishingMarks}
              </Text>
            )}
          </View>
        </View>

        {/* Footer */}
        <View style={styles.cardFooter}>
          <View
            style={[
              styles.syncStatus,
              { backgroundColor: item.synced ? '#2ecc71' : '#f1c40f33' },
            ]}
          >
            <Icon
              name={item.synced ? 'cloud-done' : 'cloud-off'}
              size={12}
              color={item.synced ? '#fff' : '#f39c12'}
            />
            <Text style={styles.syncText}>
              {item.synced ? 'Synced' : 'Offline'}
            </Text>
          </View>

          <TouchableOpacity>
            <Text style={styles.viewButtonText}>View Details →</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Animated.View>
  );
});

/* ----------------------------------
   MAIN SCREEN
----------------------------------- */
const RegisteredFalconsScreen = () => {
  const { COLORS, SPACING } = theme;

  const [falcons, setFalcons] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadFalcons();
  }, []);

  const loadFalcons = () => {
    try {
      const data = realm.objects('FalconRegistration').sorted('createdAt', true);
      setFalcons([...data]);
    } catch (e) {
      console.log(e);
    }
  };

  const deleteFalcon = (id) => {
    Alert.alert('Delete Falcon', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          realm.write(() => {
            const obj = realm.objectForPrimaryKey('FalconRegistration', id);
            if (obj) realm.delete(obj);
          });
          loadFalcons();
        },
      },
    ]);
  };

  const filteredFalcons = useMemo(() => {
    return falcons.filter((f) =>
      `${f.falconName} ${f.animalId} ${f.breed}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
    );
  }, [falcons, searchQuery]);

  const formatDate = (date) =>
    date ? new Date(date).toDateString() : 'N/A';

  return (
    <View style={styles.screen}>
      {/* Header */}
      <LinearGradient colors={[COLORS.primary, COLORS.primaryLight]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Registered Falcons</Text>
          <Text style={styles.headerSub}>
            {falcons.length} total
          </Text>
        </View>
      </LinearGradient>

      {/* Search */}
      <View style={styles.searchBox}>
        <Icon name="search" size={20} />
        <TextInput
          placeholder="Search falcons..."
          value={searchQuery}
          onChangeText={setSearchQuery}
          style={styles.searchInput}
        />
      </View>

      {/* List */}
      <FlatList
        data={filteredFalcons}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <FalconCard
            item={item}
            onDelete={deleteFalcon}
            formatDate={formatDate}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={loadFalcons}
          />
        }
        removeClippedSubviews
        windowSize={7}
        maxToRenderPerBatch={5}
        contentContainerStyle={{ padding: 16 }}
      />
    </View>
  );
};

/* ----------------------------------
   STYLES
----------------------------------- */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#f5f6fa' },
  header: { padding: 20, alignItems: 'center' },
  headerTitle: { fontSize: 22, color: '#fff', fontWeight: '700' },
  headerSub: { color: '#fff', opacity: 0.8 },

  searchBox: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    margin: 16,
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  searchInput: { marginLeft: 10, flex: 1 },

  card: { marginBottom: 12 },
  cardContent: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    elevation: 3,
  },

  deleteButton: {
    position: 'absolute',
    right: 10,
    top: 10,
    zIndex: 10,
  },

  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  falconName: { fontSize: 18, fontWeight: '700' },
  idBadge: {
    backgroundColor: '#eee',
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  idText: { fontSize: 12 },

  cardBody: { flexDirection: 'row' },
  falconImage: { width: 80, height: 80, borderRadius: 10 },
  imagePlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 10,
    backgroundColor: '#eee',
    justifyContent: 'center',
    alignItems: 'center',
  },
  falconDetails: { marginLeft: 12, flex: 1 },
  detailText: { fontSize: 14, marginBottom: 4 },

  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  syncStatus: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  syncText: { fontSize: 12 },
  viewButtonText: { color: '#3498db', fontWeight: '600' },
});

export default RegisteredFalconsScreen;
