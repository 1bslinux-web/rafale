/**
 * @rafale/ui — React interface: theme tokens, components, sounds, translations and hooks.
 * Styles are imported separately: '@rafale/ui/themes.css' and '@rafale/ui/styles.css'.
 */

// Theme
export { THEME_IDS, THEME_LABELS, isThemeId, applyTheme, readToken } from './themes/tokens';
export type { ThemeId } from './themes/tokens';

// Settings
export {
  ARCADE_DIFFICULTY_IDS,
  ARCADE_GAME_MODE_IDS,
  DAILY_GOALS,
  EFFECTS_MODES,
  ERROR_MODES,
  FONT_SCALES,
  KEY_SOUND_PROFILES,
  METRONOME_WPMS,
  MODE_IDS,
  PRACTICE_LANGUAGE_IDS,
  SPEED_UNITS,
  STORAGE_KEY,
  defaultSettings,
  followKeyboardLanguage,
  guessLayoutId,
  loadSettings,
  normalizeSettings,
  saveSettings,
} from './settings';
export type {
  AppSettings,
  DailyGoalMin,
  EffectsMode,
  FontScale,
  KeySoundProfile,
  KeyboardSelection,
  MetronomeWpm,
  ModeId,
  ModePrefs,
  PracticeMode as SettingsPracticeMode,
  PracticeWordSet,
  SpeedUnit,
} from './settings';
export { useSettings } from './hooks/useSettings';

// Storage
export {
  appStorage,
  createMemoryStorage,
  flushAppStorage,
  openFileBackedStorage,
  setAppStorage,
} from './storage';
export type {
  FileBackedStorage,
  FileStoreIO,
  KeyValueStorage,
  StoreFile,
} from './storage';
export { StoreLockedError, StoreSetAsideError, reportStorageError, subscribeStorageError } from './storage/errors';
export type { StorageErrorListener } from './storage/errors';

// Translations
export {
  LOCALE_IDS,
  LOCALE_LABELS,
  colon,
  detectLocale,
  identityTranslator,
  isLocaleId,
  localeLabel,
  msg,
  translatorFor,
} from './i18n/i18n';
export type { LocaleId, Translator } from './i18n/i18n';

// Sound
export { createSynth } from './sound/synth';
export type { Synth, SynthOptions } from './sound/synth';
export { createTypingSfx, keyVariantOf } from './sound/typingSfx';
export type { KeyVariant, TypingSfx, TypingSfxKind, TypingSfxOptions } from './sound/typingSfx';

// Lessons
export { useLessonSession } from './hooks/useLessonSession';
export type { LessonSession, UseLessonSessionOptions } from './hooks/useLessonSession';
export {
  COURSE_TITLES,
  courseLabel,
  findCourse,
  findLesson,
  lessonLabel,
  nextLessonRef,
  resolveLessonRef,
} from './utils/lessons';
export type { LessonRef } from './utils/lessons';

// Utilities
export { keyInputFromEvent } from './utils/keys';
export {
  formatClock,
  formatDuration,
  formatLead,
  formatMs,
  formatPercent,
  formatSpeed,
  speedUnitLabel,
  speedValue,
} from './utils/format';
export { charLabel, comboText } from './utils/combo';
export { contrastRatio, meetsContrast, parseHexColor, relativeLuminance } from './utils/contrast';
export { fitKeyUnit, KEY_UNIT_MIN, KEY_UNIT_MAX } from './utils/fit';
export { useAutoPause } from './hooks/useAutoPause';
export type { UseAutoPauseOptions } from './hooks/useAutoPause';
export { useMetronome } from './hooks/useMetronome';
export { useCapsLock } from './hooks/useCapsLock';
export { CapsLockBadge } from './components/CapsLockBadge';
export type { CapsLockBadgeProps } from './components/CapsLockBadge';
export { useResultShortcuts } from './hooks/useResultShortcuts';
export type { ResultShortcutOptions } from './hooks/useResultShortcuts';
export { keyboardCode, keyboardShortLabel } from './utils/keyboardLabel';
export type { KeyboardLabelSource } from './utils/keyboardLabel';

