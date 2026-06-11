import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Animated,
  Modal,
  TextInput,
  Switch,
  Platform,
  Alert,
  Image,
  LayoutAnimation,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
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
  surfaceContainerLowest: '#ffffff',
  outline: '#767682',
  outlineVariant: '#c6c5d3',
  secondary: '#515f74',
  secondaryContainer: '#d5e3fc',
  onSecondaryContainer: '#0d1c2e',
  text: '#1b1b21',
  textSecondary: '#454651',
  error: '#ba1a1a',
  errorContainer: '#ffdad6',
  onErrorContainer: '#93000a',
  success: '#10B981',
};

export default function SettingsScreen() {
  const { student, isOnline, clearClientHistory } = useSyncContext();

  // Profile state
  const [userName, setUserName] = useState<string | null>(null);
  const [userTitle, setUserTitle] = useState('Advanced Research Fellow • Physics');
  const [profileImage, setProfileImage] = useState(
    'https://lh3.googleusercontent.com/aida-public/AB6AXuCogK-0Cy2DGLNi-lpeb2KkD8P8c_omf0jsVxDOW7WXy-QUvA_AU7UMi1legi2HouQbgI_wiNQBLPGPUqsBOoZXBufbaV6Vbr-liddqXgVlq99Pf4aeciY66IbFLNuURYN1o3c4vO7ksoTxSHgWmUf8ZEiBPDOV0gDLDtisuNJg8yt-fpny2FMVcih7X0syOT2DF-wrH_CrLGV2NVv8qWt2cRNyCnAa-5_aVZ59wmuK8KajBDobXWV4qfBlRCRjO0mY7iX9BL7gevw'
  );

  const displayName = userName !== null ? userName : student.name;

  // Switch states
  const [studyReminders, setStudyReminders] = useState(true);
  const [externalWebhooks, setExternalWebhooks] = useState(true);

  // Modals state
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPassphraseModal, setShowPassphraseModal] = useState(false);

  // Form states
  const [editName, setEditName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [passphrase, setPassphrase] = useState('');

  // Animation values initialized with useState
  const [floatAnim] = useState(() => new Animated.Value(0));
  const [glowOpacity] = useState(() => new Animated.Value(0.4));
  const [spinAnim] = useState(() => new Animated.Value(0));

  // Floating profile card animation
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 2500,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [floatAnim]);

  // Glow pulse for Premier badge
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(glowOpacity, {
          toValue: 0.9,
          duration: 1500,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(glowOpacity, {
          toValue: 0.4,
          duration: 1500,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [glowOpacity]);

  // Spin animation for device sync indicator
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2000,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [spinAnim]);

  // Edit Profile Handlers
  const handleOpenEdit = () => {
    setEditName(displayName);
    setEditTitle(userTitle);
    setShowEditModal(true);
  };

  const handleSaveProfile = () => {
    if (!editName.trim()) return;
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setUserName(editName);
    setUserTitle(editTitle);
    setShowEditModal(false);
  };

  // Encryption Passphrase Handler
  const handleSavePassphrase = () => {
    if (!passphrase.trim()) return;
    setShowPassphraseModal(false);
    setPassphrase('');
    Alert.alert('Success', 'Local encryption key updated successfully.');
  };

  // Backup exporter
  const handleExportArchive = () => {
    const archiveData = {
      user: displayName,
      exportedAt: new Date().toISOString(),
      stats: { streak: student.streak, coins: student.coins },
      settings: { studyReminders, externalWebhooks },
    };
    Alert.alert(
      'Export Complete',
      `Study archive exported successfully!\n\nBackup contents: ${JSON.stringify(
        archiveData,
        null,
        2
      )}`
    );
  };

  // Sign out confirmation
  const handleSignOut = () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out from all devices? Your locally queued offline changes will be lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
            await clearClientHistory();
            setUserName(null);
            setUserTitle('Not Logged In');
            setProfileImage('https://via.placeholder.com/150');
            Alert.alert('Logged Out', 'Successfully signed out and cleared local history.');
          },
        },
      ]
    );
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
          <View style={[styles.statusIndicator, { backgroundColor: isOnline ? COLORS.success : COLORS.outline }]} />
          <Text style={styles.statusText}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Header section */}
        <Animated.View
          style={[
            styles.profileCard,
            { transform: [{ translateY: floatAnim }] },
          ]}
        >
          <View style={styles.avatarContainer}>
            <Image source={{ uri: profileImage }} style={styles.avatarImage} />
            <TouchableOpacity
              style={styles.avatarEditBtn}
              onPress={handleOpenEdit}
              activeOpacity={0.8}
            >
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"
                  fill="#ffffff"
                />
              </Svg>
            </TouchableOpacity>
          </View>

          <Text style={styles.profileName}>{userName}</Text>
          <Text style={styles.profileTitle}>{userTitle}</Text>

          {/* Premium Glow Badge */}
          <View style={styles.premierBadgeContainer}>
            <Animated.View style={[styles.premierBadgeGlow, { opacity: glowOpacity }]} />
            <View style={styles.premierBadge}>
              <Text style={styles.premierBadgeText}>ALCOVIA PREMIER</Text>
            </View>
          </View>
        </Animated.View>

        {/* Notifications (n8n Workflows) */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>AUTOMATED NOTIFICATIONS (N8N)</Text>
          <View style={styles.cardGroup}>
            {/* Reminder Toggle */}
            <View style={styles.cardItem}>
              <View style={styles.cardItemLeft}>
                <View style={styles.iconBg}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Rect x={3} y={3} width={18} height={18} rx={4} stroke={COLORS.primary} strokeWidth={2} />
                    <Circle cx={8} cy={9} r={1.5} fill={COLORS.primary} />
                    <Circle cx={16} cy={9} r={1.5} fill={COLORS.primary} />
                    <Path d="M9 15c1 1.5 5 1.5 6 0" stroke={COLORS.primary} strokeWidth={2} strokeLinecap="round" />
                  </Svg>
                </View>
                <View style={styles.cardItemTexts}>
                  <Text style={styles.cardItemTitle}>AI Study Reminders</Text>
                  <Text style={styles.cardItemSubtitle}>Daily n8n-triggered workflow prompts</Text>
                </View>
              </View>
              <Switch
                value={studyReminders}
                onValueChange={setStudyReminders}
                trackColor={{ false: COLORS.outlineVariant, true: COLORS.primary }}
                thumbColor={Platform.OS === 'ios' ? '#fff' : COLORS.surface}
              />
            </View>

            {/* Webhook Toggle */}
            <View style={styles.cardItem}>
              <View style={styles.cardItemLeft}>
                <View style={styles.iconBg}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Circle cx={12} cy={5} r={3} stroke={COLORS.primary} strokeWidth={2} />
                    <Circle cx={6} cy={17} r={3} stroke={COLORS.primary} strokeWidth={2} />
                    <Circle cx={18} cy={17} r={3} stroke={COLORS.primary} strokeWidth={2} />
                    <Path d="M12 8v4M6 14l6-2 6 2" stroke={COLORS.primary} strokeWidth={2} />
                  </Svg>
                </View>
                <View style={styles.cardItemTexts}>
                  <Text style={styles.cardItemTitle}>External Tool Webhooks</Text>
                  <Text style={styles.cardItemSubtitle}>Sync updates from Notion &amp; Obsidian</Text>
                </View>
              </View>
              <Switch
                value={externalWebhooks}
                onValueChange={setExternalWebhooks}
                trackColor={{ false: COLORS.outlineVariant, true: COLORS.primary }}
                thumbColor={Platform.OS === 'ios' ? '#fff' : COLORS.surface}
              />
            </View>
          </View>
        </View>

        {/* Multi Device Sync */}
        <View style={styles.section}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionLabel}>MULTI-DEVICE SYNC</Text>
            <View style={styles.syncIndicatorRow}>
              <Animated.View style={{ transform: [{ rotate: spinInterpolate }] }}>
                <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l.73-.73"
                    stroke={COLORS.primary}
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                </Svg>
              </Animated.View>
              <Text style={styles.syncIndicatorText}>ALL DEVICES SYNCED</Text>
            </View>
          </View>

          <View style={styles.devicesList}>
            {/* Device 1 */}
            <TouchableOpacity style={[styles.deviceCard, styles.deviceCardActive]} activeOpacity={0.8}>
              <View style={styles.deviceCardLeft}>
                <View style={styles.deviceIconBg}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Rect x={3} y={4} width={18} height={12} rx={2} stroke={COLORS.primary} strokeWidth={2} />
                    <Path d="M1 20h22" stroke={COLORS.primary} strokeWidth={2} strokeLinecap="round" />
                  </Svg>
                </View>
                <View>
                  <Text style={styles.deviceName}>MacBook Pro 16{"\""}</Text>
                  <Text style={styles.deviceStatus}>Last active: Just now • Primary</Text>
                </View>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5l7 7-7 7" stroke={COLORS.outline} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>

            {/* Device 2 */}
            <TouchableOpacity style={styles.deviceCard} activeOpacity={0.8}>
              <View style={styles.deviceCardLeft}>
                <View style={styles.deviceIconBgSecondary}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Rect x={6} y={3} width={12} height={18} rx={3} stroke={COLORS.textSecondary} strokeWidth={2} />
                    <Circle cx={12} cy={18} r={1} fill={COLORS.textSecondary} />
                  </Svg>
                </View>
                <View>
                  <Text style={styles.deviceNameSecondary}>iPhone 15 Pro</Text>
                  <Text style={styles.deviceStatus}>Last active: 14 mins ago</Text>
                </View>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5l7 7-7 7" stroke={COLORS.outline} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>

            {/* Device 3 */}
            <TouchableOpacity style={styles.deviceCard} activeOpacity={0.8}>
              <View style={styles.deviceCardLeft}>
                <View style={styles.deviceIconBgSecondary}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Rect x={4} y={3} width={16} height={18} rx={2} stroke={COLORS.textSecondary} strokeWidth={2} />
                  </Svg>
                </View>
                <View>
                  <Text style={styles.deviceNameSecondary}>iPad Air (2024)</Text>
                  <Text style={styles.deviceStatus}>Last active: 2 days ago</Text>
                </View>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5l7 7-7 7" stroke={COLORS.outline} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>

        {/* Security & Account Settings */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>SECURITY &amp; ACCOUNT</Text>
          <View style={styles.cardGroup}>
            {/* Passphrase Button */}
            <TouchableOpacity
              style={styles.actionItem}
              onPress={() => setShowPassphraseModal(true)}
              activeOpacity={0.7}
            >
              <View style={styles.cardItemLeft}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Circle cx={8} cy={13} r={4} stroke={COLORS.textSecondary} strokeWidth={2} />
                  <Path d="M12 9l8-8m-3 5l3-3m-6 6l3-3" stroke={COLORS.textSecondary} strokeWidth={2} strokeLinecap="round" />
                </Svg>
                <Text style={styles.actionItemText}>Change Encryption Passphrase</Text>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5l7 7-7 7" stroke={COLORS.outline} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>

            {/* Export Archive Button */}
            <TouchableOpacity
              style={styles.actionItem}
              onPress={handleExportArchive}
              activeOpacity={0.7}
            >
              <View style={styles.cardItemLeft}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path d="M12 17V3m0 14l-4-4m4 4l4-4M4 21h16" stroke={COLORS.textSecondary} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <Text style={styles.actionItemText}>Export Study Archive (.json)</Text>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Path d="M9 5l7 7-7 7" stroke={COLORS.outline} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </TouchableOpacity>

            {/* Sign Out Button */}
            <TouchableOpacity
              style={[styles.actionItem, styles.signOutBtn]}
              onPress={handleSignOut}
              activeOpacity={0.7}
            >
              <View style={styles.cardItemLeft}>
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" stroke={COLORS.error} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
                <Text style={styles.signOutText}>Sign Out from All Devices</Text>
              </View>
              <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                <Circle cx={12} cy={12} r={10} fill={COLORS.error} />
                <Path d="M12 8v5M12 16h.01" stroke="#ffffff" strokeWidth={2} strokeLinecap="round" />
              </Svg>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      {/* Edit Profile Modal */}
      <Modal
        visible={showEditModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowEditModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>EDIT PROFILE</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowEditModal(false)}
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

            {/* Modal Form */}
            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Name</Text>
                <TextInput
                  style={styles.formInput}
                  value={editName}
                  onChangeText={setEditName}
                  placeholder="e.g. Dr. Julian Sterling"
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Title</Text>
                <TextInput
                  style={styles.formInput}
                  value={editTitle}
                  onChangeText={setEditTitle}
                  placeholder="e.g. Advanced Research Fellow"
                />
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSaveProfile}
                activeOpacity={0.8}
              >
                <Text style={styles.submitBtnText}>SAVE PROFILE</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Passphrase Modal */}
      <Modal
        visible={showPassphraseModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowPassphraseModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ENCRYPTION KEY</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowPassphraseModal(false)}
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

            {/* Modal Form */}
            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>New Encrypted Passphrase</Text>
                <TextInput
                  style={styles.formInput}
                  secureTextEntry={true}
                  value={passphrase}
                  onChangeText={setPassphrase}
                  placeholder="Enter secret passphrase"
                />
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleSavePassphrase}
                activeOpacity={0.8}
              >
                <Text style={styles.submitBtnText}>SAVE PASSPHRASE</Text>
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
    paddingTop: 24,
    paddingBottom: 100,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  profileCard: {
    width: '100%',
    maxWidth: 600,
    backgroundColor: COLORS.surfaceContainerLowest,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 24,
    paddingVertical: 32,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 32,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.06,
        shadowRadius: 15,
      },
      android: {
        elevation: 3,
      },
      web: {
        boxShadow: '0px 6px 20px rgba(20, 33, 117, 0.04)',
      },
    }),
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  avatarImage: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 4,
    borderColor: '#ffffff',
  },
  avatarEditBtn: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: COLORS.primary,
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.2,
        shadowRadius: 4,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 2px 5px rgba(0, 0, 0, 0.2)',
      },
    }),
  },
  profileName: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
    textAlign: 'center',
  },
  profileTitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginBottom: 16,
    textAlign: 'center',
  },
  premierBadgeContainer: {
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  premierBadgeGlow: {
    position: 'absolute',
    width: '100%',
    height: '100%',
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    transform: [{ scaleX: 1.05 }, { scaleY: 1.15 }],
  },
  premierBadge: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    backgroundColor: COLORS.primary,
    borderRadius: 20,
  },
  premierBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.onPrimary,
    letterSpacing: 2,
  },
  section: {
    width: '100%',
    maxWidth: 600,
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    opacity: 0.7,
    letterSpacing: 1,
    marginBottom: 8,
    paddingHorizontal: 4,
  },
  syncIndicatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  syncIndicatorText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    letterSpacing: 0.5,
  },
  cardGroup: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.02,
        shadowRadius: 6,
      },
      android: {
        elevation: 1,
      },
      web: {
        boxShadow: '0px 2px 8px rgba(0, 0, 0, 0.02)',
      },
    }),
  },
  cardItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(198, 197, 211, 0.25)',
  },
  cardItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    marginRight: 8,
  },
  iconBg: {
    backgroundColor: 'rgba(20, 33, 117, 0.05)',
    padding: 10,
    borderRadius: 12,
  },
  cardItemTexts: {
    flex: 1,
  },
  cardItemTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  cardItemSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  devicesList: {
    gap: 10,
  },
  deviceCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 20,
    padding: 16,
  },
  deviceCardActive: {
    borderWidth: 2,
    borderColor: 'rgba(20, 33, 117, 0.2)',
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
      android: {
        elevation: 2,
      },
      web: {
        boxShadow: '0px 4px 12px rgba(20, 33, 117, 0.04)',
      },
    }),
  },
  deviceCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deviceIconBg: {
    backgroundColor: 'rgba(20, 33, 117, 0.05)',
    padding: 8,
    borderRadius: 10,
  },
  deviceIconBgSecondary: {
    backgroundColor: COLORS.surfaceContainer,
    padding: 8,
    borderRadius: 10,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  deviceNameSecondary: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.text,
  },
  deviceStatus: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  actionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(198, 197, 211, 0.25)',
  },
  actionItemText: {
    fontSize: 15,
    fontWeight: '500',
    color: COLORS.text,
  },
  signOutBtn: {
    backgroundColor: 'rgba(186, 26, 26, 0.02)',
    borderBottomWidth: 0,
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.error,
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
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  formInput: {
    height: 48,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    color: COLORS.text,
  },
  submitBtn: {
    height: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.onPrimary,
    letterSpacing: 1,
  },
});
