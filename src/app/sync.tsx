import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  Platform,
  LayoutAnimation,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSyncContext } from '../context/SyncContext';

// useNativeDriver is not available on Web - constant at module level to avoid hook deps warnings
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Colors matching the original Material 3 palette
const COLORS = {
  primary: '#142175',
  primaryContainer: '#2e3a8c',
  onPrimary: '#ffffff',
  background: '#fbf8ff',
  surface: '#ffffff',
  surfaceContainer: '#efedf4',
  surfaceContainerLow: '#f5f2fa',
  surfaceContainerHigh: '#e9e7ef',
  outline: '#767682',
  outlineVariant: '#c6c5d3',
  secondary: '#515f74',
  secondaryContainer: '#d5e3fc',
  onSecondaryContainer: '#0d1c2e',
  text: '#1b1b21',
  textSecondary: '#454651',
  error: '#ba1a1a',
  success: '#10B981',
  successBg: '#e6fdf3',
  successBorder: '#a7f3d0',
  successText: '#065f46',
};

export default function SyncScreen() {
  const {
    isOnline,
    syncStatus,
    pendingOperations,
    triggerSync,
    setIsOnline,
    forceConflictState,
  } = useSyncContext();

  const isSyncing = syncStatus === 'syncing';
  const [ping, setPing] = useState(12);

  // Animations
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(1));
  const [livePulse] = useState(() => new Animated.Value(0));

  // Syncing Spin
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isSyncing) {
      spinAnim.setValue(0);
      animation = Animated.loop(
        Animated.timing(spinAnim, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: USE_NATIVE_DRIVER,
        })
      );
      animation.start();
    } else {
      spinAnim.setValue(0);
    }
    return () => {
      if (animation) animation.stop();
    };
  }, [isSyncing, spinAnim]);

  // Sync Button pulse animation
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isSyncing) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 800,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 800,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ])
      );
      animation.start();
    } else {
      pulseAnim.setValue(1);
    }
    return () => {
      if (animation) animation.stop();
    };
  }, [isSyncing, pulseAnim]);

  // Live pulse ring animation for heartbeat
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, {
          toValue: 1,
          duration: 1500,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(livePulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [livePulse]);

  // Live pulse scale & opacity
  const pulseScale = livePulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.2],
  });
  const pulseOpacity = livePulse.interpolate({
    inputRange: [0, 0.8, 1],
    outputRange: [0.6, 0.2, 0],
  });

  // Simulated ping fluctuations
  useEffect(() => {
    const interval = setInterval(() => {
      if (isOnline) {
        setPing((prev) => {
          const delta = Math.floor(Math.random() * 7) - 3; // -3 to +3
          const nextVal = prev + delta;
          return nextVal > 5 ? (nextVal < 45 ? nextVal : 40) : 8;
        });
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [isOnline]);

  const handleSyncNow = async () => {
    if (!isOnline || isSyncing) return;
    await triggerSync();
    Alert.alert('Sync Processed', 'Client synchronization dispatched.');
  };

  const handleToggleOnline = () => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setIsOnline(!isOnline);
  };

  const handleTriggerConflict = async () => {
    await forceConflictState();
  };

  const spinInterpolate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Bar */}
      <View style={styles.header}>
        <View style={styles.headerBrand}>
          <View style={styles.brandIconBg}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path
                d="M19 9h-4V3H9v8H5l7 10 7-10z"
                fill={COLORS.primary}
                stroke={COLORS.primary}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </View>
          <Text style={styles.headerTitle}>Alcovia</Text>
        </View>

        <View style={styles.statusPill}>
          <View
            style={[
              styles.statusIndicator,
              { backgroundColor: isOnline ? COLORS.success : COLORS.outline },
            ]}
          />
          <Text style={styles.statusText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Sync Overview & Dev Panel */}
        <View style={styles.heroSection}>
          {/* Sync Health Card */}
          <View style={styles.healthCard}>
            <View>
              <Text style={styles.sectionTitle}>Sync Health</Text>
              <Text style={styles.sectionDescription}>
                {isOnline
                  ? 'Your local workspace is currently 100% in sync with the cloud infrastructure.'
                  : 'Workspace is offline. Updates are cached locally and will sync once connection resumes.'}
              </Text>
            </View>

            <View style={styles.healthFooter}>
              <View style={styles.progressRow}>
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: isOnline ? '100%' : '60%',
                        backgroundColor: isOnline ? COLORS.success : COLORS.outline,
                      },
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.progressLabelText,
                    { color: isOnline ? COLORS.success : COLORS.outline },
                  ]}
                >
                  {isOnline ? 'Complete' : 'Pending'}
                </Text>
              </View>

              <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
                <TouchableOpacity
                  style={[
                    styles.syncNowBtn,
                    (!isOnline || isSyncing) && styles.disabledBtn,
                  ]}
                  onPress={handleSyncNow}
                  disabled={!isOnline || isSyncing}
                  activeOpacity={0.8}
                >
                  <Animated.View style={isSyncing && { transform: [{ rotate: spinInterpolate }] }}>
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73"
                        stroke="#ffffff"
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </Animated.View>
                  <Text style={styles.syncNowBtnText}>
                    {isSyncing ? 'Syncing...' : 'Sync Now'}
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            </View>
          </View>

          {/* Developer Control Panel */}
          <View style={styles.devPanelCard}>
            <Text style={styles.devPanelLabel}>DEVELOPER PANEL</Text>
            <View style={styles.devPanelBody}>
              <TouchableOpacity
                style={styles.devPanelBtn}
                onPress={handleToggleOnline}
                activeOpacity={0.8}
              >
                <Text style={styles.devPanelBtnText}>
                  {isOnline ? 'Simulate Offline' : 'Simulate Online'}
                </Text>
                <View style={styles.toggleTrack}>
                  <View
                    style={[
                      styles.toggleThumb,
                      isOnline ? styles.toggleThumbOn : styles.toggleThumbOff,
                    ]}
                  />
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.devPanelBtn}
                onPress={handleTriggerConflict}
                activeOpacity={0.8}
              >
                <Text style={[styles.devPanelBtnText, { color: COLORS.error }]}>
                  Force Conflict
                </Text>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 9v4m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    stroke={COLORS.error}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Conflict Resolution Component */}
        <View style={styles.conflictCard}>
          <View style={styles.conflictHeader}>
            <View style={styles.conflictTitleRow}>
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M9 12l2 2 4-4"
                  stroke={COLORS.success}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                />
              </Svg>
              <Text style={[styles.conflictTitleText, { color: COLORS.success }]}>Conflict Convergence Info</Text>
            </View>
          </View>

          <View style={styles.conflictBody}>
            <Text style={styles.conflictPrompt}>
              Alcovia resolves multi-device conflicts automatically using <Text style={styles.boldPrimary}>Lamport Timestamps</Text> and LWW-Element-Set conflict-free converged states. The highest logical clock counter wins lexicographically.
            </Text>
          </View>
        </View>

        {/* Activity Log Grid */}
        <View style={styles.activitySection}>
          <View style={styles.activityHeader}>
            <Text style={styles.activityTitle}>Pending Operations Log</Text>
          </View>

          {pendingOperations.length === 0 ? (
            <View style={styles.emptyLogsCard}>
              <Text style={styles.emptyLogsText}>No pending operations. All changes synced!</Text>
            </View>
          ) : (
            <View style={styles.logsGrid}>
              {pendingOperations.map((op) => (
                <View key={op.operationId} style={styles.standardLogItem}>
                  <View style={styles.standardLogLeft}>
                    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                      <Circle cx={12} cy={12} r={10} fill={COLORS.secondary} />
                      <Path d="M12 7v5l3 3" stroke="#ffffff" strokeWidth={2} />
                    </Svg>
                    <View style={styles.standardLogInfo}>
                      <Text style={styles.standardLogTitle}>
                        {op.operationType} {op.entityType}
                      </Text>
                      <Text style={styles.standardLogDesc}>
                        ID: {op.entityId} | Clock: {op.lamportCounter}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.standardLogTime}>Pending</Text>
                </View>
              ))}
            </View>
          )}

          {/* Heartbeat Status Card */}
          <View style={styles.heartbeatCard}>
            <View style={styles.heartbeatHeader}>
              <View style={styles.heartbeatTitleGroup}>
                <View style={styles.pulseIndicatorWrapper}>
                  <Animated.View
                    style={[
                      styles.pulseRing,
                      {
                        transform: [{ scale: pulseScale }],
                        opacity: pulseOpacity,
                      },
                    ]}
                  />
                  <View style={styles.pulseCore} />
                </View>
                <Text style={styles.heartbeatLabel}>HEARTBEAT</Text>
              </View>
            </View>
            <View style={styles.heartbeatMetrics}>
              <Text style={styles.heartbeatText}>
                Last ping response:{' '}
                <Text style={styles.boldText}>{isOnline ? `${ping}ms` : '--'}</Text>
              </Text>
              <Text style={styles.heartbeatText}>
                Connection stability:{' '}
                <Text style={[styles.boldText, { color: isOnline ? COLORS.success : COLORS.outline }]}>
                  {isOnline ? '99.9%' : '0%'}
                </Text>
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceContainerHigh,
  },
  headerBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandIconBg: {
    backgroundColor: 'rgba(20, 33, 117, 0.06)',
    padding: 6,
    borderRadius: 20,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: -0.5,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: COLORS.surfaceContainerLow,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(198, 197, 211, 0.3)',
  },
  statusIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 0.8,
  },
  scrollContent: {
    paddingTop: 24,
    paddingBottom: 100,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  heroSection: {
    width: '100%',
    maxWidth: 600,
    gap: 16,
    marginBottom: 24,
  },
  healthCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    padding: 20,
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.04,
        shadowRadius: 10,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 4px 15px rgba(20, 33, 117, 0.03)',
      },
    }),
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  sectionDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
    marginBottom: 20,
  },
  healthFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  progressTrack: {
    width: 120,
    height: 6,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  progressLabelText: {
    fontSize: 12,
    fontWeight: '700',
  },
  syncNowBtn: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  disabledBtn: {
    backgroundColor: COLORS.outline,
    opacity: 0.6,
  },
  syncNowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.onPrimary,
  },
  devPanelCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    padding: 16,
  },
  devPanelLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    opacity: 0.6,
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  devPanelBody: {
    gap: 10,
  },
  devPanelBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  devPanelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  toggleTrack: {
    width: 36,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.outlineVariant,
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  toggleThumb: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#ffffff',
  },
  toggleThumbOn: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.primary,
  },
  toggleThumbOff: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.outline,
  },
  conflictCard: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: 'rgba(20, 33, 117, 0.15)',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.1,
        shadowRadius: 15,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 6px 20px rgba(0, 0, 0, 0.08)',
      },
    }),
  },
  conflictHeader: {
    backgroundColor: 'rgba(46, 58, 140, 0.08)',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(46, 58, 140, 0.15)',
  },
  conflictTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  conflictTitleText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1,
  },
  conflictId: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textSecondary,
    opacity: 0.8,
  },
  conflictBody: {
    padding: 16,
  },
  conflictPrompt: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
    marginBottom: 16,
  },
  boldPrimary: {
    fontWeight: '700',
    color: COLORS.primary,
  },
  versionsGrid: {
    gap: 12,
  },
  versionCard: {
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 16,
    padding: 16,
    backgroundColor: '#ffffff',
  },
  versionCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  versionBadgeLocal: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 4,
  },
  versionBadgeTextLocal: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  versionBadgeRemote: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    backgroundColor: COLORS.secondaryContainer,
    borderRadius: 4,
  },
  versionBadgeTextRemote: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.onSecondaryContainer,
  },
  versionTimeText: {
    fontSize: 11,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  versionDescriptionText: {
    fontSize: 14,
    color: COLORS.text,
    lineHeight: 20,
    marginBottom: 12,
  },
  resolveLink: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  activitySection: {
    width: '100%',
    maxWidth: 600,
    gap: 12,
  },
  activityHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    marginBottom: 4,
  },
  activityTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  clearHistoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.secondary,
  },
  emptyLogsCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyLogsText: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  logsGrid: {
    gap: 12,
  },
  largeLogCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    padding: 16,
    flexDirection: 'row',
    gap: 16,
  },
  logImageContainer: {
    width: 100,
    height: 100,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceContainer,
    position: 'relative',
  },
  logImage: {
    width: '100%',
    height: '100%',
    opacity: 0.45,
  },
  logImageOverlay: {
    position: 'absolute',
    inset: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(20, 33, 117, 0.08)',
  },
  largeLogContent: {
    flex: 1,
  },
  logCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 4,
  },
  logCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
    flex: 1,
    marginRight: 8,
  },
  logCardTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  logCardDescription: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 18,
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    gap: 6,
  },
  tagBadge: {
    paddingVertical: 2,
    paddingHorizontal: 8,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 4,
  },
  tagText: {
    fontSize: 9,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  standardLogItem: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  standardLogLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  standardLogInfo: {
    flex: 1,
  },
  standardLogTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  standardLogDesc: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  standardLogTime: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  heartbeatCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    padding: 16,
  },
  heartbeatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  heartbeatTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pulseIndicatorWrapper: {
    width: 12,
    height: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  pulseRing: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.success,
  },
  pulseCore: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.success,
  },
  heartbeatLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    opacity: 0.6,
    letterSpacing: 1.2,
  },
  heartbeatMetrics: {
    gap: 4,
  },
  heartbeatText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  boldText: {
    fontWeight: '700',
    color: COLORS.text,
  },
});