// UI primitives
export { Dialog } from './components/ui/Dialog';
export type { DialogProps } from './components/ui/Dialog';
export { Icon } from './components/ui/Icon';
export type { IconName, IconProps } from './components/ui/Icon';
export { Button } from './components/ui/Button';
export type { ButtonProps, ButtonVariant } from './components/ui/Button';
export { Kbd } from './components/ui/Kbd';
export type { KbdProps } from './components/ui/Kbd';
export { Segmented } from './components/ui/Segmented';
export type { SegmentedOption, SegmentedProps } from './components/ui/Segmented';
export { StarRating } from './components/ui/StarRating';
export type { StarRatingProps } from './components/ui/StarRating';

// Keyboard engine
export {
  parseKeyboardLayouts,
  findLayout,
  languageOptions,
  layoutsForLanguage,
  KNOWN_LAYOUT_IDS,
  KNOWN_LAYOUT_LANGUAGES,
} from './keyboards/catalog';
export type { LanguageOption } from './keyboards/catalog';
export { buildGeometry, ENTER_OPTIONS, FORM_FACTOR_OPTIONS, PLATFORM_OPTIONS } from './keyboards/geometries';
export { DEFAULT_GEOMETRY } from './keyboards/types';
export type {
  EnterStyle,
  FormFactor,
  GeometryOptions,
  GeometryKey,
  PhysicalGeometry,
  PlatformStyle,
  ZoneId,
} from './keyboards/types';
export { detectLayoutFromMap, detectWebKeyboard, layoutIdForKlid, subscribeWebLayoutChange } from './keyboards/detect';
export type { DetectedKeyboard, LayoutMapLike as WebLayoutMapLike } from './keyboards/detect';
export { useKeyboardEngine } from './keyboards/useKeyboardEngine';
export type { KeyboardEngine, ComboSteps } from './keyboards/useKeyboardEngine';
export { useSmartTypingInput } from './keyboards/useSmartTypingInput';
export type { SmartTypingInput } from './keyboards/useSmartTypingInput';
export { comboHighlightKeys, tipsForKeys, zoneToTip } from './keyboards/highlight';
export { SmartKeyboard } from './components/SmartKeyboard';
export type { SmartKeyboardProps } from './components/SmartKeyboard';
export { KeyboardPicker } from './components/KeyboardPicker';
export type { KeyboardPickerProps } from './components/KeyboardPicker';
export { ComboHint } from './components/ComboHint';
export type { ComboHintProps } from './components/ComboHint';
export type { HandTip } from './components/HandGuide';

// Components
export { TypingArea } from './components/TypingArea';
export type { TypingAreaProps } from './components/TypingArea';
export { HandGuide } from './components/HandGuide';
export type { HandGuideProps } from './components/HandGuide';
export { HintBar } from './components/HintBar';
export type { HintBarProps } from './components/HintBar';
export { StatsBar } from './components/StatsBar';
export type { StatsBarProps } from './components/StatsBar';
export { ResultsPanel } from './components/ResultsPanel';
export { StumbleList, stumbleRows } from './components/StumbleList';
export type { StumbleListProps } from './components/StumbleList';
export type { ResultsPanelProps } from './components/ResultsPanel';
export { LessonPicker, starText } from './components/LessonPicker';
export { Rail, railTabId } from './components/Rail';
export type { RailItem, RailProps } from './components/Rail';
export type { LessonPickerProps } from './components/LessonPicker';
export { SettingsDrawer } from './components/SettingsDrawer';
export type { SettingsDrawerProps } from './components/SettingsDrawer';
export { UpdatePanel } from './components/UpdatePanel';
export type { UpdateInfo, UpdatePanelProps } from './components/UpdatePanel';
export { FirstRunCard } from './components/FirstRunCard';
export type { FirstRunCardProps } from './components/FirstRunCard';

