// LoRaConnectionScreen.js
import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  StyleSheet,
  PermissionsAndroid,
  Platform,
  Alert,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import Realm from 'realm';
import realm from '../db/database';
import theme from './theme'; 
import { useRace } from '../src/context/RaceContext';
import { useBle } from '../src/ble/BleProvider';
import { calculateDistance, formatDistance } from '../src/utils/parser';

// UUIDs
const UART_SERVICE_UUID = '00001234-0000-1000-8000-00805f9b34fb';
const UART_TX_CHARACTERISTIC_UUID = '00001235-0000-1000-8000-00805f9b34fb';
const UART_RX_CHARACTERISTIC_UUID = '00001236-0000-1000-8000-00805f9b34fb';
  const { COLORS, SPACING, RADIUS, COMPONENTS } = theme;

const LoRaConnectionScreen = () => {  
  // BLE context
  const { 
    connectedDevice, 
    scanning: isScanning, 
    scannedDevices, 
    connect: bleConnect, 
    disconnect: bleDisconnect, 
    startScan: bleStartScan, 
    stopScan: bleStopScan,
    write: bleWrite 
  } = useBle();
  
  const [foundDevices, setFoundDevices] = useState([]);
  const [masterNode, setMasterNode] = useState(null);
  const [slaveNodes, setSlaveNodes] = useState({});
  const [rawMessages, setRawMessages] = useState([]);
  const [savedNodes, setSavedNodes] = useState({});
  const [isExpanded, setIsExpanded] = useState({});
  const [isBusy, setIsBusy] = useState(false);
  
  const scanTimeoutRef = useRef(null);
  
  // Race context
  const raceContext = useRace();
  const raceState = raceContext?.state || {};
  
  // Initialization
  useEffect(() => {
    requestPermissions();
    loadSavedNodesFromRealm();
    loadRecentRawMessages();
  }, []);
  
  // Update found devices when scannedDevices changes
  useEffect(() => {
    if (scannedDevices?.length > 0) {
      setFoundDevices(scannedDevices.map(d => ({
        id: d.id,
        name: d.name || d.localName || 'FalconRace',
        device: d,
        rssi: d.rssi,
        status: connectedDevice?.id === d.id ? 'connected' : 'ready'
      })));
    }
  }, [scannedDevices, connectedDevice]);
  
    const loadSavedNodesFromRealm = () => {
    try {
      const nodes = realm.objects('Node').filtered('saved == true');
      const map = {};
      nodes.forEach(n => {
        map[n.nodeId] = {
          nodeId: n.nodeId,
          masterId: n.masterId,
          lastSeen: n.lastSeen ? n.lastSeen.toISOString() : null,
          lastMsg: n.lastMsg ? JSON.parse(n.lastMsg) : null,
          rssi: n.rssi,
          battery: n.battery,
        };
      });
      setSavedNodes(map);
    } catch (e) {
      console.warn('Realm loadSavedNodes error', e);
    }
  };

  const saveNodeToRealmAsSaved = (nodeId) => {
    try {
      realm.write(() => {
        const existing = realm.objectForPrimaryKey('Node', String(nodeId));
        if (existing) {
          existing.saved = true;
        } else {
          // create a minimal saved node entry
          realm.create('Node', {
            nodeId: String(nodeId),
            saved: true,
            lastSeen: new Date(),
          });
        }
      });
      loadSavedNodesFromRealm();
      Alert.alert('Saved', `Node ${nodeId} saved`);
    } catch (e) {
      console.warn('Realm saveNode error', e);
      Alert.alert('Save Failed', 'Could not save node');
    }
  };
  const removeSavedNodeFromRealm = (nodeId) => {
    try {
      realm.write(() => {
        const existing = realm.objectForPrimaryKey('Node', String(nodeId));
        if (existing) {
          existing.saved = false;
        }
      });
      loadSavedNodesFromRealm();
    } catch (e) {
      console.warn('Realm removeSavedNode error', e);
      Alert.alert('Remove Failed', 'Could not remove node');
    }
  };

  const writeNodeToRealm = (nodeRecord) => {
    try {
      realm.write(() => {
        realm.create('Node', {
          nodeId: String(nodeRecord.nodeId),
          masterId: nodeRecord.masterId != null ? String(nodeRecord.masterId) : null,
          lastSeen: new Date(),
          lastMsg: JSON.stringify(nodeRecord),
          rssi: nodeRecord.rssi != null ? Number(nodeRecord.rssi) : null,
          battery: nodeRecord.battery != null ? Number(nodeRecord.battery) : null,
        }, Realm.UpdateMode.Modified);
      });
    } catch (e) {
      console.warn('Realm writeNodeToRealm error', e);
    }
  };
  const addRawMessageToRealm = (raw) => {
    try {
      const id = `${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      realm.write(() => {
        realm.create('RawMessage', {
          id,
          ts: new Date(),
          raw,
        });
        // Optionally keep only last N raw messages in realm - not necessary here
      });
    } catch (e) {
      console.warn('Realm addRawMessage error', e);
    }
  };

  const loadRecentRawMessages = () => {
    try {
      const raws = realm.objects('RawMessage').sorted('ts', true).slice(0, 50);
      const arr = raws.map(r => ({ ts: r.ts.toISOString(), raw: r.raw }));
      setRawMessages(arr);
    } catch (e) {
      console.warn('Realm loadRecentRawMessages', e);
    }
  };

  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      try {
        const perms = [
          PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
          PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        ].filter(Boolean);

        const granted = await PermissionsAndroid.requestMultiple(perms);
        const ok = Object.values(granted).every(v => v === PermissionsAndroid.RESULTS.GRANTED);
        if (!ok) {
          Alert.alert('Permissions', 'Bluetooth permissions are needed to scan/connect.');
        }
      } catch (err) {
        console.warn('Permission error', err);
      }
    }
  };
  const startScanning = () => {
    setFoundDevices([]);
    bleStartScan((device) => {
      // Callback for each new device found
      console.log('📱 Found device:', device.name);
    });

    // Stop scanning after 10s
    scanTimeoutRef.current = setTimeout(() => {
      stopScanning();
    }, 10000);
  };

  const stopScanning = () => {
    if (scanTimeoutRef.current) {
      clearTimeout(scanTimeoutRef.current);
      scanTimeoutRef.current = null;
    }
    bleStopScan();
  };
  const connectToDevice = async (devWrap) => {
    setIsBusy(true);
    stopScanning();

    setFoundDevices(prev => prev.map(d => d.id === devWrap.id ? { ...d, status: 'connecting' } : d));
    try {
      // Use shared BleProvider connect - it handles all the connection logic,
      // service discovery, MTU negotiation, and notification setup
      await bleConnect(devWrap.id);
      
      setFoundDevices(prev => prev.map(d => d.id === devWrap.id ? { ...d, status: 'connected' } : d));
      Alert.alert('Connected', `Connected to ${devWrap.name}`);
    } catch (err) {
      console.error('Connection error:', err, 'Reason:', err?.reason);
      Alert.alert('Connection Failed', err?.reason ? String(err.reason) : String(err.message || err));
      setFoundDevices(prev => prev.map(d => d.id === devWrap.id ? { ...d, status: 'ready' } : d));
    } finally {
      setIsBusy(false);
    }
  };

  const disconnectDevice = async () => {
    if (!connectedDevice) return;
    setIsBusy(true);
    try {
      await bleDisconnect();
    } catch (e) {
      console.warn('Disconnect error', e, 'Reason:', e?.reason);
    } finally {
      setMasterNode(null);
      setSlaveNodes({});
      setRawMessages([]);
      setIsBusy(false);
      setFoundDevices(prev => prev.map(d => ({ ...d, status: 'ready' })));
    }
  };

const handleNotificationPayload = (base64Value) => {
    let decoded = '';
    try {
      decoded = Buffer.from(base64Value, 'base64').toString('utf-8');
    } catch (e) {
      try {
        decoded = global.atob ? global.atob(base64Value) : base64Value;
      } catch (e2) {
        decoded = base64Value;
      }
    }

    // update raw messages (live)
    setRawMessages(prev => {
      const next = [{ ts: Date.now(), raw: decoded }, ...prev].slice(0, 50);
      return next;
    });

    // add to Realm raw messages for persistence
    try { addRawMessageToRealm(decoded); } catch (e) { /* ignore */ }

    const jsonStrings = extractJsonStrings(decoded);
    if (jsonStrings.length === 0) {
      // Not JSON - ignore or handle as plain payload
      return;
    }

    jsonStrings.forEach(js => {
      try {
        const obj = JSON.parse(js);
        handleIncomingData(obj); // unified handler
      } catch (e) {
        console.warn('Failed parse substring', e);
      }
    });
  };
 const handleIncomingData = (msg) => {
        // Debug: log every incoming message
        console.log('📨 Incoming BLE message:', JSON.stringify(msg));
        if (msg.type === 'system_status' || msg.type === 'status') {
          console.log('✅ Master status received:', JSON.stringify(msg));
        }
    let type = msg.type;
    const src = msg.src ?? msg.source ?? null;

    // Infer type when missing
    if (!type && Array.isArray(msg.nodes)) {
      // Node roster
      setMasterNode(prev => ({
        ...prev,
        lastSeen: new Date().toISOString(),
        timestamp: msg.utc || new Date().toISOString(),
      }));
      setSlaveNodes(prev => {
        const updated = {};
        msg.nodes.forEach(n => {
          const nodeIdStr = typeof n === 'object' ? String(n.id) : String(n);
          updated[nodeIdStr] = {
            nodeId: nodeIdStr,
            lastSeen: new Date().toISOString(),
          };
        });
        return updated;
      });
      return;
    }
    if (!type && typeof msg.status === 'string') {
      type = 'race';
    }
    if (!type && (msg.payload === '101' || msg.payload === 'The Falcon Has Been Detected')) {
      type = 'falcon';
    }
    if (!type && msg.payload && msg.src) {
      type = 'detection';
    }

    switch (type) {
      case 'system_status': {
        // Master status
        setMasterNode({
          id: String(src || 1),
          lastSeen: new Date().toISOString(),
          raceActive: msg.race_active,
          battery: msg.battery,
          localCamera: msg.local_camera,
          timestamp: msg.ts_iso,
        });
        // Global status
        try {
          raceContext.dispatch({
            type: 'SET_STATUS',
            payload: {
              connected: true,
              race_active: !!msg.race_active,
              battery: msg.battery,
              ts_received: msg.ts_iso ? Date.parse(msg.ts_iso) : Date.now(),
            }
          });
        } catch {}
        // Node roster
        if (Array.isArray(msg.nodes)) {
          // Merge new node IDs into slaveNodes, update lastSeen
          setSlaveNodes(prev => {
            const updated = { ...prev };
            msg.nodes.forEach(n => {
              const nodeIdStr = typeof n === 'object' ? String(n.id) : String(n);
              updated[nodeIdStr] = {
                nodeId: nodeIdStr,
                lastSeen: new Date().toISOString(),
              };
            });
            // Remove nodes not present in msg.nodes
            Object.keys(updated).forEach(id => {
              if (!msg.nodes.some(n => (typeof n === 'object' ? String(n.id) : String(n)) === id)) {
                delete updated[id];
              }
            });
            return updated;
          });
        } else {
          setSlaveNodes({});
        }
        break;
      }
      case 'race': {
        // Race events
        if (msg.event === 'started') {
          try {
            raceContext.dispatch({
              type: 'START_RACE',
              payload: {
                id: msg.ts_iso || String(Date.now()),
                falcon: raceContext.state.selectedFalcon,
                startTimeMs: msg.ts_iso ? Date.parse(msg.ts_iso) : Date.now(),
              }
            });
          } catch {}
        } else if (msg.event === 'stopped') {
          try { raceContext.dispatch({ type: 'STOP_RACE' }); } catch {}
        }
        break;
      }
      case 'falcon': {
        // Falcon detection
        if (src != null) {
          const nodeIdStr = String(src);
          setSlaveNodes(prev => ({
            ...prev,
            [nodeIdStr]: {
              ...prev[nodeIdStr],
              nodeId: nodeIdStr,
              lastSeen: new Date().toISOString(),
              lastDetection: msg.ts_iso,
              detectionCount: (prev[nodeIdStr]?.detectionCount || 0) + 1,
            }
          }));
        }
        try {
          raceContext.dispatch({
            type: 'ADD_DETECTION',
            payload: {
              nodeId: src != null ? String(src) : 'master',
              ts_iso: msg.ts_iso,
              type: 'falcon',
              payload: msg.payload,
            }
          });
          raceContext.dispatch({ type: 'SET_STATUS', payload: { falcon_detected: true } });
        } catch {}
        break;
      }
      case 'motion': {
        try {
          raceContext.dispatch({
            type: 'ADD_DETECTION',
            payload: {
              nodeId: src != null ? String(src) : 'master',
              ts_iso: msg.ts_iso,
              type: 'motion',
              payload: msg.payload || null,
            }
          });
        } catch {}
        break;
      }
      case 'camera_status': {
        if (src != null) {
          const nodeIdStr = String(src);
          setSlaveNodes(prev => ({
            ...prev,
            [nodeIdStr]: {
              ...prev[nodeIdStr],
              nodeId: nodeIdStr,
              cameraStatus: msg.event,
              cameraAlive: msg.event === 'ready' || msg.event === 'probe_ok',
            }
          }));
          try {
            raceContext.dispatch({
              type: 'UPDATE_NODE',
              payload: {
                id: nodeIdStr,
                cameraPresent: msg.event === 'ready' || msg.event === 'probe_ok',
              }
            });
          } catch {}
        }
        break;
      }
      case 'node_msg': {
        if (src != null) {
          const nodeIdStr = String(src);
          setSlaveNodes(prev => ({
            ...prev,
            [nodeIdStr]: {
              ...prev[nodeIdStr],
              nodeId: nodeIdStr,
              lastSeen: new Date().toISOString(),
              lastPayload: msg.payload,
            }
          }));
        }
        try {
          raceContext.dispatch({
            type: 'ADD_MESSAGE',
            payload: { ts: msg.ts_iso ? Date.parse(msg.ts_iso) : Date.now(), raw: msg }
          });
        } catch {}
        break;
      }
      case 'gps': {
        setMasterNode(prev => ({
          ...prev,
          lat: msg.lat,
          lng: msg.lng,
          sats: msg.sats,
          alt: msg.alt,
          speed: msg.speed_kmh,
        }));
        try {
          raceContext.dispatch({
            type: 'UPDATE_GPS',
            payload: {
              lat: msg.lat,
              lng: msg.lng,
              sats: msg.sats,
              alt: msg.alt,
              speed_kmh: msg.speed_kmh,
              ts_iso: msg.ts_iso,
            }
          });
        } catch {}
        break;
      }
      case 'race': {
        const started = typeof msg.status === 'string' && msg.status.toLowerCase().includes('started');
        const stopped = typeof msg.status === 'string' && msg.status.toLowerCase().includes('stopped');
        try {
          raceContext.dispatch({
            type: 'SET_STATUS',
            payload: {
              connected: true,
              race_active: started ? true : stopped ? false : undefined,
              ts_received: Date.now(),
            }
          });
        } catch {}
        break;
      }
      case 'falcon':
      case 'detection': {
        // Minimal UI hook: mark last detection
        setRawMessages(prev => [{ ts: Date.now(), raw: msg }, ...prev].slice(0, 200));
        break;
      }
      default:
        // Unknown type - keep logs concise
    }

    // Persist minimal node info (if src exists)
    if (src != null) {
      try {
        writeNodeToRealm({
          nodeId: String(src),
          masterId: '1',
          rssi: msg.rssi || null,
          battery: msg.battery || null,
          raw: msg,
        });
      } catch (e) {
        console.warn('writeNodeToRealm failed', e);
      }
    }
  };
  const sendDataToDevice = async (data) => {
    if (!connectedDevice) {
      Alert.alert('Not Connected', 'No device connected');
      return;
    }
    try {
      // Convert string to base64 for React Native (no Buffer global)
      const base64Data = btoa(unescape(encodeURIComponent(data)));
      await connectedDevice.writeCharacteristicWithResponseForService(
        UART_SERVICE_UUID,
        UART_RX_CHARACTERISTIC_UUID,
        base64Data
      );
      console.log('Data sent to device:', data);
    } catch (error) {
      console.error('Send data error:', error, 'Reason:', error?.reason);
      Alert.alert('Send Failed', error?.reason ? String(error.reason) : 'Failed to send data to device');
    }
  };  
  const sendCommand = async (command) => {
    const commandData = JSON.stringify({
      type: 'command',
      command: command
    });
    await sendDataToDevice(commandData);
  };
  const sendGetStatus = async () => {
    try {
      await sendDataToDevice('status');
      Alert.alert('Status Requested', 'get_status command sent to master node.');
    } catch (e) {
      Alert.alert('Error', 'Failed to send get_status command');
    }
  }
  const toggleExpand = (id) => {
    setIsExpanded(prev => ({ ...prev, [id]: !prev[id] }));
  };

  // UI Helper: Get status color
  const getStatusColor = (status) => {
    switch(status) {
      case 'connected': return COLORS.success;
      case 'connecting': return COLORS.warning;
      case 'ready': return COLORS.textSecondary;
      default: return COLORS.textSecondary;
    }
  };

  // UI Helper: Get status label
  const getStatusLabel = (status) => {
    switch(status) {
      case 'connected': return 'CONNECTED';
      case 'connecting': return 'CONNECTING';
      case 'ready': return 'AVAILABLE';
      default: return 'UNKNOWN';
    }
  };

  // Calculate battery percentage
  const battery = raceState.status?.battery;
  const batteryPercent = battery 
    ? Math.min(100, Math.max(0, ((battery - 3.0) / 1.2) * 100))
    : null;

  // Get online nodes
  const onlineNodes = Object.values(raceState.nodes || {})
    .filter(n => n.lastSeen && (Date.now() - n.lastSeen < 120000));

  return (
    <View style={styles.screenContainer}>
      <StatusBar 
        backgroundColor={COLORS.primary} 
        barStyle="light-content" 
      />
      
      {/* Header Section */}
      <LinearGradient
        colors={[COLORS.primary, COLORS.primaryLight]}
        style={styles.headerContainer}
      >
        <View style={styles.headerContent}>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Falcon Dashboard</Text>
            <Text style={styles.headerSubtitle}>LoRa Mesh Network</Text>
          </View>
          
          <View style={styles.headerStatusContainer}>
            {/* Connection Status */}
            <View style={[
              styles.statusBadge,
              { backgroundColor: connectedDevice 
                ? `${COLORS.success}20` 
                : `${COLORS.error}20` }
            ]}>
              <View style={[
                styles.statusDot,
                { backgroundColor: connectedDevice 
                  ? COLORS.success 
                  : COLORS.error }
              ]} />
              <Text style={styles.statusText}>
                {connectedDevice ? 'CONNECTED' : 'OFFLINE'}
              </Text>
            </View>
            
            {/* Battery Status */}
            {battery != null && (
              <View style={styles.batteryBadge}>
                <Text style={styles.batteryIcon}>🔋</Text>
                <Text style={styles.batteryText}>
                  {batteryPercent ? `${Math.round(batteryPercent)}%` : `${battery.toFixed(1)}V`}
                </Text>
              </View>
            )}
          </View>
        </View>
        
        {/* Quick Stats */}
        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatItem}>
            <Text style={styles.quickStatValue}>{onlineNodes.length}</Text>
            <Text style={styles.quickStatLabel}>NODES</Text>
          </View>
          
          <View style={styles.quickStatDivider} />
          
          <View style={styles.quickStatItem}>
            <Text style={styles.quickStatValue}>
              {raceState.status?.race_active ? 'ACTIVE' : 'IDLE'}
            </Text>
            <Text style={styles.quickStatLabel}>RACE</Text>
          </View>
          
          <View style={styles.quickStatDivider} />
          
          <View style={styles.quickStatItem}>
            <Text style={styles.quickStatValue}>
              {connectedDevice ? '✓' : '✗'}
            </Text>
            <Text style={styles.quickStatLabel}>BLE</Text>
          </View>
        </View>
      </LinearGradient>

      {/* Main Content */}
      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Scan Button Section */}
        {!isScanning && foundDevices.length === 0 && !connectedDevice && (
          <TouchableOpacity 
            style={styles.scanButton}
            onPress={startScanning}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={[COLORS.primary, COLORS.primaryLight]}
              style={styles.scanButtonGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.scanButtonIcon}>📡</Text>
              <Text style={styles.scanButtonText}>SCAN FOR DEVICES</Text>
            </LinearGradient>
          </TouchableOpacity>
        )}

        {/* Scanning State */}
        {isScanning && (
          <View style={styles.scanningCard}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.scanningText}>Scanning for FalconRace devices...</Text>
            <TouchableOpacity 
              style={styles.cancelButton}
              onPress={stopScanning}
            >
              <Text style={styles.cancelButtonText}>STOP SCAN</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Found Devices */}
        {!connectedDevice && foundDevices.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Available Devices</Text>
              <Text style={styles.cardSubtitle}>Tap to connect</Text>
            </View>
            
            {foundDevices.map((device) => (
              <TouchableOpacity
                key={device.id}
                style={[
                  styles.deviceItem,
                  device.status === 'connected' && styles.deviceItemConnected
                ]}
                onPress={() => connectToDevice(device)}
                disabled={device.status === 'connecting' || isBusy}
                activeOpacity={0.7}
              >
                <View style={styles.deviceInfo}>
                  <Text style={styles.deviceName}>{device.name}</Text>
                  <View style={styles.deviceStatusContainer}>
                    <View style={[
                      styles.statusDot,
                      { backgroundColor: getStatusColor(device.status) }
                    ]} />
                    <Text style={styles.deviceStatus}>
                      {getStatusLabel(device.status)}
                    </Text>
                  </View>
                </View>
                
                <View style={styles.deviceSignal}>
                  <Text style={styles.signalValue}>{device.rssi || 'N/A'}</Text>
                  <Text style={styles.signalLabel}>dBm</Text>
                </View>
              </TouchableOpacity>
            ))}
            
            <TouchableOpacity 
              style={styles.secondaryButton}
              onPress={() => { stopScanning(); setFoundDevices([]); }}
            >
              <Text style={styles.secondaryButtonText}>CLEAR LIST</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Connected Device */}
        {connectedDevice && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Connected Device</Text>
              <Text style={styles.cardSubtitle}>Master Node</Text>
            </View>
            
            <View style={styles.connectedDeviceCard}>
              <View style={styles.deviceHeader}>
                <Text style={styles.connectedDeviceName}>
                  {connectedDevice.name || 'FalconRace Master'}
                </Text>
                <Text style={styles.deviceId}>{connectedDevice.id}</Text>
              </View>
              
              <View style={styles.actionButtons}>
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={sendGetStatus}
                  activeOpacity={0.8}
                >
                  <Text style={styles.actionButtonIcon}>📡</Text>
                  <Text style={styles.actionButtonText}>GET STATUS</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.actionButton, styles.resetButton]}
                  onPress={() => sendCommand('RESET')}
                  activeOpacity={0.8}
                >
                  <Text style={styles.actionButtonIcon}>🔄</Text>
                  <Text style={styles.actionButtonText}>RESET</Text>
                </TouchableOpacity>
              </View>
              
              <TouchableOpacity 
                style={styles.disconnectButton}
                onPress={disconnectDevice}
                activeOpacity={0.8}
              >
                <Text style={styles.disconnectButtonText}>DISCONNECT</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Network Nodes */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Network Nodes</Text>
            <Text style={styles.cardSubtitle}>
              {onlineNodes.length} online
            </Text>
          </View>
          
          {onlineNodes.length > 0 ? (
            <View style={styles.nodesGrid}>
              {onlineNodes.map((node) => {
                const isOnline = Date.now() - node.lastSeen < 60000;
                const hasBattery = node.battery != null;
                const distanceFromMaster = node.lat && node.lng && 
                  raceState.gps?.lat && raceState.gps?.lng
                  ? calculateDistance(
                      raceState.gps.lat,
                      raceState.gps.lng,
                      node.lat,
                      node.lng
                    )
                  : null;
                
                return (
                  <View 
                    key={node.id} 
                    style={[
                      styles.nodeCard,
                      isOnline ? styles.nodeCardOnline : styles.nodeCardOffline
                    ]}
                  >
                    <View style={styles.nodeHeader}>
                      <View style={styles.nodeStatus}>
                        <View style={[
                          styles.statusDot,
                          { backgroundColor: isOnline ? COLORS.nodeOnline : COLORS.nodeOffline }
                        ]} />
                        <Text style={styles.nodeStatusText}>
                          {isOnline ? 'ONLINE' : 'OFFLINE'}
                        </Text>
                      </View>
                    </View>
                    
                    <Text style={styles.nodeId}>Node {node.id}</Text>
                    
                    {hasBattery && (
                      <Text style={styles.nodeBattery}>
                        🔋 {node.battery.toFixed(1)}V
                      </Text>
                    )}
                    
                    {distanceFromMaster != null && (
                      <Text style={styles.nodeDistance}>
                        📍 {formatDistance(distanceFromMaster)}
                      </Text>
                    )}
                    
                    <Text style={styles.nodeLastSeen}>
                      {node.lastSeen 
                        ? new Date(node.lastSeen).toLocaleTimeString([], { 
                            hour: '2-digit', 
                            minute: '2-digit' 
                          })
                        : 'Never'
                      }
                    </Text>
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyStateIcon}>📡</Text>
              <Text style={styles.emptyStateTitle}>No Nodes Online</Text>
              <Text style={styles.emptyStateText}>
                Connect to a master node to see network nodes
              </Text>
            </View>
          )}
        </View>

        {/* Raw Messages (Collapsible) */}
        {rawMessages.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Recent Messages</Text>
              <Text style={styles.cardSubtitle}>{rawMessages.length} messages</Text>
            </View>
            
            {rawMessages.slice(0, 5).map((msg, index) => (
              <TouchableOpacity
                key={`${msg.ts}_${index}`}
                style={styles.messageItem}
                onPress={() => toggleExpand(msg.ts)}
                activeOpacity={0.7}
              >
                <View style={styles.messageHeader}>
                  <Text style={styles.messageTime}>
                    {new Date(msg.ts).toLocaleTimeString()}
                  </Text>
                  <Text style={styles.messageExpand}>
                    {isExpanded[msg.ts] ? '▲' : '▼'}
                  </Text>
                </View>
                
                {isExpanded[msg.ts] && (
                  <Text style={styles.messageContent} numberOfLines={10}>
                    {msg.raw}
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
};

// Styles using the theme
const styles = StyleSheet.create({
  // Screen Container
  screenContainer: {
    flex: 1,
    backgroundColor: theme.COLORS.background,
  },
  
  // Header
  headerContainer: {
    paddingTop: SPACING.xl,
    paddingBottom: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    borderBottomLeftRadius: RADIUS.xl,
    borderBottomRightRadius: RADIUS.xl,
    ...theme.SHADOWS.lg,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
  },
  headerSubtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: 'rgba(255,255,255,0.8)',
    fontFamily: theme.FONTS.body,
    marginTop: SPACING.xs,
  },
  headerStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  statusBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.round,
    flexDirection: 'row',
    alignItems: 'center',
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
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  batteryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.round,
    gap: SPACING.xs,
  },
  batteryIcon: {
    fontSize: 12,
  },
  batteryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
  
  // Quick Stats
  quickStatsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: RADIUS.lg,
    padding: SPACING.md,
  },
  quickStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  quickStatValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.heading,
  },
  quickStatLabel: {
    fontSize: 10,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.7)',
    fontFamily: theme.FONTS.body,
    marginTop: SPACING.xs,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  quickStatDivider: {
    width: 1,
    height: '100%',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  
  // Scroll View
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SPACING.lg,
    paddingBottom: SPACING.xxl,
  },
  
  // Cards
  card: {
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    ...theme.SHADOWS.md,
  },
  cardHeader: {
    marginBottom: SPACING.md,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  cardSubtitle: {
    fontSize: 14,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginTop: SPACING.xs,
  },
  
  // Scan Button
  scanButton: {
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
    marginBottom: SPACING.lg,
    ...theme.SHADOWS.md,
  },
  scanButtonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  scanButtonIcon: {
    fontSize: 20,
  },
  scanButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
    letterSpacing: 0.5,
  },
  
  // Scanning State
  scanningCard: {
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginBottom: SPACING.lg,
    ...theme.SHADOWS.md,
  },
  scanningText: {
    fontSize: 16,
    fontWeight: '500',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginTop: SPACING.md,
    marginBottom: SPACING.lg,
    textAlign: 'center',
  },
  cancelButton: {
    backgroundColor: `${theme.COLORS.error}15`,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
  },
  cancelButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.error,
    fontFamily: theme.FONTS.body,
  },
  
  // Device Items
  deviceItem: {
    backgroundColor: `${theme.COLORS.primary}08`,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  deviceItemConnected: {
    borderColor: theme.COLORS.success,
    backgroundColor: `${theme.COLORS.success}10`,
  },
  deviceInfo: {
    flex: 1,
  },
  deviceName: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: SPACING.xs,
  },
  deviceStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  deviceStatus: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  deviceSignal: {
    alignItems: 'center',
    backgroundColor: `${theme.COLORS.primary}15`,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
  },
  signalValue: {
    fontSize: 14,
    fontWeight: '700',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.heading,
  },
  signalLabel: {
    fontSize: 10,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  secondaryButton: {
    backgroundColor: `${theme.COLORS.textSecondary}15`,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    marginTop: SPACING.sm,
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  
  // Connected Device
  connectedDeviceCard: {
    backgroundColor: `${theme.COLORS.success}05`,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 1,
    borderColor: `${theme.COLORS.success}20`,
  },
  deviceHeader: {
    marginBottom: SPACING.md,
  },
  connectedDeviceName: {
    fontSize: 18,
    fontWeight: '700',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.heading,
  },
  deviceId: {
    fontSize: 12,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    marginTop: SPACING.xs,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.COLORS.primary,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    gap: SPACING.sm,
  },
  resetButton: {
    backgroundColor: theme.COLORS.warning,
  },
  actionButtonIcon: {
    fontSize: 16,
    color: '#FFFFFF',
  },
  actionButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
  disconnectButton: {
    backgroundColor: theme.COLORS.error,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
  },
  disconnectButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: theme.FONTS.body,
  },
  
  // Nodes Grid
  nodesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  nodeCard: {
    width: '48%',
    backgroundColor: theme.COLORS.cardBackground,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    borderWidth: 2,
    borderColor: 'transparent',
    ...theme.SHADOWS.sm,
  },
  nodeCardOnline: {
    borderColor: `${theme.COLORS.nodeOnline}40`,
  },
  nodeCardOffline: {
    borderColor: `${theme.COLORS.nodeOffline}40`,
    opacity: 0.6,
  },
  nodeHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: SPACING.xs,
  },
  nodeStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  nodeStatusText: {
    fontSize: 10,
    fontWeight: '600',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  nodeId: {
    fontSize: 20,
    fontWeight: '700',
    color: theme.COLORS.primary,
    fontFamily: theme.FONTS.heading,
    marginBottom: SPACING.xs,
  },
  nodeBattery: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.success,
    fontFamily: theme.FONTS.body,
    marginBottom: SPACING.xs,
  },
  nodeDistance: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.secondary,
    fontFamily: theme.FONTS.body,
    marginBottom: SPACING.xs,
  },
  nodeLastSeen: {
    fontSize: 11,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  
  // Empty State
  emptyState: {
    alignItems: 'center',
    padding: SPACING.xl,
  },
  emptyStateIcon: {
    fontSize: 48,
    opacity: 0.3,
    marginBottom: SPACING.md,
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: theme.COLORS.textPrimary,
    fontFamily: theme.FONTS.body,
    marginBottom: SPACING.xs,
  },
  emptyStateText: {
    fontSize: 14,
    fontWeight: '400',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
    textAlign: 'center',
  },
  
  // Messages
  messageItem: {
    backgroundColor: `${theme.COLORS.primary}05`,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    borderWidth: 1,
    borderColor: `${theme.COLORS.border}`,
  },
  messageHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  messageTime: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  messageExpand: {
    fontSize: 12,
    fontWeight: '500',
    color: theme.COLORS.textSecondary,
    fontFamily: theme.FONTS.body,
  },
  messageContent: {
    fontSize: 12,
    fontFamily: theme.FONTS.mono,
    color: theme.COLORS.textPrimary,
    marginTop: SPACING.sm,
    backgroundColor: `${theme.COLORS.primary}10`,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
});

export default LoRaConnectionScreen;