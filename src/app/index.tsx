import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  Switch,
  Platform,
  Alert,
  AppState,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { useSyncContext } from '../context/SyncContext';

const SESSION_DURATION = 25 * 60; // 25 minutes

// useNativeDriver is not available on Web - constant at module level to avoid hook deps warnings
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Colors matching the original Material 3 palette
const COLORS = {
  primary: '#142175',
  primaryLight: '#2e3a8c',
  onPrimary: '#ffffff',
  background: '#fbf8ff',
  surface: '#ffffff',
  surfaceContainer: '#efedf4',
  surfaceContainerLow: '#f5f2fa',
  surfaceContainerHigh: '#e9e7ef',
  outline: '#767682',
  outlineVariant: '#c6c5d3',
  secondary: '#515f74',
  secondaryLight: '#d5e3fc',
  onSecondary: '#ffffff',
  text: '#1b1b21',
  textSecondary: '#454651',
  error: '#ba1a1a',
  success: '#10B981',
  warning: '#F59E0B',
};

export default function FocusScreen() {
  const {
    student,
    isOnline,
    syncStatus,
    startFocusSession,
    completeFocusSession,
    failFocusSession,
    setIsOnline,
    clearClientHistory,
  } = useSyncContext();

  // Timer state
  const [timerSeconds, setTimerSeconds] = useState(SESSION_DURATION);
  const [isRunning, setIsRunning] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);

  // Dev tools state
  const [showDevTools, setShowDevTools] = useState(false);
  const [forceSyncError, setForceSyncError] = useState(false);

  // Sparkles list for coins
  const [sparkles, setSparkles] = useState<{ id: number; x: number; y: number }[]>([]);

  // Animation values initialized with useState to avoid accessing refs during render
  const [floatAnim1] = useState(() => new Animated.Value(0));
  const [floatAnim2] = useState(() => new Animated.Value(0));
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(1));

  // Compute syncStatus dynamically during render to avoid synchronous state cascades
  const activeSyncStatus = forceSyncError ? 'error' : syncStatus;

  // Floating animations for stats cards
  useEffect(() => {
    const createFloatAnimation = (anim: Animated.Value, delay: number) => {
      return Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, {
            toValue: -5,
            duration: 2000,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(anim, {
            toValue: 0,
            duration: 2000,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
        ])
      );
    };

    const anim1 = createFloatAnimation(floatAnim1, 0);
    const anim2 = createFloatAnimation(floatAnim2, 500);

    anim1.start();
    anim2.start();

    return () => {
      anim1.stop();
      anim2.stop();
    };
  }, [floatAnim1, floatAnim2]);

  // Spinning animation for sync icon
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (activeSyncStatus === 'syncing') {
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
  }, [activeSyncStatus, spinAnim]);

  // Timer circle breathing pulse when running
  useEffect(() => {
    let animation: Animated.CompositeAnimation | null = null;
    if (isRunning) {
      animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 1500,
            useNativeDriver: USE_NATIVE_DRIVER,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1.0,
            duration: 1500,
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
  }, [isRunning, pulseAnim]);

  // Sparkles handler wrapped in useCallback for stability
  const triggerSparkles = useCallback(() => {
    const newSparkles = Array.from({ length: 5 }).map((_, i) => ({
      id: Date.now() + i,
      x: Math.random() * 80 - 40,
      y: Math.random() * 80 - 40,
    }));
    setSparkles(newSparkles);
    setTimeout(() => setSparkles([]), 1200);
  }, []);

  // Refs for background check
  const backgroundTimeRef = useRef<number | null>(null);
  const currentSessionIdRef = useRef<string | null>(null);
  const isRunningRef = useRef(isRunning);

  useEffect(() => {
    isRunningRef.current = isRunning;
  }, [isRunning]);

  useEffect(() => {
    currentSessionIdRef.current = currentSessionId;
  }, [currentSessionId]);

  // Complete handler wrapped in useCallback
  const handleSessionComplete = useCallback(async () => {
    if (currentSessionIdRef.current) {
      await completeFocusSession(currentSessionIdRef.current);
    }
    setCurrentSessionId(null);
    triggerSparkles();

    Alert.alert('Session Complete!', 'Focus session complete! Well done.', [
      { text: 'Awesome!' },
    ]);
  }, [completeFocusSession, triggerSparkles]);

  // AppState background/foreground change monitoring for 5-sec grace period
  useEffect(() => {
    const subscription = AppState.addEventListener('change', async (nextAppState) => {
      if (nextAppState === 'background' || nextAppState === 'inactive') {
        if (isRunningRef.current) {
          backgroundTimeRef.current = Date.now();
        }
      } else if (nextAppState === 'active') {
        if (isRunningRef.current && currentSessionIdRef.current && backgroundTimeRef.current !== null) {
          const elapsed = Date.now() - backgroundTimeRef.current;
          backgroundTimeRef.current = null; // Reset
          if (elapsed > 5000) {
            const sessionId = currentSessionIdRef.current;
            setIsRunning(false);
            setTimerSeconds(SESSION_DURATION);
            setCurrentSessionId(null);
            await failFocusSession(sessionId, 'app_switch');
            Alert.alert('Session Failed', 'You left the app for more than 5 seconds. Focus session failed.');
          } else {
            const elapsedSecs = Math.floor(elapsed / 1000);
            setTimerSeconds((prev) => {
              const nextSecs = prev - elapsedSecs;
              if (nextSecs <= 0) {
                setTimeout(() => {
                  setIsRunning(false);
                  handleSessionComplete();
                }, 0);
                return SESSION_DURATION;
              }
              return nextSecs;
            });
          }
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, [failFocusSession, handleSessionComplete]);

  // Timer Tick
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;
    if (isRunning) {
      interval = setInterval(() => {
        setTimerSeconds((prev) => {
          if (prev <= 1) {
            clearInterval(interval!);
            setTimeout(() => {
              setIsRunning(false);
              handleSessionComplete();
            }, 0);
            return SESSION_DURATION;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, handleSessionComplete]);

  const toggleTimer = async () => {
    if (!isRunning) {
      if (!currentSessionId) {
        const sessId = `sess-${Date.now()}`;
        setCurrentSessionId(sessId);
        setIsRunning(true);
        await startFocusSession(sessId, SESSION_DURATION / 60);
      } else {
        setIsRunning(true);
      }
    } else {
      setIsRunning(false);
    }
  };

  const handleGiveUp = async () => {
    if (currentSessionId) {
      await failFocusSession(currentSessionId, 'give_up');
    }
    setIsRunning(false);
    setTimerSeconds(SESSION_DURATION);
    setCurrentSessionId(null);
  };

  const handleClearLocalStorage = async () => {
    await clearClientHistory();
    setTimerSeconds(SESSION_DURATION);
    setIsRunning(false);
    setCurrentSessionId(null);
    Alert.alert('Reset Complete', 'Local storage and sync cache have been cleared.');
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // SVG dimensions for Progress Ring
  const size = 260;
  const radius = 105;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const progress = timerSeconds / SESSION_DURATION;
  const strokeDashoffset = circumference * (1 - progress);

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
          <View style={[styles.statusIndicator, { backgroundColor: isOnline ? COLORS.success : COLORS.outline }]} />
          <Text style={styles.statusText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Stats Section */}
        <View style={styles.statsRow}>
          {/* Streak Card */}
          <Animated.View
            style={[
              styles.card,
              { transform: [{ translateY: floatAnim1 }] },
            ]}
          >
            <Text style={styles.cardLabel}>FOCUS STREAK</Text>
            <View style={styles.cardValueRow}>
              {/* Flame Icon */}
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 0 1-2.827 0l-4.244-4.243a8 8 0 1 1 11.314 0z"
                  fill={COLORS.warning}
                />
                <Path
                  d="M15 11a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"
                  fill="#fff"
                />
              </Svg>
              <Text style={[styles.cardValue, { color: COLORS.warning }]}>
                {student.streak} Days
              </Text>
            </View>
          </Animated.View>

          {/* Coins Card */}
          <Animated.View
            style={[
              styles.card,
              { transform: [{ translateY: floatAnim2 }] },
            ]}
          >
            <Text style={styles.cardLabel}>COINS EARNED</Text>
            <View style={styles.cardValueRow}>
              {/* Coin Icon */}
              <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                <Circle cx={12} cy={12} r={10} fill={COLORS.primary} />
                <Text
                  x={12}
                  y={16}
                  fill="#ffffff"
                  fontSize={12}
                  fontWeight="bold"
                  textAnchor="middle"
                >
                  $
                </Text>
              </Svg>
              <Text style={[styles.cardValue, { color: COLORS.primary }]}>
                {student.coins.toLocaleString()}
              </Text>
            </View>

            {/* Sparkles Emitters */}
            {sparkles.map((sp) => (
              <Animated.View
                key={sp.id}
                style={[
                  styles.sparkle,
                  {
                    transform: [
                      { translateX: sp.x },
                      { translateY: sp.y },
                    ],
                  },
                ]}
              >
                <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.8-7.2L2 12l7.2-2.8z"
                    fill={COLORS.warning}
                  />
                </Svg>
              </Animated.View>
            ))}
          </Animated.View>
        </View>

        {/* Timer Section */}
        <View style={styles.timerWrapper}>
          {/* Breathing Pulse Effect behind circle */}
          <Animated.View
            style={[
              styles.pulseLayer,
              {
                transform: [{ scale: pulseAnim }],
                opacity: isRunning ? 0.15 : 0,
              },
            ]}
          />

          <View style={styles.timerCircle}>
            <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={styles.svgContainer}>
              {/* Progress track circle */}
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={COLORS.surfaceContainerHigh}
                strokeWidth={strokeWidth}
              />
              {/* Active progress circle */}
              <Circle
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="transparent"
                stroke={COLORS.primary}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </Svg>

            {/* Inner Content */}
            <View style={styles.timerInner}>
              <Text style={styles.timerLabel}>SESSION</Text>
              <Text style={styles.timerDisplay}>{formatTime(timerSeconds)}</Text>

              {/* Sync Status Display */}
              <View style={styles.syncRow}>
                {activeSyncStatus === 'syncing' && (
                  <>
                    <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
                      <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                        <Path
                          d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73"
                          stroke={COLORS.textSecondary}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </Animated.View>
                    <Text style={styles.syncText}>Syncing</Text>
                  </>
                )}
                {activeSyncStatus === 'synced' && (
                  <>
                    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M20 6L9 17l-5-5"
                        stroke={COLORS.success}
                        strokeWidth={3}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                    <Text style={[styles.syncText, { color: COLORS.success }]}>Synced</Text>
                  </>
                )}
                {activeSyncStatus === 'error' && (
                  <>
                    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                      <Circle cx={12} cy={12} r={10} fill={COLORS.error} />
                      <Path d="M12 8v5M12 16h.01" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
                    </Svg>
                    <Text style={[styles.syncText, { color: COLORS.error }]}>Sync Error</Text>
                  </>
                )}
                {activeSyncStatus === 'offline' && (
                  <>
                    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                      <Path
                        d="M1 1l22 22M16.72 11.06A10.94 10.94 0 0 1 19 12.5M5 12.5a10.94 10.94 0 0 1 5.83-2.84M8.53 16.03a6 6 0 0 1 7 0M10.88 18.88a2 2 0 0 1 2.24 0"
                        stroke={COLORS.outline}
                        strokeWidth={2}
                        strokeLinecap="round"
                      />
                    </Svg>
                    <Text style={[styles.syncText, { color: COLORS.outline }]}>Offline</Text>
                  </>
                )}
              </View>
            </View>
          </View>
        </View>

        {/* Controls Section */}
        <View style={styles.controls}>
          <TouchableOpacity
            style={[
              styles.primaryBtn,
              isRunning ? styles.btnActive : styles.btnInactive,
            ]}
            onPress={toggleTimer}
            activeOpacity={0.9}
          >
            {/* Play/Pause Icon */}
            {isRunning ? (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" fill={COLORS.onPrimary} />
              </Svg>
            ) : (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                <Path d="M8 5v14l11-7z" fill={COLORS.onPrimary} />
              </Svg>
            )}
            <Text style={styles.primaryBtnText}>
              {isRunning ? 'PAUSE FOCUS' : 'START FOCUS'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={handleGiveUp}
            activeOpacity={0.8}
          >
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path
                d="M18 6L6 18M6 6l12 12"
                stroke={COLORS.textSecondary}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <Text style={styles.secondaryBtnText}>GIVE UP</Text>
          </TouchableOpacity>
        </View>

        {/* Quote Section */}
        <View style={styles.quoteContainer}>
          <Text style={styles.quoteText}>
            {"\"The secret of getting ahead is getting started.\""}
          </Text>
        </View>

        {/* Inspector Button */}
        <View style={styles.devToggleWrapper}>
          <TouchableOpacity
            style={styles.devToggleBtn}
            onPress={() => setShowDevTools(true)}
            activeOpacity={0.8}
          >
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Path
                d="M8 9l-4 3 4 3m8-6l4 3-4 3m-2-9l-4 12"
                stroke={COLORS.primary}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <Text style={styles.devToggleText}>DEVELOPER TOOLS</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Dev Tools Drawer Modal */}
      <Modal
        visible={showDevTools}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowDevTools(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>DEV INSPECTOR</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowDevTools(false)}
              >
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M18 6L6 18M6 6l12 12"
                    stroke={COLORS.outline}
                    strokeWidth={2}
                    strokeLinecap="round"
                  />
                </Svg>
              </TouchableOpacity>
            </View>

            {/* Modal Controls */}
            <View style={styles.modalBody}>
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Force Sync Error</Text>
                <Switch
                  value={forceSyncError}
                  onValueChange={(val) => {
                    setForceSyncError(val);
                    if (val) setIsOnline(true);
                  }}
                  trackColor={{ false: COLORS.outlineVariant, true: COLORS.primary }}
                  thumbColor={Platform.OS === 'ios' ? '#fff' : COLORS.surface}
                />
              </View>

              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel}>Simulate Offline</Text>
                <Switch
                  value={!isOnline}
                  onValueChange={(val) => {
                    setIsOnline(!val);
                    if (val) setForceSyncError(false);
                  }}
                  trackColor={{ false: COLORS.outlineVariant, true: COLORS.primary }}
                  thumbColor={Platform.OS === 'ios' ? '#fff' : COLORS.surface}
                />
              </View>

              <TouchableOpacity
                style={styles.resetBtn}
                onPress={handleClearLocalStorage}
                activeOpacity={0.8}
              >
                <Text style={styles.resetBtnText}>CLEAR LOCAL STORAGE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    alignItems: 'center',
    paddingTop: 24,
    paddingBottom: 40,
    paddingHorizontal: 20,
  },
  statsRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 400,
    gap: 16,
    marginBottom: 32,
  },
  card: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.surfaceContainerHigh,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 4px 12px rgba(20, 33, 117, 0.03)',
      },
    }),
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    opacity: 0.6,
    letterSpacing: 1.2,
    marginBottom: 6,
    textAlign: 'center',
  },
  cardValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardValue: {
    fontSize: 18,
    fontWeight: '700',
  },
  sparkle: {
    position: 'absolute',
    top: '50%',
    left: '50%',
  },
  timerWrapper: {
    width: 280,
    height: 280,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    marginBottom: 32,
  },
  pulseLayer: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: COLORS.primary,
  },
  timerCircle: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
  },
  svgContainer: {
    transform: [{ rotate: '-90deg' }],
  },
  timerInner: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  timerLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.outline,
    letterSpacing: 2,
    opacity: 0.6,
    marginBottom: 4,
  },
  timerDisplay: {
    fontSize: 52,
    fontWeight: '300',
    color: COLORS.primary,
    letterSpacing: -1,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 8,
  },
  syncText: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textSecondary,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  controls: {
    width: '100%',
    maxWidth: 340,
    gap: 16,
    marginBottom: 32,
  },
  primaryBtn: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 10,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 6px 16px rgba(20, 33, 117, 0.12)',
      },
    }),
  },
  btnActive: {
    backgroundColor: COLORS.secondary,
  },
  btnInactive: {
    backgroundColor: COLORS.primary,
  },
  primaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onPrimary,
    letterSpacing: 1.5,
  },
  secondaryBtn: {
    height: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    letterSpacing: 1.5,
  },
  quoteContainer: {
    paddingHorizontal: 24,
    maxWidth: 280,
    marginBottom: 40,
  },
  quoteText: {
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    color: COLORS.secondary,
    lineHeight: 20,
    opacity: 0.6,
  },
  devToggleWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  devToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
    borderWidth: 1,
    borderColor: 'rgba(20, 33, 117, 0.1)',
  },
  devToggleText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1.5,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(27, 27, 33, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalContent: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 24,
    padding: 24,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.15,
        shadowRadius: 20,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0px 10px 30px rgba(0, 0, 0, 0.12)',
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.surfaceContainerHigh,
    paddingBottom: 12,
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1.5,
  },
  closeBtn: {
    padding: 4,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 20,
  },
  modalBody: {
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 12,
    backgroundColor: COLORS.surfaceContainerLow,
    borderRadius: 12,
  },
  toggleLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: COLORS.text,
  },
  resetBtn: {
    marginTop: 8,
    paddingVertical: 14,
    backgroundColor: 'rgba(20, 33, 117, 0.05)',
    borderRadius: 16,
    alignItems: 'center',
  },
  resetBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 1.5,
  },
});
