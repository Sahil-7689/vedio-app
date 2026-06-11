import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  Platform,
  LayoutAnimation,
  UIManager,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { useSyncContext, Subject, Chapter } from '../context/SyncContext';

// Enable LayoutAnimation for Android (if not using the New Architecture)
if (
  Platform.OS === 'android' &&
  UIManager.setLayoutAnimationEnabledExperimental &&
  !(global as any).nativeFabricUIManager
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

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

export default function SyllabusScreen() {
  const {
    subjects,
    toggleTask,
    addSubject,
    isOnline,
  } = useSyncContext();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'in_progress' | 'not_started'>('all');
  
  // Modal State
  const [showAddModal, setShowAddModal] = useState(false);
  const [newSubjName, setNewSubjName] = useState('');
  const [newSubjCode, setNewSubjCode] = useState('');
  const [newSubjTag, setNewSubjTag] = useState('');

  // Animation values initialized with useState
  const [spinAnim] = useState(() => new Animated.Value(0));
  const [pulseAnim] = useState(() => new Animated.Value(0));

  // Spin animation for syncing indicator
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1800,
        useNativeDriver: USE_NATIVE_DRIVER,
      })
    );
    animation.start();
    return () => animation.stop();
  }, [spinAnim]);

  // Pulse animation for syncing border
  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1200,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0,
          duration: 1200,
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ])
    );
    animation.start();
    return () => animation.stop();
  }, [pulseAnim]);

  // Syncing Border Color interpolation
  const pulseBorderColor = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(20, 33, 117, 0.1)', 'rgba(20, 33, 117, 0.45)'],
  });

  const getChapterCompletion = (chapter: Chapter) => {
    const activeTasks = chapter.tasks.filter(t => !t.deleted);
    if (activeTasks.length === 0) return 100;
    const doneCount = activeTasks.filter(t => t.status === 'DONE').length;
    return Math.round((doneCount / activeTasks.length) * 100);
  };

  const getCompletionPercentage = (subject: Subject) => {
    const activeChapters = subject.chapters.filter(c => !c.deleted);
    if (activeChapters.length === 0) return 0;
    const totalChaptersProgress = activeChapters.reduce((sum, chap) => {
      return sum + getChapterCompletion(chap);
    }, 0);
    return Math.round(totalChaptersProgress / activeChapters.length);
  };

  // Filter logic
  const filteredSubjects = subjects.filter((subj) => {
    if (subj.deleted) return false;
    const matchesSearch =
      subj.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      subj.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      subj.chapters.some((ch) => !ch.deleted && (
        ch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        ch.tasks.some(t => !t.deleted && t.name.toLowerCase().includes(searchQuery.toLowerCase()))
      ));

    if (!matchesSearch) return false;

    const completion = getCompletionPercentage(subj);
    if (filterType === 'in_progress') {
      return completion > 0 && completion < 100;
    }
    if (filterType === 'not_started') {
      return completion === 0;
    }
    return true;
  });

  // Add new Subject
  const handleAddSubject = async () => {
    if (!newSubjName.trim() || !newSubjCode.trim()) {
      return;
    }

    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    await addSubject(newSubjName, newSubjCode, newSubjTag || 'General Module');
    
    // Reset inputs & close modal
    setNewSubjName('');
    setNewSubjCode('');
    setNewSubjTag('');
    setShowAddModal(false);
  };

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
        {/* Header Section */}
        <View style={styles.welcomeSection}>
          <Text style={styles.welcomeTitle}>Syllabus Tracker</Text>
          <Text style={styles.welcomeSubtitle}>
            Manage your academic progress across all disciplines.
          </Text>
        </View>

        {/* Search Input */}
        <View style={styles.searchContainer}>
          <View style={styles.searchWrapper}>
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" style={styles.searchIcon}>
              <Path
                d="M21 21l-6-6m2-5a7 7 0 1 1-14 0 7 7 0 0 1 14 0z"
                stroke={COLORS.outline}
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <TextInput
              style={styles.searchInput}
              placeholder="Search subjects or chapters..."
              placeholderTextColor={COLORS.outline}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
          </View>
        </View>

        {/* Filter Pills */}
        <View style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterPill, filterType === 'all' && styles.filterPillActive]}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setFilterType('all');
            }}
          >
            <Text style={[styles.filterPillText, filterType === 'all' && styles.filterPillTextActive]}>
              All Items
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, filterType === 'in_progress' && styles.filterPillActive]}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setFilterType('in_progress');
            }}
          >
            <Text style={[styles.filterPillText, filterType === 'in_progress' && styles.filterPillTextActive]}>
              In Progress
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.filterPill, filterType === 'not_started' && styles.filterPillActive]}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setFilterType('not_started');
            }}
          >
            <Text style={[styles.filterPillText, filterType === 'not_started' && styles.filterPillTextActive]}>
              Not Started
            </Text>
          </TouchableOpacity>
        </View>

        {/* Subjects List */}
        <View style={styles.subjectsGrid}>
          {filteredSubjects.map((subject) => {
            const completion = getCompletionPercentage(subject);
            const isSyncingSubject = false;

            return (
              <View
                key={subject.id}
                style={[
                  styles.subjectCard,
                  isSyncingSubject && { borderColor: pulseBorderColor },
                ]}
              >
                {/* Subject Header */}
                <View style={styles.subjHeader}>
                  <View style={styles.subjTitleArea}>
                    <View style={styles.subjNameRow}>
                      <Text style={styles.subjName}>{subject.name}</Text>
                    </View>
                    <Text style={styles.subjCode}>
                      {subject.code} • {subject.tag}
                    </Text>
                  </View>

                  <View
                    style={[
                      styles.completionBadge,
                      completion === 100
                        ? { backgroundColor: COLORS.successBg }
                        : { backgroundColor: COLORS.secondaryContainer },
                    ]}
                  >
                    <Text
                      style={[
                        styles.completionBadgeText,
                        completion === 100
                          ? { color: COLORS.successText }
                          : { color: COLORS.onSecondaryContainer },
                      ]}
                    >
                      {completion}% Complete
                    </Text>
                  </View>
                </View>

                {/* Progress Bar */}
                <View style={styles.progressContainer}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${completion}%`,
                        backgroundColor: completion === 100 ? COLORS.success : COLORS.primary,
                      },
                    ]}
                  />
                </View>

                {/* Chapters/Tasks List */}
                <View style={[styles.chaptersList, isSyncingSubject && styles.opacityFaded]}>
                  {subject.chapters.filter((c) => !c.deleted).map((chapter) => (
                    <View key={chapter.id} style={{ marginBottom: 12 }}>
                      <View style={styles.chapterHeaderRow}>
                        <Text style={styles.chapterHeader}>{chapter.name}</Text>
                        <Text style={styles.chapterPercentText}>{getChapterCompletion(chapter)}%</Text>
                      </View>
                      {chapter.tasks.filter((t) => !t.deleted).map((task) => (
                        <TouchableOpacity
                          key={task.id}
                          style={styles.chapterItem}
                          onPress={() => toggleTask(subject.id, chapter.id, task.id)}
                          activeOpacity={0.7}
                        >
                          <View style={styles.chapterLeft}>
                            {/* Checkbox Icon */}
                            {task.status === 'DONE' ? (
                              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                                <Circle cx={12} cy={12} r={10} fill={COLORS.success} />
                                <Path
                                  d="M9 12l2 2 4-4"
                                  stroke="#ffffff"
                                  strokeWidth={2}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </Svg>
                            ) : task.status === 'IN_PROGRESS' ? (
                              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                                <Circle cx={12} cy={12} r={10} stroke={COLORS.primary} strokeWidth={2} />
                                <Circle cx={12} cy={12} r={4} fill={COLORS.primary} />
                              </Svg>
                            ) : (
                              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                                <Circle cx={12} cy={12} r={10} stroke={COLORS.outline} strokeWidth={2} />
                              </Svg>
                            )}
                            <View style={styles.chapterInfo}>
                              <Text
                                style={[
                                  styles.chapterName,
                                  task.status === 'DONE' && styles.chapterNameDone,
                                ]}
                              >
                                {task.name}
                              </Text>
                              <Text style={styles.chapterSubtitle}>{task.subtitle}</Text>
                            </View>
                          </View>
                          <Text
                            style={[
                              styles.chapterStatusText,
                              task.status === 'DONE'
                                ? { color: COLORS.success }
                                : task.status === 'IN_PROGRESS'
                                ? { color: COLORS.primary }
                                : { color: COLORS.outline },
                            ]}
                          >
                            {task.status === 'DONE'
                              ? 'Done'
                              : task.status === 'IN_PROGRESS'
                              ? 'In Progress'
                              : 'Not Started'}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  ))}
                </View>

                {/* 100% Completion Notification */}
                {completion === 100 && (
                  <View style={styles.completionAlert}>
                    <Text style={styles.completionAlertText}>
                      All chapters successfully completed and synced.
                    </Text>
                    <TouchableOpacity>
                      <Text style={styles.reviewLinkText}>REVIEW</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Promo Card */}
        <TouchableOpacity style={styles.promoWrapper} activeOpacity={0.95}>
          <LinearGradient
            colors={[COLORS.primary, COLORS.primaryContainer, '#1e293b']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.promoCard}
          >
            <Text style={styles.promoTitle}>Unlock Library Archive</Text>
            <Text style={styles.promoDescription}>
              Access 500+ past exam papers and community summaries for all subjects.
            </Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      {/* Floating Action Button */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => setShowAddModal(true)}
        activeOpacity={0.8}
      >
        <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
          <Path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z" fill={COLORS.onPrimary} />
        </Svg>
      </TouchableOpacity>

      {/* Add Subject Modal */}
      <Modal
        visible={showAddModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowAddModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>ADD NEW SUBJECT</Text>
              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setShowAddModal(false)}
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

            {/* Form Fields */}
            <View style={styles.modalBody}>
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Subject Name</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Organic Chemistry"
                  placeholderTextColor={COLORS.outline}
                  value={newSubjName}
                  onChangeText={setNewSubjName}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Course Code</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. CHEM 302"
                  placeholderTextColor={COLORS.outline}
                  value={newSubjCode}
                  onChangeText={setNewSubjCode}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Semester / Tag</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Spring Semester"
                  placeholderTextColor={COLORS.outline}
                  value={newSubjTag}
                  onChangeText={setNewSubjTag}
                />
              </View>

              <TouchableOpacity
                style={styles.submitBtn}
                onPress={handleAddSubject}
                activeOpacity={0.8}
              >
                <Text style={styles.submitBtnText}>ADD SUBJECT</Text>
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
  welcomeSection: {
    width: '100%',
    maxWidth: 600,
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  welcomeSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  searchContainer: {
    width: '100%',
    maxWidth: 600,
    marginBottom: 16,
  },
  searchWrapper: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 16,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.text,
    paddingVertical: 8,
  },
  filterRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 600,
    gap: 8,
    marginBottom: 24,
  },
  filterPill: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceContainerHigh,
  },
  filterPillActive: {
    backgroundColor: COLORS.primary,
  },
  filterPillText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  filterPillTextActive: {
    color: COLORS.onPrimary,
  },
  subjectsGrid: {
    width: '100%',
    maxWidth: 600,
    gap: 16,
  },
  subjectCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.outlineVariant,
    borderRadius: 24,
    padding: 16,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
      },
      android: {
        elevation: 3,
      },
      web: {
        boxShadow: '0px 4px 15px rgba(20, 33, 117, 0.04)',
      },
    }),
  },
  subjHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  subjTitleArea: {
    flex: 1,
    marginRight: 8,
  },
  subjNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  subjName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.primary,
  },
  subjCode: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  completionBadge: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
  },
  completionBadgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  progressContainer: {
    height: 6,
    backgroundColor: COLORS.surfaceContainer,
    borderRadius: 3,
    marginBottom: 16,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  chaptersList: {
    gap: 10,
  },
  opacityFaded: {
    opacity: 0.65,
  },
  chapterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  chapterLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  chapterInfo: {
    flex: 1,
  },
  chapterName: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
  chapterNameDone: {
    color: COLORS.textSecondary,
    textDecorationLine: 'line-through',
  },
  chapterSubtitle: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  chapterStatusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  completionAlert: {
    marginTop: 16,
    padding: 12,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  completionAlertText: {
    fontSize: 12,
    color: COLORS.successText,
    fontStyle: 'italic',
    flex: 1,
    marginRight: 8,
  },
  reviewLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.primary,
    textDecorationLine: 'underline',
  },
  promoWrapper: {
    width: '100%',
    maxWidth: 600,
    marginTop: 24,
  },
  promoCard: {
    borderRadius: 24,
    padding: 24,
    justifyContent: 'flex-end',
    height: 160,
    ...Platform.select({
      ios: {
        shadowColor: COLORS.primary,
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      },
      web: {
        boxShadow: '0px 6px 18px rgba(20, 33, 117, 0.15)',
      },
    }),
  },
  promoTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.onPrimary,
    marginBottom: 4,
  },
  promoDescription: {
    fontSize: 13,
    color: COLORS.secondaryLight,
    lineHeight: 18,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.25,
        shadowRadius: 8,
      },
      android: {
        elevation: 6,
      },
      web: {
        boxShadow: '0px 4px 15px rgba(0, 0, 0, 0.2)',
      },
    }),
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
  chapterHeader: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    opacity: 0.6,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  chapterHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    marginBottom: 4,
  },
  chapterPercentText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
    opacity: 0.8,
  },
});