// Flow mode
export {
  PracticeView,
  TestConfigBar,
  WordStream,
  LiveMeter,
  ConsistencyChart,
  PracticeResults,
  MiniKeyboardDock,
  usePracticeTest,
  EMPTY_PRACTICE_SOURCE,
} from './practice';
export type {
  PracticeViewProps,
  PracticeFinishInfo,
  TestConfigBarProps,
  PracticeConfigLanguage,
  WordStreamProps,
  LiveMeterProps,
  ConsistencyChartProps,
  PracticeResultsProps,
  MiniKeyboardDockProps,
  UsePracticeTestOptions,
  PracticeTestController,
  PracticeLanguageSource,
} from './practice';

// Arcade mode
export {
  ArcadeGame,
  ArcadeHint,
  ParticleField,
  createArcadeSfx,
  useArcadeLoop,
  renderArcadeScene,
  computeViewport,
  worldToScreen,
  createStarfield,
  ARCADE_PALETTE,
  readArcadePalette,
  arcadeBestId,
  loadArcadeBest,
  saveArcadeBest,
  clearArcadeBest,
  normalizeArcadeBest,
  getArcadeBest,
  recordArcadeScore,
  ARCADE_BEST_KEY,
} from './arcade';
export type {
  ArcadeGameProps,
  ArcadeHintProps,
  ArcadeParticle,
  ArcadeSfx,
  ArcadeSfxKind,
  Star,
  ViewportTransform,
  RenderOptions,
  ShockwaveFx,
  LaserFx,
  ArcadePalette,
  ArcadeBestTable,
} from './arcade';

// ---- Session history ----
export {
  HISTORY_BACKUP_KEY,
  HISTORY_KEY,
  createHistoryStore,
  historyStore,
  sessionId,
  useHistory,
} from './history/store';
export { isHistoryDocument, isHistoryExport, isRecordDocument, isTextsDocument } from './history/document';
export { StorageToasts, storageErrorText } from './components/StorageToasts';
export type { StorageToastsProps } from './components/StorageToasts';
export type { HistoryStore } from './history/store';
export {
  ZEN_TRACK,
  arcadeTrack,
  customLessonTrack,
  flowTrack,
  survivalTrack,
  trainingTrack,
} from './history/tracks';
export type { ArcadeTrackOptions, FlowTrackOptions } from './history/tracks';
export { recordSession } from './history/recorders';
export type { FinishedSession, RecordedSession } from './history/recorders';

// ---- New modes, progress and the copy desk ----
export { SurvivalView } from './survival/SurvivalView';
export type { SurvivalViewProps, SurvivalFinishInfo, SurvivalLanguage } from './survival/SurvivalView';
export { WarpField } from './survival/WarpField';
export { ZenView } from './zen/ZenView';
export type { ZenViewProps, ZenSummary } from './zen/ZenView';
export { ProgressView, heatStep } from './progress/ProgressView';
export type { ProgressViewProps, ProgressPeriod } from './progress/ProgressView';
export { SpeedChart } from './progress/SpeedChart';
export { CopyDesk } from './components/CopyDesk';
export type { CopyDeskProps, CopyDeskSource, CopyDeskTarget } from './components/CopyDesk';
export { canTypeOn, canTypeText, typeableCodeSnippets, typeableQuotes, typeableWords } from './keyboards/typeable';
export { CommandPalette } from './components/CommandPalette';
export type { CommandPaletteProps } from './components/CommandPalette';
export { filterCommands, foldSearch } from './utils/commands';
export type { CommandItem } from './utils/commands';
export { MAX_SAVED_TEXTS, TEXTS_KEY, createTextStore, normalizeTexts, textStore, titleFor, useSavedTexts } from './history/texts';
export type { SavedText, TextStore } from './history/texts';
export { createWordPicker } from './utils/words';
export { decodeTextBytes } from './utils/textDecode';
export { useReducedMotion } from './utils/useReducedMotion';
