import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Download,
  Film,
  MessageSquare,
  Minimize2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  Sparkles,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BranchingInputSection,
  BranchingStyleControls,
} from './components/BranchingControls';
import { ExportProgressModal } from './components/ExportProgressModal';
import { FlyerCreatureSelector } from './components/FlyerCreatureSelector';
import {
  GalleryGlobalTimingControls,
  GalleryItemsEditor,
} from './components/GalleryItemsEditor';
import {
  HistoryInputSection,
  HistoryStyleControls,
  HistoryTimingControls,
} from './components/HistoryControls';
import {
  LowerThirdInputSection,
  LowerThirdLayoutControls,
  LowerThirdTimingControls,
} from './components/LowerThirdControls';
import { PhotoCropControl } from './components/PhotoCropControl';
import { PresetsModal } from './components/PresetsModal';
import { QuizInputSection, QuizTimingControls } from './components/QuizControls';
import {
  StatsInputSection,
  StatsStyleControls,
  StatsTimingControls,
} from './components/StatsControls';
import { StyleThumbnailCard } from './components/StyleThumbnailCard';
import {
  VideoLayoutAndStyleControls,
  VideoTimingSummaryControls,
  VideoUploadAndClipControls,
} from './components/VideoStudioControls';
import {
  ARABIC_FONTS_LIST,
  AUTHOR_ARABIC_FONTS_LIST,
  BRANCH_STYLES_LIST,
  CHAT_STYLES_LIST,
  computeDrawableGreenRatio,
  computeGallerySchedule,
  DEFAULT_BRANCH_CAMERA,
  DEFAULT_BRANCH_CAMERA_ZOOM,
  DEFAULT_CALM_FLYER_SPEED,
  DEFAULT_FLYER_FLIGHT_SPEED,
  DEFAULT_GALLERY_CIRCLE_DIRECTION,
  DEFAULT_GALLERY_CIRCLE_DOUBLE_ORBIT,
  DEFAULT_GALLERY_CIRCLE_FOCUS_POSITION,
  DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
  DEFAULT_GALLERY_CIRCLE_MOTION_MODE,
  DEFAULT_GALLERY_CIRCLE_RING_THICKNESS,
  DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
  DEFAULT_GALLERY_CIRCLE_SPEED,
  DEFAULT_GALLERY_END_HOLD,
  DEFAULT_GALLERY_FLOAT_INTENSITY,
  DEFAULT_GALLERY_INTERVAL,
  DEFAULT_GALLERY_ITEMS,
  DEFAULT_GALLERY_STYLE_ID,
  DEFAULT_POINTS_CAMERA,
  DEFAULT_POINTS_CAMERA_ZOOM,
  ENGLISH_FONTS_LIST,
  FLYER_DEFAULT_TINTS,
  GALLERY_STYLES_LIST,
  getEffectiveGalleryItems,
  getSoundEvents,
  getStyleMetadata,
  hasStatsGreenColorClash,
  HISTORY_STYLES_LIST,
  IMAGE_STYLES_LIST,
  isCalmFlyerStyle,
  isFlyerStyleId,
  isGalleryActive,
  isGalleryStyleId,
  isPointsStaticRevealActive,
  isPointsStaticRevealSupportedStyle,
  LOWERTHIRD_STYLES_LIST,
  MAX_GALLERY_ITEMS,
  MAX_GALLERY_VIDEOS,
  PHRASE_STYLES_LIST,
  POINTS_STYLES_LIST,
  QUIZ_STYLES_LIST,
  QUOTE_STYLES_LIST,
  renderQuoteFrame,
  resolveActiveStyleId,
  resolveBranchCameraMode,
  resolveBranchCameraZoom,
  resolveBranchMetroPalette,
  resolveBranchMetroTrainPulse,
  resolveBranchStyleId,
  resolveBranchTreeTheme,
  resolveCalmFlyerSpeed,
  resolveFlyerCreature,
  resolveFlyerFlightSpeed,
  resolveFlyerTheme,
  resolveCircleDirection,
  resolveCircleFocusPosition,
  resolveCircleMotionMode,
  resolveCircleRingThickness,
  resolveCircleSpeed,
  resolveGalleryStyleId,
  resolveHistoryStyleId,
  resolveLowerThirdStyleId,
  resolvePointsCameraMode,
  resolvePointsCameraZoom,
  resolvePointsFlyerLayout,
  resolvePointsRankingTheme,
  resolveQuizStyleId,
  resolveStatsStyleId,
  resolveTimelineTheme,
  STATS_STYLES_LIST,
  VIDEO_STYLES_LIST,
} from './styles';
import {
  resolveHistoryCameraMode,
  resolveHistoryCameraZoom,
} from './styles/historyCore';
import {
  getPtsTimelineInteractiveTargets,
  TIMELINE_THEME_OPTIONS,
  TIMELINE_THEME_PALETTES,
} from './styles/points4Timeline';
import {
  AnnotationType,
  ArabicFontFamily,
  BackgroundMode,
  BranchStyleId,
  CalligraphyTheme,
  CalmStyleTheme,
  ChatAiReplyStyle,
  ChatMessage,
  ChatRole,
  ChatStyleId,
  ChatTheme,
  ChatTimingConfig,
  EnglishFontFamily,
  ExportFps,
  ExportQuality,
  ExportResolution,
  ExportSettings,
  FlyerCreatureId,
  FlyerCricketPresetId,
  GalleryItemConfig,
  GalleryRuntimeMediaEntry,
  GalleryStyleId,
  GeometricShape,
  HistoryStyleId,
  ImageFitMode,
  ImageStyleId,
  LowerThirdStyleId,
  MinimalTheme,
  PhrasePosition,
  PhraseStyleId,
  PixelDensity,
  PointsCameraMode,
  PointsFlyerLayout,
  PointsItem,
  PointsMarkerType,
  PointsRankingTheme,
  PointsStyleId,
  PointsTimingConfig,
  QuizStyleId,
  QuotationMarkStyle,
  QuoteContent,
  QuoteStyleId,
  SoundCategoryId,
  SoundIntensity,
  SoundSettings,
  SoundVariant,
  SplitScreenSide,
  SpotlightShape,
  StatsStyleId,
  StudioFontFamily,
  StudioMode,
  StudioPreset,
  StyleCustomization,
  StyleId,
  TextDirection,
  TimelineConfig,
  TimelineOrientation,
  TimelinePathShape,
  TimelineStyleTheme,
  TimelineVerticalSide,
  VideoLayoutBox,
  VideoSourceMetadata,
  VideoStyleId,
} from './types';
import {
  getDefaultInsertImageCanvas,
  getImageGreenPixelRatio,
} from './utils/assetCache';
import {
  checkWebCodecsMp4Support,
  ExportProgressState,
  exportMp4Video,
  exportStillPng,
  exportWebMFallback,
} from './utils/exporter';
import {
  clamp,
  clampLowerThirdBox,
  clampVideoBoxToSafeMargin,
  countChatTotalWords,
  countPointsStats,
  countWords,
  computeBranchSchedule,
  computeSplitScreenGeometry,
  computeVideoSourceTime,
  computeVideoTimeline,
  DEFAULT_BRANCH_DATA,
  DEFAULT_BRANCH_TIMING,
  DEFAULT_CHAT_MESSAGES,
  DEFAULT_CHAT_TIMING,
  DEFAULT_HISTORY_ERAS,
  DEFAULT_HISTORY_EVENTS,
  DEFAULT_HISTORY_TIMING,
  DEFAULT_HISTORY_TITLE,
  DEFAULT_IMAGE_CAPTION,
  DEFAULT_IMAGE_SOURCE_LINE,
  DEFAULT_IMAGE_TIMELINE,
  DEFAULT_LT_BOX_16_9,
  DEFAULT_LT_BOX_9_16,
  DEFAULT_LT_CHAPTER,
  DEFAULT_LT_MAIN_TEXT,
  DEFAULT_LT_SECONDARY_TEXT,
  DEFAULT_LT_TAG_TEXT,
  DEFAULT_LT_TIMING,
  DEFAULT_POINTS_ITEMS,
  DEFAULT_POINTS_TIMING,
  DEFAULT_POINTS_TITLE,
  DEFAULT_QUIZ_CORRECT_COLOR,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_TIMING,
  DEFAULT_QUIZ_WRONG_COLOR,
  DEFAULT_SPLIT_SCREEN_SIZE_PCT,
  DEFAULT_SPOTLIGHT_REGION,
  DEFAULT_STATS_FORMAT,
  DEFAULT_STATS_ROWS,
  DEFAULT_STATS_SOURCE,
  DEFAULT_STATS_TIMING,
  DEFAULT_STATS_TITLE,
  DEFAULT_VIDEO_BOX,
  DEFAULT_VIDEO_CAPTION,
  DEFAULT_VIDEO_DURATION,
  DEFAULT_VIDEO_SOURCE_LINE,
  DEFAULT_VIDEO_TIMELINE,
  detectTextDirection,
  getDefaultVideoBoxForPosition,
  getEffectiveTimeline,
  getLowerThirdBoxForAnchor,
  getRenderSize,
  getTypingConfigForCustomization,
  hasHistoryGreenColorClash,
  hasLowerThirdGreenColorClash,
  hasQuizGreenColorClash,
  isGreenishColor,
  isSplitScreenActive,
  isSplitScreenSupportedMode,
  MAX_POINTS_ITEMS,
  parseQuickPasteChatMessages,
  parseQuickPastePointsItems,
  resizeLowerThirdBoxFromCorner,
  resizeVideoBoxFromCorner,
  resolveBackgroundMode,
  resolveSplitScreenSide,
  resolveSplitScreenSizePct,
  resolveTextDirection,
  sanitizeHistoryEras,
  sanitizeHistoryEvents,
  sanitizeQuizQuestions,
  snapLowerThirdBoxToGuides,
  snapVideoBoxToGuides,
  SPLIT_SCREEN_MAX_PCT,
  SPLIT_SCREEN_MIN_PCT,
  VideoCornerHandle,
} from './utils/math';
import {
  buildFlyerCricketGraph,
  buildSoundGraph,
  DEFAULT_FLYER_CRICKET_PRESET,
  DEFAULT_FLYER_CRICKET_VOLUME,
  hasFlyerCricketAudio,
  resolveFlyerCricketPreset,
  resolveFlyerCricketVolume,
} from './utils/sfx';
import {
  DEFAULT_SOUND_SETTINGS,
  getSoundEventCategory,
  getSoundEventLabelAr,
  getStyleSfxProfile,
  sanitizeSoundSettings,
  SOUND_CATEGORY_LIST,
  SOUND_CATEGORY_META,
} from './utils/soundProfiles';
import {
  clearLayoutCache,
  ensureArabicFontsLoaded,
  ensureStudioFontsLoaded,
  parseKeywordMarkup,
} from './utils/textLayout';
import {
  getDefaultVideoFrameAt,
  getDefaultVideoPosterCanvas,
  loadVideoAsset,
  VideoPreviewController,
} from './utils/videoSource';
import { deriveHarmonizedKeywordColor } from './utils/themeHarmony';


const CURATED_ACCENT_COLORS = [
  '#6FA8FF', // Midnight Ice Blue
  '#8B4513', // Manuscript Sepia Bronze
  '#FF4D2E', // Modern Minimal Vermilion
  '#38BDF8', // Glass Sky Cyan
  '#F59E0B', // Documentary / Trailer Amber
  '#FFD400', // Punch / Annotate Yellow
  '#00E5FF', // Neon Cyan
  '#FF2E93', // Neon Magenta
];

const CURATED_KEYWORD_COLORS = [
  '#FFD400', // Vibrant Highlighter Yellow
  '#FF3B5C', // Punch Crimson
  '#B3261E', // Calligraphy Vermilion
  '#FFB65C', // Cinematic Amber
  '#FF2E93', // Neon Pink
  '#00E5FF', // Electric Cyan
  '#FF4D6D', // Arrow Coral
  '#FDE047', // Warm Gold
];

const PHRASE_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'center', labelAr: 'وسط', descAr: 'صندوق مركزي (70% × 40%)' },
  { id: 'top', labelAr: 'أعلى', descAr: 'شريط علوي عريض (28%)' },
  { id: 'bottom', labelAr: 'أسفل', descAr: 'شريط سفلي عريض (28%)' },
  { id: 'right', labelAr: 'يمين', descAr: 'عمود أيمن (44%)' },
  { id: 'left', labelAr: 'يسار', descAr: 'عمود أيسر (44%)' },
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'ملء المساحة الآمنة بالكامل' },
];

const CHAT_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'center', labelAr: 'وسط', descAr: 'نافذة وسطى (~62% × 84%)' },
  { id: 'right', labelAr: 'يمين', descAr: 'عمود أيمن (~44% × 84%)' },
  { id: 'left', labelAr: 'يسار', descAr: 'عمود أيسر (~44% × 84%)' },
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'ملء المساحة الآمنة (هامش 6%)' },
];

const POINTS_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'center', labelAr: 'وسط', descAr: 'منطقة وسطى (~70% × 80%)' },
  { id: 'right', labelAr: 'يمين', descAr: 'عمود أيمن (~44% × 84%)' },
  { id: 'left', labelAr: 'يسار', descAr: 'عمود أيسر (~44% × 84%)' },
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'ملء المساحة الآمنة (هامش 6%)' },
];

const IMAGE_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'center', labelAr: 'وسط', descAr: 'منطقة وسطى (~64% × 76%)' },
  { id: 'right', labelAr: 'يمين', descAr: 'عمود أيمن (~44% × 80%)' },
  { id: 'left', labelAr: 'يسار', descAr: 'عمود أيسر (~44% × 80%)' },
  { id: 'top-right', labelAr: 'أعلى يمين', descAr: 'زاوية علوية يمنى (~34% × 40%)' },
  { id: 'top-left', labelAr: 'أعلى يسار', descAr: 'زاوية علوية يسرى (~34% × 40%)' },
  { id: 'bottom-right', labelAr: 'أسفل يمين', descAr: 'زاوية سفلية يمنى (~34% × 40%)' },
  { id: 'bottom-left', labelAr: 'أسفل يسار', descAr: 'زاوية سفلية يسرى (~34% × 40%)' },
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'ملء المساحة الآمنة (هامش 6%)' },
];

const STATS_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'center', labelAr: 'وسط', descAr: 'منطقة وسطى (80% × 80%)' },
  { id: 'top', labelAr: 'أعلى', descAr: 'شريط علوي (30%)' },
  { id: 'bottom', labelAr: 'أسفل', descAr: 'شريط سفلي (30%)' },
  { id: 'right', labelAr: 'يمين', descAr: 'عمود أيمن (44% × 84%)' },
  { id: 'left', labelAr: 'يسار', descAr: 'عمود أيسر (44% × 84%)' },
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'ملء المساحة الآمنة (هامش 6%)' },
];

const QUIZ_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'تصميم كامل يملأ المساحة الآمنة (6%)' },
  { id: 'center', labelAr: 'وسط (مدمج)', descAr: 'إطار مدمج في المنتصف' },
  { id: 'right', labelAr: 'يمين (مدمج)', descAr: 'عمود مدمج يميناً (~44%)' },
  { id: 'left', labelAr: 'يسار (مدمج)', descAr: 'عمود مدمج يساراً (~44%)' },
  { id: 'bottom', labelAr: 'أسفل (مدمج)', descAr: 'شريط مدمج أسفل الشاشة (~38%)' },
];

const HISTORY_POSITIONS: { id: PhrasePosition; labelAr: string; descAr: string }[] = [
  { id: 'fullscreen', labelAr: 'شاشة كاملة', descAr: 'تصميم كامل يملأ المساحة الآمنة (6%)' },
  { id: 'center', labelAr: 'وسط (مدمج)', descAr: 'منطقة وسطى مدمجة' },
  { id: 'top', labelAr: 'شريط علوي', descAr: 'شريط علوي عريض (~37%)' },
  { id: 'bottom', labelAr: 'شريط سفلي', descAr: 'شريط سفلي عريض (~37%)' },
  { id: 'right', labelAr: 'عمود أيمن', descAr: 'عمود أيمن (~41% — 16:9 فقط)' },
  { id: 'left', labelAr: 'عمود أيسر', descAr: 'عمود أيسر (~41% — 16:9 فقط)' },
];

const POINTS_MARKER_OPTIONS: { id: PointsMarkerType; labelAr: string }[] = [
  { id: 'arabic-indic', labelAr: '١-٢-٣' },
  { id: 'western', labelAr: '1-2-3' },
  { id: 'bullets', labelAr: 'نقاط •' },
  { id: 'checks', labelAr: 'صح ✓' },
  { id: 'none', labelAr: 'بدون' },
];

const TIMELINE_PATH_SHAPE_OPTIONS: {
  id: TimelinePathShape;
  labelAr: string;
  subAr: string;
}[] = [
  { id: 'straight', labelAr: 'مستقيم', subAr: 'مسار خطي' },
  { id: 'wave', labelAr: 'موجي', subAr: 'منحنى انسيابي' },
  { id: 'zigzag', labelAr: 'متعرج', subAr: 'زوايا هندسية' },
  { id: 'circle', labelAr: 'دائري', subAr: 'مسار مداري' },
  { id: 'stepped', labelAr: 'مدرج', subAr: 'خطوات متتابعة' },
];

const TIMELINE_ORIENTATION_OPTIONS: {
  id: TimelineOrientation;
  labelAr: string;
  subAr: string;
}[] = [
  { id: 'auto', labelAr: 'تلقائي', subAr: 'حسب الأبعاد' },
  { id: 'horizontal', labelAr: 'أفقي ↔', subAr: 'مسار عرضي' },
  { id: 'vertical', labelAr: 'رأسي ↕', subAr: 'مسار عمودي' },
];

const TIMELINE_VERTICAL_SIDE_OPTIONS: {
  id: TimelineVerticalSide;
  labelAr: string;
  subAr: string;
}[] = [
  { id: 'auto', labelAr: 'تلقائي', subAr: 'متناوب / جانبي' },
  { id: 'alternating', labelAr: 'تناوب يمين/يسار', subAr: 'محور بالمنتصف' },
  { id: 'left', labelAr: 'يسار المسار', subAr: 'المسار يميناً' },
  { id: 'right', labelAr: 'يمين المسار', subAr: 'المسار يساراً' },
];

const BACKGROUND_MODE_OPTIONS: {
  id: BackgroundMode;
  labelAr: string;
  subLabelAr: string;
}[] = [
  { id: 'style', labelAr: 'خلفية الستايل', subLabelAr: 'المظهر الكامل للستايل' },
  { id: 'green', labelAr: 'أخضر (Chroma Key)', subLabelAr: '#00FF00 للتفريغ اللوني' },
  { id: 'black', labelAr: 'أسود (Screen)', subLabelAr: '#000000 لوضع Screen' },
];

const ANNOTATION_TYPE_OPTIONS: { id: AnnotationType; labelAr: string }[] = [
  { id: 'auto', labelAr: 'تلقائي (يتبدل)' },
  { id: 'underline', labelAr: 'خط متعرج' },
  { id: 'circle', labelAr: 'دائرة يدوية' },
  { id: 'highlight', labelAr: 'تظليل (هايلايتر)' },
  { id: 'arrow', labelAr: 'سهم منحني' },
  { id: 'bracket', labelAr: 'قوسين [ ]' },
];

const PIXEL_DENSITY_OPTIONS: { id: PixelDensity; labelAr: string; subAr: string }[] = [
  { id: 2, labelAr: 'ناعم', subAr: 'N=2 (افتراضي)' },
  { id: 3, labelAr: 'متوسط', subAr: 'N=3' },
  { id: 4, labelAr: 'خشن', subAr: 'N=4' },
  { id: 1, labelAr: 'بدون', subAr: 'سلس (N=1)' },
];

const PRESETS_STORAGE_KEY = 'quote_video_studio_presets_v1';

export default function App() {
  // 0. Studio Mode ('quote' | 'phrase' | 'chat' | 'points' | 'image')
  const [studioMode, setStudioMode] = useState<StudioMode>('quote');

  // 1. Quote Mode Content State
  const [quoteInput, setQuoteInput] = useState<string>(
    'لا يُمكن للمرء أن يتعلّم الفلسفة، بل يتعلّم كيف يتفلسف ويُعمِل عقله في الوجود.'
  );
  const [debouncedQuote, setDebouncedQuote] = useState<string>(quoteInput);
  const [authorName, setAuthorName] = useState<string>('إيمانويل كانط');
  const [subtitle, setSubtitle] = useState<string>('فيلسوف ألماني — 1724 م');
  const [photoSource, setPhotoSource] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [photoId, setPhotoId] = useState<string>('default-silhouette');
  const [crop, setCrop] = useState({ zoom: 1, offsetX: 0, offsetY: 0 });
  const [quotationMarks, setQuotationMarks] = useState<QuotationMarkStyle>('guillemets');

  // 1b. Key Phrase Mode Content State (Default: "السر الحقيقي في *الاستمرارية*")
  const [phraseInput, setPhraseInput] = useState<string>('السر الحقيقي في *الاستمرارية*');
  const [debouncedPhrase, setDebouncedPhrase] = useState<string>(phraseInput);

  // 1c. Image Insert ("صورة") Mode Content State
  const [imageSource, setImageSource] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [imageId, setImageId] = useState<string>('default-insert-image');
  const [imageCrop, setImageCrop] = useState({ zoom: 1, offsetX: 0, offsetY: 0 });

  // 1e. Lower Thirds ("شرائط العناوين") Avatar & Preview Safe Zones Overlay
  const [ltAvatarSource, setLtAvatarSource] = useState<HTMLImageElement | HTMLCanvasElement | null>(null);
  const [ltAvatarId, setLtAvatarId] = useState<string>('default-lt-avatar');
  const [ltAvatarCrop, setLtAvatarCrop] = useState({ zoom: 1, offsetX: 0, offsetY: 0 });
  const [showYoutubeSafeZones, setShowYoutubeSafeZones] = useState<boolean>(false);

  // 1f. Quiz ("سؤال واختيارات") Per-Question Images & Multi-File MP4 Export Toggle
  const [quizMediaMap, setQuizMediaMap] = useState<
    Record<string, { source: HTMLImageElement | HTMLCanvasElement; id: string }>
  >({});
  const [quizSeparateMp4, setQuizSeparateMp4] = useState<boolean>(false);

  // 1g. Historical Timeline ("خط زمني تاريخي") Per-Event Optional Images
  const [historyMediaMap, setHistoryMediaMap] = useState<
    Record<string, { source: HTMLImageElement | HTMLCanvasElement; id: string }>
  >({});

  // 1d. Video Insert ("فيديو") Mode Content State
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoMeta, setVideoMeta] = useState<VideoSourceMetadata | null>(null);
  const [videoId, setVideoId] = useState<string>('default-video');
  const [videoPosterCanvas, setVideoPosterCanvas] = useState<HTMLCanvasElement | null>(null);
  const [videoThumbnails, setVideoThumbnails] = useState<HTMLCanvasElement[]>([]);
  const [videoLoading, setVideoLoading] = useState<boolean>(false);
  const [videoLoadError, setVideoLoadError] = useState<string | null>(null);
  const [videoSoftWarning, setVideoSoftWarning] = useState<string | null>(null);
  const [videoGreenRatio, setVideoGreenRatio] = useState<number>(0);
  const [videoCrop, setVideoCrop] = useState({ zoom: 1, offsetX: 0, offsetY: 0 });
  const [videoPresetNotice, setVideoPresetNotice] = useState<string | null>(null);
  const [galleryMediaMap, setGalleryMediaMap] = useState<
    Record<string, GalleryRuntimeMediaEntry>
  >({});
  const [galleryLoading, setGalleryLoading] = useState<boolean>(false);
  const [galleryError, setGalleryError] = useState<string | null>(null);
  const [galleryPresetNotice, setGalleryPresetNotice] = useState<string | null>(null);
  const [videoDragGuideState, setVideoDragGuideState] = useState<{
    active: boolean;
    centerX: boolean;
    centerY: boolean;
    safeLeft: boolean;
    safeRight: boolean;
    safeTop: boolean;
    safeBottom: boolean;
  }>({
    active: false,
    centerX: false,
    centerY: false,
    safeLeft: false,
    safeRight: false,
    safeTop: false,
    safeBottom: false,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuote(quoteInput);
    }, 60);
    return () => clearTimeout(timer);
  }, [quoteInput]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedPhrase(phraseInput);
    }, 60);
    return () => clearTimeout(timer);
  }, [phraseInput]);

  // 2. Style & Customization State
  const [quoteStyleId, setQuoteStyleId] = useState<QuoteStyleId>('midnight-blue');
  const [phraseStyleId, setPhraseStyleId] = useState<PhraseStyleId>('calligraphy-ink');
  const [chatStyleId, setChatStyleId] = useState<ChatStyleId>('chat_modern');
  const [pointsStyleId, setPointsStyleId] = useState<PointsStyleId>('pts_timeline');
  const [imageStyleId, setImageStyleId] = useState<ImageStyleId>('img_polaroid');
  const [videoStyleId, setVideoStyleId] = useState<VideoStyleId>('vid_floating');
  const [galleryStyleId, setGalleryStyleId] = useState<GalleryStyleId>(
    DEFAULT_GALLERY_STYLE_ID
  );
  const [branchStyleId, setBranchStyleId] = useState<BranchStyleId>('br_flyer');
  const [statsStyleId, setStatsStyleId] = useState<StatsStyleId>('num_counter');
  const [ltStyleId, setLtStyleId] = useState<LowerThirdStyleId>('lt_bar');
  const [quizStyleId, setQuizStyleId] = useState<QuizStyleId>('quiz_stage');
  const [historyStyleId, setHistoryStyleId] = useState<HistoryStyleId>('hist_scroll');
  const [quoteBgMode, setQuoteBgMode] = useState<BackgroundMode>('style');
  const [phraseBgMode, setPhraseBgMode] = useState<BackgroundMode>('style');
  const [chatBgMode, setChatBgMode] = useState<BackgroundMode>('style');
  const [pointsBgMode, setPointsBgMode] = useState<BackgroundMode>('style');
  const [imageBgMode, setImageBgMode] = useState<BackgroundMode>('green');
  const [videoBgMode, setVideoBgMode] = useState<BackgroundMode>('green');
  const [galleryBgMode, setGalleryBgMode] = useState<BackgroundMode>('green');
  const [branchBgMode, setBranchBgMode] = useState<BackgroundMode>('style');
  const [statsBgMode, setStatsBgMode] = useState<BackgroundMode>('style');
  const [ltBgMode, setLtBgMode] = useState<BackgroundMode>('style');
  const [quizBgMode, setQuizBgMode] = useState<BackgroundMode>('style');
  const [historyBgMode, setHistoryBgMode] = useState<BackgroundMode>('style');
  const [quickPasteInput, setQuickPasteInput] = useState<string>('');
  const [pointsQuickPasteInput, setPointsQuickPasteInput] = useState<string>('');

  const [customization, setCustomization] = useState<StyleCustomization>({
    mode: 'quote',
    styleId: 'midnight-blue',
    phraseStyleId: 'calligraphy-ink',
    chatStyleId: 'chat_modern',
    pointsStyleId: 'pts_timeline',
    imageStyleId: 'img_polaroid',
    videoStyleId: 'vid_floating',
    branchStyleId: 'br_flyer',
    branchLayout: 'auto',
    branchCamera: DEFAULT_BRANCH_CAMERA,
    branchCameraZoom: DEFAULT_BRANCH_CAMERA_ZOOM,
    branchHighlightCurrent: true,
    branchTreeTheme: 'spring',
    branchLeafPalette: 'spring',
    branchMetroPalette: 'neon',
    branchMetroTrainPulse: true,
    branchData: DEFAULT_BRANCH_DATA,
    branchTiming: DEFAULT_BRANCH_TIMING,
    statsStyleId: 'num_counter',
    statsTitle: DEFAULT_STATS_TITLE,
    statsSource: DEFAULT_STATS_SOURCE,
    statsRows: DEFAULT_STATS_ROWS,
    statsFormat: DEFAULT_STATS_FORMAT,
    statsTiming: DEFAULT_STATS_TIMING,
    statsPalette: 'aurora',
    statsCounterLayout: 'sequence',
    statsRingsConcentric: false,
    statsBarsSortDesc: false,
    statsLineFlipAxis: false,
    ltStyleId: 'lt_bar',
    ltType: 'name_role',
    ltMainText: DEFAULT_LT_MAIN_TEXT,
    ltSecondaryText: DEFAULT_LT_SECONDARY_TEXT,
    ltTagText: DEFAULT_LT_TAG_TEXT,
    ltChapterNumber: DEFAULT_LT_CHAPTER,
    ltAnchor: 'bottom-right',
    ltBox: DEFAULT_LT_BOX_16_9,
    ltMirror: false,
    ltAllowOutOfMargin: false,
    ltAspectLock: false,
    ltAvatarEnabled: true,
    ltAvatarShape: 'circle',
    ltAvatarCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
    ltTiming: DEFAULT_LT_TIMING,
    ltSecondaryColor: '#0F172A',
    quizStyleId: 'quiz_stage',
    quizQuestions: DEFAULT_QUIZ_QUESTIONS,
    quizTiming: DEFAULT_QUIZ_TIMING,
    quizMarkerType: 'arabic-letters',
    quizShowProgress: true,
    quizCorrectColor: DEFAULT_QUIZ_CORRECT_COLOR,
    quizWrongColor: DEFAULT_QUIZ_WRONG_COLOR,
    historyStyleId: 'hist_scroll',
    historyTitle: DEFAULT_HISTORY_TITLE,
    historyEvents: DEFAULT_HISTORY_EVENTS,
    historyEras: DEFAULT_HISTORY_ERAS,
    historyTiming: DEFAULT_HISTORY_TIMING,
    historySpacing: 'equal',
    historyDirection: 'horizontal-rtl',
    historyCamera: 'follow',
    historyCameraZoom: 1.4,
    historyDigits: 'arabic-indic',
    format: '16:9',
    position: 'center',
    backgroundMode: 'style',
    accentColor: '#6FA8FF',
    keywordColor: '#FFD166',
    annotationType: 'auto',
    quoteFontOverride: '',
    authorFontOverride: '',
    fontSizeMultiplier: 1.0,
    minimalShape: 'arch',
    minimalTheme: 'dark',
    calligraphyTheme: 'night',
    timelineTheme: 'light',
    flyerTheme: 'dark',
    ptsFlyerLayout: 'vertical',
    pointsRankingTheme: 'obsidian',
    styleTheme: 'dark',
    backgroundBlur: 6,
    linkKeywordToAccent: false,
    harmonizeBackground: false,
    greenScreen: false,
    seed: 1042,
    typingSpeed: 18,
    pixelDensity: 2,
    terminalBootLine: false,
    textDirection: 'auto',
    chatTheme: 'dark',
    chatAiReplyStyle: 'plain',
    chatSwapSides: false,
    chatUserLabel: 'أنا',
    chatAiLabel: 'الذكاء الاصطناعي',
    chatMessages: DEFAULT_CHAT_MESSAGES,
    chatTiming: DEFAULT_CHAT_TIMING,
    pointsMarkerType: 'arabic-indic',
    pointsHighlightCurrent: true,
    pointsStaticReveal: false,
    pointsCamera: DEFAULT_POINTS_CAMERA,
    pointsCameraZoom: DEFAULT_POINTS_CAMERA_ZOOM,
    timelineShape: 'straight',
    timelineOrientation: 'auto',
    timelineVerticalSide: 'auto',
    timelineNodeScale: 1.0,
    timelineStemScale: 1.0,
    timelineSpread: 1.0,
    timelineOffsetX: 0,
    timelineOffsetY: 0,
    pointsTitle: DEFAULT_POINTS_TITLE,
    pointsItems: DEFAULT_POINTS_ITEMS,
    pointsTiming: DEFAULT_POINTS_TIMING,
    imageCaption: DEFAULT_IMAGE_CAPTION,
    imageSourceLine: DEFAULT_IMAGE_SOURCE_LINE,
    imageFit: 'cover',
    imageScale: 1.0,
    imagePushIn: false,
    newspaperKeepColor: false,
    cinematicGrade: true,
    spotlightRegion: DEFAULT_SPOTLIGHT_REGION,
    spotlightShape: 'circle',
    showFloatingObjects: true,
    flyerCreature: 'orb',
    flyerFlightSpeed: DEFAULT_FLYER_FLIGHT_SPEED,
    flyerCricketEnabled: false,
    flyerCricketPreset: DEFAULT_FLYER_CRICKET_PRESET,
    flyerCricketVolume: DEFAULT_FLYER_CRICKET_VOLUME,
    videoBox: DEFAULT_VIDEO_BOX,
    videoAllowOutOfMargin: false,
    videoAspectLock: true,
    videoAdaptFrameToClip: true,
    videoFit: 'contain',
    videoScale: 1.0,
    videoTrimIn: 0,
    videoTrimOut: DEFAULT_VIDEO_DURATION,
    videoSpeed: 1.0,
    videoEndBehavior: 'freeze',
    videoAudioEnabled: true,
    videoAudioVolume: 0.85,
    videoCustomDurationEnabled: false,
    videoCustomDuration: DEFAULT_VIDEO_DURATION,
    videoDurationSec: DEFAULT_VIDEO_DURATION,
    videoCaption: DEFAULT_VIDEO_CAPTION,
    videoSourceLine: DEFAULT_VIDEO_SOURCE_LINE,
    videoPipShape: 'circle',
    videoPipNameTag: '',
    galleryEnabled: false,
    galleryStyleId: DEFAULT_GALLERY_STYLE_ID,
    galleryAppearance: 'stagger',
    galleryInterval: DEFAULT_GALLERY_INTERVAL,
    galleryHighlightCurrent: true,
    galleryFloatIntensity: DEFAULT_GALLERY_FLOAT_INTENSITY,
    galleryEndHold: DEFAULT_GALLERY_END_HOLD,
    galleryItems: DEFAULT_GALLERY_ITEMS,
    galleryCircleMotionMode: DEFAULT_GALLERY_CIRCLE_MOTION_MODE,
    galleryCircleDirection: DEFAULT_GALLERY_CIRCLE_DIRECTION,
    galleryCircleSpeed: DEFAULT_GALLERY_CIRCLE_SPEED,
    galleryCircleFocusPosition: DEFAULT_GALLERY_CIRCLE_FOCUS_POSITION,
    galleryCircleShowTrack: DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
    galleryCircleRingThickness: DEFAULT_GALLERY_CIRCLE_RING_THICKNESS,
    galleryCircleDoubleOrbit: DEFAULT_GALLERY_CIRCLE_DOUBLE_ORBIT,
    galleryCircleHubTitle: DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
    splitScreenEnabled: false,
    splitScreenSizePct: DEFAULT_SPLIT_SCREEN_SIZE_PCT,
  });

  // 3. Separate Timelines for Quote Mode (1.5 / 6.0 / 1.0), Key Phrase Mode (0.8 / 2.5 / 0.6), Image Mode (0.8 / 3.0 / 0.6), and Video Mode (0.6 / clip / 0.5)
  const [quoteTimeline, setQuoteTimeline] = useState<TimelineConfig>({
    enterDuration: 1.5,
    holdDuration: 6.0,
    exitDuration: 1.0,
    autoHold: false,
  });

  const [phraseTimeline, setPhraseTimeline] = useState<TimelineConfig>({
    enterDuration: 0.8,
    holdDuration: 2.5,
    exitDuration: 0.6,
    autoHold: false,
  });

  const [imageTimeline, setImageTimeline] = useState<TimelineConfig>({
    ...DEFAULT_IMAGE_TIMELINE,
  });

  const [videoTimeline, setVideoTimeline] = useState<TimelineConfig>({
    ...DEFAULT_VIDEO_TIMELINE,
  });

  const activeTimeline =
    studioMode === 'video'
      ? videoTimeline
      : studioMode === 'image'
        ? imageTimeline
        : studioMode === 'phrase'
          ? phraseTimeline
          : quoteTimeline;
  const setActiveTimeline = useCallback(
    (updater: React.SetStateAction<TimelineConfig>) => {
      if (studioMode === 'video') {
        setVideoTimeline(updater);
      } else if (studioMode === 'image') {
        setImageTimeline(updater);
      } else if (studioMode === 'phrase') {
        setPhraseTimeline(updater);
      } else {
        setQuoteTimeline(updater);
      }
    },
    [studioMode]
  );

  // 4. Sound Effects (Synthesized Web Audio) State — Default OFF
  const [soundSettings, setSoundSettings] = useState<SoundSettings>({
    ...DEFAULT_SOUND_SETTINGS,
    categories: { ...DEFAULT_SOUND_SETTINGS.categories },
  });
  const [isAuditioningSound, setIsAuditioningSound] = useState<boolean>(false);
  const auditionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 5. Export Settings State
  const [exportSettings, setExportSettings] = useState<ExportSettings>({
    resolution: '1080p',
    fps: 30,
    quality: 'high',
    endPadding: true,
    quickTest: false,
    audioFile: null,
    audioVolume: 0.8,
  });

  // 6. Playback & UI State
  const [currentTime, setCurrentTime] = useState<number>(2.4);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isCleanMode, setIsCleanMode] = useState<boolean>(false);
  const [cleanLoop, setCleanLoop] = useState<boolean>(true);
  const [fontsReadyTick, setFontsReadyTick] = useState<number>(0);
  const [mp4Supported, setMp4Supported] = useState<boolean>(true);
  const [exportProgress, setExportProgress] = useState<ExportProgressState | null>(null);
  const [isPresetsOpen, setIsPresetsOpen] = useState<boolean>(false);
  const [savedPresets, setSavedPresets] = useState<StudioPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [stillToast, setStillToast] = useState<string>('');
  const [selectedTimelinePointIdx, setSelectedTimelinePointIdx] = useState<number>(0);
  const [isTimelineDragEnabled, setIsTimelineDragEnabled] = useState<boolean>(true);
  const [isDraggingTimelineTarget, setIsDraggingTimelineTarget] = useState<boolean>(false);
  const timelineDragRef = useRef<{
    pointerId: number;
    itemId: string;
    targetType: 'node' | 'text';
    startClientX: number;
    startClientY: number;
    startOffsetX: number;
    startOffsetY: number;
  } | null>(null);

  // Collapsible Control Panel Sections
  const [openSections, setOpenSections] = useState({
    content: true,
    style: true,
    positionBg: true,
    timing: true,
    fontsColors: false,
    sound: false,
    export: true,
  });

  const toggleSection = (key: keyof typeof openSections) => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Refs for textarea selection, animation loop, canvas & live Web Audio SFX
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewStageContainerRef = useRef<HTMLDivElement>(null);
  const scrubberInputRef = useRef<HTMLInputElement>(null);
  const timeReadoutRef = useRef<HTMLDivElement>(null);
  const abortExportRef = useRef<{ cancelled: boolean }>({ cancelled: false });
  const liveAudioCtxRef = useRef<AudioContext | null>(null);
  const liveSfxStopRef = useRef<(() => void) | null>(null);
  const liveCricketVolumeSetterRef = useRef<((v: number) => void) | null>(null);
  const videoPreviewCtrlRef = useRef<VideoPreviewController | null>(null);
  const galleryVideoCtrlsRef = useRef<Map<string, VideoPreviewController>>(new Map());
  const videoBoxDragRef = useRef<{
    kind: 'move' | 'crop' | VideoCornerHandle;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startBox: VideoLayoutBox;
    startCrop: { zoom: number; offsetX: number; offsetY: number };
  } | null>(null);

  const playbackRef = useRef<{
    isPlaying: boolean;
    currentTime: number;
    lastFramePerf: number;
  }>({
    isPlaying: true,
    currentTime: 2.4,
    lastFramePerf: performance.now(),
  });

  const syncTimeUi = useCallback((t: number, total: number) => {
    if (scrubberInputRef.current) {
      scrubberInputRef.current.value = String(clamp(t, 0, total));
    }
    if (timeReadoutRef.current) {
      timeReadoutRef.current.textContent = `${t.toFixed(2)}s / ${total.toFixed(2)}s`;
    }
  }, []);

  const galleryActive = isGalleryActive(customization);

  const activeRawText = galleryActive
    ? getEffectiveGalleryItems(undefined, customization)
        .map((it) => it.caption || '')
        .filter(Boolean)
        .join(' ') || DEFAULT_IMAGE_CAPTION
    : studioMode === 'history'
      ? [
          customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
          ...(customization.historyEvents || DEFAULT_HISTORY_EVENTS).flatMap((ev) => [
            ev.dateText,
            ev.title,
            ev.description || '',
          ]),
        ]
          .filter(Boolean)
          .join(' ')
    : studioMode === 'quiz'
      ? (customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS)
          .flatMap((q) => [
            q.questionText,
            ...(q.options || []),
            q.explanation || '',
            q.category || '',
          ])
          .filter(Boolean)
          .join(' ')
    : studioMode === 'lowerthird'
      ? [
          customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
          customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
          customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
        ]
          .filter(Boolean)
          .join(' ')
      : studioMode === 'stats'
        ? [
            customization.statsTitle ?? DEFAULT_STATS_TITLE,
            customization.statsSource ?? DEFAULT_STATS_SOURCE,
            ...(customization.statsRows || DEFAULT_STATS_ROWS).map((r) => r.label),
          ]
            .filter(Boolean)
            .join(' ')
        : studioMode === 'video'
          ? customization.videoCaption ?? DEFAULT_VIDEO_CAPTION
          : studioMode === 'image'
            ? customization.imageCaption ?? DEFAULT_IMAGE_CAPTION
            : studioMode === 'points'
              ? [
                  customization.pointsTitle ?? DEFAULT_POINTS_TITLE,
                  ...(customization.pointsItems || DEFAULT_POINTS_ITEMS).map((it) => it.text),
                ]
                  .filter(Boolean)
                  .join(' ')
              : studioMode === 'chat'
                ? (customization.chatMessages || DEFAULT_CHAT_MESSAGES).map((m) => m.text).join(' ')
                : studioMode === 'phrase'
                  ? phraseInput
                  : quoteInput;
  const activeDebouncedText =
    galleryActive ||
    studioMode === 'history' ||
    studioMode === 'quiz' ||
    studioMode === 'lowerthird' ||
    studioMode === 'stats' ||
    studioMode === 'video' ||
    studioMode === 'image' ||
    studioMode === 'points' ||
    studioMode === 'chat'
      ? activeRawText
      : studioMode === 'phrase'
        ? debouncedPhrase
        : debouncedQuote;
  const activeDirection = resolveTextDirection(customization, activeRawText);
  const isLtr = activeDirection === 'ltr';

  const parsedKeywords = useMemo(
    () => parseKeywordMarkup(activeRawText),
    [activeRawText]
  );

  const pointsStats = useMemo(
    () =>
      countPointsStats(
        customization.pointsTitle ?? DEFAULT_POINTS_TITLE,
        customization.pointsItems || DEFAULT_POINTS_ITEMS
      ),
    [customization.pointsItems, customization.pointsTitle]
  );

  const getVideoPreviewFrame = useCallback(
    (sourceTime: number) => {
      if (videoPreviewCtrlRef.current?.hasFrame()) {
        return videoPreviewCtrlRef.current.getFrame();
      }
      if (videoPosterCanvas) return videoPosterCanvas;
      return getDefaultVideoFrameAt(sourceTime);
    },
    [videoPosterCanvas]
  );

  const resolvedGalleryMedia = useMemo(() => {
    const out: Record<string, GalleryRuntimeMediaEntry> = {};
    for (const [id, entry] of Object.entries(galleryMediaMap)) {
      if (entry.kind === 'video') {
        out[id] = {
          ...entry,
          getFrame: () => {
            const ctrl = galleryVideoCtrlsRef.current.get(id);
            if (ctrl?.hasFrame()) return ctrl.getFrame();
            return entry.poster;
          },
        };
      } else {
        out[id] = entry;
      }
    }
    return out;
  }, [galleryMediaMap]);

  const contentObj: QuoteContent = useMemo(
    () => ({
      quoteText: activeDebouncedText,
      authorName: studioMode === 'quote' ? authorName : '',
      subtitle: studioMode === 'quote' ? subtitle : '',
      photoSource: studioMode === 'quote' ? photoSource : null,
      photoId,
      crop,
      quotationMarks: studioMode === 'quote' ? quotationMarks : 'none',
      chatMessages: customization.chatMessages || DEFAULT_CHAT_MESSAGES,
      userLabel: customization.chatUserLabel || 'أنا',
      aiLabel: customization.chatAiLabel || 'الذكاء الاصطناعي',
      pointsTitle: customization.pointsTitle ?? DEFAULT_POINTS_TITLE,
      pointsItems: customization.pointsItems || DEFAULT_POINTS_ITEMS,
      pointsTiming: customization.pointsTiming || DEFAULT_POINTS_TIMING,
      imageSource: studioMode === 'image' ? imageSource : null,
      imageId,
      imageCrop,
      imageCaption: customization.imageCaption ?? DEFAULT_IMAGE_CAPTION,
      imageSourceLine: customization.imageSourceLine ?? DEFAULT_IMAGE_SOURCE_LINE,
      videoPosterSource: videoPosterCanvas || getDefaultVideoPosterCanvas(),
      videoGetFrame: studioMode === 'video' ? getVideoPreviewFrame : undefined,
      videoMeta: studioMode === 'video' ? videoMeta : null,
      videoCrop,
      videoCaption: customization.videoCaption ?? DEFAULT_VIDEO_CAPTION,
      videoSourceLine: customization.videoSourceLine ?? DEFAULT_VIDEO_SOURCE_LINE,
      galleryItems: customization.galleryItems || DEFAULT_GALLERY_ITEMS,
      galleryMedia: resolvedGalleryMedia,
      statsTitle: customization.statsTitle ?? DEFAULT_STATS_TITLE,
      statsSource: customization.statsSource ?? DEFAULT_STATS_SOURCE,
      statsRows: customization.statsRows || DEFAULT_STATS_ROWS,
      statsFormat: customization.statsFormat || DEFAULT_STATS_FORMAT,
      statsTiming: customization.statsTiming || DEFAULT_STATS_TIMING,
      ltType: customization.ltType || 'name_role',
      ltMainText: customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      ltSecondaryText: customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      ltTagText: customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      ltChapterNumber: customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
      ltAvatarEnabled: customization.ltAvatarEnabled !== false,
      ltAvatarShape: customization.ltAvatarShape || 'circle',
      ltAvatarSource: studioMode === 'lowerthird' ? ltAvatarSource : null,
      ltAvatarId,
      ltAvatarCrop,
      quizQuestions: customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
      quizTiming: customization.quizTiming || DEFAULT_QUIZ_TIMING,
      quizMarkerType: customization.quizMarkerType || 'arabic-letters',
      quizShowProgress: customization.quizShowProgress !== false,
      quizMedia: studioMode === 'quiz' ? quizMediaMap : undefined,
      historyTitle: customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
      historyEvents: customization.historyEvents || DEFAULT_HISTORY_EVENTS,
      historyEras: customization.historyEras || DEFAULT_HISTORY_ERAS,
      historyMedia: studioMode === 'history' ? historyMediaMap : undefined,
    }),
    [
      activeDebouncedText,
      studioMode,
      authorName,
      subtitle,
      photoSource,
      photoId,
      crop,
      quotationMarks,
      customization.chatMessages,
      customization.chatUserLabel,
      customization.chatAiLabel,
      customization.pointsTitle,
      customization.pointsItems,
      customization.pointsTiming,
      imageSource,
      imageId,
      imageCrop,
      customization.imageCaption,
      customization.imageSourceLine,
      videoPosterCanvas,
      getVideoPreviewFrame,
      videoMeta,
      videoCrop,
      customization.videoCaption,
      customization.videoSourceLine,
      customization.galleryItems,
      resolvedGalleryMedia,
      customization.statsTitle,
      customization.statsSource,
      customization.statsRows,
      customization.statsFormat,
      customization.statsTiming,
      customization.ltType,
      customization.ltMainText,
      customization.ltSecondaryText,
      customization.ltTagText,
      customization.ltChapterNumber,
      customization.ltAvatarEnabled,
      customization.ltAvatarShape,
      ltAvatarSource,
      ltAvatarId,
      ltAvatarCrop,
      customization.quizQuestions,
      customization.quizTiming,
      customization.quizMarkerType,
      customization.quizShowProgress,
      quizMediaMap,
      customization.historyTitle,
      customization.historyEvents,
      customization.historyEras,
      historyMediaMap,
    ]
  );

  const activeStyleId = resolveActiveStyleId(customization);
  const activeStyleMeta = getStyleMetadata(activeStyleId);

  const effectiveTimeline = useMemo(
    () =>
      getEffectiveTimeline(
        activeTimeline,
        activeDebouncedText,
        studioMode,
        activeStyleId === 'annotate' ? 0.55 : 0.35,
        getTypingConfigForCustomization(customization)
      ),
    [activeTimeline, activeDebouncedText, studioMode, activeStyleId, customization]
  );

  const activeSoundProfile = useMemo(
    () => getStyleSfxProfile(activeStyleId, studioMode, customization),
    [activeStyleId, studioMode, customization]
  );

  const activeVideoAudioSpans = useMemo(() => {
    const spans: Array<{ start: number; end: number }> = [];
    if (galleryActive) {
      const items = getEffectiveGalleryItems(contentObj, customization);
      const sched = computeGallerySchedule({
        itemCount: items.length,
        appearance: customization.galleryAppearance,
        interval: customization.galleryInterval,
        endHold: customization.galleryEndHold,
      });
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (
          it.kind === 'video' &&
          it.audioEnabled &&
          it.hasAudio !== false &&
          (it.audioVolume ?? 0.8) > 0.01
        ) {
          spans.push({
            start: sched.itemStarts[i] ?? sched.intro,
            end: sched.total,
          });
        }
      }
    } else if (
      studioMode === 'video' &&
      videoFile &&
      videoMeta?.hasAudio !== false &&
      (customization.videoAudioEnabled ?? true) &&
      (customization.videoAudioVolume ?? 0.85) > 0.01
    ) {
      const vidDur = videoMeta?.duration || customization.videoDurationSec || DEFAULT_VIDEO_DURATION;
      const vt = computeVideoTimeline({
        videoDuration: vidDur,
        trimIn: customization.videoTrimIn ?? 0,
        trimOut: customization.videoTrimOut ?? vidDur,
        speed: customization.videoSpeed ?? 1.0,
        customDurationEnabled: customization.videoCustomDurationEnabled,
        customDuration: customization.videoCustomDuration,
      });
      spans.push({ start: vt.clipStart, end: vt.clipEnd });
    }
    return spans;
  }, [galleryActive, studioMode, videoFile, videoMeta, contentObj, customization]);

  const sceneSoundEvents = useMemo(() => {
    const baseWidth = customization.format === '16:9' ? 1920 : 1080;
    const baseHeight = customization.format === '16:9' ? 1080 : 1920;
    const ctx = previewCanvasRef.current?.getContext('2d') ?? undefined;
    return getSoundEvents({
      ctx,
      content: contentObj,
      timeline: activeTimeline,
      custom: customization,
      size: { width: baseWidth, height: baseHeight, baseWidth, baseHeight, scale: 1 },
      hasVideoClipAudio: activeVideoAudioSpans.length > 0,
      videoClipAudioSpans: activeVideoAudioSpans.length > 0 ? activeVideoAudioSpans : undefined,
      intensity: soundSettings.intensity,
      totalDurationOverride: effectiveTimeline.total,
    });
  }, [
    contentObj,
    activeTimeline,
    customization,
    activeVideoAudioSpans,
    soundSettings.intensity,
    effectiveTimeline.total,
    fontsReadyTick,
  ]);

  const visibleSoundMarkers = useMemo(
    () =>
      sceneSoundEvents.filter(
        (ev) => soundSettings.categories[getSoundEventCategory(ev.type)] !== false
      ),
    [sceneSoundEvents, soundSettings.categories]
  );

  // Stop any playing live SFX, audition, & Flyer cricket audio
  const stopLiveSfx = useCallback(() => {
    if (auditionTimerRef.current) {
      clearTimeout(auditionTimerRef.current);
      auditionTimerRef.current = null;
    }
    setIsAuditioningSound(false);
    if (liveSfxStopRef.current) {
      liveSfxStopRef.current();
      liveSfxStopRef.current = null;
    }
    liveCricketVolumeSetterRef.current = null;
  }, []);

  // Trigger live SFX and/or Flyer quiet cricket audio from cursorSec
  const startLiveSfxFrom = useCallback(
    (cursorSec: number, customOverride?: StyleCustomization) => {
      stopLiveSfx();
      const targetCustom = customOverride ?? customization;
      const cricketActive = hasFlyerCricketAudio(targetCustom);
      if (!soundSettings.enabled && !cricketActive) return;

      try {
        if (!liveAudioCtxRef.current || liveAudioCtxRef.current.state === 'closed') {
          liveAudioCtxRef.current = new AudioContext();
        }
        const audioCtx = liveAudioCtxRef.current;
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }

        const stops: Array<() => void> = [];

        if (soundSettings.enabled) {
          let eventsToPlay = sceneSoundEvents;
          let profileToPlay = activeSoundProfile;
          if (customOverride) {
            const baseWidth = targetCustom.format === '16:9' ? 1920 : 1080;
            const baseHeight = targetCustom.format === '16:9' ? 1080 : 1920;
            const ctx = previewCanvasRef.current?.getContext('2d') ?? undefined;
            eventsToPlay = getSoundEvents({
              ctx,
              content: contentObj,
              timeline: activeTimeline,
              custom: targetCustom,
              size: { width: baseWidth, height: baseHeight, baseWidth, baseHeight, scale: 1 },
              hasVideoClipAudio: activeVideoAudioSpans.length > 0,
              videoClipAudioSpans:
                activeVideoAudioSpans.length > 0 ? activeVideoAudioSpans : undefined,
              intensity: soundSettings.intensity,
              totalDurationOverride: effectiveTimeline.total,
            });
            profileToPlay = getStyleSfxProfile(
              resolveActiveStyleId(targetCustom),
              targetCustom.mode || studioMode,
              targetCustom
            );
          }

          const handle = buildSoundGraph(audioCtx, profileToPlay, eventsToPlay, {
            settings: soundSettings,
            seed: targetCustom.seed,
            playbackCursorSec: cursorSec,
            totalDurationSec: effectiveTimeline.total,
          });
          stops.push(handle.stop);
        }

        if (cricketActive) {
          const cricketHandle = buildFlyerCricketGraph(
            audioCtx,
            {
              enabled: true,
              preset: resolveFlyerCricketPreset(targetCustom.flyerCricketPreset),
              volume: resolveFlyerCricketVolume(targetCustom.flyerCricketVolume),
            },
            effectiveTimeline.total,
            targetCustom.seed,
            cursorSec
          );
          liveCricketVolumeSetterRef.current = cricketHandle.setVolume;
          stops.push(cricketHandle.stop);
        }

        if (stops.length > 0) {
          liveSfxStopRef.current = () => {
            for (const s of stops) s();
          };
        }
      } catch {
        // Ignore Web Audio autoplay restrictions if not yet interacted
      }
    },
    [
      soundSettings,
      customization,
      studioMode,
      contentObj,
      activeTimeline,
      activeVideoAudioSpans,
      sceneSoundEvents,
      activeSoundProfile,
      effectiveTimeline.total,
      stopLiveSfx,
    ]
  );

  const handleToggleAuditionSound = useCallback(() => {
    if (isAuditioningSound) {
      stopLiveSfx();
      return;
    }
    stopLiveSfx();
    try {
      if (!liveAudioCtxRef.current || liveAudioCtxRef.current.state === 'closed') {
        liveAudioCtxRef.current = new AudioContext();
      }
      const audioCtx = liveAudioCtxRef.current;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      const stops: Array<() => void> = [];
      const handle = buildSoundGraph(audioCtx, activeSoundProfile, sceneSoundEvents, {
        settings: { ...soundSettings, enabled: true },
        seed: customization.seed,
        playbackCursorSec: 0,
        totalDurationSec: effectiveTimeline.total,
        auditionOnly: true,
      });
      stops.push(handle.stop);

      if (hasFlyerCricketAudio(customization)) {
        const cricketHandle = buildFlyerCricketGraph(
          audioCtx,
          {
            enabled: true,
            preset: resolveFlyerCricketPreset(customization.flyerCricketPreset),
            volume: resolveFlyerCricketVolume(customization.flyerCricketVolume),
          },
          effectiveTimeline.total,
          customization.seed,
          0
        );
        liveCricketVolumeSetterRef.current = cricketHandle.setVolume;
        stops.push(cricketHandle.stop);
      }

      liveSfxStopRef.current = () => {
        for (const s of stops) s();
      };
      setIsAuditioningSound(true);
      auditionTimerRef.current = setTimeout(() => {
        stopLiveSfx();
      }, Math.max(400, (effectiveTimeline.total + 0.15) * 1000));
    } catch {
      setIsAuditioningSound(false);
    }
  }, [
    isAuditioningSound,
    stopLiveSfx,
    activeSoundProfile,
    sceneSoundEvents,
    soundSettings,
    customization,
    effectiveTimeline.total,
  ]);

  // Calm continuous ~2.8s audition preview when toggling or switching cricket sound while paused
  const auditionCricketPreset = useCallback(
    (preset: FlyerCricketPresetId, volume: number, seed: number) => {
      stopLiveSfx();
      try {
        if (!liveAudioCtxRef.current || liveAudioCtxRef.current.state === 'closed') {
          liveAudioCtxRef.current = new AudioContext();
        }
        const audioCtx = liveAudioCtxRef.current;
        if (audioCtx.state === 'suspended') {
          audioCtx.resume().catch(() => {});
        }
        const handle = buildFlyerCricketGraph(
          audioCtx,
          { enabled: true, preset, volume },
          3.0,
          seed,
          0,
          { auditionOnly: true }
        );
        liveCricketVolumeSetterRef.current = handle.setVolume;
        liveSfxStopRef.current = handle.stop;
      } catch {
        // Ignore Web Audio autoplay restrictions
      }
    },
    [stopLiveSfx]
  );

  // Load Arabic fonts & check WebCodecs MP4 support on mount
  useEffect(() => {
    ensureArabicFontsLoaded().then(() => {
      clearLayoutCache();
      setFontsReadyTick((t) => t + 1);
    });
    checkWebCodecsMp4Support().then((supported) => {
      setMp4Supported(supported);
    });
    return () => {
      stopLiveSfx();
      videoPreviewCtrlRef.current?.dispose();
      videoPreviewCtrlRef.current = null;
      galleryVideoCtrlsRef.current.forEach((ctrl) => ctrl.dispose());
      galleryVideoCtrlsRef.current.clear();
    };
  }, [stopLiveSfx]);

  // Sync preview HTMLVideoElement(s) to timeline cursor
  const syncVideoElementAtTime = useCallback(
    (t: number, playing: boolean) => {
      const singleCtrl = videoPreviewCtrlRef.current;

      if (galleryActive) {
        if (singleCtrl) {
          singleCtrl.sync({
            sourceTime: 0,
            isPlaying: false,
            speed: 1,
            audioEnabled: false,
            audioVolume: 0,
            insideClipSpan: false,
          });
        }
        const items = getEffectiveGalleryItems(undefined, customization);
        const schedule = computeGallerySchedule({
          itemCount: items.length,
          appearance: customization.galleryAppearance,
          interval: customization.galleryInterval,
          endHold: customization.galleryEndHold,
        });
        items.forEach((item, idx) => {
          const ctrl = galleryVideoCtrlsRef.current.get(item.id);
          if (!ctrl) return;
          const itemStart = schedule.itemStarts[idx] ?? 0.6;
          const dur = Math.max(0.2, item.duration || 6);
          const trimIn = clamp(item.trimIn ?? 0, 0, Math.max(0, dur - 0.1));
          const trimOut = clamp(item.trimOut ?? dur, trimIn + 0.1, dur);
          const speed = clamp(item.speed ?? 1.0, 0.5, 2.0);
          const endBehavior = item.endBehavior || 'loop';
          const sourceTime = computeVideoSourceTime(t, {
            clipStart: itemStart,
            clipEnd: schedule.total,
            trimIn,
            trimOut,
            speed,
            endBehavior,
          });
          const insideClipSpan = t >= itemStart && t <= schedule.total;
          const trimmedDur = Math.max(0.1, trimOut - trimIn);
          const freezePastEnd =
            endBehavior === 'freeze' &&
            Math.max(0, t - itemStart) * speed > trimmedDur + 0.02;
          ctrl.sync({
            sourceTime,
            isPlaying: playing,
            speed,
            audioEnabled: Boolean(item.audioEnabled),
            audioVolume: clamp(item.audioVolume ?? 0.8, 0, 1),
            insideClipSpan,
            clipActivePausedFreeze: freezePastEnd,
          });
        });
        return;
      }

      // Pause any gallery video controllers when Gallery is not active
      if (galleryVideoCtrlsRef.current.size > 0) {
        galleryVideoCtrlsRef.current.forEach((ctrl) => {
          ctrl.sync({
            sourceTime: 0,
            isPlaying: false,
            speed: 1,
            audioEnabled: false,
            audioVolume: 0,
            insideClipSpan: false,
          });
        });
      }

      if (!singleCtrl) return;
      if (studioMode !== 'video') {
        singleCtrl.sync({
          sourceTime: 0,
          isPlaying: false,
          speed: 1,
          audioEnabled: false,
          audioVolume: 0,
          insideClipSpan: false,
        });
        return;
      }
      const dur = videoMeta?.duration || customization.videoDurationSec || DEFAULT_VIDEO_DURATION;
      const speed = customization.videoSpeed ?? 1.0;
      const vt = computeVideoTimeline({
        videoDuration: dur,
        trimIn: customization.videoTrimIn ?? 0,
        trimOut: customization.videoTrimOut ?? dur,
        speed,
        customDurationEnabled: customization.videoCustomDurationEnabled,
        customDuration: customization.videoCustomDuration,
      });
      const sourceTime = computeVideoSourceTime(t, {
        clipStart: vt.clipStart,
        clipEnd: vt.clipEnd,
        trimIn: vt.trimIn,
        trimOut: vt.trimOut,
        speed,
        endBehavior: customization.videoEndBehavior || 'freeze',
      });
      const insideClipSpan = t >= vt.clipStart && t <= vt.clipEnd;
      const elapsedInClip = Math.max(0, t - vt.clipStart) * speed;
      const freezePastEnd =
        (customization.videoEndBehavior || 'freeze') === 'freeze' &&
        elapsedInClip > vt.trimmedDuration + 0.02;

      singleCtrl.sync({
        sourceTime,
        isPlaying: playing,
        speed,
        audioEnabled: customization.videoAudioEnabled ?? true,
        audioVolume: customization.videoAudioVolume ?? 0.85,
        insideClipSpan,
        clipActivePausedFreeze: freezePastEnd,
      });
    },
    [
      galleryActive,
      studioMode,
      videoMeta?.duration,
      customization,
    ]
  );

  // Draw one frame to the visible preview canvas
  const drawPreviewAtTime = useCallback(
    (t: number) => {
      const canvas = previewCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d', { alpha: false });
      if (!ctx) return;

      const baseWidth = customization.format === '16:9' ? 1920 : 1080;
      const baseHeight = customization.format === '16:9' ? 1080 : 1920;
      const previewScale = 2 / 3;
      const previewWidth = Math.round(baseWidth * previewScale);
      const previewHeight = Math.round(baseHeight * previewScale);

      if (canvas.width !== previewWidth || canvas.height !== previewHeight) {
        canvas.width = previewWidth;
        canvas.height = previewHeight;
      }

      const clampedT = clamp(t, 0, effectiveTimeline.total);
      syncVideoElementAtTime(clampedT, playbackRef.current.isPlaying);
      renderQuoteFrame(ctx, clampedT, contentObj, activeTimeline, customization, {
        width: previewWidth,
        height: previewHeight,
        baseWidth,
        baseHeight,
        scale: previewScale,
      });
    },
    [contentObj, activeTimeline, customization, effectiveTimeline.total, syncVideoElementAtTime]
  );

  // Keep playbackRef synced and redraw when dependencies change
  useEffect(() => {
    playbackRef.current.isPlaying = isPlaying;
    if (!isPlaying) {
      stopLiveSfx();
    }
    const clamped = clamp(playbackRef.current.currentTime, 0, effectiveTimeline.total);
    playbackRef.current.currentTime = clamped;
    drawPreviewAtTime(clamped);
    syncTimeUi(clamped, effectiveTimeline.total);
  }, [
    isPlaying,
    currentTime,
    drawPreviewAtTime,
    syncTimeUi,
    effectiveTimeline.total,
    fontsReadyTick,
    stopLiveSfx,
  ]);

  // Master requestAnimationFrame loop
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let cancelled = false;
    playbackRef.current.lastFramePerf = performance.now();

    const tick = (now: number) => {
      if (cancelled || !playbackRef.current.isPlaying) return;

      const dt = Math.min(0.1, (now - playbackRef.current.lastFramePerf) / 1000);
      playbackRef.current.lastFramePerf = now;

      let nextT = playbackRef.current.currentTime + dt;
      if (nextT >= effectiveTimeline.total) {
        if (isCleanMode && !cleanLoop) {
          nextT = effectiveTimeline.total;
          playbackRef.current.isPlaying = false;
          setCurrentTime(nextT);
          setIsPlaying(false);
          stopLiveSfx();
          drawPreviewAtTime(nextT);
          syncTimeUi(nextT, effectiveTimeline.total);
          return;
        } else {
          nextT = 0;
          if (soundSettings.enabled || hasFlyerCricketAudio(customization)) {
            startLiveSfxFrom(0);
          }
        }
      }
      playbackRef.current.currentTime = nextT;
      drawPreviewAtTime(nextT);
      syncTimeUi(nextT, effectiveTimeline.total);

      if (!cancelled && playbackRef.current.isPlaying) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    isPlaying,
    drawPreviewAtTime,
    syncTimeUi,
    effectiveTimeline.total,
    isCleanMode,
    cleanLoop,
    soundSettings.enabled,
    customization,
    startLiveSfxFrom,
    stopLiveSfx,
  ]);

  // Video Insert Handlers (Upload, Clear, Quick Position)
  const handleSelectVideoFile = async (file: File) => {
    setVideoLoading(true);
    setVideoLoadError(null);
    setVideoPresetNotice(null);
    const res = await loadVideoAsset(file);
    if (!res.ok) {
      setVideoLoading(false);
      setVideoLoadError(res.errorAr);
      return;
    }

    videoPreviewCtrlRef.current?.dispose();
    videoPreviewCtrlRef.current = new VideoPreviewController(
      res.objectUrl,
      res.posterCanvas,
      res.meta.displayWidth,
      res.meta.displayHeight
    );

    setVideoFile(res.file);
    setVideoMeta(res.meta);
    setVideoId(res.videoId);
    setVideoPosterCanvas(res.posterCanvas);
    setVideoThumbnails(res.thumbnailStrip);
    setVideoSoftWarning(res.softWarningAr || null);
    setVideoGreenRatio(res.greenPixelRatio);
    setVideoCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
    setVideoLoading(false);

    setCustomization((prev) => ({
      ...prev,
      videoDurationSec: res.meta.duration,
      videoTrimIn: 0,
      videoTrimOut: res.meta.duration,
      videoAudioEnabled: res.meta.hasAudio,
      videoCustomDurationEnabled: false,
      videoCustomDuration: Number((res.meta.duration / (prev.videoSpeed ?? 1.0)).toFixed(2)),
    }));
  };

  const handleClearVideoFile = () => {
    videoPreviewCtrlRef.current?.dispose();
    videoPreviewCtrlRef.current = null;
    setVideoFile(null);
    setVideoMeta(null);
    setVideoId('default-video');
    setVideoPosterCanvas(null);
    setVideoThumbnails([]);
    setVideoLoadError(null);
    setVideoSoftWarning(null);
    setVideoGreenRatio(0);
    setVideoCrop({ zoom: 1, offsetX: 0, offsetY: 0 });
    setVideoPresetNotice(null);
    setCustomization((prev) => ({
      ...prev,
      videoDurationSec: DEFAULT_VIDEO_DURATION,
      videoTrimIn: 0,
      videoTrimOut: DEFAULT_VIDEO_DURATION,
      videoAudioEnabled: true,
      videoCustomDurationEnabled: false,
      videoCustomDuration: DEFAULT_VIDEO_DURATION,
    }));
  };

  const handleSelectVideoQuickPosition = (pos: PhrasePosition) => {
    const nextBox = getDefaultVideoBoxForPosition(pos, customization.format);
    const nextBg: BackgroundMode = pos === 'fullscreen' ? 'style' : 'green';
    if (galleryActive) {
      setGalleryBgMode(nextBg);
    } else {
      setVideoBgMode(nextBg);
    }
    setCustomization((prev) => ({
      ...prev,
      position: pos,
      videoBox: nextBox,
      videoScale: 1.0,
      backgroundMode: nextBg,
      greenScreen: nextBg === 'green',
    }));
  };

  // Multiple Items (Gallery) Handlers — shared across Image & Video modes
  const loadGalleryImageAsset = async (
    file: File
  ): Promise<
    | {
        ok: true;
        poster: HTMLCanvasElement;
        displayWidth: number;
        displayHeight: number;
        greenPixelRatio: number;
      }
    | { ok: false; errorAr: string }
  > => {
    try {
      let drawable: CanvasImageSource;
      let sw = 0;
      let sh = 0;
      let bitmapToClose: ImageBitmap | null = null;

      if (typeof createImageBitmap === 'function') {
        try {
          const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
          drawable = bmp;
          sw = bmp.width;
          sh = bmp.height;
          bitmapToClose = bmp;
        } catch {
          // Fallback to HTMLImageElement below
          const objUrl = URL.createObjectURL(file);
          try {
            const img = await new Promise<HTMLImageElement>((resolve, reject) => {
              const el = new Image();
              el.onload = () => resolve(el);
              el.onerror = () => reject(new Error('Image decode failed'));
              el.src = objUrl;
            });
            drawable = img;
            sw = img.naturalWidth || img.width;
            sh = img.naturalHeight || img.height;
          } finally {
            URL.revokeObjectURL(objUrl);
          }
        }
      } else {
        const objUrl = URL.createObjectURL(file);
        try {
          const img = await new Promise<HTMLImageElement>((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Image decode failed'));
            el.src = objUrl;
          });
          drawable = img;
          sw = img.naturalWidth || img.width;
          sh = img.naturalHeight || img.height;
        } finally {
          URL.revokeObjectURL(objUrl);
        }
      }

      if (sw <= 0 || sh <= 0) {
        bitmapToClose?.close();
        return { ok: false, errorAr: `تعذر قراءة أبعاد الصورة "${file.name}".` };
      }

      const maxDim = 1920;
      const scale = Math.min(1, maxDim / Math.max(sw, sh));
      const outW = Math.max(1, Math.round(sw * scale));
      const outH = Math.max(1, Math.round(sh * scale));

      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(drawable, 0, 0, outW, outH);
      }
      bitmapToClose?.close();

      const greenPixelRatio = computeDrawableGreenRatio(canvas);
      return {
        ok: true,
        poster: canvas,
        displayWidth: sw,
        displayHeight: sh,
        greenPixelRatio,
      };
    } catch {
      return { ok: false, errorAr: `تعذر تحميل الصورة "${file.name}".` };
    }
  };

  const handleToggleGalleryEnabled = (nextEnabled: boolean) => {
    stopLiveSfx();
    if (nextEnabled) {
      const targetGalStyle = resolveGalleryStyleId(
        customization.galleryStyleId || galleryStyleId
      );
      const galMeta = getStyleMetadata(targetGalStyle);
      const nextBg: BackgroundMode = galleryBgMode || 'green';
      setGalleryStyleId(targetGalStyle);
      setGalleryBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        galleryEnabled: true,
        galleryStyleId: targetGalStyle,
        styleId: targetGalStyle,
        videoBox: prev.videoBox || DEFAULT_VIDEO_BOX,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: galMeta.defaultAccent,
        keywordColor: galMeta.defaultKeywordColor || galMeta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
      }));
      playbackRef.current.currentTime = 1.6;
      setCurrentTime(1.6);
    } else {
      galleryVideoCtrlsRef.current.forEach((ctrl) =>
        ctrl.sync({
          sourceTime: 0,
          isPlaying: false,
          speed: 1,
          audioEnabled: false,
          audioVolume: 0,
          insideClipSpan: false,
        })
      );
      if (studioMode === 'video') {
        const vMeta = getStyleMetadata(videoStyleId);
        const supported = vMeta.supportedBackgrounds || ['style', 'green'];
        const targetBg = supported.includes(videoBgMode)
          ? videoBgMode
          : vMeta.recommendedBackground || 'green';
        setCustomization((prev) => ({
          ...prev,
          galleryEnabled: false,
          styleId: videoStyleId,
          videoStyleId,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: vMeta.defaultAccent,
          keywordColor: vMeta.defaultKeywordColor || vMeta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
        }));
      } else {
        const imgMeta = getStyleMetadata(imageStyleId);
        const supported = imgMeta.supportedBackgrounds || ['style', 'green', 'black'];
        const targetBg = supported.includes(imageBgMode)
          ? imageBgMode
          : imgMeta.recommendedBackground || 'green';
        setCustomization((prev) => ({
          ...prev,
          galleryEnabled: false,
          styleId: imageStyleId,
          imageStyleId,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: imgMeta.defaultAccent,
          keywordColor: imgMeta.defaultKeywordColor || imgMeta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
        }));
      }
    }
  };

  const handleGalleryAddFiles = async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList || []).filter(
      (f) => f.type.startsWith('image/') || f.type.startsWith('video/')
    );
    if (incoming.length === 0) return;

    setGalleryLoading(true);
    setGalleryError(null);
    setGalleryPresetNotice(null);

    const currentItems = customization.galleryItems || DEFAULT_GALLERY_ITEMS;
    const isOnlyDemoPlaceholders =
      currentItems.length > 0 &&
      currentItems.every((it) => it.id.startsWith('demo-gal-') && !galleryMediaMap[it.id]);

    const workingItems: GalleryItemConfig[] = isOnlyDemoPlaceholders
      ? []
      : [...currentItems];
    let currentVideoCount = workingItems.filter((it) => it.kind === 'video').length;
    const newItems: GalleryItemConfig[] = [];
    const newMediaEntries: Record<string, GalleryRuntimeMediaEntry> = {};
    const errors: string[] = [];

    for (const file of incoming) {
      if (workingItems.length + newItems.length >= MAX_GALLERY_ITEMS) {
        errors.push(`الحد الأقصى للعناصر المتعددة هو ${MAX_GALLERY_ITEMS} عناصر فقط.`);
        break;
      }

      const isVid = file.type.startsWith('video/');
      if (isVid) {
        if (currentVideoCount >= MAX_GALLERY_VIDEOS) {
          errors.push(
            `لضمان سلاسة الأداء وجودة التصدير، الحد الأقصى هو ${MAX_GALLERY_VIDEOS} مقاطع فيديو كحد أقصى ضمن العناصر المتعددة.`
          );
          continue;
        }
        const res = await loadVideoAsset(file);
        if (!res.ok) {
          errors.push(res.errorAr);
          continue;
        }
        const itemId = `gal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const ctrl = new VideoPreviewController(
          res.objectUrl,
          res.posterCanvas,
          res.meta.displayWidth,
          res.meta.displayHeight
        );
        galleryVideoCtrlsRef.current.set(itemId, ctrl);
        currentVideoCount++;

        newItems.push({
          id: itemId,
          kind: 'video',
          fileName: file.name,
          caption: '',
          fit: 'contain',
          displayWidth: res.meta.displayWidth,
          displayHeight: res.meta.displayHeight,
          duration: res.meta.duration,
          trimIn: 0,
          trimOut: res.meta.duration,
          speed: 1.0,
          audioEnabled: false,
          audioVolume: 0.8,
          endBehavior: 'loop',
          hasAudio: res.meta.hasAudio,
          rotation: res.meta.rotation,
        });
        newMediaEntries[itemId] = {
          id: itemId,
          kind: 'video',
          poster: res.posterCanvas,
          file: res.file,
          displayWidth: res.meta.displayWidth,
          displayHeight: res.meta.displayHeight,
          greenPixelRatio: res.greenPixelRatio,
          hasAudio: res.meta.hasAudio,
          duration: res.meta.duration,
        };
      } else {
        const res = await loadGalleryImageAsset(file);
        if (!res.ok) {
          errors.push(res.errorAr);
          continue;
        }
        const itemId = `gal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        newItems.push({
          id: itemId,
          kind: 'image',
          fileName: file.name,
          caption: '',
          fit: 'contain',
          displayWidth: res.displayWidth,
          displayHeight: res.displayHeight,
        });
        newMediaEntries[itemId] = {
          id: itemId,
          kind: 'image',
          poster: res.poster,
          file,
          displayWidth: res.displayWidth,
          displayHeight: res.displayHeight,
          greenPixelRatio: res.greenPixelRatio,
        };
      }
    }

    if (newItems.length > 0) {
      setGalleryMediaMap((prev) => ({
        ...(isOnlyDemoPlaceholders ? {} : prev),
        ...newMediaEntries,
      }));
      setCustomization((prev) => ({
        ...prev,
        galleryItems: [...workingItems, ...newItems].slice(0, MAX_GALLERY_ITEMS),
      }));
    }

    if (errors.length > 0) {
      setGalleryError(Array.from(new Set(errors)).join(' '));
    }
    setGalleryLoading(false);
  };

  const handleGalleryReplaceItemFile = async (itemId: string, file: File) => {
    const isVid = file.type.startsWith('video/');
    const isImg = file.type.startsWith('image/');
    if (!isVid && !isImg) return;

    const currentItems = customization.galleryItems || DEFAULT_GALLERY_ITEMS;
    const targetItem = currentItems.find((it) => it.id === itemId);
    if (!targetItem) return;

    const otherVideoCount = currentItems.filter(
      (it) => it.id !== itemId && it.kind === 'video'
    ).length;
    if (isVid && otherVideoCount >= MAX_GALLERY_VIDEOS) {
      setGalleryError(
        `لضمان سلاسة الأداء وجودة التصدير، الحد الأقصى هو ${MAX_GALLERY_VIDEOS} مقاطع فيديو كحد أقصى ضمن العناصر المتعددة.`
      );
      return;
    }

    setGalleryLoading(true);
    setGalleryError(null);
    setGalleryPresetNotice(null);

    if (isVid) {
      const res = await loadVideoAsset(file);
      if (!res.ok) {
        setGalleryError(res.errorAr);
        setGalleryLoading(false);
        return;
      }
      galleryVideoCtrlsRef.current.get(itemId)?.dispose();
      const ctrl = new VideoPreviewController(
        res.objectUrl,
        res.posterCanvas,
        res.meta.displayWidth,
        res.meta.displayHeight
      );
      galleryVideoCtrlsRef.current.set(itemId, ctrl);

      setGalleryMediaMap((prev) => ({
        ...prev,
        [itemId]: {
          id: itemId,
          kind: 'video',
          poster: res.posterCanvas,
          file: res.file,
          displayWidth: res.meta.displayWidth,
          displayHeight: res.meta.displayHeight,
          greenPixelRatio: res.greenPixelRatio,
          hasAudio: res.meta.hasAudio,
          duration: res.meta.duration,
        },
      }));
      setCustomization((prev) => ({
        ...prev,
        galleryItems: (prev.galleryItems || DEFAULT_GALLERY_ITEMS).map((it) =>
          it.id === itemId
            ? {
                ...it,
                kind: 'video',
                fileName: file.name,
                displayWidth: res.meta.displayWidth,
                displayHeight: res.meta.displayHeight,
                duration: res.meta.duration,
                trimIn: 0,
                trimOut: res.meta.duration,
                speed: it.speed ?? 1.0,
                audioEnabled: it.audioEnabled ?? false,
                audioVolume: it.audioVolume ?? 0.8,
                endBehavior: it.endBehavior || 'loop',
                hasAudio: res.meta.hasAudio,
                rotation: res.meta.rotation,
              }
            : it
        ),
      }));
    } else {
      const res = await loadGalleryImageAsset(file);
      if (!res.ok) {
        setGalleryError(res.errorAr);
        setGalleryLoading(false);
        return;
      }
      galleryVideoCtrlsRef.current.get(itemId)?.dispose();
      galleryVideoCtrlsRef.current.delete(itemId);

      setGalleryMediaMap((prev) => ({
        ...prev,
        [itemId]: {
          id: itemId,
          kind: 'image',
          poster: res.poster,
          file,
          displayWidth: res.displayWidth,
          displayHeight: res.displayHeight,
          greenPixelRatio: res.greenPixelRatio,
        },
      }));
      setCustomization((prev) => ({
        ...prev,
        galleryItems: (prev.galleryItems || DEFAULT_GALLERY_ITEMS).map((it) =>
          it.id === itemId
            ? {
                ...it,
                kind: 'image',
                fileName: file.name,
                displayWidth: res.displayWidth,
                displayHeight: res.displayHeight,
              }
            : it
        ),
      }));
    }

    setGalleryLoading(false);
  };

  const handleGalleryUpdateItem = (
    itemId: string,
    patch: Partial<GalleryItemConfig>
  ) => {
    setCustomization((prev) => ({
      ...prev,
      galleryItems: (prev.galleryItems || DEFAULT_GALLERY_ITEMS).map((it) =>
        it.id === itemId ? { ...it, ...patch } : it
      ),
    }));
  };

  const handleGalleryDeleteItem = (itemId: string) => {
    galleryVideoCtrlsRef.current.get(itemId)?.dispose();
    galleryVideoCtrlsRef.current.delete(itemId);
    setGalleryMediaMap((prev) => {
      if (!prev[itemId]) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setCustomization((prev) => {
      const current = prev.galleryItems || DEFAULT_GALLERY_ITEMS;
      const remaining = current.filter((it) => it.id !== itemId);
      return {
        ...prev,
        galleryItems: remaining.length > 0 ? remaining : [DEFAULT_GALLERY_ITEMS[0]],
      };
    });
  };

  const handleGalleryReorderItems = (fromIdx: number, toIdx: number) => {
    setCustomization((prev) => {
      const list = [...(prev.galleryItems || DEFAULT_GALLERY_ITEMS)];
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= list.length ||
        toIdx >= list.length ||
        fromIdx === toIdx
      ) {
        return prev;
      }
      const [moved] = list.splice(fromIdx, 1);
      list.splice(toIdx, 0, moved);
      return { ...prev, galleryItems: list };
    });
  };

  // Mode Switching Handler
  const handleModeChange = (nextMode: StudioMode) => {
    if (nextMode === studioMode) return;
    stopLiveSfx();
    setStudioMode(nextMode);

    if (nextMode === 'video') {
      if (customization.galleryEnabled) {
        const targetGalStyle = resolveGalleryStyleId(
          customization.galleryStyleId || galleryStyleId
        );
        const galMeta = getStyleMetadata(targetGalStyle);
        const splitOn = Boolean(customization.splitScreenEnabled);
        let targetBg: BackgroundMode = galleryBgMode || 'green';
        if (splitOn && targetBg === 'black') targetBg = 'style';
        setGalleryBgMode(targetBg);
        setCustomization((prev) => ({
          ...prev,
          mode: 'video',
          styleId: targetGalStyle,
          galleryStyleId: targetGalStyle,
          videoBox: prev.videoBox || DEFAULT_VIDEO_BOX,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: galMeta.defaultAccent,
          keywordColor: galMeta.defaultKeywordColor || galMeta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
        }));
        playbackRef.current.currentTime = 1.6;
        setCurrentTime(1.6);
        return;
      }
      const vMeta = getStyleMetadata(videoStyleId);
      const validVideoPos: PhrasePosition =
        customization.position === 'top' || customization.position === 'bottom'
          ? 'center'
          : customization.position || 'center';
      const resolvedPos =
        customization.format === '9:16' &&
        (validVideoPos === 'left' || validVideoPos === 'right')
          ? 'center'
          : validVideoPos;
      const supported = vMeta.supportedBackgrounds || ['style', 'green'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode =
        resolvedPos === 'fullscreen' || splitOn ? 'style' : videoBgMode || 'green';
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = supported.includes('style') ? 'style' : vMeta.recommendedBackground || 'green';
      }
      setVideoBgMode(targetBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'video',
        styleId: videoStyleId,
        videoStyleId,
        position: resolvedPos,
        videoBox: prev.videoBox || getDefaultVideoBoxForPosition(resolvedPos, prev.format),
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: vMeta.defaultAccent,
        keywordColor: vMeta.defaultKeywordColor || vMeta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 1.6;
      setCurrentTime(1.6);
    } else if (nextMode === 'image') {
      if (customization.galleryEnabled) {
        const targetGalStyle = resolveGalleryStyleId(
          customization.galleryStyleId || galleryStyleId
        );
        const galMeta = getStyleMetadata(targetGalStyle);
        const splitOn = Boolean(customization.splitScreenEnabled);
        let targetBg: BackgroundMode = galleryBgMode || 'green';
        if (splitOn && targetBg === 'black') targetBg = 'style';
        setGalleryBgMode(targetBg);
        setCustomization((prev) => ({
          ...prev,
          mode: 'image',
          styleId: targetGalStyle,
          galleryStyleId: targetGalStyle,
          videoBox: prev.videoBox || DEFAULT_VIDEO_BOX,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: galMeta.defaultAccent,
          keywordColor: galMeta.defaultKeywordColor || galMeta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
        }));
        playbackRef.current.currentTime = 1.6;
        setCurrentTime(1.6);
        return;
      }
      const imgMeta = getStyleMetadata(imageStyleId);
      const validImagePos: PhrasePosition =
        customization.position === 'top' || customization.position === 'bottom'
          ? 'center'
          : customization.position || 'center';
      const supported = imgMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = imageBgMode;
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = splitOn ? 'style' : imgMeta.recommendedBackground || supported[0] || 'style';
      }

      setCustomization((prev) => ({
        ...prev,
        mode: 'image',
        styleId: imageStyleId,
        imageStyleId,
        imageFit: prev.imageFit || imgMeta.defaultImageFit || 'cover',
        position: validImagePos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: imgMeta.defaultAccent,
        keywordColor: imgMeta.defaultKeywordColor || imgMeta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 2.0;
      setCurrentTime(2.0);
    } else if (nextMode === 'branch') {
      const brMeta = getStyleMetadata(branchStyleId);
      const validBranchPos: PhrasePosition =
        customization.position === 'top' ||
        customization.position === 'bottom' ||
        customization.position?.startsWith('top-') ||
        customization.position?.startsWith('bottom-')
          ? 'center'
          : customization.position || 'center';
      const resolvedBranchPos: PhrasePosition =
        customization.format === '9:16' &&
        (validBranchPos === 'left' || validBranchPos === 'right')
          ? 'center'
          : validBranchPos;
      const supported = brMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = branchBgMode;
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = supported.includes('style') ? 'style' : brMeta.recommendedBackground || supported[0] || 'style';
      }
      setBranchBgMode(targetBg);

      setCustomization((prev) => {
        const resolvedCreature = resolveFlyerCreature(prev.flyerCreature);
        const flyerTint =
          branchStyleId === 'br_flyer'
            ? FLYER_DEFAULT_TINTS[resolvedCreature]
            : brMeta.defaultAccent;
        return {
          ...prev,
          mode: 'branch',
          styleId: branchStyleId,
          branchStyleId,
          flyerCreature: resolvedCreature,
          flyerCustomColor: false,
          flyerFlightSpeed:
            branchStyleId === 'br_flyer' &&
            Math.abs((prev.flyerFlightSpeed ?? DEFAULT_FLYER_FLIGHT_SPEED) - DEFAULT_FLYER_FLIGHT_SPEED) < 0.02
              ? DEFAULT_CALM_FLYER_SPEED
              : prev.flyerFlightSpeed,
          position: resolvedBranchPos,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: flyerTint,
          keywordColor: brMeta.defaultKeywordColor || '#FFC857',
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          quoteFontOverride: '',
        };
      });

      playbackRef.current.currentTime = 3.0;
      setCurrentTime(3.0);
    } else if (nextMode === 'lowerthird') {
      const ltMeta = getStyleMetadata(ltStyleId);
      const supported = ltMeta.supportedBackgrounds || ['style', 'green', 'black'];
      let targetBg: BackgroundMode = ltBgMode || 'green';
      if (!supported.includes(targetBg)) {
        targetBg = ltMeta.recommendedBackground || 'green';
      }
      setLtBgMode(targetBg);

      setCustomization((prev) => {
        const anchor = prev.ltAnchor || 'bottom-right';
        const ltType = prev.ltType || 'name_role';
        const nextBox =
          anchor === 'custom' && prev.ltBox
            ? clampLowerThirdBox(prev.ltBox, Boolean(prev.ltAllowOutOfMargin))
            : getLowerThirdBoxForAnchor(anchor, prev.format, ltType);
        return {
          ...prev,
          mode: 'lowerthird',
          styleId: ltStyleId,
          ltStyleId,
          ltAnchor: anchor,
          ltBox: nextBox,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: ltMeta.defaultAccent,
          keywordColor: ltMeta.defaultKeywordColor || '#FDE047',
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
          ltSecondaryColor: prev.ltSecondaryColor || '#0F172A',
          quoteFontOverride: '',
        };
      });

      playbackRef.current.currentTime = 1.6;
      setCurrentTime(1.6);
    } else if (nextMode === 'quiz') {
      const qzMeta = getStyleMetadata(quizStyleId);
      const validQuizPos: PhrasePosition =
        customization.mode === 'quiz' &&
        (customization.position === 'center' ||
          customization.position === 'right' ||
          customization.position === 'left' ||
          customization.position === 'bottom' ||
          customization.position === 'fullscreen')
          ? customization.position
          : 'fullscreen';
      const resolvedQuizPos: PhrasePosition =
        customization.format === '9:16' &&
        (validQuizPos === 'left' || validQuizPos === 'right')
          ? 'center'
          : validQuizPos;
      const supported = qzMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = quizBgMode || 'style';
      if (!splitOn && resolvedQuizPos !== 'fullscreen' && targetBg === 'style') {
        targetBg = 'green';
      }
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg =
          splitOn
            ? 'style'
            : resolvedQuizPos !== 'fullscreen'
              ? 'green'
              : qzMeta.recommendedBackground || 'style';
      }
      setQuizBgMode(targetBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'quiz',
        styleId: quizStyleId,
        quizStyleId,
        position: resolvedQuizPos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: qzMeta.defaultAccent,
        keywordColor: qzMeta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 1.8;
      setCurrentTime(1.8);
    } else if (nextMode === 'history') {
      const hMeta = getStyleMetadata(historyStyleId);
      const validHistoryPos: PhrasePosition =
        customization.mode === 'history' &&
        (customization.position === 'fullscreen' ||
          customization.position === 'center' ||
          customization.position === 'top' ||
          customization.position === 'bottom' ||
          customization.position === 'right' ||
          customization.position === 'left')
          ? customization.position
          : 'fullscreen';
      const resolvedHistoryPos: PhrasePosition =
        customization.format === '9:16' &&
        (validHistoryPos === 'left' || validHistoryPos === 'right')
          ? 'center'
          : validHistoryPos;
      const supported = hMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = historyBgMode || 'style';
      if (!splitOn && resolvedHistoryPos !== 'fullscreen' && targetBg === 'style') {
        targetBg = 'green';
      }
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg =
          splitOn
            ? 'style'
            : resolvedHistoryPos !== 'fullscreen'
              ? 'green'
              : hMeta.recommendedBackground || 'style';
      }
      setHistoryBgMode(targetBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'history',
        styleId: historyStyleId,
        historyStyleId,
        position: resolvedHistoryPos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: hMeta.defaultAccent,
        keywordColor: hMeta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 2.2;
      setCurrentTime(2.2);
    } else if (nextMode === 'stats') {
      const stMeta = getStyleMetadata(statsStyleId);
      const validStatsPos: PhrasePosition =
        customization.position?.startsWith('top-') ||
        customization.position?.startsWith('bottom-')
          ? 'center'
          : customization.position || 'center';
      const resolvedStatsPos: PhrasePosition =
        customization.format === '9:16' &&
        (validStatsPos === 'left' || validStatsPos === 'right')
          ? 'center'
          : validStatsPos;
      let targetBg: BackgroundMode = statsBgMode || 'style';
      const supported = stMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = splitOn ? 'style' : stMeta.recommendedBackground || 'style';
      }
      setStatsBgMode(targetBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'stats',
        styleId: statsStyleId,
        statsStyleId,
        position: resolvedStatsPos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: stMeta.defaultAccent,
        keywordColor: stMeta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 2.0;
      setCurrentTime(2.0);
    } else if (nextMode === 'points') {
      const ptMeta = getStyleMetadata(pointsStyleId);
      const supported = ptMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = pointsBgMode;
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = splitOn ? 'style' : ptMeta.recommendedBackground || supported[0] || 'style';
      }
      const validPointsPos: PhrasePosition =
        customization.position === 'top' ||
        customization.position === 'bottom' ||
        customization.position?.startsWith('top-') ||
        customization.position?.startsWith('bottom-')
          ? 'center'
          : customization.position || 'center';
      const supportedMarkers = ptMeta.supportedMarkerTypes || [
        'arabic-indic',
        'western',
        'bullets',
        'checks',
        'none',
      ];
      const nextMarker: PointsMarkerType =
        customization.pointsMarkerType &&
        supportedMarkers.includes(customization.pointsMarkerType)
          ? customization.pointsMarkerType
          : ptMeta.defaultMarkerType || 'arabic-indic';

      setCustomization((prev) => {
        const tlPalette =
          pointsStyleId === 'pts_timeline'
            ? TIMELINE_THEME_PALETTES[resolveTimelineTheme(prev)]
            : null;
        return {
          ...prev,
          mode: 'points',
          styleId: pointsStyleId,
          pointsStyleId,
          pointsMarkerType: nextMarker,
          position: validPointsPos,
          backgroundMode: targetBg,
          greenScreen: targetBg === 'green',
          accentColor: tlPalette ? tlPalette.accentStart : ptMeta.defaultAccent,
          keywordColor: tlPalette
            ? tlPalette.defaultKeyword
            : ptMeta.defaultKeywordColor || '#FFD400',
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          flyerCustomColor: false,
          quoteFontOverride: '',
        };
      });

      playbackRef.current.currentTime = 3.2;
      setCurrentTime(3.2);
    } else if (nextMode === 'chat') {
      const cMeta = getStyleMetadata(chatStyleId);
      const supported = cMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = chatBgMode;
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = splitOn ? 'style' : cMeta.recommendedBackground || supported[0] || 'style';
      }
      const validChatPos: PhrasePosition =
        customization.position === 'top' ||
        customization.position === 'bottom' ||
        customization.position?.startsWith('top-') ||
        customization.position?.startsWith('bottom-')
          ? 'center'
          : customization.position || 'center';

      setCustomization((prev) => ({
        ...prev,
        mode: 'chat',
        styleId: chatStyleId,
        chatStyleId,
        position: validChatPos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: cMeta.defaultAccent,
        keywordColor: cMeta.defaultKeywordColor || '#FFD166',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 2.8;
      setCurrentTime(2.8);
    } else if (nextMode === 'phrase') {
      const pMeta = getStyleMetadata(phraseStyleId);
      const supported = pMeta.supportedBackgrounds || ['style', 'green', 'black'];
      const splitOn = Boolean(customization.splitScreenEnabled);
      let targetBg: BackgroundMode = phraseBgMode;
      if (!supported.includes(targetBg) || (splitOn && targetBg === 'black')) {
        targetBg = splitOn ? 'style' : pMeta.recommendedBackground || supported[0] || 'style';
      }
      const validPhrasePos: PhrasePosition =
        customization.position?.startsWith('top-') ||
        customization.position?.startsWith('bottom-')
          ? 'center'
          : customization.position || 'center';

      setCustomization((prev) => ({
        ...prev,
        mode: 'phrase',
        styleId: phraseStyleId,
        phraseStyleId,
        position: validPhrasePos,
        backgroundMode: targetBg,
        greenScreen: targetBg === 'green',
        accentColor: pMeta.defaultAccent,
        keywordColor: pMeta.defaultKeywordColor || pMeta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      const sampleMid = 0.8 + 2.5 * 0.4;
      playbackRef.current.currentTime = sampleMid;
      setCurrentTime(sampleMid);
    } else {
      const qMeta = getStyleMetadata(quoteStyleId);
      const splitOn = Boolean(customization.splitScreenEnabled);
      const safeQuoteBg: BackgroundMode = splitOn && quoteBgMode === 'black' ? 'style' : quoteBgMode;
      if (splitOn && quoteBgMode === 'black') setQuoteBgMode('style');
      setCustomization((prev) => ({
        ...prev,
        mode: 'quote',
        styleId: quoteStyleId,
        backgroundMode: safeQuoteBg,
        greenScreen: safeQuoteBg === 'green',
        accentColor: qMeta.defaultAccent,
        keywordColor: qMeta.defaultKeywordColor || '#FFD166',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));

      playbackRef.current.currentTime = 2.4;
      setCurrentTime(2.4);
    }
  };

  // Style Selection Handler (for Quote, Phrase, Chat, Points, Image, and Video modes)
  const handleStyleSelect = (styleId: StyleId) => {
    if (!isFlyerStyleId(styleId) && isPlaying) {
      // Ensure Flyer-only cricket audio stops immediately when leaving Flyer styles
      stopLiveSfx();
    }
    const meta = getStyleMetadata(styleId);
    const supported = meta.supportedBackgrounds || ['style', 'green', 'black'];

    if (galleryActive || isGalleryStyleId(styleId)) {
      const galId = resolveGalleryStyleId(styleId);
      setGalleryStyleId(galId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || 'green';
      }
      setGalleryBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        styleId: galId,
        galleryStyleId: galId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'video') {
      const vidId = styleId as VideoStyleId;
      setVideoStyleId(vidId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = supported.includes('style') ? 'style' : meta.recommendedBackground || 'green';
      }
      setVideoBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'video',
        styleId: vidId,
        videoStyleId: vidId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'image') {
      const imgId = styleId as ImageStyleId;
      setImageStyleId(imgId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || supported[0] || 'style';
      }
      setImageBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'image',
        styleId: imgId,
        imageStyleId: imgId,
        imageFit: meta.defaultImageFit || 'cover',
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'branch') {
      const brId = styleId as BranchStyleId;
      setBranchStyleId(brId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = supported.includes('style') ? 'style' : meta.recommendedBackground || supported[0] || 'style';
      }
      setBranchBgMode(nextBg);

      const supportedLayouts = meta.supportedBranchLayouts || [
        'auto',
        'radial',
        'horizontal',
        'vertical',
      ];
      const nextLayout =
        customization.branchLayout && supportedLayouts.includes(customization.branchLayout)
          ? customization.branchLayout
          : supportedLayouts[0] || 'auto';

      setCustomization((prev) => {
        const resolvedCreature = resolveFlyerCreature(prev.flyerCreature);
        const flyerTint =
          brId === 'br_flyer'
            ? FLYER_DEFAULT_TINTS[resolvedCreature]
            : meta.defaultAccent;
        return {
          ...prev,
          mode: 'branch',
          styleId: brId,
          branchStyleId: brId,
          branchLayout: nextLayout,
          flyerCreature: resolvedCreature,
          flyerCustomColor: false,
          flyerFlightSpeed:
            brId === 'br_flyer' &&
            Math.abs((prev.flyerFlightSpeed ?? DEFAULT_FLYER_FLIGHT_SPEED) - DEFAULT_FLYER_FLIGHT_SPEED) < 0.02
              ? DEFAULT_CALM_FLYER_SPEED
              : prev.flyerFlightSpeed,
          backgroundMode: nextBg,
          greenScreen: nextBg === 'green',
          accentColor: flyerTint,
          keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          quoteFontOverride: '',
        };
      });
    } else if (studioMode === 'stats') {
      const stId = resolveStatsStyleId(styleId);
      setStatsStyleId(stId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || 'style';
      }
      setStatsBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'stats',
        styleId: stId,
        statsStyleId: stId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'lowerthird') {
      const ltId = resolveLowerThirdStyleId(styleId);
      setLtStyleId(ltId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg)) {
        nextBg = supported.includes('style') ? 'style' : meta.recommendedBackground || 'green';
      }
      setLtBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'lowerthird',
        styleId: ltId,
        ltStyleId: ltId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'quiz') {
      const qzId = resolveQuizStyleId(styleId);
      setQuizStyleId(qzId);

      const splitOn = isSplitScreenActive(customization);
      const isCompactQuiz = !splitOn && (customization.position || 'fullscreen') !== 'fullscreen';
      let nextBg = resolveBackgroundMode(customization);
      if (isCompactQuiz && nextBg === 'style') {
        nextBg = 'green';
      }
      if (!supported.includes(nextBg) || (splitOn && nextBg === 'black')) {
        nextBg = splitOn ? 'style' : isCompactQuiz ? 'green' : meta.recommendedBackground || 'style';
      }
      setQuizBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'quiz',
        styleId: qzId,
        quizStyleId: qzId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'history') {
      const hId = resolveHistoryStyleId(styleId);
      setHistoryStyleId(hId);

      const splitOn = isSplitScreenActive(customization);
      const isCompactHistory = !splitOn && (customization.position || 'fullscreen') !== 'fullscreen';
      let nextBg = resolveBackgroundMode(customization);
      if (isCompactHistory && nextBg === 'style') {
        nextBg = 'green';
      }
      if (!supported.includes(nextBg) || (splitOn && nextBg === 'black')) {
        nextBg = splitOn ? 'style' : isCompactHistory ? 'green' : meta.recommendedBackground || 'style';
      }
      setHistoryBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'history',
        styleId: hId,
        historyStyleId: hId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || '#FDE047',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'points') {
      const ptId = styleId as PointsStyleId;
      setPointsStyleId(ptId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || supported[0] || 'style';
      }
      setPointsBgMode(nextBg);

      const supportedMarkers = meta.supportedMarkerTypes || [
        'arabic-indic',
        'western',
        'bullets',
        'checks',
        'none',
      ];
      const nextMarker: PointsMarkerType =
        customization.pointsMarkerType &&
        supportedMarkers.includes(customization.pointsMarkerType)
          ? customization.pointsMarkerType
          : meta.defaultMarkerType || 'arabic-indic';

      setCustomization((prev) => {
        const curTiming = prev.pointsTiming || DEFAULT_POINTS_TIMING;
        let nextInterval = curTiming.revealInterval;
        if (ptId === 'pts_ranking' && Math.abs(nextInterval - 1.2) < 0.05) {
          nextInterval = 2.5;
        } else if (ptId !== 'pts_ranking' && Math.abs(nextInterval - 2.5) < 0.05) {
          nextInterval = 1.2;
        }
        const resolvedCreature = resolveFlyerCreature(prev.flyerCreature);
        const tlPalette =
          ptId === 'pts_timeline'
            ? TIMELINE_THEME_PALETTES[resolveTimelineTheme(prev)]
            : null;
        const flyerTint =
          ptId === 'pts_flyer'
            ? FLYER_DEFAULT_TINTS[resolvedCreature]
            : tlPalette
              ? tlPalette.accentStart
              : meta.defaultAccent;
        return {
          ...prev,
          mode: 'points',
          styleId: ptId,
          pointsStyleId: ptId,
          flyerCreature: resolvedCreature,
          flyerCustomColor: false,
          pointsMarkerType: nextMarker,
          pointsTiming: {
            ...curTiming,
            revealInterval: nextInterval,
          },
          backgroundMode: nextBg,
          greenScreen: nextBg === 'green',
          accentColor: flyerTint,
          keywordColor: tlPalette
            ? tlPalette.defaultKeyword
            : meta.defaultKeywordColor || meta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          quoteFontOverride: '',
        };
      });
    } else if (studioMode === 'chat') {
      const cId = styleId as ChatStyleId;
      setChatStyleId(cId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || supported[0] || 'style';
      }
      setChatBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'chat',
        styleId: cId,
        chatStyleId: cId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    } else if (studioMode === 'phrase') {
      const pId = styleId as PhraseStyleId;
      setPhraseStyleId(pId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || supported[0] || 'style';
      }
      setPhraseBgMode(nextBg);

      setCustomization((prev) => {
        const resolvedCreature = resolveFlyerCreature(prev.flyerCreature);
        const flyerTint =
          pId === 'phrase_flyer'
            ? FLYER_DEFAULT_TINTS[resolvedCreature]
            : meta.defaultAccent;
        return {
          ...prev,
          mode: 'phrase',
          styleId: pId,
          phraseStyleId: pId,
          flyerCreature: resolvedCreature,
          flyerCustomColor: false,
          backgroundMode: nextBg,
          greenScreen: nextBg === 'green',
          accentColor: flyerTint,
          keywordColor: meta.defaultKeywordColor || meta.defaultAccent,
          harmonizeBackground: false,
          linkKeywordToAccent: false,
          quoteFontOverride: '',
        };
      });
    } else {
      const qId = styleId as QuoteStyleId;
      setQuoteStyleId(qId);

      let nextBg = resolveBackgroundMode(customization);
      if (!supported.includes(nextBg) || (isSplitScreenActive(customization) && nextBg === 'black')) {
        nextBg = isSplitScreenActive(customization) ? 'style' : meta.recommendedBackground || 'style';
      }
      setQuoteBgMode(nextBg);

      setCustomization((prev) => ({
        ...prev,
        mode: 'quote',
        styleId: qId,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
        accentColor: meta.defaultAccent,
        keywordColor: meta.defaultKeywordColor || '#FFD166',
        harmonizeBackground: false,
        linkKeywordToAccent: false,
        flyerCustomColor: false,
        quoteFontOverride: '',
      }));
    }
  };

  // Flyer Creature Selection Handler (updates accentColor to creature default unless manually customized)
  const handleSelectFlyerCreature = (creature: FlyerCreatureId) => {
    setCustomization((prev) => {
      const nextAccent = prev.flyerCustomColor
        ? prev.accentColor
        : FLYER_DEFAULT_TINTS[creature];
      return {
        ...prev,
        flyerCreature: creature,
        accentColor: nextAccent,
        keywordColor: prev.linkKeywordToAccent
          ? deriveHarmonizedKeywordColor(nextAccent)
          : prev.keywordColor,
      };
    });
  };

  // Flyer Theme Selection Handler ('dark' | 'light' Calm White Gradient)
  const handleSelectFlyerTheme = (nextTheme: CalmStyleTheme) => {
    if (studioMode === 'points') {
      setPointsBgMode('style');
    } else if (studioMode === 'phrase') {
      setPhraseBgMode('style');
    } else if (studioMode === 'branch') {
      setBranchBgMode('style');
    }
    setCustomization((prev) => ({
      ...prev,
      flyerTheme: nextTheme,
      styleTheme: nextTheme,
      backgroundMode: 'style',
      greenScreen: false,
      harmonizeBackground: false,
      linkKeywordToAccent: false,
    }));
  };

  // Flyer Flight Speed Handler (0.4..1.4 default 0.7 for calm br_flyer/pts_flyer horizontal cards; 0.25..1.25 otherwise)
  const handleChangeFlyerFlightSpeed = (nextSpeed: number) => {
    setCustomization((prev) => {
      const calm = isCalmFlyerStyle(prev);
      const clampedSpeed = calm ? clamp(nextSpeed, 0.4, 1.4) : clamp(nextSpeed, 0.25, 1.25);
      return {
        ...prev,
        flyerFlightSpeed: clampedSpeed,
      };
    });
  };

  // Points Flyer Layout Handler ('vertical' | 'horizontal-cards') for pts_flyer
  const handleSelectPtsFlyerLayout = (nextLayout: PointsFlyerLayout) => {
    setCustomization((prev) => {
      let nextSpeed = prev.flyerFlightSpeed;
      if (
        nextLayout === 'horizontal-cards' &&
        Math.abs((prev.flyerFlightSpeed ?? DEFAULT_FLYER_FLIGHT_SPEED) - DEFAULT_FLYER_FLIGHT_SPEED) < 0.02
      ) {
        nextSpeed = DEFAULT_CALM_FLYER_SPEED;
      } else if (
        nextLayout === 'vertical' &&
        Math.abs((prev.flyerFlightSpeed ?? DEFAULT_CALM_FLYER_SPEED) - DEFAULT_CALM_FLYER_SPEED) < 0.02
      ) {
        nextSpeed = DEFAULT_FLYER_FLIGHT_SPEED;
      }
      return {
        ...prev,
        ptsFlyerLayout: nextLayout,
        flyerFlightSpeed: nextSpeed,
      };
    });
  };

  // Quiet Night Cricket Sound Handlers for Living Creature Styles
  const handleToggleFlyerCricket = (enabled: boolean) => {
    const preset = resolveFlyerCricketPreset(customization.flyerCricketPreset);
    const volume = resolveFlyerCricketVolume(customization.flyerCricketVolume);
    const nextCustom: StyleCustomization = {
      ...customization,
      flyerCricketEnabled: enabled,
      flyerCricketPreset: preset,
      flyerCricketVolume: volume,
    };
    setCustomization(nextCustom);

    if (enabled) {
      if (isPlaying) {
        startLiveSfxFrom(playbackRef.current.currentTime, nextCustom);
      } else {
        auditionCricketPreset(preset, volume, customization.seed);
      }
    } else if (isPlaying && soundSettings.enabled) {
      startLiveSfxFrom(playbackRef.current.currentTime, nextCustom);
    } else {
      stopLiveSfx();
    }
  };

  const handleSelectFlyerCricketPreset = (preset: FlyerCricketPresetId) => {
    const resolvedPreset = resolveFlyerCricketPreset(preset);
    const volume = resolveFlyerCricketVolume(customization.flyerCricketVolume);
    const nextCustom: StyleCustomization = {
      ...customization,
      flyerCricketEnabled: true,
      flyerCricketPreset: resolvedPreset,
      flyerCricketVolume: volume,
    };
    setCustomization(nextCustom);

    if (isPlaying) {
      startLiveSfxFrom(playbackRef.current.currentTime, nextCustom);
    } else {
      auditionCricketPreset(resolvedPreset, volume, customization.seed);
    }
  };

  const handleChangeFlyerCricketVolume = (volume: number) => {
    const clampedVol = resolveFlyerCricketVolume(volume);
    setCustomization((prev) => ({
      ...prev,
      flyerCricketVolume: clampedVol,
    }));
    if (liveCricketVolumeSetterRef.current) {
      liveCricketVolumeSetterRef.current(clampedVol);
    }
  };

  const handlePreviewFlyerCricket = () => {
    const preset = resolveFlyerCricketPreset(customization.flyerCricketPreset);
    const volume = resolveFlyerCricketVolume(customization.flyerCricketVolume);
    if (isPlaying) {
      startLiveSfxFrom(playbackRef.current.currentTime, {
        ...customization,
        flyerCricketEnabled: true,
        flyerCricketPreset: preset,
        flyerCricketVolume: volume,
      });
    } else {
      auditionCricketPreset(preset, volume, customization.seed);
    }
  };

  // Timeline Theme Selection Handler
  const handleSelectTimelineTheme = (nextTheme: TimelineStyleTheme) => {
    const pal = TIMELINE_THEME_PALETTES[nextTheme] || TIMELINE_THEME_PALETTES.light;
    setPointsBgMode('style');
    setCustomization((prev) => ({
      ...prev,
      timelineTheme: nextTheme,
      styleTheme: nextTheme === 'light' ? 'light' : 'dark',
      backgroundMode: 'style',
      greenScreen: false,
      accentColor: pal.accentStart,
      keywordColor: pal.defaultKeyword,
      harmonizeBackground: false,
      linkKeywordToAccent: false,
    }));
  };

  // Position Change Handler (Phrase, Chat, Points, Image, Branch, Stats, Quiz, and History modes)
  const handlePositionChange = (nextPos: PhrasePosition) => {
    if (!isSplitScreenActive(customization) && (studioMode === 'quiz' || studioMode === 'history') && nextPos !== 'fullscreen') {
      const curBg = resolveBackgroundMode(customization);
      if (curBg === 'style') {
        if (studioMode === 'quiz') setQuizBgMode('green');
        else setHistoryBgMode('green');
        setCustomization((prev) => ({
          ...prev,
          position: nextPos,
          backgroundMode: 'green',
          greenScreen: true,
        }));
        return;
      }
    }
    setCustomization((prev) => ({
      ...prev,
      position: nextPos,
    }));
  };

  // Background Mode Change Handler
  const handleBackgroundModeChange = (nextBg: BackgroundMode) => {
    const splitActive = isSplitScreenActive(customization);
    if (splitActive && nextBg === 'black') return;
    const supported = activeStyleMeta.supportedBackgrounds || ['style', 'green', 'black'];
    if (!supported.includes(nextBg)) return;
    if (
      !splitActive &&
      (studioMode === 'quiz' || studioMode === 'history') &&
      nextBg === 'style' &&
      (customization.position || 'fullscreen') !== 'fullscreen'
    ) {
      return;
    }
    if (galleryActive) {
      setGalleryBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
      return;
    }

    if (studioMode === 'lowerthird') {
      setLtBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'quiz') {
      setQuizBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'history') {
      setHistoryBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'stats') {
      setStatsBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'video') {
      setVideoBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'image') {
      setImageBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'branch') {
      setBranchBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'points') {
      setPointsBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'chat') {
      setChatBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else if (studioMode === 'phrase') {
      setPhraseBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    } else {
      setQuoteBgMode(nextBg);
      setCustomization((prev) => ({
        ...prev,
        backgroundMode: nextBg,
        greenScreen: nextBg === 'green',
      }));
    }
  };

  // Split Screen Handlers (available for all modes except Lower Thirds)
  const syncModeBgStateForSplitScreen = (nextBg: BackgroundMode) => {
    if (galleryActive) setGalleryBgMode(nextBg);
    else if (studioMode === 'quiz') setQuizBgMode(nextBg);
    else if (studioMode === 'history') setHistoryBgMode(nextBg);
    else if (studioMode === 'stats') setStatsBgMode(nextBg);
    else if (studioMode === 'video') setVideoBgMode(nextBg);
    else if (studioMode === 'image') setImageBgMode(nextBg);
    else if (studioMode === 'branch') setBranchBgMode(nextBg);
    else if (studioMode === 'points') setPointsBgMode(nextBg);
    else if (studioMode === 'chat') setChatBgMode(nextBg);
    else if (studioMode === 'phrase') setPhraseBgMode(nextBg);
    else if (studioMode === 'quote') setQuoteBgMode(nextBg);
  };

  const handleToggleSplitScreen = (enabled: boolean) => {
    if (!isSplitScreenSupportedMode(studioMode)) return;
    const curBg = resolveBackgroundMode(customization);
    const nextBg: BackgroundMode = enabled && curBg === 'black' ? 'style' : curBg;
    if (enabled && curBg === 'black') {
      syncModeBgStateForSplitScreen(nextBg);
    }
    setCustomization((prev) => ({
      ...prev,
      splitScreenEnabled: enabled,
      splitScreenSizePct: resolveSplitScreenSizePct(prev),
      backgroundMode: enabled && prev.backgroundMode === 'black' ? nextBg : prev.backgroundMode,
      greenScreen: enabled && prev.backgroundMode === 'black' ? false : prev.greenScreen,
    }));
  };

  const handleSelectSplitScreenSide = (side: SplitScreenSide) => {
    setCustomization((prev) => ({
      ...prev,
      splitScreenSide: side,
    }));
  };

  const handleChangeSplitScreenSizePct = (rawPct: number) => {
    if (!Number.isFinite(rawPct)) return;
    const clampedPct = clamp(Math.round(rawPct), SPLIT_SCREEN_MIN_PCT, SPLIT_SCREEN_MAX_PCT);
    setCustomization((prev) => ({
      ...prev,
      splitScreenSizePct: clampedPct,
    }));
  };

  // Format Change Handler (16:9 vs 9:16)
  const handleFormatChange = (nextFormat: '16:9' | '9:16') => {
    setCustomization((prev) => {
      // In 9:16, left/right positions are disabled; auto-fallback to center if currently left/right
      const nextPos =
        nextFormat === '9:16' && (prev.position === 'left' || prev.position === 'right')
          ? 'center'
          : prev.position;
      const ltAnchor = prev.ltAnchor || 'bottom-right';
      const nextLtBox =
        ltAnchor !== 'custom'
          ? getLowerThirdBoxForAnchor(ltAnchor, nextFormat, prev.ltType || 'name_role')
          : clampLowerThirdBox(
              prev.ltBox || (nextFormat === '9:16' ? DEFAULT_LT_BOX_9_16 : DEFAULT_LT_BOX_16_9),
              Boolean(prev.ltAllowOutOfMargin)
            );
      return {
        ...prev,
        format: nextFormat,
        position: nextPos,
        ltBox: nextLtBox,
      };
    });
  };

  // Wrap Selected Text in Asterisks ("★ تمييز النص المحدد")
  const handleWrapSelectionInAsterisks = () => {
    const el = textareaRef.current;
    const currentText = studioMode === 'phrase' ? phraseInput : quoteInput;
    const setText = studioMode === 'phrase' ? setPhraseInput : setQuoteInput;

    if (el && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = currentText.slice(start, end).trim();
      if (selected) {
        // If already wrapped in *...*, unwrap; otherwise wrap in *...*
        const before = currentText.slice(0, start);
        const after = currentText.slice(end);
        const updated = `${before}*${selected}*${after}`;
        setText(updated);
        setTimeout(() => {
          el.focus();
          el.setSelectionRange(start, start + selected.length + 2);
        }, 0);
        return;
      }
    }

    // Fallback if no text is currently highlighted: wrap the last unmarked word
    const trimmed = currentText.trimEnd();
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace === -1 && trimmed.length > 0) {
      if (!trimmed.startsWith('*')) {
        setText(`*${trimmed}*`);
      }
    } else if (lastSpace !== -1) {
      const lastWord = trimmed.slice(lastSpace + 1);
      if (lastWord && !lastWord.includes('*')) {
        setText(`${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`);
      }
    }
  };

  // Image Mode Caption Keyword Wrapper
  const handleWrapImageCaptionKeyword = () => {
    const el = document.getElementById('image-caption-textarea') as HTMLTextAreaElement | null;
    const curCaption = customization.imageCaption ?? DEFAULT_IMAGE_CAPTION;

    if (el && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = curCaption.slice(start, end).trim();
      if (selected) {
        const updated = `${curCaption.slice(0, start)}*${selected}*${curCaption.slice(end)}`;
        setCustomization((c) => ({ ...c, imageCaption: updated }));
        return;
      }
    }

    const trimmed = curCaption.trimEnd();
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace === -1 && trimmed.length > 0 && !trimmed.startsWith('*')) {
      setCustomization((c) => ({ ...c, imageCaption: `*${trimmed}*` }));
    } else if (lastSpace !== -1) {
      const lastWord = trimmed.slice(lastSpace + 1);
      if (lastWord && !lastWord.includes('*')) {
        setCustomization((c) => ({
          ...c,
          imageCaption: `${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`,
        }));
      }
    }
  };

  // Chat Mode Message & Timing Handlers
  const handleUpdateChatMessage = (
    id: string,
    patch: Partial<{ role: ChatRole; text: string }>
  ) => {
    setCustomization((prev) => {
      const list = prev.chatMessages || DEFAULT_CHAT_MESSAGES;
      return {
        ...prev,
        chatMessages: list.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      };
    });
  };

  const handleAddChatMessage = () => {
    setCustomization((prev) => {
      const list = prev.chatMessages || DEFAULT_CHAT_MESSAGES;
      if (list.length >= 8) return prev;
      const lastRole = list[list.length - 1]?.role || 'ai';
      const nextRole: ChatRole = lastRole === 'user' ? 'ai' : 'user';
      return {
        ...prev,
        chatMessages: [
          ...list,
          {
            id: `msg-${Date.now()}-${list.length + 1}`,
            role: nextRole,
            text:
              nextRole === 'user'
                ? 'سؤال جديد للمناقشة؟'
                : 'رد مختصر وواضح يبرز *الفكرة* الأساسية.',
          },
        ],
      };
    });
  };

  const handleDeleteChatMessage = (id: string) => {
    setCustomization((prev) => {
      const list = prev.chatMessages || DEFAULT_CHAT_MESSAGES;
      if (list.length <= 1) return prev;
      return {
        ...prev,
        chatMessages: list.filter((m) => m.id !== id),
      };
    });
  };

  const handleMoveChatMessage = (index: number, delta: -1 | 1) => {
    setCustomization((prev) => {
      const list = [...(prev.chatMessages || DEFAULT_CHAT_MESSAGES)];
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return {
        ...prev,
        chatMessages: list,
      };
    });
  };

  const handleWrapChatMessageKeyword = (id: string) => {
    const el = document.getElementById(`chat-msg-textarea-${id}`) as HTMLTextAreaElement | null;
    const list = customization.chatMessages || DEFAULT_CHAT_MESSAGES;
    const msg = list.find((m) => m.id === id);
    if (!msg) return;

    if (el && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = msg.text.slice(start, end).trim();
      if (selected) {
        const updated = `${msg.text.slice(0, start)}*${selected}*${msg.text.slice(end)}`;
        handleUpdateChatMessage(id, { text: updated });
        return;
      }
    }

    const trimmed = msg.text.trimEnd();
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace === -1 && trimmed.length > 0 && !trimmed.startsWith('*')) {
      handleUpdateChatMessage(id, { text: `*${trimmed}*` });
    } else if (lastSpace !== -1) {
      const lastWord = trimmed.slice(lastSpace + 1);
      if (lastWord && !lastWord.includes('*')) {
        handleUpdateChatMessage(id, {
          text: `${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`,
        });
      }
    }
  };

  const handleApplyQuickPaste = () => {
    const parsed = parseQuickPasteChatMessages(quickPasteInput);
    if (parsed.length > 0) {
      setCustomization((prev) => ({
        ...prev,
        chatMessages: parsed,
      }));
      setQuickPasteInput('');
    }
  };

  const handleUpdateChatTiming = (patch: Partial<ChatTimingConfig>) => {
    setCustomization((prev) => ({
      ...prev,
      chatTiming: {
        ...(prev.chatTiming || DEFAULT_CHAT_TIMING),
        ...patch,
      },
    }));
  };

  // Multi Points ("نقاط") Mode Handlers
  const handleUpdatePointsTitle = (title: string) => {
    setCustomization((prev) => ({
      ...prev,
      pointsTitle: title,
    }));
  };

  const handleWrapPointsTitleKeyword = () => {
    const el = document.getElementById('points-title-input') as HTMLInputElement | null;
    const title = customization.pointsTitle ?? DEFAULT_POINTS_TITLE;
    if (el && el.selectionStart !== null && el.selectionEnd !== null && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = title.slice(start, end).trim();
      if (selected) {
        const updated = `${title.slice(0, start)}*${selected}*${title.slice(end)}`;
        handleUpdatePointsTitle(updated);
        return;
      }
    }
    const trimmed = title.trimEnd();
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace === -1 && trimmed.length > 0 && !trimmed.startsWith('*')) {
      handleUpdatePointsTitle(`*${trimmed}*`);
    } else if (lastSpace !== -1) {
      const lastWord = trimmed.slice(lastSpace + 1);
      if (lastWord && !lastWord.includes('*')) {
        handleUpdatePointsTitle(`${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`);
      }
    }
  };

  const handleUpdatePointItem = (id: string, text: string) => {
    setCustomization((prev) => {
      const list = prev.pointsItems || DEFAULT_POINTS_ITEMS;
      return {
        ...prev,
        pointsItems: list.map((item) => (item.id === id ? { ...item, text } : item)),
      };
    });
  };

  const handleAddPointItem = () => {
    setCustomization((prev) => {
      const list = prev.pointsItems || DEFAULT_POINTS_ITEMS;
      if (list.length >= MAX_POINTS_ITEMS) return prev;
      return {
        ...prev,
        pointsItems: [
          ...list,
          {
            id: `pt-${Date.now()}-${list.length + 1}`,
            text: `نقطة جديدة رقم ${list.length + 1} تبرز *الفكرة* بوضوح`,
          },
        ],
      };
    });
  };

  const handleDeletePointItem = (id: string) => {
    setCustomization((prev) => {
      const list = prev.pointsItems || DEFAULT_POINTS_ITEMS;
      if (list.length <= 2) return prev;
      return {
        ...prev,
        pointsItems: list.filter((item) => item.id !== id),
      };
    });
  };

  const handleMovePointItem = (index: number, delta: -1 | 1) => {
    setCustomization((prev) => {
      const list = [...(prev.pointsItems || DEFAULT_POINTS_ITEMS)];
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= list.length) return prev;
      const [moved] = list.splice(index, 1);
      list.splice(targetIndex, 0, moved);
      return {
        ...prev,
        pointsItems: list,
      };
    });
  };

  const handleWrapPointItemKeyword = (id: string) => {
    const el = document.getElementById(`points-item-textarea-${id}`) as HTMLTextAreaElement | null;
    const list = customization.pointsItems || DEFAULT_POINTS_ITEMS;
    const item = list.find((it) => it.id === id);
    if (!item) return;

    if (el && el.selectionStart !== el.selectionEnd) {
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const selected = item.text.slice(start, end).trim();
      if (selected) {
        const updated = `${item.text.slice(0, start)}*${selected}*${item.text.slice(end)}`;
        handleUpdatePointItem(id, updated);
        return;
      }
    }

    const trimmed = item.text.trimEnd();
    const lastSpace = trimmed.lastIndexOf(' ');
    if (lastSpace === -1 && trimmed.length > 0 && !trimmed.startsWith('*')) {
      handleUpdatePointItem(id, `*${trimmed}*`);
    } else if (lastSpace !== -1) {
      const lastWord = trimmed.slice(lastSpace + 1);
      if (lastWord && !lastWord.includes('*')) {
        handleUpdatePointItem(id, `${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`);
      }
    }
  };

  const handleApplyPointsQuickPaste = () => {
    const parsed = parseQuickPastePointsItems(pointsQuickPasteInput);
    if (parsed.length > 0) {
      setCustomization((prev) => ({
        ...prev,
        pointsItems: parsed,
      }));
      setPointsQuickPasteInput('');
    }
  };

  const handleUpdatePointsTiming = (patch: Partial<PointsTimingConfig>) => {
    setCustomization((prev) => ({
      ...prev,
      pointsTiming: {
        ...(prev.pointsTiming || DEFAULT_POINTS_TIMING),
        ...patch,
      },
    }));
  };

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((prev) => {
          const next = !prev;
          let startT = playbackRef.current.currentTime;
          if (next && startT >= effectiveTimeline.total - 0.05) {
            startT = 0;
            playbackRef.current.currentTime = 0;
            setCurrentTime(0);
          }
          if (next) {
            startLiveSfxFrom(startT);
          } else {
            stopLiveSfx();
          }
          return next;
        });
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        playbackRef.current.currentTime = 0;
        setCurrentTime(0);
        setIsPlaying(true);
        startLiveSfxFrom(0);
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        setIsCleanMode((prev) => !prev);
      } else if (e.code === 'Escape' && isCleanMode) {
        setIsCleanMode(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [effectiveTimeline.total, isCleanMode, startLiveSfxFrom, stopLiveSfx]);

  const handleScrub = (newTime: number) => {
    stopLiveSfx(); // Always silent while scrubbing
    setIsPlaying(false);
    playbackRef.current.isPlaying = false;
    playbackRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    drawPreviewAtTime(newTime);
  };

  const handleReplay = () => {
    playbackRef.current.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(true);
    playbackRef.current.isPlaying = true;
    startLiveSfxFrom(0);
  };

  const handleStartMp4Export = async () => {
    stopLiveSfx();
    setIsPlaying(false);
    abortExportRef.current = { cancelled: false };

    if (studioMode === 'quiz' && quizSeparateMp4) {
      const qList = sanitizeQuizQuestions(customization.quizQuestions);
      if (qList.length > 1) {
        for (let qi = 0; qi < qList.length; qi++) {
          if (abortExportRef.current.cancelled) break;
          const singleQ = [qList[qi]];
          const singleCustom: StyleCustomization = {
            ...customization,
            quizQuestions: singleQ,
          };
          const singleContent = {
            ...contentObj,
            quizQuestions: singleQ,
          };
          await exportMp4Video({
            content: singleContent,
            timeline: activeTimeline,
            custom: singleCustom,
            exportSettings,
            soundSettings,
            fileNameSuffix: `q${qi + 1}`,
            onProgress: (state) => {
              const overallPct = Math.round(((qi + state.percentage / 100) / qList.length) * 100);
              if (state.status === 'completed' && qi < qList.length - 1) {
                setExportProgress({
                  ...state,
                  status: 'finalizing',
                  percentage: overallPct,
                  fileName: `[سؤال ${qi + 1}/${qList.length}] ${state.fileName || ''}`,
                });
              } else if (state.status === 'completed' && qi === qList.length - 1) {
                setExportProgress({
                  ...state,
                  status: 'completed',
                  percentage: 100,
                  fileName: `${qList.length} ملفات MP4 منفصلة (سؤال 1..${qList.length})`,
                });
              } else {
                setExportProgress({
                  ...state,
                  percentage: overallPct,
                  fileName: `[سؤال ${qi + 1}/${qList.length}] ${state.fileName || ''}`,
                });
              }
            },
            abortSignal: abortExportRef.current,
          });
          if (!abortExportRef.current.cancelled && qi < qList.length - 1) {
            await new Promise((r) => setTimeout(r, 250));
          }
        }
        return;
      }
    }

    await exportMp4Video({
      content: contentObj,
      timeline: activeTimeline,
      custom: customization,
      exportSettings,
      soundSettings,
      videoFile: studioMode === 'video' ? videoFile : undefined,
      onProgress: (state) => setExportProgress(state),
      abortSignal: abortExportRef.current,
    });
  };

  const handleStartWebMExport = async () => {
    stopLiveSfx();
    setIsPlaying(false);
    abortExportRef.current = { cancelled: false };
    await exportWebMFallback({
      content: contentObj,
      timeline: activeTimeline,
      custom: customization,
      exportSettings,
      videoFile: studioMode === 'video' ? videoFile : undefined,
      onProgress: (state) => setExportProgress(state),
      abortSignal: abortExportRef.current,
    });
  };

  const handleExportStill = async () => {
    const res = await exportStillPng({
      content: contentObj,
      timeline: activeTimeline,
      custom: customization,
      resolution: exportSettings.resolution,
    });
    setStillToast(`تم حفظ الصورة الثابتة (${res.width}×${res.height}): ${res.fileName}`);
    setTimeout(() => setStillToast(''), 4500);
  };

  // Preset Handlers
  const savePresetsToStorage = (list: StudioPreset[]) => {
    setSavedPresets(list);
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Ignore quota errors
    }
  };

  const handleSavePreset = (name: string) => {
    const { audioFile: _unused, ...serializableExport } = exportSettings;
    const newPreset: StudioPreset = {
      id: `preset-${Date.now()}`,
      name,
      createdAt: new Date().toISOString(),
      mode: studioMode,
      phraseText: phraseInput,
      chatMessages: customization.chatMessages || DEFAULT_CHAT_MESSAGES,
      chatUserLabel: customization.chatUserLabel || 'أنا',
      chatAiLabel: customization.chatAiLabel || 'الذكاء الاصطناعي',
      chatTiming: customization.chatTiming || DEFAULT_CHAT_TIMING,
      pointsTitle: customization.pointsTitle ?? DEFAULT_POINTS_TITLE,
      pointsItems: customization.pointsItems || DEFAULT_POINTS_ITEMS,
      pointsTiming: customization.pointsTiming || DEFAULT_POINTS_TIMING,
      pointsMarkerType: customization.pointsMarkerType || 'arabic-indic',
      pointsHighlightCurrent: customization.pointsHighlightCurrent ?? true,
      pointsCamera: customization.pointsCamera || DEFAULT_POINTS_CAMERA,
      pointsCameraZoom: resolvePointsCameraZoom(customization),
      timelineShape: customization.timelineShape || 'straight',
      timelineOrientation: customization.timelineOrientation || 'auto',
      timelineVerticalSide: customization.timelineVerticalSide || 'auto',
      timelineNodeScale: customization.timelineNodeScale ?? 1.0,
      timelineStemScale: customization.timelineStemScale ?? 1.0,
      timelineSpread: customization.timelineSpread ?? 1.0,
      timelineOffsetX: customization.timelineOffsetX ?? 0,
      timelineOffsetY: customization.timelineOffsetY ?? 0,
      imageCaption: customization.imageCaption ?? DEFAULT_IMAGE_CAPTION,
      imageSourceLine: customization.imageSourceLine ?? DEFAULT_IMAGE_SOURCE_LINE,
      imageFit: customization.imageFit || 'cover',
      imageScale: customization.imageScale ?? 1.0,
      imagePushIn: Boolean(customization.imagePushIn),
      newspaperKeepColor: Boolean(customization.newspaperKeepColor),
      cinematicGrade: customization.cinematicGrade ?? true,
      spotlightRegion: customization.spotlightRegion || DEFAULT_SPOTLIGHT_REGION,
      spotlightShape: customization.spotlightShape || 'circle',
      showFloatingObjects: customization.showFloatingObjects ?? true,
      flyerCreature: resolveFlyerCreature(customization.flyerCreature),
      flyerFlightSpeed: isCalmFlyerStyle(customization)
        ? resolveCalmFlyerSpeed(customization)
        : resolveFlyerFlightSpeed(customization),
      flyerCricketEnabled: Boolean(customization.flyerCricketEnabled),
      flyerCricketPreset: resolveFlyerCricketPreset(customization.flyerCricketPreset),
      flyerCricketVolume: resolveFlyerCricketVolume(customization.flyerCricketVolume),
      timelineTheme: resolveTimelineTheme(customization),
      flyerTheme: resolveFlyerTheme(customization),
      ptsFlyerLayout: resolvePointsFlyerLayout(customization),
      styleTheme: customization.styleTheme || 'dark',
      videoStyleId: customization.videoStyleId,
      videoBox: customization.videoBox || DEFAULT_VIDEO_BOX,
      videoAllowOutOfMargin: Boolean(customization.videoAllowOutOfMargin),
      videoAspectLock: customization.videoAspectLock ?? true,
      videoAdaptFrameToClip: customization.videoAdaptFrameToClip ?? true,
      videoFit: customization.videoFit || 'contain',
      videoScale: customization.videoScale ?? 1.0,
      videoCrop: { ...videoCrop },
      videoTrimIn: customization.videoTrimIn ?? 0,
      videoTrimOut: customization.videoTrimOut ?? DEFAULT_VIDEO_DURATION,
      videoSpeed: customization.videoSpeed ?? 1.0,
      videoEndBehavior: customization.videoEndBehavior || 'freeze',
      videoAudioEnabled: customization.videoAudioEnabled ?? true,
      videoAudioVolume: customization.videoAudioVolume ?? 0.85,
      videoCustomDurationEnabled: Boolean(customization.videoCustomDurationEnabled),
      videoCustomDuration: customization.videoCustomDuration,
      videoCaption: customization.videoCaption ?? DEFAULT_VIDEO_CAPTION,
      videoSourceLine: customization.videoSourceLine ?? DEFAULT_VIDEO_SOURCE_LINE,
      videoPipShape: customization.videoPipShape || 'circle',
      videoPipNameTag: customization.videoPipNameTag || '',
      galleryEnabled: Boolean(customization.galleryEnabled),
      galleryStyleId: resolveGalleryStyleId(customization.galleryStyleId || galleryStyleId),
      galleryAppearance: customization.galleryAppearance || 'stagger',
      galleryInterval: customization.galleryInterval ?? DEFAULT_GALLERY_INTERVAL,
      galleryHighlightCurrent: customization.galleryHighlightCurrent !== false,
      galleryFloatIntensity:
        customization.galleryFloatIntensity ?? DEFAULT_GALLERY_FLOAT_INTENSITY,
      galleryEndHold: customization.galleryEndHold ?? DEFAULT_GALLERY_END_HOLD,
      galleryItems: (customization.galleryItems || DEFAULT_GALLERY_ITEMS).map(
        ({ ...metaOnly }) => metaOnly
      ),
      galleryCircleMotionMode: resolveCircleMotionMode(customization.galleryCircleMotionMode),
      galleryCircleDirection: resolveCircleDirection(customization.galleryCircleDirection),
      galleryCircleSpeed: resolveCircleSpeed(customization.galleryCircleSpeed),
      galleryCircleFocusPosition: resolveCircleFocusPosition(
        customization.galleryCircleFocusPosition
      ),
      galleryCircleShowTrack:
        customization.galleryCircleShowTrack ?? DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
      galleryCircleRingThickness: resolveCircleRingThickness(
        customization.galleryCircleRingThickness
      ),
      galleryCircleDoubleOrbit: Boolean(customization.galleryCircleDoubleOrbit),
      galleryCircleHubTitle: customization.galleryCircleHubTitle ?? DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
      branchStyleId: resolveBranchStyleId(customization.branchStyleId || branchStyleId),
      branchLayout: customization.branchLayout || 'auto',
      branchCamera: resolveBranchCameraMode(customization),
      branchCameraZoom: resolveBranchCameraZoom(customization),
      branchHighlightCurrent: customization.branchHighlightCurrent ?? true,
      branchTreeTheme: resolveBranchTreeTheme(customization),
      branchLeafPalette: resolveBranchTreeTheme(customization),
      branchMetroPalette: resolveBranchMetroPalette(customization),
      branchMetroTrainPulse: resolveBranchMetroTrainPulse(customization),
      pointsRankingTheme: resolvePointsRankingTheme(customization),
      branchData: customization.branchData || DEFAULT_BRANCH_DATA,
      branchTiming: customization.branchTiming || DEFAULT_BRANCH_TIMING,
      statsStyleId: resolveStatsStyleId(customization.statsStyleId || statsStyleId),
      statsTitle: customization.statsTitle ?? DEFAULT_STATS_TITLE,
      statsSource: customization.statsSource ?? DEFAULT_STATS_SOURCE,
      statsRows: customization.statsRows || DEFAULT_STATS_ROWS,
      statsFormat: customization.statsFormat || DEFAULT_STATS_FORMAT,
      statsTiming: customization.statsTiming || DEFAULT_STATS_TIMING,
      statsPalette: customization.statsPalette || 'aurora',
      statsCounterLayout: customization.statsCounterLayout || 'sequence',
      statsRingsConcentric: Boolean(customization.statsRingsConcentric),
      statsBarsSortDesc: Boolean(customization.statsBarsSortDesc),
      statsLineFlipAxis: Boolean(customization.statsLineFlipAxis),
      ltStyleId: resolveLowerThirdStyleId(customization.ltStyleId || ltStyleId),
      ltType: customization.ltType || 'name_role',
      ltMainText: customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      ltSecondaryText: customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      ltTagText: customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      ltChapterNumber: customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
      ltAnchor: customization.ltAnchor || 'bottom-right',
      ltBox: customization.ltBox || DEFAULT_LT_BOX_16_9,
      ltMirror: Boolean(customization.ltMirror),
      ltAllowOutOfMargin: Boolean(customization.ltAllowOutOfMargin),
      ltAspectLock: Boolean(customization.ltAspectLock),
      ltAvatarEnabled: customization.ltAvatarEnabled !== false,
      ltAvatarShape: customization.ltAvatarShape || 'circle',
      ltTiming: customization.ltTiming || DEFAULT_LT_TIMING,
      ltSecondaryColor: customization.ltSecondaryColor || '#0F172A',
      quizStyleId: resolveQuizStyleId(customization.quizStyleId || quizStyleId),
      quizQuestions: customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
      quizTiming: customization.quizTiming || DEFAULT_QUIZ_TIMING,
      quizMarkerType: customization.quizMarkerType || 'arabic-letters',
      quizShowProgress: customization.quizShowProgress !== false,
      quizCorrectColor: customization.quizCorrectColor || '#22C55E',
      quizWrongColor: customization.quizWrongColor || '#EF4444',
      historyStyleId: resolveHistoryStyleId(customization.historyStyleId || historyStyleId),
      historyTitle: customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
      historyEvents: customization.historyEvents || DEFAULT_HISTORY_EVENTS,
      historyEras: customization.historyEras || DEFAULT_HISTORY_ERAS,
      historyTiming: customization.historyTiming || DEFAULT_HISTORY_TIMING,
      historySpacing: customization.historySpacing || 'equal',
      historyDirection: customization.historyDirection || 'horizontal-rtl',
      historyCamera: resolveHistoryCameraMode(customization),
      historyCameraZoom: resolveHistoryCameraZoom(customization),
      historyDigits: customization.historyDigits || 'arabic-indic',
      timeline: activeTimeline,
      customization: {
        ...customization,
        galleryEnabled: Boolean(customization.galleryEnabled),
        galleryStyleId: resolveGalleryStyleId(customization.galleryStyleId || galleryStyleId),
        galleryAppearance: customization.galleryAppearance || 'stagger',
        galleryInterval: customization.galleryInterval ?? DEFAULT_GALLERY_INTERVAL,
        galleryHighlightCurrent: customization.galleryHighlightCurrent !== false,
        galleryFloatIntensity:
          customization.galleryFloatIntensity ?? DEFAULT_GALLERY_FLOAT_INTENSITY,
        galleryEndHold: customization.galleryEndHold ?? DEFAULT_GALLERY_END_HOLD,
        galleryItems: (customization.galleryItems || DEFAULT_GALLERY_ITEMS).map(
          ({ ...metaOnly }) => metaOnly
        ),
        galleryCircleMotionMode: resolveCircleMotionMode(customization.galleryCircleMotionMode),
        galleryCircleDirection: resolveCircleDirection(customization.galleryCircleDirection),
        galleryCircleSpeed: resolveCircleSpeed(customization.galleryCircleSpeed),
        galleryCircleFocusPosition: resolveCircleFocusPosition(
          customization.galleryCircleFocusPosition
        ),
        galleryCircleShowTrack:
          customization.galleryCircleShowTrack ?? DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
        galleryCircleRingThickness: resolveCircleRingThickness(
          customization.galleryCircleRingThickness
        ),
        galleryCircleDoubleOrbit: Boolean(customization.galleryCircleDoubleOrbit),
        galleryCircleHubTitle:
          customization.galleryCircleHubTitle ?? DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
        pointsCamera: customization.pointsCamera || DEFAULT_POINTS_CAMERA,
        pointsCameraZoom: resolvePointsCameraZoom(customization),
        branchStyleId: resolveBranchStyleId(customization.branchStyleId || branchStyleId),
        branchLayout: customization.branchLayout || 'auto',
        branchCamera: resolveBranchCameraMode(customization),
        branchCameraZoom: resolveBranchCameraZoom(customization),
        branchHighlightCurrent: customization.branchHighlightCurrent ?? true,
        branchTreeTheme: resolveBranchTreeTheme(customization),
        branchLeafPalette: resolveBranchTreeTheme(customization),
        branchMetroPalette: resolveBranchMetroPalette(customization),
        branchMetroTrainPulse: resolveBranchMetroTrainPulse(customization),
        branchData: customization.branchData || DEFAULT_BRANCH_DATA,
        branchTiming: customization.branchTiming || DEFAULT_BRANCH_TIMING,
        statsStyleId: resolveStatsStyleId(customization.statsStyleId || statsStyleId),
        statsTitle: customization.statsTitle ?? DEFAULT_STATS_TITLE,
        statsSource: customization.statsSource ?? DEFAULT_STATS_SOURCE,
        statsRows: customization.statsRows || DEFAULT_STATS_ROWS,
        statsFormat: customization.statsFormat || DEFAULT_STATS_FORMAT,
        statsTiming: customization.statsTiming || DEFAULT_STATS_TIMING,
        statsPalette: customization.statsPalette || 'aurora',
        statsCounterLayout: customization.statsCounterLayout || 'sequence',
        statsRingsConcentric: Boolean(customization.statsRingsConcentric),
        statsBarsSortDesc: Boolean(customization.statsBarsSortDesc),
        statsLineFlipAxis: Boolean(customization.statsLineFlipAxis),
        ltStyleId: resolveLowerThirdStyleId(customization.ltStyleId || ltStyleId),
        ltType: customization.ltType || 'name_role',
        ltMainText: customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
        ltSecondaryText: customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
        ltTagText: customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
        ltChapterNumber: customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
        ltAnchor: customization.ltAnchor || 'bottom-right',
        ltBox: customization.ltBox || DEFAULT_LT_BOX_16_9,
        ltMirror: Boolean(customization.ltMirror),
        ltAllowOutOfMargin: Boolean(customization.ltAllowOutOfMargin),
        ltAspectLock: Boolean(customization.ltAspectLock),
        ltAvatarEnabled: customization.ltAvatarEnabled !== false,
        ltAvatarShape: customization.ltAvatarShape || 'circle',
        ltTiming: customization.ltTiming || DEFAULT_LT_TIMING,
        ltSecondaryColor: customization.ltSecondaryColor || '#0F172A',
        quizStyleId: resolveQuizStyleId(customization.quizStyleId || quizStyleId),
        quizQuestions: customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
        quizTiming: customization.quizTiming || DEFAULT_QUIZ_TIMING,
        quizMarkerType: customization.quizMarkerType || 'arabic-letters',
        quizShowProgress: customization.quizShowProgress !== false,
        quizCorrectColor: customization.quizCorrectColor || '#22C55E',
        quizWrongColor: customization.quizWrongColor || '#EF4444',
        historyStyleId: resolveHistoryStyleId(customization.historyStyleId || historyStyleId),
        historyTitle: customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
        historyEvents: customization.historyEvents || DEFAULT_HISTORY_EVENTS,
        historyEras: customization.historyEras || DEFAULT_HISTORY_ERAS,
        historyTiming: customization.historyTiming || DEFAULT_HISTORY_TIMING,
        historySpacing: customization.historySpacing || 'equal',
        historyDirection: customization.historyDirection || 'horizontal-rtl',
        historyCamera: resolveHistoryCameraMode(customization),
        historyCameraZoom: resolveHistoryCameraZoom(customization),
        historyDigits: customization.historyDigits || 'arabic-indic',
        flyerCreature: resolveFlyerCreature(customization.flyerCreature),
        flyerFlightSpeed: isCalmFlyerStyle(customization)
          ? resolveCalmFlyerSpeed(customization)
          : resolveFlyerFlightSpeed(customization),
        flyerCricketEnabled: Boolean(customization.flyerCricketEnabled),
        flyerCricketPreset: resolveFlyerCricketPreset(customization.flyerCricketPreset),
        flyerCricketVolume: resolveFlyerCricketVolume(customization.flyerCricketVolume),
        timelineTheme: resolveTimelineTheme(customization),
        flyerTheme: resolveFlyerTheme(customization),
        ptsFlyerLayout: resolvePointsFlyerLayout(customization),
        pointsRankingTheme: resolvePointsRankingTheme(customization),
        pointsStaticReveal: Boolean(customization.pointsStaticReveal),
        splitScreenEnabled: Boolean(customization.splitScreenEnabled),
        splitScreenSide: customization.splitScreenSide,
        splitScreenSizePct: resolveSplitScreenSizePct(customization),
      },
      pointsStaticReveal: Boolean(customization.pointsStaticReveal),
      splitScreenEnabled: Boolean(customization.splitScreenEnabled),
      splitScreenSide: customization.splitScreenSide,
      splitScreenSizePct: resolveSplitScreenSizePct(customization),
      exportSettings: serializableExport,
      quotationMarks,
      soundSettings,
    };
    savePresetsToStorage([newPreset, ...savedPresets]);
  };

  const handleLoadPreset = (preset: StudioPreset) => {
    const targetMode: StudioMode = preset.mode || preset.customization.mode || 'quote';
    const loadedGalleryEnabled = Boolean(
      preset.galleryEnabled ?? preset.customization.galleryEnabled
    );
    const loadedGalleryStyleId = resolveGalleryStyleId(
      preset.galleryStyleId ||
        preset.customization.galleryStyleId ||
        (isGalleryStyleId(preset.customization.styleId)
          ? preset.customization.styleId
          : DEFAULT_GALLERY_STYLE_ID)
    );
    const loadedGalleryActive =
      (targetMode === 'image' || targetMode === 'video') && loadedGalleryEnabled;

    setStudioMode(targetMode);
    if (loadedGalleryActive) {
      setGalleryStyleId(loadedGalleryStyleId);
      const loadedBg: BackgroundMode =
        preset.customization.backgroundMode === 'style' ||
        preset.customization.backgroundMode === 'black' ||
        preset.customization.backgroundMode === 'green'
          ? preset.customization.backgroundMode
          : 'green';
      setGalleryBgMode(loadedBg);
      // Clear runtime media files (files are never stored in presets) & notify user to re-select
      galleryVideoCtrlsRef.current.forEach((ctrl) => ctrl.dispose());
      galleryVideoCtrlsRef.current.clear();
      setGalleryMediaMap({});
      setGalleryPresetNotice(
        'تم تحميل إعدادات قالب «عناصر متعددة» بنجاح. يُرجى إعادة اختيار ملفات الصور والفيديوهات (لا تُحفظ الملفات داخل القوالب).'
      );
    } else {
      setGalleryPresetNotice(null);
    }
    if (targetMode === 'video') {
      setVideoTimeline(preset.timeline || DEFAULT_VIDEO_TIMELINE);
      if (preset.videoStyleId || preset.customization.videoStyleId) {
        setVideoStyleId((preset.videoStyleId || preset.customization.videoStyleId) as VideoStyleId);
      } else if (preset.customization.styleId.startsWith('vid_')) {
        setVideoStyleId(preset.customization.styleId as VideoStyleId);
      }
      const presetBg = preset.customization.backgroundMode === 'style' ? 'style' : 'green';
      setVideoBgMode(presetBg);
      if (preset.videoCrop) {
        setVideoCrop(preset.videoCrop);
      }
      if (!videoFile) {
        setVideoPresetNotice(
          'تم تحميل إعدادات قالب الفيديو بنجاح. ارفع مقطع الفيديو الخاص بك لاستبدال المقطع التجريبي (لا تُحفظ ملفات الفيديو داخل القوالب).'
        );
      }
    } else if (targetMode === 'image') {
      setImageTimeline(preset.timeline || DEFAULT_IMAGE_TIMELINE);
      if (preset.customization.imageStyleId) {
        setImageStyleId(preset.customization.imageStyleId);
      } else if (preset.customization.styleId.startsWith('img_')) {
        setImageStyleId(preset.customization.styleId as ImageStyleId);
      }
      if (preset.customization.backgroundMode) {
        setImageBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'stats') {
      const safeStatsId = resolveStatsStyleId(
        preset.statsStyleId ||
          preset.customization.statsStyleId ||
          (preset.customization.styleId.startsWith('num_') ? preset.customization.styleId : 'num_counter')
      );
      setStatsStyleId(safeStatsId);
      if (preset.customization.backgroundMode) {
        setStatsBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'branch') {
      const safeBranchId = resolveBranchStyleId(
        preset.branchStyleId ||
          preset.customization.branchStyleId ||
          (preset.customization.styleId.startsWith('br_') ? preset.customization.styleId : 'br_flyer')
      );
      setBranchStyleId(safeBranchId);
      if (preset.customization.backgroundMode) {
        setBranchBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'lowerthird') {
      const safeLtId = resolveLowerThirdStyleId(
        preset.ltStyleId ||
          preset.customization.ltStyleId ||
          (preset.customization.styleId.startsWith('lt_') ? preset.customization.styleId : 'lt_bar')
      );
      setLtStyleId(safeLtId);
      setLtBgMode(preset.customization.backgroundMode || 'green');
    } else if (targetMode === 'quiz') {
      const safeQuizId = resolveQuizStyleId(
        preset.quizStyleId ||
          preset.customization.quizStyleId ||
          (preset.customization.styleId.startsWith('quiz_') ? preset.customization.styleId : 'quiz_stage')
      );
      setQuizStyleId(safeQuizId);
      if (preset.customization.backgroundMode) {
        setQuizBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'points') {
      if (preset.customization.pointsStyleId) {
        setPointsStyleId(preset.customization.pointsStyleId);
      } else if (
        preset.customization.styleId.startsWith('pts_')
      ) {
        setPointsStyleId(preset.customization.styleId as PointsStyleId);
      }
      if (preset.customization.backgroundMode) {
        setPointsBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'chat') {
      if (preset.customization.chatStyleId) {
        setChatStyleId(preset.customization.chatStyleId);
      } else if (preset.customization.styleId.startsWith('chat_')) {
        setChatStyleId(preset.customization.styleId as ChatStyleId);
      }
      if (preset.customization.backgroundMode) {
        setChatBgMode(preset.customization.backgroundMode);
      }
    } else if (targetMode === 'phrase') {
      setPhraseTimeline(preset.timeline);
      if (preset.phraseText) {
        setPhraseInput(preset.phraseText);
        setDebouncedPhrase(preset.phraseText);
      }
      if (preset.customization.phraseStyleId) {
        setPhraseStyleId(preset.customization.phraseStyleId);
      }
      if (preset.customization.backgroundMode) {
        setPhraseBgMode(preset.customization.backgroundMode);
      }
    } else {
      setQuoteTimeline(preset.timeline);
      setQuoteStyleId(preset.customization.styleId as QuoteStyleId);
      if (preset.customization.backgroundMode) {
        setQuoteBgMode(preset.customization.backgroundMode);
      }
    }
    const loadedCreature = resolveFlyerCreature(
      preset.flyerCreature || preset.customization.flyerCreature
    );
    const loadedBranchStyleId = resolveBranchStyleId(
      preset.branchStyleId ||
        preset.customization.branchStyleId ||
        (preset.customization.styleId.startsWith('br_') ? preset.customization.styleId : 'br_flyer')
    );
    const loadedPtsFlyerLayout = resolvePointsFlyerLayout(
      preset.ptsFlyerLayout || preset.customization.ptsFlyerLayout
    );
    const loadedIsCalm = isCalmFlyerStyle({
      mode: targetMode,
      styleId: targetMode === 'branch' ? loadedBranchStyleId : preset.customization.styleId,
      branchStyleId: loadedBranchStyleId,
      pointsStyleId: preset.customization.pointsStyleId,
      ptsFlyerLayout: loadedPtsFlyerLayout,
    });
    const loadedRawSpeed = preset.flyerFlightSpeed ?? preset.customization.flyerFlightSpeed;
    const loadedTreeTheme = resolveBranchTreeTheme(
      preset.branchTreeTheme ||
        preset.customization.branchTreeTheme ||
        preset.branchLeafPalette ||
        preset.customization.branchLeafPalette
    );
    const loadedMetroPalette = resolveBranchMetroPalette(
      preset.branchMetroPalette || preset.customization.branchMetroPalette
    );
    const loadedSplitEnabled =
      Boolean(preset.splitScreenEnabled ?? preset.customization.splitScreenEnabled) &&
      isSplitScreenSupportedMode(targetMode);
    const loadedSplitSide =
      preset.splitScreenSide ?? preset.customization.splitScreenSide;
    const loadedSplitSizePct = resolveSplitScreenSizePct({
      splitScreenSizePct:
        preset.splitScreenSizePct ?? preset.customization.splitScreenSizePct,
    });
    const rawLoadedBg: BackgroundMode =
      preset.customization.backgroundMode === 'style' ||
      preset.customization.backgroundMode === 'black' ||
      preset.customization.backgroundMode === 'green'
        ? preset.customization.backgroundMode
        : preset.customization.greenScreen
          ? 'green'
          : 'style';
    const loadedSafeBg: BackgroundMode =
      (targetMode === 'video' && rawLoadedBg === 'black')
        ? 'green'
        : loadedSplitEnabled && rawLoadedBg === 'black'
          ? 'style'
          : rawLoadedBg;
    if (loadedSplitEnabled && rawLoadedBg === 'black') {
      if (loadedGalleryActive) setGalleryBgMode('style');
      else if (targetMode === 'stats') setStatsBgMode('style');
      else if (targetMode === 'branch') setBranchBgMode('style');
      else if (targetMode === 'quiz') setQuizBgMode('style');
      else if (targetMode === 'history') setHistoryBgMode('style');
      else if (targetMode === 'points') setPointsBgMode('style');
      else if (targetMode === 'chat') setChatBgMode('style');
      else if (targetMode === 'phrase') setPhraseBgMode('style');
      else if (targetMode === 'image') setImageBgMode('style');
      else if (targetMode === 'quote') setQuoteBgMode('style');
    }
    setCustomization({
      ...preset.customization,
      mode: targetMode,
      styleId: targetMode === 'branch' ? loadedBranchStyleId : preset.customization.styleId,
      backgroundMode: loadedSafeBg,
      greenScreen: loadedSafeBg === 'green',
      splitScreenEnabled: loadedSplitEnabled,
      splitScreenSide: loadedSplitSide,
      splitScreenSizePct: loadedSplitSizePct,
      flyerCreature: loadedCreature,
      flyerFlightSpeed: loadedIsCalm
        ? resolveCalmFlyerSpeed({ flyerFlightSpeed: loadedRawSpeed })
        : resolveFlyerFlightSpeed({ flyerFlightSpeed: loadedRawSpeed }),
      flyerCricketEnabled: Boolean(
        preset.flyerCricketEnabled ?? preset.customization.flyerCricketEnabled
      ),
      flyerCricketPreset: resolveFlyerCricketPreset(
        preset.flyerCricketPreset ?? preset.customization.flyerCricketPreset
      ),
      flyerCricketVolume: resolveFlyerCricketVolume(
        preset.flyerCricketVolume ?? preset.customization.flyerCricketVolume
      ),
      timelineTheme:
        preset.timelineTheme ||
        preset.customization.timelineTheme ||
        preset.styleTheme ||
        preset.customization.styleTheme ||
        'dark',
      flyerTheme:
        preset.flyerTheme ||
        preset.customization.flyerTheme ||
        preset.styleTheme ||
        preset.customization.styleTheme ||
        'dark',
      ptsFlyerLayout: resolvePointsFlyerLayout(
        preset.ptsFlyerLayout || preset.customization.ptsFlyerLayout
      ),
      pointsRankingTheme: resolvePointsRankingTheme(
        preset.pointsRankingTheme || preset.customization.pointsRankingTheme
      ),
      pointsStaticReveal: Boolean(
        preset.pointsStaticReveal ?? preset.customization.pointsStaticReveal
      ),
      styleTheme:
        preset.styleTheme ||
        preset.customization.styleTheme ||
        (preset.timelineTheme === 'light' ? 'light' : undefined) ||
        preset.flyerTheme ||
        'dark',
      chatMessages:
        preset.chatMessages ||
        preset.customization.chatMessages ||
        DEFAULT_CHAT_MESSAGES,
      chatUserLabel:
        preset.chatUserLabel || preset.customization.chatUserLabel || 'أنا',
      chatAiLabel:
        preset.chatAiLabel || preset.customization.chatAiLabel || 'الذكاء الاصطناعي',
      chatTiming:
        preset.chatTiming || preset.customization.chatTiming || DEFAULT_CHAT_TIMING,
      pointsTitle:
        preset.pointsTitle ??
        preset.customization.pointsTitle ??
        DEFAULT_POINTS_TITLE,
      pointsItems:
        preset.pointsItems ||
        preset.customization.pointsItems ||
        DEFAULT_POINTS_ITEMS,
      pointsTiming:
        preset.pointsTiming ||
        preset.customization.pointsTiming ||
        DEFAULT_POINTS_TIMING,
      pointsMarkerType:
        preset.pointsMarkerType ||
        preset.customization.pointsMarkerType ||
        'arabic-indic',
      pointsHighlightCurrent:
        preset.pointsHighlightCurrent ??
        preset.customization.pointsHighlightCurrent ??
        true,
      timelineShape:
        preset.timelineShape ||
        preset.customization.timelineShape ||
        'straight',
      timelineOrientation:
        preset.timelineOrientation ||
        preset.customization.timelineOrientation ||
        'auto',
      timelineVerticalSide:
        preset.timelineVerticalSide ||
        preset.customization.timelineVerticalSide ||
        'auto',
      timelineNodeScale:
        preset.timelineNodeScale ??
        preset.customization.timelineNodeScale ??
        1.0,
      timelineStemScale:
        preset.timelineStemScale ??
        preset.customization.timelineStemScale ??
        1.0,
      timelineSpread:
        preset.timelineSpread ??
        preset.customization.timelineSpread ??
        1.0,
      timelineOffsetX:
        preset.timelineOffsetX ??
        preset.customization.timelineOffsetX ??
        0,
      timelineOffsetY:
        preset.timelineOffsetY ??
        preset.customization.timelineOffsetY ??
        0,
      imageCaption:
        preset.imageCaption ??
        preset.customization.imageCaption ??
        DEFAULT_IMAGE_CAPTION,
      imageSourceLine:
        preset.imageSourceLine ??
        preset.customization.imageSourceLine ??
        DEFAULT_IMAGE_SOURCE_LINE,
      imageFit:
        preset.imageFit ||
        preset.customization.imageFit ||
        'cover',
      imageScale:
        preset.imageScale ??
        preset.customization.imageScale ??
        1.0,
      imagePushIn:
        preset.imagePushIn ??
        preset.customization.imagePushIn ??
        false,
      newspaperKeepColor:
        preset.newspaperKeepColor ??
        preset.customization.newspaperKeepColor ??
        false,
      cinematicGrade:
        preset.cinematicGrade ??
        preset.customization.cinematicGrade ??
        true,
      spotlightRegion:
        preset.spotlightRegion ||
        preset.customization.spotlightRegion ||
        DEFAULT_SPOTLIGHT_REGION,
      spotlightShape:
        preset.spotlightShape ||
        preset.customization.spotlightShape ||
        'circle',
      showFloatingObjects:
        preset.showFloatingObjects ??
        preset.customization.showFloatingObjects ??
        true,
      videoStyleId:
        preset.videoStyleId ||
        preset.customization.videoStyleId ||
        'vid_floating',
      videoBox:
        preset.videoBox ||
        preset.customization.videoBox ||
        DEFAULT_VIDEO_BOX,
      videoAllowOutOfMargin:
        preset.videoAllowOutOfMargin ??
        preset.customization.videoAllowOutOfMargin ??
        false,
      videoAspectLock:
        preset.videoAspectLock ??
        preset.customization.videoAspectLock ??
        true,
      videoAdaptFrameToClip:
        preset.videoAdaptFrameToClip ??
        preset.customization.videoAdaptFrameToClip ??
        true,
      videoFit:
        preset.videoFit ||
        preset.customization.videoFit ||
        'contain',
      videoScale:
        preset.videoScale ??
        preset.customization.videoScale ??
        1.0,
      videoTrimIn:
        preset.videoTrimIn ??
        preset.customization.videoTrimIn ??
        0,
      videoTrimOut:
        preset.videoTrimOut ??
        preset.customization.videoTrimOut ??
        (videoMeta?.duration || DEFAULT_VIDEO_DURATION),
      videoSpeed:
        preset.videoSpeed ??
        preset.customization.videoSpeed ??
        1.0,
      videoEndBehavior:
        preset.videoEndBehavior ||
        preset.customization.videoEndBehavior ||
        'freeze',
      videoAudioEnabled:
        preset.videoAudioEnabled ??
        preset.customization.videoAudioEnabled ??
        true,
      videoAudioVolume:
        preset.videoAudioVolume ??
        preset.customization.videoAudioVolume ??
        0.85,
      videoCustomDurationEnabled:
        preset.videoCustomDurationEnabled ??
        preset.customization.videoCustomDurationEnabled ??
        false,
      videoCustomDuration:
        preset.videoCustomDuration ??
        preset.customization.videoCustomDuration,
      videoCaption:
        preset.videoCaption ??
        preset.customization.videoCaption ??
        DEFAULT_VIDEO_CAPTION,
      videoSourceLine:
        preset.videoSourceLine ??
        preset.customization.videoSourceLine ??
        DEFAULT_VIDEO_SOURCE_LINE,
      videoPipShape:
        preset.videoPipShape ||
        preset.customization.videoPipShape ||
        'circle',
      videoPipNameTag:
        preset.videoPipNameTag ??
        preset.customization.videoPipNameTag ??
        '',
      galleryEnabled: loadedGalleryEnabled,
      galleryStyleId: loadedGalleryStyleId,
      galleryAppearance:
        preset.galleryAppearance ||
        preset.customization.galleryAppearance ||
        'stagger',
      galleryInterval:
        preset.galleryInterval ??
        preset.customization.galleryInterval ??
        DEFAULT_GALLERY_INTERVAL,
      galleryHighlightCurrent:
        preset.galleryHighlightCurrent ??
        preset.customization.galleryHighlightCurrent ??
        true,
      galleryFloatIntensity:
        preset.galleryFloatIntensity ??
        preset.customization.galleryFloatIntensity ??
        DEFAULT_GALLERY_FLOAT_INTENSITY,
      galleryEndHold:
        preset.galleryEndHold ??
        preset.customization.galleryEndHold ??
        DEFAULT_GALLERY_END_HOLD,
      galleryItems:
        preset.galleryItems ||
        preset.customization.galleryItems ||
        DEFAULT_GALLERY_ITEMS,
      galleryCircleMotionMode: resolveCircleMotionMode(
        preset.galleryCircleMotionMode ?? preset.customization.galleryCircleMotionMode
      ),
      galleryCircleDirection: resolveCircleDirection(
        preset.galleryCircleDirection ?? preset.customization.galleryCircleDirection
      ),
      galleryCircleSpeed: resolveCircleSpeed(
        preset.galleryCircleSpeed ?? preset.customization.galleryCircleSpeed
      ),
      galleryCircleFocusPosition: resolveCircleFocusPosition(
        preset.galleryCircleFocusPosition ?? preset.customization.galleryCircleFocusPosition
      ),
      galleryCircleShowTrack:
        preset.galleryCircleShowTrack ??
        preset.customization.galleryCircleShowTrack ??
        DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
      galleryCircleRingThickness: resolveCircleRingThickness(
        preset.galleryCircleRingThickness ?? preset.customization.galleryCircleRingThickness
      ),
      galleryCircleDoubleOrbit: Boolean(
        preset.galleryCircleDoubleOrbit ?? preset.customization.galleryCircleDoubleOrbit
      ),
      galleryCircleHubTitle:
        preset.galleryCircleHubTitle ??
        preset.customization.galleryCircleHubTitle ??
        DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
      pointsCamera:
        preset.pointsCamera ||
        preset.customization.pointsCamera ||
        DEFAULT_POINTS_CAMERA,
      pointsCameraZoom: resolvePointsCameraZoom({
        pointsCameraZoom:
          preset.pointsCameraZoom ?? preset.customization.pointsCameraZoom,
      }),
      branchStyleId: loadedBranchStyleId,
      branchLayout:
        preset.branchLayout ||
        preset.customization.branchLayout ||
        'auto',
      branchCamera: resolveBranchCameraMode({
        branchCamera:
          preset.branchCamera ||
          preset.customization.branchCamera,
      }),
      branchCameraZoom: resolveBranchCameraZoom({
        branchCameraZoom:
          preset.branchCameraZoom ?? preset.customization.branchCameraZoom,
      }),
      branchHighlightCurrent:
        preset.branchHighlightCurrent ??
        preset.customization.branchHighlightCurrent ??
        true,
      branchTreeTheme: loadedTreeTheme,
      branchLeafPalette: loadedTreeTheme,
      branchMetroPalette: loadedMetroPalette,
      branchMetroTrainPulse:
        preset.branchMetroTrainPulse ?? preset.customization.branchMetroTrainPulse ?? true,
      branchData:
        preset.branchData ||
        preset.customization.branchData ||
        DEFAULT_BRANCH_DATA,
      branchTiming:
        preset.branchTiming ||
        preset.customization.branchTiming ||
        DEFAULT_BRANCH_TIMING,
      statsStyleId: resolveStatsStyleId(
        preset.statsStyleId ||
          preset.customization.statsStyleId ||
          (preset.customization.styleId.startsWith('num_') ? preset.customization.styleId : 'num_counter')
      ),
      statsTitle: preset.statsTitle ?? preset.customization.statsTitle ?? DEFAULT_STATS_TITLE,
      statsSource: preset.statsSource ?? preset.customization.statsSource ?? DEFAULT_STATS_SOURCE,
      statsRows: preset.statsRows || preset.customization.statsRows || DEFAULT_STATS_ROWS,
      statsFormat: preset.statsFormat || preset.customization.statsFormat || DEFAULT_STATS_FORMAT,
      statsTiming: preset.statsTiming || preset.customization.statsTiming || DEFAULT_STATS_TIMING,
      statsPalette: preset.statsPalette || preset.customization.statsPalette || 'aurora',
      statsCounterLayout:
        preset.statsCounterLayout || preset.customization.statsCounterLayout || 'sequence',
      statsRingsConcentric: Boolean(
        preset.statsRingsConcentric ?? preset.customization.statsRingsConcentric
      ),
      statsBarsSortDesc: Boolean(
        preset.statsBarsSortDesc ?? preset.customization.statsBarsSortDesc
      ),
      statsLineFlipAxis: Boolean(
        preset.statsLineFlipAxis ?? preset.customization.statsLineFlipAxis
      ),
      ltStyleId: resolveLowerThirdStyleId(
        preset.ltStyleId ||
          preset.customization.ltStyleId ||
          (preset.customization.styleId.startsWith('lt_') ? preset.customization.styleId : 'lt_bar')
      ),
      ltType: preset.ltType || preset.customization.ltType || 'name_role',
      ltMainText: preset.ltMainText ?? preset.customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      ltSecondaryText:
        preset.ltSecondaryText ?? preset.customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      ltTagText: preset.ltTagText ?? preset.customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      ltChapterNumber:
        preset.ltChapterNumber ?? preset.customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
      ltAnchor: preset.ltAnchor || preset.customization.ltAnchor || 'bottom-right',
      ltBox: preset.ltBox || preset.customization.ltBox || DEFAULT_LT_BOX_16_9,
      ltMirror: Boolean(preset.ltMirror ?? preset.customization.ltMirror),
      ltAllowOutOfMargin: Boolean(
        preset.ltAllowOutOfMargin ?? preset.customization.ltAllowOutOfMargin
      ),
      ltAspectLock: Boolean(preset.ltAspectLock ?? preset.customization.ltAspectLock),
      ltAvatarEnabled: (preset.ltAvatarEnabled ?? preset.customization.ltAvatarEnabled) !== false,
      ltAvatarShape: preset.ltAvatarShape || preset.customization.ltAvatarShape || 'circle',
      ltTiming: preset.ltTiming || preset.customization.ltTiming || DEFAULT_LT_TIMING,
      ltSecondaryColor:
        preset.ltSecondaryColor || preset.customization.ltSecondaryColor || '#0F172A',
      quizStyleId: resolveQuizStyleId(
        preset.quizStyleId ||
          preset.customization.quizStyleId ||
          (preset.customization.styleId.startsWith('quiz_') ? preset.customization.styleId : 'quiz_stage')
      ),
      quizQuestions:
        preset.quizQuestions || preset.customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
      quizTiming: preset.quizTiming || preset.customization.quizTiming || DEFAULT_QUIZ_TIMING,
      quizMarkerType:
        preset.quizMarkerType || preset.customization.quizMarkerType || 'arabic-letters',
      quizShowProgress:
        (preset.quizShowProgress ?? preset.customization.quizShowProgress) !== false,
      quizCorrectColor:
        preset.quizCorrectColor || preset.customization.quizCorrectColor || '#22C55E',
      quizWrongColor:
        preset.quizWrongColor || preset.customization.quizWrongColor || '#EF4444',
      historyStyleId: resolveHistoryStyleId(
        preset.historyStyleId ||
          preset.customization.historyStyleId ||
          (preset.customization.styleId.startsWith('hist_') ? preset.customization.styleId : 'hist_scroll')
      ),
      historyTitle:
        preset.historyTitle ?? preset.customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
      historyEvents: sanitizeHistoryEvents(
        preset.historyEvents || preset.customization.historyEvents || DEFAULT_HISTORY_EVENTS
      ),
      historyEras: sanitizeHistoryEras(
        preset.historyEras || preset.customization.historyEras || DEFAULT_HISTORY_ERAS
      ),
      historyTiming:
        preset.historyTiming || preset.customization.historyTiming || DEFAULT_HISTORY_TIMING,
      historySpacing:
        preset.historySpacing || preset.customization.historySpacing || 'equal',
      historyDirection:
        preset.historyDirection || preset.customization.historyDirection || 'horizontal-rtl',
      historyCamera:
        preset.historyCamera || preset.customization.historyCamera || 'follow',
      historyCameraZoom:
        preset.historyCameraZoom ?? preset.customization.historyCameraZoom ?? 1.4,
      historyDigits:
        preset.historyDigits || preset.customization.historyDigits || 'arabic-indic',
    });
    setExportSettings((prev) => ({
      ...prev,
      resolution: preset.exportSettings?.resolution ?? prev.resolution,
      fps: preset.exportSettings?.fps ?? prev.fps,
      quality: preset.exportSettings?.quality ?? prev.quality,
      endPadding: preset.exportSettings?.endPadding ?? prev.endPadding,
      quickTest: preset.exportSettings?.quickTest ?? prev.quickTest,
      audioVolume: preset.exportSettings?.audioVolume ?? prev.audioVolume,
    }));
    if (preset.quotationMarks) {
      setQuotationMarks(preset.quotationMarks);
    }
    setSoundSettings(
      sanitizeSoundSettings(
        preset.soundSettings,
        (preset as unknown as { sfxSettings?: unknown }).sfxSettings
      )
    );
  };

  const handleDeletePreset = (id: string) => {
    savePresetsToStorage(savedPresets.filter((p) => p.id !== id));
  };

  const handleExportPresetJson = () => {
    const { audioFile: _unused, ...serializableExport } = exportSettings;
    const preset: StudioPreset = {
      id: `preset-${Date.now()}`,
      name: `قالب ${activeStyleMeta.nameAr}`,
      createdAt: new Date().toISOString(),
      mode: studioMode,
      phraseText: phraseInput,
      chatMessages: customization.chatMessages || DEFAULT_CHAT_MESSAGES,
      chatUserLabel: customization.chatUserLabel || 'أنا',
      chatAiLabel: customization.chatAiLabel || 'الذكاء الاصطناعي',
      chatTiming: customization.chatTiming || DEFAULT_CHAT_TIMING,
      pointsTitle: customization.pointsTitle ?? DEFAULT_POINTS_TITLE,
      pointsItems: customization.pointsItems || DEFAULT_POINTS_ITEMS,
      pointsTiming: customization.pointsTiming || DEFAULT_POINTS_TIMING,
      pointsMarkerType: customization.pointsMarkerType || 'arabic-indic',
      pointsHighlightCurrent: customization.pointsHighlightCurrent ?? true,
      pointsCamera: customization.pointsCamera || DEFAULT_POINTS_CAMERA,
      pointsCameraZoom: resolvePointsCameraZoom(customization),
      timelineShape: customization.timelineShape || 'straight',
      timelineOrientation: customization.timelineOrientation || 'auto',
      timelineVerticalSide: customization.timelineVerticalSide || 'auto',
      timelineNodeScale: customization.timelineNodeScale ?? 1.0,
      timelineStemScale: customization.timelineStemScale ?? 1.0,
      timelineSpread: customization.timelineSpread ?? 1.0,
      timelineOffsetX: customization.timelineOffsetX ?? 0,
      timelineOffsetY: customization.timelineOffsetY ?? 0,
      imageCaption: customization.imageCaption ?? DEFAULT_IMAGE_CAPTION,
      imageSourceLine: customization.imageSourceLine ?? DEFAULT_IMAGE_SOURCE_LINE,
      imageFit: customization.imageFit || 'cover',
      imageScale: customization.imageScale ?? 1.0,
      imagePushIn: Boolean(customization.imagePushIn),
      newspaperKeepColor: Boolean(customization.newspaperKeepColor),
      cinematicGrade: customization.cinematicGrade ?? true,
      spotlightRegion: customization.spotlightRegion || DEFAULT_SPOTLIGHT_REGION,
      spotlightShape: customization.spotlightShape || 'circle',
      showFloatingObjects: customization.showFloatingObjects ?? true,
      flyerCreature: resolveFlyerCreature(customization.flyerCreature),
      flyerFlightSpeed: isCalmFlyerStyle(customization)
        ? resolveCalmFlyerSpeed(customization)
        : resolveFlyerFlightSpeed(customization),
      flyerCricketEnabled: Boolean(customization.flyerCricketEnabled),
      flyerCricketPreset: resolveFlyerCricketPreset(customization.flyerCricketPreset),
      flyerCricketVolume: resolveFlyerCricketVolume(customization.flyerCricketVolume),
      timelineTheme: resolveTimelineTheme(customization),
      flyerTheme: resolveFlyerTheme(customization),
      ptsFlyerLayout: resolvePointsFlyerLayout(customization),
      styleTheme: customization.styleTheme || 'dark',
      videoStyleId: customization.videoStyleId,
      videoBox: customization.videoBox || DEFAULT_VIDEO_BOX,
      videoAllowOutOfMargin: Boolean(customization.videoAllowOutOfMargin),
      videoAspectLock: customization.videoAspectLock ?? true,
      videoAdaptFrameToClip: customization.videoAdaptFrameToClip ?? true,
      videoFit: customization.videoFit || 'contain',
      videoScale: customization.videoScale ?? 1.0,
      videoCrop: { ...videoCrop },
      videoTrimIn: customization.videoTrimIn ?? 0,
      videoTrimOut: customization.videoTrimOut ?? DEFAULT_VIDEO_DURATION,
      videoSpeed: customization.videoSpeed ?? 1.0,
      videoEndBehavior: customization.videoEndBehavior || 'freeze',
      videoAudioEnabled: customization.videoAudioEnabled ?? true,
      videoAudioVolume: customization.videoAudioVolume ?? 0.85,
      videoCustomDurationEnabled: Boolean(customization.videoCustomDurationEnabled),
      videoCustomDuration: customization.videoCustomDuration,
      videoCaption: customization.videoCaption ?? DEFAULT_VIDEO_CAPTION,
      videoSourceLine: customization.videoSourceLine ?? DEFAULT_VIDEO_SOURCE_LINE,
      videoPipShape: customization.videoPipShape || 'circle',
      videoPipNameTag: customization.videoPipNameTag || '',
      galleryEnabled: Boolean(customization.galleryEnabled),
      galleryStyleId: resolveGalleryStyleId(customization.galleryStyleId || galleryStyleId),
      galleryAppearance: customization.galleryAppearance || 'stagger',
      galleryInterval: customization.galleryInterval ?? DEFAULT_GALLERY_INTERVAL,
      galleryHighlightCurrent: customization.galleryHighlightCurrent !== false,
      galleryFloatIntensity:
        customization.galleryFloatIntensity ?? DEFAULT_GALLERY_FLOAT_INTENSITY,
      galleryEndHold: customization.galleryEndHold ?? DEFAULT_GALLERY_END_HOLD,
      galleryItems: (customization.galleryItems || DEFAULT_GALLERY_ITEMS).map(
        ({ ...metaOnly }) => metaOnly
      ),
      galleryCircleMotionMode: resolveCircleMotionMode(customization.galleryCircleMotionMode),
      galleryCircleDirection: resolveCircleDirection(customization.galleryCircleDirection),
      galleryCircleSpeed: resolveCircleSpeed(customization.galleryCircleSpeed),
      galleryCircleFocusPosition: resolveCircleFocusPosition(
        customization.galleryCircleFocusPosition
      ),
      galleryCircleShowTrack:
        customization.galleryCircleShowTrack ?? DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
      galleryCircleRingThickness: resolveCircleRingThickness(
        customization.galleryCircleRingThickness
      ),
      galleryCircleDoubleOrbit: Boolean(customization.galleryCircleDoubleOrbit),
      galleryCircleHubTitle: customization.galleryCircleHubTitle ?? DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
      branchStyleId: resolveBranchStyleId(customization.branchStyleId || branchStyleId),
      branchLayout: customization.branchLayout || 'auto',
      branchCamera: resolveBranchCameraMode(customization),
      branchCameraZoom: resolveBranchCameraZoom(customization),
      branchHighlightCurrent: customization.branchHighlightCurrent ?? true,
      branchTreeTheme: resolveBranchTreeTheme(customization),
      branchLeafPalette: resolveBranchTreeTheme(customization),
      branchMetroPalette: resolveBranchMetroPalette(customization),
      branchMetroTrainPulse: resolveBranchMetroTrainPulse(customization),
      pointsRankingTheme: resolvePointsRankingTheme(customization),
      branchData: customization.branchData || DEFAULT_BRANCH_DATA,
      branchTiming: customization.branchTiming || DEFAULT_BRANCH_TIMING,
      statsStyleId: resolveStatsStyleId(customization.statsStyleId || statsStyleId),
      statsTitle: customization.statsTitle ?? DEFAULT_STATS_TITLE,
      statsSource: customization.statsSource ?? DEFAULT_STATS_SOURCE,
      statsRows: customization.statsRows || DEFAULT_STATS_ROWS,
      statsFormat: customization.statsFormat || DEFAULT_STATS_FORMAT,
      statsTiming: customization.statsTiming || DEFAULT_STATS_TIMING,
      statsPalette: customization.statsPalette || 'aurora',
      statsCounterLayout: customization.statsCounterLayout || 'sequence',
      statsRingsConcentric: Boolean(customization.statsRingsConcentric),
      statsBarsSortDesc: Boolean(customization.statsBarsSortDesc),
      statsLineFlipAxis: Boolean(customization.statsLineFlipAxis),
      ltStyleId: resolveLowerThirdStyleId(customization.ltStyleId || ltStyleId),
      ltType: customization.ltType || 'name_role',
      ltMainText: customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      ltSecondaryText: customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      ltTagText: customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      ltChapterNumber: customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
      ltAnchor: customization.ltAnchor || 'bottom-right',
      ltBox: customization.ltBox || DEFAULT_LT_BOX_16_9,
      ltMirror: Boolean(customization.ltMirror),
      ltAllowOutOfMargin: Boolean(customization.ltAllowOutOfMargin),
      ltAspectLock: Boolean(customization.ltAspectLock),
      ltAvatarEnabled: customization.ltAvatarEnabled !== false,
      ltAvatarShape: customization.ltAvatarShape || 'circle',
      ltTiming: customization.ltTiming || DEFAULT_LT_TIMING,
      ltSecondaryColor: customization.ltSecondaryColor || '#0F172A',
      quizStyleId: resolveQuizStyleId(customization.quizStyleId || quizStyleId),
      quizQuestions: customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
      quizTiming: customization.quizTiming || DEFAULT_QUIZ_TIMING,
      quizMarkerType: customization.quizMarkerType || 'arabic-letters',
      quizShowProgress: customization.quizShowProgress !== false,
      quizCorrectColor: customization.quizCorrectColor || '#22C55E',
      quizWrongColor: customization.quizWrongColor || '#EF4444',
      historyStyleId: resolveHistoryStyleId(customization.historyStyleId || historyStyleId),
      historyTitle: customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
      historyEvents: customization.historyEvents || DEFAULT_HISTORY_EVENTS,
      historyEras: customization.historyEras || DEFAULT_HISTORY_ERAS,
      historyTiming: customization.historyTiming || DEFAULT_HISTORY_TIMING,
      historySpacing: customization.historySpacing || 'equal',
      historyDirection: customization.historyDirection || 'horizontal-rtl',
      historyCamera: resolveHistoryCameraMode(customization),
      historyCameraZoom: resolveHistoryCameraZoom(customization),
      historyDigits: customization.historyDigits || 'arabic-indic',
      timeline: activeTimeline,
      customization: {
        ...customization,
        galleryEnabled: Boolean(customization.galleryEnabled),
        galleryStyleId: resolveGalleryStyleId(customization.galleryStyleId || galleryStyleId),
        galleryAppearance: customization.galleryAppearance || 'stagger',
        galleryInterval: customization.galleryInterval ?? DEFAULT_GALLERY_INTERVAL,
        galleryHighlightCurrent: customization.galleryHighlightCurrent !== false,
        galleryFloatIntensity:
          customization.galleryFloatIntensity ?? DEFAULT_GALLERY_FLOAT_INTENSITY,
        galleryEndHold: customization.galleryEndHold ?? DEFAULT_GALLERY_END_HOLD,
        galleryItems: (customization.galleryItems || DEFAULT_GALLERY_ITEMS).map(
          ({ ...metaOnly }) => metaOnly
        ),
        galleryCircleMotionMode: resolveCircleMotionMode(customization.galleryCircleMotionMode),
        galleryCircleDirection: resolveCircleDirection(customization.galleryCircleDirection),
        galleryCircleSpeed: resolveCircleSpeed(customization.galleryCircleSpeed),
        galleryCircleFocusPosition: resolveCircleFocusPosition(
          customization.galleryCircleFocusPosition
        ),
        galleryCircleShowTrack:
          customization.galleryCircleShowTrack ?? DEFAULT_GALLERY_CIRCLE_SHOW_TRACK,
        galleryCircleRingThickness: resolveCircleRingThickness(
          customization.galleryCircleRingThickness
        ),
        galleryCircleDoubleOrbit: Boolean(customization.galleryCircleDoubleOrbit),
        galleryCircleHubTitle:
          customization.galleryCircleHubTitle ?? DEFAULT_GALLERY_CIRCLE_HUB_TITLE,
        pointsCamera: customization.pointsCamera || DEFAULT_POINTS_CAMERA,
        pointsCameraZoom: resolvePointsCameraZoom(customization),
        branchStyleId: resolveBranchStyleId(customization.branchStyleId || branchStyleId),
        branchLayout: customization.branchLayout || 'auto',
        branchCamera: resolveBranchCameraMode(customization),
        branchCameraZoom: resolveBranchCameraZoom(customization),
        branchHighlightCurrent: customization.branchHighlightCurrent ?? true,
        branchTreeTheme: resolveBranchTreeTheme(customization),
        branchLeafPalette: resolveBranchTreeTheme(customization),
        branchMetroPalette: resolveBranchMetroPalette(customization),
        branchMetroTrainPulse: resolveBranchMetroTrainPulse(customization),
        branchData: customization.branchData || DEFAULT_BRANCH_DATA,
        branchTiming: customization.branchTiming || DEFAULT_BRANCH_TIMING,
        statsStyleId: resolveStatsStyleId(customization.statsStyleId || statsStyleId),
        statsTitle: customization.statsTitle ?? DEFAULT_STATS_TITLE,
        statsSource: customization.statsSource ?? DEFAULT_STATS_SOURCE,
        statsRows: customization.statsRows || DEFAULT_STATS_ROWS,
        statsFormat: customization.statsFormat || DEFAULT_STATS_FORMAT,
        statsTiming: customization.statsTiming || DEFAULT_STATS_TIMING,
        statsPalette: customization.statsPalette || 'aurora',
        statsCounterLayout: customization.statsCounterLayout || 'sequence',
        statsRingsConcentric: Boolean(customization.statsRingsConcentric),
        statsBarsSortDesc: Boolean(customization.statsBarsSortDesc),
        statsLineFlipAxis: Boolean(customization.statsLineFlipAxis),
        ltStyleId: resolveLowerThirdStyleId(customization.ltStyleId || ltStyleId),
        ltType: customization.ltType || 'name_role',
        ltMainText: customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
        ltSecondaryText: customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
        ltTagText: customization.ltTagText ?? DEFAULT_LT_TAG_TEXT,
        ltChapterNumber: customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER,
        ltAnchor: customization.ltAnchor || 'bottom-right',
        ltBox: customization.ltBox || DEFAULT_LT_BOX_16_9,
        ltMirror: Boolean(customization.ltMirror),
        ltAllowOutOfMargin: Boolean(customization.ltAllowOutOfMargin),
        ltAspectLock: Boolean(customization.ltAspectLock),
        ltAvatarEnabled: customization.ltAvatarEnabled !== false,
        ltAvatarShape: customization.ltAvatarShape || 'circle',
        ltTiming: customization.ltTiming || DEFAULT_LT_TIMING,
        ltSecondaryColor: customization.ltSecondaryColor || '#0F172A',
        quizStyleId: resolveQuizStyleId(customization.quizStyleId || quizStyleId),
        quizQuestions: customization.quizQuestions || DEFAULT_QUIZ_QUESTIONS,
        quizTiming: customization.quizTiming || DEFAULT_QUIZ_TIMING,
        quizMarkerType: customization.quizMarkerType || 'arabic-letters',
        quizShowProgress: customization.quizShowProgress !== false,
        quizCorrectColor: customization.quizCorrectColor || '#22C55E',
        quizWrongColor: customization.quizWrongColor || '#EF4444',
        historyStyleId: resolveHistoryStyleId(customization.historyStyleId || historyStyleId),
        historyTitle: customization.historyTitle ?? DEFAULT_HISTORY_TITLE,
        historyEvents: customization.historyEvents || DEFAULT_HISTORY_EVENTS,
        historyEras: customization.historyEras || DEFAULT_HISTORY_ERAS,
        historyTiming: customization.historyTiming || DEFAULT_HISTORY_TIMING,
        historySpacing: customization.historySpacing || 'equal',
        historyDirection: customization.historyDirection || 'horizontal-rtl',
        historyCamera: resolveHistoryCameraMode(customization),
        historyCameraZoom: resolveHistoryCameraZoom(customization),
        historyDigits: customization.historyDigits || 'arabic-indic',
        flyerCreature: resolveFlyerCreature(customization.flyerCreature),
        flyerFlightSpeed: isCalmFlyerStyle(customization)
          ? resolveCalmFlyerSpeed(customization)
          : resolveFlyerFlightSpeed(customization),
        flyerCricketEnabled: Boolean(customization.flyerCricketEnabled),
        flyerCricketPreset: resolveFlyerCricketPreset(customization.flyerCricketPreset),
        flyerCricketVolume: resolveFlyerCricketVolume(customization.flyerCricketVolume),
        timelineTheme: resolveTimelineTheme(customization),
        flyerTheme: resolveFlyerTheme(customization),
        ptsFlyerLayout: resolvePointsFlyerLayout(customization),
        pointsRankingTheme: resolvePointsRankingTheme(customization),
        pointsStaticReveal: Boolean(customization.pointsStaticReveal),
        splitScreenEnabled: Boolean(customization.splitScreenEnabled),
        splitScreenSide: customization.splitScreenSide,
        splitScreenSizePct: resolveSplitScreenSizePct(customization),
      },
      pointsStaticReveal: Boolean(customization.pointsStaticReveal),
      splitScreenEnabled: Boolean(customization.splitScreenEnabled),
      splitScreenSide: customization.splitScreenSide,
      splitScreenSizePct: resolveSplitScreenSizePct(customization),
      exportSettings: serializableExport,
      quotationMarks,
      soundSettings,
    };
    const blob = new Blob([JSON.stringify(preset, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `studio-preset-${studioMode}-${activeStyleId}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const handleResetTimelineAdjustments = () => {
    setCustomization((prev) => ({
      ...prev,
      timelineNodeScale: 1.0,
      timelineStemScale: 1.0,
      timelineSpread: 1.0,
      timelineOffsetX: 0,
      timelineOffsetY: 0,
      pointsItems: (prev.pointsItems || DEFAULT_POINTS_ITEMS).map((it) => ({
        ...it,
        nodeOffsetX: 0,
        nodeOffsetY: 0,
        textOffsetX: 0,
        textOffsetY: 0,
        itemScale: 1.0,
      })),
    }));
  };

  const handlePreviewCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (
      studioMode !== 'points' ||
      activeStyleId !== 'pts_timeline' ||
      !isTimelineDragEnabled
    ) {
      return;
    }
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const size = getRenderSize(customization.format, '1080p');
    const scaleX = size.baseWidth / rect.width;
    const scaleY = size.baseHeight / rect.height;
    const canvasX = (e.clientX - rect.left) * scaleX;
    const canvasY = (e.clientY - rect.top) * scaleY;

    const targets = getPtsTimelineInteractiveTargets(
      ctx,
      contentObj,
      customization,
      size
    );
    const items = customization.pointsItems || DEFAULT_POINTS_ITEMS;

    // 1. Check node hit first (generous hit radius for easy grabbing)
    for (let i = targets.length - 1; i >= 0; i--) {
      const tgt = targets[i];
      const dist = Math.hypot(canvasX - tgt.nodeX, canvasY - tgt.nodeY);
      if (dist <= Math.max(tgt.nodeRadius * 1.45, 28)) {
        const matchedItem = items[tgt.index];
        if (!matchedItem) continue;
        setSelectedTimelinePointIdx(tgt.index);
        timelineDragRef.current = {
          pointerId: e.pointerId,
          itemId: matchedItem.id,
          targetType: 'node',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startOffsetX: matchedItem.nodeOffsetX ?? 0,
          startOffsetY: matchedItem.nodeOffsetY ?? 0,
        };
        setIsDraggingTimelineTarget(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }

    // 2. Check text box hit
    for (let i = targets.length - 1; i >= 0; i--) {
      const tgt = targets[i];
      const pad = 14;
      if (
        canvasX >= tgt.textBoxX - pad &&
        canvasX <= tgt.textBoxX + tgt.textBoxW + pad &&
        canvasY >= tgt.textBoxY - pad &&
        canvasY <= tgt.textBoxY + tgt.textBoxH + pad
      ) {
        const matchedItem = items[tgt.index];
        if (!matchedItem) continue;
        setSelectedTimelinePointIdx(tgt.index);
        timelineDragRef.current = {
          pointerId: e.pointerId,
          itemId: matchedItem.id,
          targetType: 'text',
          startClientX: e.clientX,
          startClientY: e.clientY,
          startOffsetX: matchedItem.textOffsetX ?? 0,
          startOffsetY: matchedItem.textOffsetY ?? 0,
        };
        setIsDraggingTimelineTarget(true);
        e.currentTarget.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }
  };

  const handlePreviewCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = timelineDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const size = getRenderSize(customization.format, '1080p');
    const dx = (e.clientX - drag.startClientX) * (size.baseWidth / rect.width);
    const dy = (e.clientY - drag.startClientY) * (size.baseHeight / rect.height);

    const nextOffX = Math.round(clamp(drag.startOffsetX + dx, -350, 350));
    const nextOffY = Math.round(clamp(drag.startOffsetY + dy, -350, 350));

    setCustomization((prev) => ({
      ...prev,
      pointsItems: (prev.pointsItems || DEFAULT_POINTS_ITEMS).map((it) => {
        if (it.id !== drag.itemId) return it;
        if (drag.targetType === 'node') {
          return {
            ...it,
            nodeOffsetX: nextOffX,
            nodeOffsetY: nextOffY,
          };
        }
        return {
          ...it,
          textOffsetX: nextOffX,
          textOffsetY: nextOffY,
        };
      }),
    }));
  };

  const handlePreviewCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = timelineDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    timelineDragRef.current = null;
    setIsDraggingTimelineTarget(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  };

  const wordCount =
    studioMode === 'points'
      ? pointsStats.totalWords
      : studioMode === 'chat'
        ? countChatTotalWords(customization.chatMessages || DEFAULT_CHAT_MESSAGES)
        : countWords(activeRawText);
  const splitScreenSupported = isSplitScreenSupportedMode(studioMode);
  const splitScreenActive = isSplitScreenActive(customization);
  const splitScreenSide = resolveSplitScreenSide(customization);
  const splitScreenSizePct = resolveSplitScreenSizePct(customization);
  const splitScreenResScale = useMemo(
    () => getRenderSize(customization.format, exportSettings.resolution).scale,
    [customization.format, exportSettings.resolution]
  );
  const splitScreenGeometry = useMemo(
    () => computeSplitScreenGeometry(customization, splitScreenResScale),
    [customization, splitScreenResScale]
  );
  const currentBgMode = resolveBackgroundMode(customization);
  const isQuizCompactPos =
    !splitScreenActive &&
    studioMode === 'quiz' &&
    (customization.position || 'fullscreen') !== 'fullscreen';
  const isHistoryCompactPos =
    !splitScreenActive &&
    studioMode === 'history' &&
    (customization.position || 'fullscreen') !== 'fullscreen';
  const supportedBgs = (activeStyleMeta.supportedBackgrounds || ['style', 'green', 'black']).filter(
    (bg) =>
      !((isQuizCompactPos || isHistoryCompactPos) && bg === 'style') &&
      !(splitScreenActive && bg === 'black')
  );

  const splitScreenGreenClash = useMemo(() => {
    if (!splitScreenActive) {
      return { hasClash: false, reasons: [] as string[], greenPanel: false };
    }
    const reasons: string[] = [];
    const greenPanel =
      currentBgMode === 'green' ||
      (activeStyleId === 'pts_timeline' &&
        currentBgMode === 'style' &&
        resolveTimelineTheme(customization) === 'emerald');
    if (currentBgMode === 'green') {
      reasons.push('خلفية اللوحة (كروما خضراء)');
    } else if (greenPanel) {
      reasons.push('ثيم اللوحة الأخضر');
    }
    if (isGreenishColor(customization.accentColor)) {
      reasons.push('اللون المميز');
    }
    const kwColor = customization.keywordColor || activeStyleMeta.defaultKeywordColor || '';
    if (kwColor && isGreenishColor(kwColor)) {
      reasons.push('لون الكلمة المفتاحية');
    }
    if (studioMode === 'stats') {
      const rows = customization.statsRows || DEFAULT_STATS_ROWS;
      if (rows.some((r) => Boolean(r.color && isGreenishColor(r.color)))) {
        reasons.push('لون بيانات الإحصائيات');
      }
    }
    return { hasClash: reasons.length > 0, reasons, greenPanel };
  }, [
    splitScreenActive,
    currentBgMode,
    activeStyleId,
    customization,
    activeStyleMeta.defaultKeywordColor,
    studioMode,
  ]);

  const quizGreenInfo =
    studioMode === 'quiz' && currentBgMode === 'green'
      ? hasQuizGreenColorClash({
          correctColor: customization.quizCorrectColor,
          wrongColor: customization.quizWrongColor,
          accentColor: customization.accentColor,
          keywordColor: customization.keywordColor || activeStyleMeta.defaultKeywordColor,
        })
      : null;

  const historyGreenInfo =
    studioMode === 'history' && currentBgMode === 'green'
      ? hasHistoryGreenColorClash({
          accentColor: customization.accentColor,
          keywordColor: customization.keywordColor || activeStyleMeta.defaultKeywordColor,
          eras: customization.historyEras,
        })
      : null;

  const hasGreenColorClash =
    !splitScreenGreenClash.hasClash &&
    (studioMode === 'history'
      ? Boolean(historyGreenInfo?.hasClash)
      : studioMode === 'quiz'
        ? Boolean(quizGreenInfo?.hasOtherGreenClash)
        : studioMode === 'lowerthird'
          ? currentBgMode === 'green' &&
            hasLowerThirdGreenColorClash({
              accentColor: customization.accentColor,
              secondaryColor: customization.ltSecondaryColor,
              keywordColor: customization.keywordColor || activeStyleMeta.defaultKeywordColor,
            }).hasClash
          : studioMode === 'stats'
            ? hasStatsGreenColorClash(customization)
            : (currentBgMode === 'green' || isFlyerStyleId(activeStyleId)) &&
              (isGreenishColor(customization.accentColor) ||
                isGreenishColor(
                  customization.keywordColor || activeStyleMeta.defaultKeywordColor || ''
                )));

  const imageGreenPixelRatio = useMemo(() => {
    if (studioMode !== 'image' || galleryActive) return 0;
    const src = imageSource || getDefaultInsertImageCanvas();
    return getImageGreenPixelRatio(src, imageId);
  }, [studioMode, galleryActive, imageSource, imageId]);

  const hasImageGreenPixelClash =
    studioMode === 'image' &&
    !galleryActive &&
    currentBgMode === 'green' &&
    imageGreenPixelRatio > 0.08;

  const galleryGreenPixelRatio = useMemo(() => {
    if (!galleryActive) return 0;
    const items = getEffectiveGalleryItems(undefined, customization);
    let maxRatio = 0;
    for (const item of items) {
      const entry = galleryMediaMap[item.id];
      if (entry && typeof entry.greenPixelRatio === 'number') {
        maxRatio = Math.max(maxRatio, entry.greenPixelRatio);
      }
    }
    return maxRatio;
  }, [galleryActive, customization, galleryMediaMap]);

  const hasGalleryGreenPixelClash =
    galleryActive && currentBgMode === 'green' && galleryGreenPixelRatio > 0.08;

  const availableFontsForCurrentStyle = useMemo(() => {
    if (activeStyleMeta.allowedFonts && activeStyleMeta.allowedFonts.length > 0) {
      return ARABIC_FONTS_LIST.filter((f) => activeStyleMeta.allowedFonts!.includes(f.family));
    }
    return ARABIC_FONTS_LIST;
  }, [activeStyleMeta]);

  const availableEnglishFontsForCurrentStyle = useMemo(() => {
    if (activeStyleMeta.allowedEnglishFonts && activeStyleMeta.allowedEnglishFonts.length > 0) {
      return ENGLISH_FONTS_LIST.filter((f) => activeStyleMeta.allowedEnglishFonts!.includes(f.family));
    }
    return ENGLISH_FONTS_LIST;
  }, [activeStyleMeta]);

  const harmonizedKeywordSuggestion = useMemo(
    () => deriveHarmonizedKeywordColor(customization.accentColor || '#6FA8FF'),
    [customization.accentColor]
  );

  const applyAccentUpdate = useCallback((nextAccent: string, markFlyerCustom: boolean = true) => {
    setCustomization((c) => ({
      ...c,
      accentColor: nextAccent,
      flyerCustomColor: markFlyerCustom,
      harmonizeBackground: markFlyerCustom,
      ...(c.linkKeywordToAccent
        ? { keywordColor: deriveHarmonizedKeywordColor(nextAccent) }
        : {}),
    }));
  }, []);

  // Clean Mode (Full Screen Canvas Only for OBS)
  if (isCleanMode) {
    return (
      <div
        className="fixed inset-0 z-50 bg-black flex items-center justify-center cursor-none select-none"
        onDoubleClick={() => setIsCleanMode(false)}
      >
        <canvas
          ref={previewCanvasRef}
          data-testid="quote-preview-canvas"
          className={
            customization.format === '16:9'
              ? 'w-full h-full object-contain'
              : 'h-full w-auto object-contain'
          }
        />
        <div className="fixed top-4 left-4 opacity-0 hover:opacity-100 transition-opacity duration-200 cursor-pointer flex items-center gap-2 bg-slate-900/90 border border-slate-700 px-3 py-1.5 rounded-lg text-xs text-slate-200">
          <label className="flex items-center gap-1.5 cursor-pointer">
            <input
              type="checkbox"
              checked={cleanLoop}
              onChange={(e) => setCleanLoop(e.target.checked)}
              className="accent-sky-400"
            />
            <span>تكرار تلقائي</span>
          </label>
          <span>·</span>
          <button
            type="button"
            onClick={() => setIsCleanMode(false)}
            className="text-sky-400 hover:underline font-semibold flex items-center gap-1"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>خروج من الوضع النظيف (Esc)</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      data-state={isPlaying ? 'playing' : 'paused'}
      data-mode={studioMode}
      className="min-h-screen bg-slate-950 text-slate-100 flex flex-col"
    >
      {/* Top Bar Contract: Brand + Mode Tabs ("اقتباس" | "جملة محورية") + Presets + Export Action */}
      <header className="flex flex-wrap items-center justify-between gap-4 px-6 py-3 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-5">
          <a
            href="#studio"
            className="text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            استوديو فيديو الاقتباسات
          </a>

          {/* Top Mode Tabs: "اقتباس" | "جملة محورية" | "محادثة" | "نقاط" | "صورة" (horizontally scrollable) */}
          <div
            role="tablist"
            aria-label="وضع الاستوديو"
            className="flex items-center p-1 bg-slate-900/90 border border-slate-800 rounded-xl overflow-x-auto max-w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'quote'}
              data-testid="tab-mode-quote"
              onClick={() => handleModeChange('quote')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'quote'
                  ? 'bg-sky-400 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              اقتباس
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'phrase'}
              data-testid="tab-mode-phrase"
              onClick={() => handleModeChange('phrase')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'phrase'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              جملة محورية
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'chat'}
              data-testid="tab-mode-chat"
              onClick={() => handleModeChange('chat')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'chat'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              محادثة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'points'}
              data-testid="tab-mode-points"
              onClick={() => handleModeChange('points')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'points'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              نقاط
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'image'}
              data-testid="tab-mode-image"
              onClick={() => handleModeChange('image')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'image'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              صورة
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'video'}
              data-testid="tab-mode-video"
              onClick={() => handleModeChange('video')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'video'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              فيديو
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'branch'}
              data-testid="tab-mode-branch"
              onClick={() => handleModeChange('branch')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'branch'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              تفرّع
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'stats'}
              data-testid="tab-mode-stats"
              onClick={() => handleModeChange('stats')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'stats'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              أرقام
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'lowerthird'}
              data-testid="tab-mode-lowerthird"
              onClick={() => handleModeChange('lowerthird')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'lowerthird'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              شرائط العناوين
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'quiz'}
              data-testid="tab-mode-quiz"
              onClick={() => handleModeChange('quiz')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'quiz'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              سؤال واختيارات
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={studioMode === 'history'}
              data-testid="tab-mode-history"
              onClick={() => handleModeChange('history')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                studioMode === 'history'
                  ? 'bg-sky-400 studio-on-accent shadow-sm'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              خط زمني تاريخي
            </button>
          </div>
        </div>

        {/* Primary Export Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={mp4Supported ? handleStartMp4Export : handleStartWebMExport}
            className="px-4 py-2 text-xs font-bold text-slate-950 bg-sky-400 hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{mp4Supported ? 'تصدير MP4' : 'تصدير WebM'}</span>
          </button>
        </div>
      </header>

      {/* Main Studio Workspace Split */}
      <main
        id="studio"
        className="flex-1 grid grid-cols-1 lg:grid-cols-[440px_1fr] xl:grid-cols-[470px_1fr] min-h-0"
      >
        {/* Right Sidebar Control Panel */}
        <aside className="border-l border-slate-800/90 bg-slate-900/40 overflow-y-auto lg:h-[calc(100vh-57px)] divide-y divide-slate-800/80">
          {/* SECTION 1: المحتوى (Content & Keyword Marker) */}
          <section id="section-content" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('content')}
              aria-expanded={openSections.content}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">
                {galleryActive
                  ? '1. عناصر متعددة (صور وفيديوهات)'
                  : studioMode === 'history'
                    ? '1. الأحداث التاريخية والعصور'
                    : studioMode === 'quiz'
                      ? '1. الأسئلة والاختيارات'
                      : studioMode === 'lowerthird'
                        ? '1. بيانات شريط العنوان'
                        : studioMode === 'stats'
                          ? '1. البيانات'
                          : studioMode === 'branch'
                            ? '1. التفرّع'
                            : studioMode === 'video'
                              ? '1. مقطع الفيديو والتعليق'
                              : studioMode === 'image'
                                ? '1. الصورة والتعليق'
                                : studioMode === 'points'
                                  ? '1. النقاط'
                                  : studioMode === 'chat'
                                    ? '1. الرسائل'
                                    : studioMode === 'phrase'
                                      ? '1. نص الجملة المحورية'
                                      : '1. المحتوى والاقتباس'}
              </span>
              {openSections.content ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.content && (
              <div className="mt-4 space-y-4">
                {(studioMode === 'video' || studioMode === 'image') && (
                  <div
                    className={`rounded-xl border p-3 transition-colors ${
                      galleryActive
                        ? 'bg-sky-500/10 border-sky-500/40'
                        : 'bg-slate-950 border-slate-800'
                    }`}
                  >
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <span className="block text-xs font-bold text-white">
                          عناصر متعددة (معرض صور وفيديوهات)
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          {galleryActive
                            ? 'مفعّل — اجمع حتى 8 صور ومقاطع فيديو (حتى 4 فيديوهات) بحركة عائمة متناسقة'
                            : 'عند الإيقاف يعمل الوضع الفردي بشكل طبيعي تماماً كما هو'}
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        data-testid="toggle-gallery-mode"
                        checked={galleryActive}
                        onChange={(e) => handleToggleGalleryEnabled(e.target.checked)}
                        className="rounded accent-sky-400 w-4 h-4 shrink-0"
                      />
                    </label>
                  </div>
                )}

                {galleryActive ? (
                  <GalleryItemsEditor
                    items={customization.galleryItems || DEFAULT_GALLERY_ITEMS}
                    mediaMap={galleryMediaMap}
                    loading={galleryLoading}
                    errorMessage={galleryError}
                    presetNotice={galleryPresetNotice}
                    onDismissError={() => setGalleryError(null)}
                    onDismissPresetNotice={() => setGalleryPresetNotice(null)}
                    onAddFiles={handleGalleryAddFiles}
                    onReplaceItemFile={handleGalleryReplaceItemFile}
                    onUpdateItem={handleGalleryUpdateItem}
                    onDeleteItem={handleGalleryDeleteItem}
                    onReorderItems={handleGalleryReorderItems}
                  />
                ) : studioMode === 'history' ? (
                  <HistoryInputSection
                    customization={customization}
                    historyMedia={historyMediaMap}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                    onHistoryMediaChange={(evId, img, newId) =>
                      setHistoryMediaMap((prev) => {
                        if (!img) {
                          const next = { ...prev };
                          delete next[evId];
                          return next;
                        }
                        return { ...prev, [evId]: { source: img, id: newId } };
                      })
                    }
                  />
                ) : studioMode === 'quiz' ? (
                  <QuizInputSection
                    customization={customization}
                    quizMedia={quizMediaMap}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                    onQuizMediaChange={(qId, img, newId) =>
                      setQuizMediaMap((prev) => {
                        if (!img) {
                          const next = { ...prev };
                          delete next[qId];
                          return next;
                        }
                        return { ...prev, [qId]: { source: img, id: newId } };
                      })
                    }
                  />
                ) : studioMode === 'lowerthird' ? (
                  <LowerThirdInputSection
                    customization={customization}
                    activeStyleId={resolveLowerThirdStyleId(activeStyleId)}
                    avatarSource={ltAvatarSource}
                    avatarId={ltAvatarId}
                    avatarCrop={ltAvatarCrop}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                    onAvatarChange={(img, newId) => {
                      setLtAvatarSource(img);
                      setLtAvatarId(newId);
                    }}
                    onAvatarCropChange={(nextCrop) => {
                      setLtAvatarCrop(nextCrop);
                      setCustomization((c) => ({ ...c, ltAvatarCrop: nextCrop }));
                    }}
                  />
                ) : studioMode === 'stats' ? (
                  <StatsInputSection
                    customization={customization}
                    activeStyleId={resolveStatsStyleId(activeStyleId)}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                ) : studioMode === 'branch' ? (
                  <BranchingInputSection
                    data={customization.branchData || DEFAULT_BRANCH_DATA}
                    onChange={(nextData) =>
                      setCustomization((c) => ({ ...c, branchData: nextData }))
                    }
                  />
                ) : studioMode === 'video' ? (
                  <div className="space-y-3" data-testid="video-insert-section">
                    {videoPresetNotice && !videoFile && (
                      <div className="flex items-start justify-between gap-2 rounded-xl bg-sky-500/10 border border-sky-500/30 p-2.5 text-xs text-sky-200">
                        <span>{videoPresetNotice}</span>
                        <button
                          type="button"
                          onClick={() => setVideoPresetNotice(null)}
                          className="text-sky-400 hover:text-white shrink-0"
                        >
                          إغلاق
                        </button>
                      </div>
                    )}
                    <VideoUploadAndClipControls
                      customization={customization}
                      setCustomization={setCustomization}
                      videoMeta={videoMeta}
                      videoThumbnails={videoThumbnails}
                      videoLoading={videoLoading}
                      videoLoadError={videoLoadError}
                      videoSoftWarning={videoSoftWarning}
                      videoGreenRatio={videoGreenRatio}
                      onSelectVideoFile={handleSelectVideoFile}
                      onClearVideoFile={handleClearVideoFile}
                    />
                  </div>
                ) : studioMode === 'image' ? (
                  <div className="space-y-4" data-testid="image-insert-section">
                    {/* Image Upload / Drag-Drop / Paste + Crop + Spotlight Region */}
                    <PhotoCropControl
                      photoSource={imageSource}
                      photoId={imageId}
                      crop={imageCrop}
                      isImageMode={true}
                      fitMode={
                        customization.imageFit || activeStyleMeta.defaultImageFit || 'cover'
                      }
                      spotlightRegion={
                        activeStyleId === 'img_spotlight'
                          ? customization.spotlightRegion || DEFAULT_SPOTLIGHT_REGION
                          : undefined
                      }
                      onSpotlightRegionChange={
                        activeStyleId === 'img_spotlight'
                          ? (nextRegion) =>
                              setCustomization((c) => ({
                                ...c,
                                spotlightRegion: nextRegion,
                              }))
                          : undefined
                      }
                      onPhotoChange={(img, id) => {
                        setImageSource(img);
                        setImageId(id);
                      }}
                      onCropChange={setImageCrop}
                    />

                    {/* Fit Toggle: "ملء / احتواء" (cover / contain) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-300">
                          ملاءمة الصورة داخل الإطار (ملء / احتواء)
                        </span>
                        <span className="text-[10px] text-slate-400">
                          يتطابق الإطار تلقائياً مع أبعاد الصورة
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                        {(
                          [
                            {
                              id: 'cover' as ImageFitMode,
                              labelAr: 'ملء الإطار (Cover)',
                              subAr: 'يملأ الكادر بالكامل',
                            },
                            {
                              id: 'contain' as ImageFitMode,
                              labelAr: 'احتواء كامل (Contain)',
                              subAr: 'مثالي للقطات الشاشة والشعارات',
                            },
                          ]
                        ).map((fitOpt) => {
                          const currentFit =
                            customization.imageFit ||
                            activeStyleMeta.defaultImageFit ||
                            'cover';
                          const isSel = currentFit === fitOpt.id;
                          return (
                            <button
                              key={fitOpt.id}
                              type="button"
                              data-testid={`image-fit-${fitOpt.id}`}
                              onClick={() =>
                                setCustomization((c) => ({ ...c, imageFit: fitOpt.id }))
                              }
                              className={`py-2 px-2.5 rounded-lg text-center transition-colors ${
                                isSel
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
                              }`}
                            >
                              <span className="block text-xs">{fitOpt.labelAr}</span>
                              <span className="block text-[10px] opacity-75 mt-0.5">
                                {fitOpt.subAr}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Optional Caption (supports *keyword*) */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="image-caption-textarea"
                          className="text-xs font-semibold text-slate-300"
                        >
                          تعليق توضيحي على الحافة السفلية للصورة (اختياري — يدعم *الكلمات المفتاحية*)
                        </label>
                        <button
                          type="button"
                          data-testid="btn-mark-image-caption-keyword"
                          onClick={handleWrapImageCaptionKeyword}
                          className="px-2 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[10px] font-bold transition-colors flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>★ تمييز</span>
                        </button>
                      </div>
                      <textarea
                        id="image-caption-textarea"
                        data-testid="image-caption-textarea"
                        dir={isLtr ? 'ltr' : 'rtl'}
                        rows={2}
                        value={customization.imageCaption ?? DEFAULT_IMAGE_CAPTION}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            imageCaption: e.target.value,
                          }))
                        }
                        placeholder="اكتب تعليقاً يظهر على الحافة السفلية للصورة أو اتركه فارغاً لعرض الصورة فقط..."
                        className={`w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y ${
                          isLtr ? 'text-left' : 'text-right'
                        }`}
                      />

                      {/* Live Keyword Chips for Caption */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-xs">
                        <span className="text-slate-400 font-medium text-[11px]">
                          الكلمات المفتاحية:
                        </span>
                        {parsedKeywords.keywordGroups.length > 0 ? (
                          parsedKeywords.keywordGroups.map((kw, idx) => (
                            <span
                              key={idx}
                              data-testid="image-keyword-chip"
                              className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/35 text-amber-200 text-[11px] font-bold"
                            >
                              [{kw}]
                            </span>
                          ))
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            لا توجد (ضع *الكلمة* بين نجمتين لتمييزها)
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Optional Small Source Line ("المصدر: ...") */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="image-source-input"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        سطر المصدر الصغير (اختياري)
                      </label>
                      <input
                        id="image-source-input"
                        data-testid="image-source-input"
                        type="text"
                        dir={isLtr ? 'ltr' : 'rtl'}
                        value={customization.imageSourceLine ?? DEFAULT_IMAGE_SOURCE_LINE}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            imageSourceLine: e.target.value,
                          }))
                        }
                        placeholder="المصدر: التقرير السنوي ٢٠٢٥ (اتركه فارغاً لإخفائه)"
                        className={`w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 ${
                          isLtr ? 'text-left' : 'text-right'
                        }`}
                      />
                    </div>
                  </div>
                ) : studioMode === 'points' ? (
                  <div className="space-y-4" data-testid="points-items-section">
                    {/* Optional Single-Line Title */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="points-title-input"
                          className="text-xs font-semibold text-slate-300"
                        >
                          عنوان القائمة (اختياري — سطر واحد)
                        </label>
                        <button
                          type="button"
                          title="تمييز كلمة في العنوان بنجمتين *كلمة*"
                          onClick={handleWrapPointsTitleKeyword}
                          className="px-2 py-0.5 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[10px] font-bold transition-colors"
                        >
                          ★ تمييز بالعنوان
                        </button>
                      </div>
                      <input
                        id="points-title-input"
                        data-testid="points-title-input"
                        type="text"
                        dir="rtl"
                        value={customization.pointsTitle ?? DEFAULT_POINTS_TITLE}
                        onChange={(e) => handleUpdatePointsTitle(e.target.value)}
                        placeholder="مثال: ٣ أسرار للنجاح (اتركه فارغاً لإخفاء العنوان)"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 text-right"
                      />
                    </div>

                    {/* Points Items List Header + Total Word Count */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">
                        عناصر القائمة ({(customization.pointsItems || DEFAULT_POINTS_ITEMS).length}/{MAX_POINTS_ITEMS})
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono-tabular">
                        إجمالي الكلمات: {pointsStats.totalWords}
                      </span>
                    </div>

                    {/* Item Rows (2-12 items) */}
                    <div className="space-y-2.5">
                      {(customization.pointsItems || DEFAULT_POINTS_ITEMS).map((item, idx, arr) => {
                        const itemWords = countWords(item.text);
                        return (
                          <div
                            key={item.id}
                            data-testid={`points-item-row-${idx}`}
                            className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/90 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-300 text-[11px] font-bold font-mono-tabular">
                                  #{idx + 1}
                                </span>
                                <span
                                  className={`text-[10px] font-mono-tabular ${
                                    itemWords > 14 ? 'text-amber-300 font-bold' : 'text-slate-400'
                                  }`}
                                >
                                  {itemWords} كلمة
                                </span>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  title="تمييز النص المحدد بنجمتين *كلمة*"
                                  onClick={() => handleWrapPointItemKeyword(item.id)}
                                  className="px-2 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[10px] font-bold transition-colors"
                                >
                                  ★ تمييز
                                </button>
                                <button
                                  type="button"
                                  title="تحريك لأعلى"
                                  disabled={idx === 0}
                                  onClick={() => handleMovePointItem(idx, -1)}
                                  className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                  <ArrowUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="تحريك لأسفل"
                                  disabled={idx === arr.length - 1}
                                  onClick={() => handleMovePointItem(idx, 1)}
                                  className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                  <ArrowDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="حذف النقطة (الحد الأدنى نقطتان)"
                                  disabled={arr.length <= 2}
                                  data-testid={`points-delete-${idx}`}
                                  onClick={() => handleDeletePointItem(item.id)}
                                  className="p-1 rounded bg-slate-900 hover:bg-rose-950/80 text-slate-400 hover:text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>

                            <textarea
                              id={`points-item-textarea-${item.id}`}
                              data-testid={`points-textarea-${idx}`}
                              dir="rtl"
                              rows={2}
                              value={item.text}
                              onChange={(e) => handleUpdatePointItem(item.id, e.target.value)}
                              placeholder="اكتب نص النقطة هنا... (يدعم *الكلمات المفتاحية*)"
                              className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y text-right"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Add Point Button (2-12 items) */}
                    <button
                      type="button"
                      data-testid="btn-add-point-item"
                      disabled={(customization.pointsItems || DEFAULT_POINTS_ITEMS).length >= MAX_POINTS_ITEMS}
                      onClick={handleAddPointItem}
                      className="w-full py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>إضافة نقطة (من 2 إلى {MAX_POINTS_ITEMS} نقطة)</span>
                    </button>

                    {/* Soft Arabic Warning if an item exceeds ~14 words or total exceeds scaled word limit */}
                    {(pointsStats.hasLongItem || pointsStats.exceedsTotalLimit) && (
                      <div
                        data-testid="points-words-warning"
                        className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                        <span>
                          {pointsStats.hasLongItem && pointsStats.exceedsTotalLimit
                            ? `تنبيه لطيف: إحدى النقاط تتجاوز 14 كلمة (${pointsStats.maxItemWords} كلمة) وإجمالي الكلمات تجاوز ${pointsStats.totalWordLimit} كلمة (${pointsStats.totalWords} كلمة). سيتم تصغير الخط تلقائياً لاحتوائها، لكن يُنصح بالاختصار.`
                            : pointsStats.hasLongItem
                              ? `تنبيه لطيف: إحدى النقاط تتجاوز 14 كلمة (${pointsStats.maxItemWords} كلمة). يُفضّل اختصار النقطة الواحدة لسرعة القراءة.`
                              : `تنبيه لطيف: إجمالي الكلمات تجاوز ${pointsStats.totalWordLimit} كلمة (${pointsStats.totalWords} كلمة). سيتم ملاءمة الحجم تلقائياً داخل الإطار.`}
                        </span>
                      </div>
                    )}

                    {/* Quick-Paste Box for Points */}
                    <div className="pt-2 border-t border-slate-800/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="points-quick-paste"
                          className="text-xs font-semibold text-slate-300 flex items-center gap-1.5"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5 text-sky-400" />
                          <span>لصق سريع للنقاط (نقطة في كل سطر)</span>
                        </label>
                        <span className="text-[10px] text-slate-400">
                          يُحذف تلقائياً - و • و 1. و ١.
                        </span>
                      </div>
                      <textarea
                        id="points-quick-paste"
                        data-testid="points-quick-paste-textarea"
                        dir="rtl"
                        rows={3}
                        value={pointsQuickPasteInput}
                        onChange={(e) => setPointsQuickPasteInput(e.target.value)}
                        placeholder={
                          '١. وضوح الهدف قبل البدء\n٢. القوة الحقيقية تكمن في *الاستمرارية*\n٣. التعلم السريع من الأخطاء'
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y text-right"
                      />
                      <button
                        type="button"
                        data-testid="btn-apply-points-quick-paste"
                        disabled={!pointsQuickPasteInput.trim()}
                        onClick={handleApplyPointsQuickPaste}
                        className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        تحويل الأسطر الملصقة إلى قائمة نقاط
                      </button>
                    </div>
                  </div>
                ) : studioMode === 'chat' ? (
                  <div className="space-y-4" data-testid="chat-messages-section">
                    {/* Message List Header + Total Word Count */}
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                        <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                        <span>
                          قائمة الرسائل ({(customization.chatMessages || DEFAULT_CHAT_MESSAGES).length}/8)
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400 font-mono-tabular">
                        إجمالي الكلمات: {wordCount}
                      </span>
                    </div>

                    {/* Message Rows */}
                    <div className="space-y-2.5">
                      {(customization.chatMessages || DEFAULT_CHAT_MESSAGES).map((msg, idx, arr) => (
                        <div
                          key={msg.id}
                          data-testid={`chat-msg-row-${idx}`}
                          className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800/90 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            {/* Role Toggle: سؤال / رد */}
                            <div className="inline-flex rounded-lg bg-slate-900 p-0.5 border border-slate-800">
                              <button
                                type="button"
                                data-testid={`chat-role-user-${idx}`}
                                onClick={() => handleUpdateChatMessage(msg.id, { role: 'user' })}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                  msg.role === 'user'
                                    ? 'bg-sky-500/25 text-sky-300 border border-sky-500/40'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                سؤال
                              </button>
                              <button
                                type="button"
                                data-testid={`chat-role-ai-${idx}`}
                                onClick={() => handleUpdateChatMessage(msg.id, { role: 'ai' })}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors ${
                                  msg.role === 'ai'
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                                    : 'text-slate-400 hover:text-white'
                                }`}
                              >
                                رد
                              </button>
                            </div>

                            {/* Row Actions: *keyword*, Move Up/Down, Delete */}
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                title="تمييز النص المحدد بنجمتين *كلمة*"
                                onClick={() => handleWrapChatMessageKeyword(msg.id)}
                                className="px-2 py-1 rounded bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[10px] font-bold transition-colors"
                              >
                                ★ تمييز
                              </button>
                              <button
                                type="button"
                                title="تحريك لأعلى"
                                disabled={idx === 0}
                                onClick={() => handleMoveChatMessage(idx, -1)}
                                className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="تحريك لأسفل"
                                disabled={idx === arr.length - 1}
                                onClick={() => handleMoveChatMessage(idx, 1)}
                                className="p-1 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                title="حذف الرسالة"
                                disabled={arr.length <= 1}
                                data-testid={`chat-delete-${idx}`}
                                onClick={() => handleDeleteChatMessage(msg.id)}
                                className="p-1 rounded bg-slate-900 hover:bg-rose-950/80 text-slate-400 hover:text-rose-300 disabled:opacity-30 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <textarea
                            id={`chat-msg-textarea-${msg.id}`}
                            data-testid={`chat-textarea-${idx}`}
                            dir="rtl"
                            rows={2}
                            value={msg.text}
                            onChange={(e) =>
                              handleUpdateChatMessage(msg.id, { text: e.target.value })
                            }
                            placeholder={
                              msg.role === 'user'
                                ? 'اكتب سؤال المستخدم هنا... (يدعم *الكلمات المفتاحية*)'
                                : 'اكتب رد الذكاء الاصطناعي هنا... (يدعم *الكلمات المفتاحية*)'
                            }
                            className="w-full bg-slate-900/90 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y text-right"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Add Message Button (max 8) */}
                    <button
                      type="button"
                      data-testid="btn-add-chat-message"
                      disabled={(customization.chatMessages || DEFAULT_CHAT_MESSAGES).length >= 8}
                      onClick={handleAddChatMessage}
                      className="w-full py-2 px-3 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/35 text-sky-300 text-xs font-bold transition-colors flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        إضافة رسالة (الحد الأقصى 8 رسائل)
                      </span>
                    </button>

                    {/* Soft Arabic Warning above ~120 total words */}
                    {wordCount > 120 && (
                      <div
                        data-testid="chat-words-warning"
                        className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                      >
                        <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                        <span>
                          تنبيه لطيف: إجمالي كلمات المحادثة تجاوز 120 كلمة ({wordCount} كلمة). المحادثات الطويلة ستستخدم التمرير التلقائي السلس (Auto-scroll)، لكن يُفضل الاختصار لسرعة القراءة.
                        </span>
                      </div>
                    )}

                    {/* Quick-Paste Box: س: / ج: */}
                    <div className="pt-2 border-t border-slate-800/80 space-y-2">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="chat-quick-paste"
                          className="text-xs font-semibold text-slate-300 flex items-center gap-1.5"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5 text-sky-400" />
                          <span>لصق سريع للحوار (س: / ج:)</span>
                        </label>
                        <span className="text-[10px] text-slate-400">
                          الأسطر الفارغة يتم تجاهلها
                        </span>
                      </div>
                      <textarea
                        id="chat-quick-paste"
                        data-testid="chat-quick-paste-textarea"
                        dir="rtl"
                        rows={3}
                        value={quickPasteInput}
                        onChange={(e) => setQuickPasteInput(e.target.value)}
                        placeholder={
                          'س: كيف أبدأ في تعلم البرمجة؟\nج: ابدأ بتعلم أساسيات *الخوارزميات* وبناء مشاريع صغيرة.'
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y text-right"
                      />
                      <button
                        type="button"
                        data-testid="btn-apply-quick-paste"
                        disabled={!quickPasteInput.trim()}
                        onClick={handleApplyQuickPaste}
                        className="w-full py-1.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      >
                        تحويل النص الملصق إلى رسائل (س: سؤال · ج: رد)
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Photo Upload + Crop (Quote mode ONLY) */}
                    {studioMode === 'quote' && (
                      <PhotoCropControl
                        photoSource={photoSource}
                        photoId={photoId}
                        crop={crop}
                        onPhotoChange={(img, id) => {
                          setPhotoSource(img);
                          setPhotoId(id);
                        }}
                        onCropChange={setCrop}
                      />
                    )}

                    {/* Textarea + Quick Test Samples + Keyword Marker Toolbar */}
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <label htmlFor="quote-textarea" className="text-xs font-semibold text-slate-300">
                          {studioMode === 'phrase'
                            ? `الجملة المحورية (${wordCount} كلمة — الموصى به 3–25)`
                            : `نص الاقتباس (${wordCount} كلمة)`}
                        </label>
                        <button
                          type="button"
                          data-testid="btn-mark-keyword"
                          onClick={handleWrapSelectionInAsterisks}
                          className="px-2.5 py-1 rounded-md bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/35 text-amber-300 text-[11px] font-bold transition-colors flex items-center gap-1"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>★ تمييز النص المحدد</span>
                        </button>
                      </div>

                      {/* Direction Switcher (Auto / RTL / LTR) */}
                      <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-slate-950/70 border border-slate-800/80 rounded-lg">
                        <div className="inline-flex rounded-md bg-slate-900 p-0.5 border border-slate-800 text-xs">
                          <button
                            type="button"
                            data-testid="btn-direction-auto"
                            onClick={() => setCustomization((c) => ({ ...c, textDirection: 'auto' }))}
                            className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                              !customization.textDirection || customization.textDirection === 'auto'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            تلقائي (Auto)
                          </button>
                          <button
                            type="button"
                            data-testid="btn-direction-rtl"
                            onClick={() => setCustomization((c) => ({ ...c, textDirection: 'rtl' }))}
                            className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                              customization.textDirection === 'rtl'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            عربي (RTL)
                          </button>
                          <button
                            type="button"
                            data-testid="btn-direction-ltr"
                            onClick={() => setCustomization((c) => ({ ...c, textDirection: 'ltr' }))}
                            className={`px-2 py-0.5 rounded text-[11px] transition-colors ${
                              customization.textDirection === 'ltr'
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            English (LTR)
                          </button>
                        </div>
                      </div>

                      <textarea
                        ref={textareaRef}
                        id="quote-textarea"
                        dir={isLtr ? 'ltr' : 'rtl'}
                        rows={3}
                        value={activeRawText}
                        onChange={(e) =>
                          studioMode === 'phrase'
                            ? setPhraseInput(e.target.value)
                            : setQuoteInput(e.target.value)
                        }
                        placeholder={
                          studioMode === 'phrase'
                            ? isLtr
                              ? 'Write key phrase here... wrap *keywords* to highlight them visually'
                              : 'اكتب الجملة المحورية هنا... ضع *حول الكلمة المفتاحية* لإبرازها بصرياً'
                            : isLtr
                              ? 'Write quote here (supports *keywords* to emphasize)...'
                              : 'اكتب نص الاقتباس هنا (يدعم التشكيل الكامل ووضع *حول الكلمات المفتاحية*)...'
                        }
                        className={`w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 leading-relaxed resize-y ${
                          isLtr ? 'text-left font-sans' : 'text-right'
                        }`}
                      />

                      {/* Unmatched asterisk warning */}
                      {parsedKeywords.unmatchedAsteriskWarning && (
                        <div
                          data-testid="unmatched-asterisk-warning"
                          className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                          <span>تنبيه: توجد علامة نجمة (*) غير مغلقة تم تجاهلها تلقائياً.</span>
                        </div>
                      )}

                      {/* Soft Arabic warning above ~25 words in Key Phrase mode */}
                      {studioMode === 'phrase' && wordCount > 25 && (
                        <div
                          data-testid="phrase-length-warning"
                          className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                          <span>
                            تنبيه لطيف: الجملة تتجاوز 25 كلمة ({wordCount} كلمة). يُنصح بـ 3–25 كلمة لأفضل تأثير بصري، ومع ذلك سيتم ملاءمتها تلقائياً داخل الإطار.
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Author Name, Subtitle & Quotation Marks (Quote mode ONLY) */}
                    {studioMode === 'quote' && (
                      <>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <label
                              htmlFor="author-input"
                              className="block text-xs font-semibold text-slate-300"
                            >
                              اسم القائل / المؤلف
                            </label>
                            <input
                              id="author-input"
                              type="text"
                              dir={isLtr ? 'ltr' : 'rtl'}
                              value={authorName}
                              onChange={(e) => setAuthorName(e.target.value)}
                              placeholder={isLtr ? 'e.g. Steve Jobs' : 'مثال: ابن خلدون'}
                              className={`w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 ${
                                isLtr ? 'text-left' : 'text-right'
                              }`}
                            />
                          </div>
                          <div className="space-y-1">
                            <label
                              htmlFor="subtitle-input"
                              className="block text-xs font-semibold text-slate-300"
                            >
                              سطر فرعي (اختياري)
                            </label>
                            <input
                              id="subtitle-input"
                              type="text"
                              dir={isLtr ? 'ltr' : 'rtl'}
                              value={subtitle}
                              onChange={(e) => setSubtitle(e.target.value)}
                              placeholder={isLtr ? 'e.g. Co-founder of Apple Inc. — 2005' : 'فيلسوف يوناني - 384 ق.م'}
                              className={`w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400 ${
                                isLtr ? 'text-left' : 'text-right'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <span className="block text-xs font-semibold text-slate-300">
                            علامات التنصيص
                          </span>
                          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800/80 rounded-lg">
                            {(
                              [
                                { id: 'guillemets', label: 'أهلة عربية « »' },
                                { id: 'double', label: 'مزدوجة " "' },
                                { id: 'none', label: 'بدون علامات' },
                              ] as { id: QuotationMarkStyle; label: string }[]
                            ).map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setQuotationMarks(opt.id)}
                                className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                                  quotationMarks === opt.id
                                    ? 'bg-slate-800 text-sky-400 font-bold'
                                    : 'text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </>
                    )}
                  </>
                )}
              </div>
            )}
          </section>

          {/* SECTION 2: الستايل وأبعاد الفيديو */}
          <section id="section-style" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('style')}
              aria-expanded={openSections.style}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">2. الستايل وأبعاد الفيديو</span>
              {openSections.style ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.style && (
              <div className="mt-4 space-y-4">
                {/* Format Toggle: 16:9 vs 9:16 */}
                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-slate-300">
                    أبعاد الفيديو (Format)
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                    <button
                      type="button"
                      onClick={() => handleFormatChange('16:9')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        customization.format === '16:9'
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      16:9 يوتيوب عرضي (1920×1080)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleFormatChange('9:16')}
                      className={`py-2 px-3 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                        customization.format === '9:16'
                          ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      9:16 شورتس / ريلز (1080×1920)
                    </button>
                  </div>
                </div>

                {/* Visual Style Cards with Live Thumbnails */}
                <div className="grid grid-cols-2 gap-2.5">
                  {(galleryActive
                    ? GALLERY_STYLES_LIST
                    : studioMode === 'history'
                      ? HISTORY_STYLES_LIST
                      : studioMode === 'quiz'
                        ? QUIZ_STYLES_LIST
                        : studioMode === 'lowerthird'
                          ? LOWERTHIRD_STYLES_LIST
                          : studioMode === 'stats'
                            ? STATS_STYLES_LIST
                            : studioMode === 'branch'
                              ? BRANCH_STYLES_LIST
                              : studioMode === 'video'
                                ? VIDEO_STYLES_LIST
                                : studioMode === 'image'
                                  ? IMAGE_STYLES_LIST
                                  : studioMode === 'points'
                                    ? POINTS_STYLES_LIST
                                    : studioMode === 'chat'
                                      ? CHAT_STYLES_LIST
                                      : studioMode === 'phrase'
                                        ? PHRASE_STYLES_LIST
                                        : QUOTE_STYLES_LIST
                  ).map((st) => (
                    <StyleThumbnailCard
                      key={st.id}
                      styleMeta={st}
                      isSelected={activeStyleId === st.id}
                      content={contentObj}
                      timeline={activeTimeline}
                      custom={customization}
                      fontsReadyTick={fontsReadyTick}
                      onSelect={() => handleStyleSelect(st.id)}
                    />
                  ))}
                </div>

                {/* Historical Timeline ("خط زمني تاريخي") Style-Specific Controls */}
                {studioMode === 'history' && (
                  <HistoryStyleControls
                    customization={customization}
                    styleId={resolveHistoryStyleId(activeStyleId)}
                    hideDirectionSelector={activeStyleMeta.hideHistoryDirectionSelector}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                )}

                {/* Stats ("أرقام") Style-Specific Controls */}
                {studioMode === 'stats' && (
                  <StatsStyleControls
                    activeStyleId={resolveStatsStyleId(activeStyleId)}
                    customization={customization}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                )}

                {/* Branching Points ("تفرّع") Style-Specific Controls */}
                {studioMode === 'branch' && (
                  <BranchingStyleControls
                    activeStyleId={resolveBranchStyleId(activeStyleId)}
                    activeStyleMeta={activeStyleMeta}
                    branchData={customization.branchData || DEFAULT_BRANCH_DATA}
                    branchLayout={customization.branchLayout || 'auto'}
                    branchCamera={resolveBranchCameraMode(customization)}
                    branchCameraZoom={resolveBranchCameraZoom(customization)}
                    branchHighlightCurrent={customization.branchHighlightCurrent !== false}
                    branchTreeTheme={resolveBranchTreeTheme(customization)}
                    branchMetroPalette={resolveBranchMetroPalette(customization)}
                    branchMetroTrainPulse={resolveBranchMetroTrainPulse(customization)}
                    branchTiming={customization.branchTiming || DEFAULT_BRANCH_TIMING}
                    onChangeLayout={(branchLayout) =>
                      setCustomization((c) => ({ ...c, branchLayout }))
                    }
                    onChangeCamera={(branchCamera) =>
                      setCustomization((c) => ({ ...c, branchCamera }))
                    }
                    onChangeCameraZoom={(branchCameraZoom) =>
                      setCustomization((c) => ({ ...c, branchCameraZoom }))
                    }
                    onChangeHighlightCurrent={(branchHighlightCurrent) =>
                      setCustomization((c) => ({ ...c, branchHighlightCurrent }))
                    }
                    onChangeTreeTheme={(branchTreeTheme) =>
                      setCustomization((c) => ({
                        ...c,
                        branchTreeTheme,
                        branchLeafPalette: branchTreeTheme,
                      }))
                    }
                    onChangeMetroPalette={(branchMetroPalette) =>
                      setCustomization((c) => ({ ...c, branchMetroPalette }))
                    }
                    onChangeMetroTrainPulse={(branchMetroTrainPulse) =>
                      setCustomization((c) => ({ ...c, branchMetroTrainPulse }))
                    }
                    onChangeTiming={(branchTiming) =>
                      setCustomization((c) => ({ ...c, branchTiming }))
                    }
                  />
                )}

                {/* Multiple Items ("عناصر متعددة") Layout Box Controls — reuses existing VideoLayoutBox */}
                {galleryActive && (
                  <div className="pt-2 border-t border-slate-800/80">
                    <VideoLayoutAndStyleControls
                      activeStyleId={videoStyleId}
                      customization={customization}
                      setCustomization={setCustomization}
                      videoCrop={videoCrop}
                      setVideoCrop={setVideoCrop}
                      onSelectQuickPosition={handleSelectVideoQuickPosition}
                      galleryBoxOnly={true}
                    />
                  </div>
                )}

                {/* Video Insert ("فيديو") Layout & Style-Specific Controls */}
                {studioMode === 'video' && !galleryActive && (
                  <div className="pt-2 border-t border-slate-800/80">
                    <VideoLayoutAndStyleControls
                      activeStyleId={activeStyleId as VideoStyleId}
                      customization={customization}
                      setCustomization={setCustomization}
                      videoCrop={videoCrop}
                      setVideoCrop={setVideoCrop}
                      onSelectQuickPosition={handleSelectVideoQuickPosition}
                    />
                  </div>
                )}

                {/* Image Insert ("صورة") Style-Specific Controls */}
                {studioMode === 'image' && !galleryActive && (
                  <div
                    className="space-y-3 pt-2 border-t border-slate-800/80"
                    data-testid="image-style-controls"
                  >
                    {/* Style 3 (img_newspaper): Keep original color toggle */}
                    {activeStyleId === 'img_newspaper' && (
                      <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 cursor-pointer">
                        <div>
                          <span className="block text-xs font-semibold text-slate-200">
                            الحفاظ على ألوان الصورة الأصلية
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            إيقاف التحويل إلى أبيض وأسود مع الإبقاء على نقاط الطباعة الخفيفة (Halftone)
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          data-testid="newspaper-keep-color-checkbox"
                          checked={Boolean(customization.newspaperKeepColor)}
                          onChange={(e) =>
                            setCustomization((c) => ({
                              ...c,
                              newspaperKeepColor: e.target.checked,
                            }))
                          }
                          className="rounded accent-sky-400 w-4 h-4 shrink-0"
                        />
                      </label>
                    )}

                    {/* Style 4 (img_cinematic): Teal & Orange Grade toggle */}
                    {activeStyleId === 'img_cinematic' && (
                      <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 cursor-pointer">
                        <div>
                          <span className="block text-xs font-semibold text-slate-200">
                            تدريج لوني سينمائي (Teal & Orange Grade)
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            معالجة لونية دافئة للسطوع وباردة للظلال داخل الكادر
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          data-testid="cinematic-grade-checkbox"
                          checked={customization.cinematicGrade !== false}
                          onChange={(e) =>
                            setCustomization((c) => ({
                              ...c,
                              cinematicGrade: e.target.checked,
                            }))
                          }
                          className="rounded accent-sky-400 w-4 h-4 shrink-0"
                        />
                      </label>
                    )}

                    {/* Style 6 (img_spotlight): Annotation Shape Choice (circle / rectangle / arrow) */}
                    {activeStyleId === 'img_spotlight' && (
                      <div className="space-y-1.5">
                        <span className="block text-xs font-semibold text-slate-300">
                          شكل علامة التحديد المرسومة (Annotation Shape)
                        </span>
                        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                          {(
                            [
                              { id: 'circle' as SpotlightShape, labelAr: 'دائرة مرسومة' },
                              { id: 'rectangle' as SpotlightShape, labelAr: 'مستطيل مضيء' },
                              { id: 'arrow' as SpotlightShape, labelAr: 'سهم إشارة' },
                            ]
                          ).map((shOpt) => {
                            const isSel =
                              (customization.spotlightShape || 'circle') === shOpt.id;
                            return (
                              <button
                                key={shOpt.id}
                                type="button"
                                data-testid={`spotlight-shape-${shOpt.id}`}
                                onClick={() =>
                                  setCustomization((c) => ({
                                    ...c,
                                    spotlightShape: shOpt.id,
                                  }))
                                }
                                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors ${
                                  isSel
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                                }`}
                              >
                                {shOpt.labelAr}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Multi Points ("نقاط") Mode Controls: Marker Type, Highlight Current */}
                {studioMode === 'points' && (
                  <div
                    className="space-y-3 pt-2 border-t border-slate-800/80"
                    data-testid="points-style-controls"
                  >
                    {/* Marker Type Selector */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-300">
                        نوع الترقيم / العلامة (Marker Type)
                      </span>
                      <div className="grid grid-cols-5 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                        {POINTS_MARKER_OPTIONS.map((mOpt) => {
                          const supportedMarkers = activeStyleMeta.supportedMarkerTypes || [
                            'arabic-indic',
                            'western',
                            'bullets',
                            'checks',
                            'none',
                          ];
                          const isSupported = supportedMarkers.includes(mOpt.id);
                          const isSelected =
                            (customization.pointsMarkerType ||
                              activeStyleMeta.defaultMarkerType ||
                              'arabic-indic') === mOpt.id;
                          return (
                            <button
                              key={mOpt.id}
                              type="button"
                              disabled={!isSupported}
                              data-testid={`points-marker-${mOpt.id}`}
                              onClick={() =>
                                setCustomization((c) => ({
                                  ...c,
                                  pointsMarkerType: mOpt.id,
                                }))
                              }
                              className={`py-1.5 px-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                                !isSupported
                                  ? 'opacity-30 cursor-not-allowed text-slate-600'
                                  : isSelected
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                    : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {mOpt.labelAr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Editorial Theme Selector for pts_ranking ("ثيم الترتيب التنازلي") */}
                    {activeStyleId === 'pts_ranking' && (
                      <div
                        className="space-y-1.5"
                        data-testid="points-ranking-theme-selector"
                      >
                        <span className="block text-xs font-semibold text-slate-300">
                          النمط اللوني للخلفية التحريرية
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                          {(
                            [
                              { id: 'obsidian' as PointsRankingTheme, labelAr: 'داكن تحريري', dot: '#0F172A' },
                              { id: 'ivory' as PointsRankingTheme, labelAr: 'ورقي فاتح', dot: '#F4EFE6' },
                            ]
                          ).map((tOpt) => {
                            const isSel =
                              resolvePointsRankingTheme(customization) === tOpt.id;
                            return (
                              <button
                                key={tOpt.id}
                                type="button"
                                data-testid={`points-ranking-theme-${tOpt.id}`}
                                onClick={() =>
                                  setCustomization((c) => ({
                                    ...c,
                                    pointsRankingTheme: tOpt.id,
                                  }))
                                }
                                className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors ${
                                  isSel
                                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                                }`}
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-slate-500/50 shrink-0"
                                  style={{ backgroundColor: tOpt.dot }}
                                />
                                {tOpt.labelAr}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Highlight Current Item Toggle ("تمييز النقطة الحالية") */}
                    {activeStyleId !== 'pts_ranking' && (
                      <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 cursor-pointer">
                        <span className="text-xs text-slate-300">
                          تمييز النقطة الحالية (تخفيت النقاط السابقة إلى ~45%)
                        </span>
                        <input
                          type="checkbox"
                          data-testid="points-highlight-current-checkbox"
                          checked={customization.pointsHighlightCurrent ?? true}
                          onChange={(e) =>
                            setCustomization((c) => ({
                              ...c,
                              pointsHighlightCurrent: e.target.checked,
                            }))
                          }
                          className="rounded accent-sky-400 w-4 h-4"
                        />
                      </label>
                    )}

                    {/* Calm Static Points-Only Reveal Toggle ("بدون أنيميشن — ظهور النقاط فقط") for pts_timeline & pts_flyer */}
                    {isPointsStaticRevealSupportedStyle(activeStyleId) && (
                      <label
                        data-testid="points-static-reveal-control"
                        className="flex items-center justify-between gap-2.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 cursor-pointer"
                      >
                        <div>
                          <span className="block text-xs font-bold text-slate-100">
                            بدون أنيميشن (ظهور النقاط فقط)
                          </span>
                          <span className="block text-[10px] text-slate-400 mt-0.5">
                            تثبيت المسار والعنوان وإخفاء الكائن الطائر والنبضات مع ظهور النقاط بتلاشي هادئ فقط
                          </span>
                        </div>
                        <input
                          type="checkbox"
                          data-testid="points-static-reveal-checkbox"
                          checked={Boolean(customization.pointsStaticReveal)}
                          onChange={(e) =>
                            setCustomization((c) => ({
                              ...c,
                              pointsStaticReveal: e.target.checked,
                            }))
                          }
                          className="rounded accent-sky-400 w-4 h-4 shrink-0"
                        />
                      </label>
                    )}

                    {/* Points Camera Section ("الكاميرا") */}
                    {(() => {
                      const isRanking = activeStyleId === 'pts_ranking';
                      const activePointsCam = resolvePointsCameraMode(
                        customization,
                        activeStyleId as PointsStyleId
                      );
                      const activePointsZoom = resolvePointsCameraZoom(customization);
                      const rankingTooltip =
                        'الكاميرا غير متاحة في الترتيب التنازلي لأن كل نقطة تظهر بمفردها على الشاشة';
                      return (
                        <div
                          className="space-y-2 bg-slate-950/80 border border-slate-800 rounded-xl p-2.5"
                          data-testid="points-camera-controls"
                          title={isRanking ? rankingTooltip : undefined}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-slate-200">الكاميرا</span>
                            <span className="text-[10px] text-slate-400 truncate">
                                {isRanking
                                ? 'غير متاحة في الترتيب التنازلي'
                                : activePointsCam === 'follow'
                                  ? 'تتبع استباقي متصل لكل نقطة ثم سحب للكامل'
                                  : activePointsCam === 'auto'
                                    ? 'تفعيل تلقائي عند ضيق الخط أو كثرة النقاط'
                                    : 'كادر ثابت كامل القائمة'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            {(
                              [
                                { id: 'off', label: 'إيقاف' },
                                { id: 'follow', label: 'تتبع النقطة الحالية' },
                                { id: 'auto', label: 'تلقائي' },
                              ] as { id: PointsCameraMode; label: string }[]
                            ).map((opt) => {
                              const isSel = activePointsCam === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  disabled={isRanking}
                                  title={isRanking ? rankingTooltip : undefined}
                                  data-testid={`points-camera-${opt.id}`}
                                  onClick={() =>
                                    setCustomization((c) => ({
                                      ...c,
                                      pointsCamera: opt.id,
                                    }))
                                  }
                                  className={`py-1.5 px-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                                    isRanking
                                      ? 'opacity-40 cursor-not-allowed bg-slate-900 border-slate-800 text-slate-500'
                                      : isSel
                                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 font-bold'
                                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>

                          {isRanking ? (
                            <p className="text-[10px] text-slate-500 leading-relaxed">
                              {rankingTooltip}
                            </p>
                          ) : (
                            activePointsCam !== 'off' && (
                              <div className="space-y-1 pt-0.5">
                                <div className="flex justify-between text-[11px] text-slate-400">
                                  <span>تقريب الكاميرا (Zoom)</span>
                                  <span
                                    dir="ltr"
                                    className="font-mono-tabular text-sky-400 font-semibold"
                                  >
                                    {activePointsZoom.toFixed(2)}x
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  data-testid="points-camera-zoom-slider"
                                  min={1.1}
                                  max={2.2}
                                  step={0.05}
                                  value={activePointsZoom}
                                  onChange={(e) =>
                                    setCustomization((c) => ({
                                      ...c,
                                      pointsCameraZoom: parseFloat(e.target.value),
                                    }))
                                  }
                                  className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                />
                              </div>
                            )
                          )}
                        </div>
                      );
                    })()}

                    {/* Timeline Path Shape & Calm White Theme Selector for pts_timeline */}
                    {activeStyleId === 'pts_timeline' && (
                      <div className="space-y-2.5" data-testid="points-timeline-shape-controls">
                        <div className="space-y-1.5" data-testid="points-timeline-theme-controls">
                          <div className="flex items-center justify-between gap-2">
                            <span className="block text-xs font-bold text-sky-300">
                              ثيم الخط الزمني (6 ثيمات)
                            </span>
                            <span className="text-[10px] text-slate-400 truncate">
                              {TIMELINE_THEME_PALETTES[resolveTimelineTheme(customization)].descAr}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                            {TIMELINE_THEME_OPTIONS.map((th) => {
                              const isSel = resolveTimelineTheme(customization) === th.id;
                              const activeClasses =
                                th.id === 'purple'
                                  ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
                                  : th.id === 'emerald'
                                    ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40'
                                    : th.id === 'amber'
                                      ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                                      : th.id === 'ocean'
                                        ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                                        : 'bg-sky-500/20 text-sky-300 font-bold border border-sky-500/40';
                              const swatchClasses =
                                th.id === 'purple'
                                  ? 'from-[#0D0718] to-purple-800 border-purple-400/70'
                                  : th.id === 'light'
                                    ? 'from-white to-sky-100 border-sky-500/70'
                                    : th.id === 'emerald'
                                      ? 'from-[#041411] to-emerald-800 border-emerald-400/70'
                                      : th.id === 'amber'
                                        ? 'from-[#120B07] to-amber-700 border-amber-400/70'
                                        : th.id === 'ocean'
                                          ? 'from-[#040E1F] to-cyan-800 border-cyan-400/70'
                                          : 'from-[#060A13] to-blue-900 border-sky-400/70';
                              return (
                                <button
                                  key={th.id}
                                  type="button"
                                  data-testid={`timeline-theme-btn-${th.id}`}
                                  onClick={() => handleSelectTimelineTheme(th.id)}
                                  className={`py-1.5 px-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                                    isSel
                                      ? activeClasses
                                      : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
                                  }`}
                                >
                                  <span
                                    aria-hidden="true"
                                    className={`w-3 h-3 rounded-full shrink-0 bg-gradient-to-br border ${swatchClasses}`}
                                  />
                                  <span className="truncate">{th.labelAr}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between">
                          <span className="block text-xs font-semibold text-slate-300">
                            شكل مسار الخط الزمني (Timeline Shape)
                          </span>
                          <span className="text-[10px] text-sky-400">
                            5 أشكال تفاعلية
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                          {TIMELINE_PATH_SHAPE_OPTIONS.map((shOpt) => {
                            const isSel =
                              (customization.timelineShape || 'straight') === shOpt.id;
                            return (
                              <button
                                key={shOpt.id}
                                type="button"
                                data-testid={`timeline-shape-btn-${shOpt.id}`}
                                onClick={() =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineShape: shOpt.id,
                                  }))
                                }
                                className={`py-1.5 px-1 text-center rounded-lg transition-colors whitespace-nowrap ${
                                  isSel
                                    ? 'bg-sky-500/20 text-sky-300 font-bold border border-sky-500/40'
                                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                                }`}
                              >
                                <span className="block text-[11px]">{shOpt.labelAr}</span>
                                <span className="block text-[9px] opacity-70 truncate">
                                  {shOpt.subAr}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Timeline Orientation Selector: Auto / Horizontal / Vertical */}
                        <div className="space-y-1.5 pt-1" data-testid="points-timeline-orientation-controls">
                          <div className="flex items-center justify-between">
                            <span className="block text-xs font-semibold text-slate-300">
                              اتجاه المسار (Orientation)
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {customization.timelineShape === 'circle'
                                ? 'يغير زاوية البداية واتجاه الدوران'
                                : 'تطبيق المسار أفقياً أو رأسياً'}
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                            {TIMELINE_ORIENTATION_OPTIONS.map((orOpt) => {
                              const isSel =
                                (customization.timelineOrientation || 'auto') === orOpt.id;
                              return (
                                <button
                                  key={orOpt.id}
                                  type="button"
                                  data-testid={`timeline-orientation-btn-${orOpt.id}`}
                                  onClick={() =>
                                    setCustomization((c) => ({
                                      ...c,
                                      timelineOrientation: orOpt.id,
                                    }))
                                  }
                                  className={`py-1.5 px-1.5 text-center rounded-lg transition-colors whitespace-nowrap ${
                                    isSel
                                      ? 'bg-sky-500/20 text-sky-300 font-bold border border-sky-500/40'
                                      : 'text-slate-400 hover:text-white hover:bg-slate-900'
                                  }`}
                                >
                                  <span className="block text-[11px]">{orOpt.labelAr}</span>
                                  <span className="block text-[9px] opacity-70 truncate">
                                    {orOpt.subAr}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {/* Vertical Side Distribution (when effective orientation is vertical and shape !== 'circle') */}
                        {(customization.timelineShape || 'straight') !== 'circle' &&
                          ((customization.timelineOrientation || 'auto') === 'vertical' ||
                            ((customization.timelineOrientation || 'auto') === 'auto' &&
                              (customization.format === '9:16' ||
                                customization.position === 'left' ||
                                customization.position === 'right'))) && (
                            <div
                              className="space-y-1.5 pt-1"
                              data-testid="points-timeline-vertical-side-controls"
                            >
                              <div className="flex items-center justify-between">
                                <span className="block text-xs font-semibold text-slate-300">
                                  توزيع النقاط على المسار الرأسي
                                </span>
                                <span className="text-[10px] text-slate-400">
                                  تناوب أو جهة واحدة
                                </span>
                              </div>
                              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                                {TIMELINE_VERTICAL_SIDE_OPTIONS.map((vsOpt) => {
                                  const isSel =
                                    (customization.timelineVerticalSide || 'auto') ===
                                    vsOpt.id;
                                  return (
                                    <button
                                      key={vsOpt.id}
                                      type="button"
                                      data-testid={`timeline-vside-btn-${vsOpt.id}`}
                                      onClick={() =>
                                        setCustomization((c) => ({
                                          ...c,
                                          timelineVerticalSide: vsOpt.id,
                                        }))
                                      }
                                      className={`py-1.5 px-1 text-center rounded-lg transition-colors whitespace-nowrap ${
                                        isSel
                                          ? 'bg-sky-500/20 text-sky-300 font-bold border border-sky-500/40'
                                          : 'text-slate-400 hover:text-white hover:bg-slate-900'
                                      }`}
                                    >
                                      <span className="block text-[10px]">
                                        {vsOpt.labelAr}
                                      </span>
                                      <span className="block text-[8px] opacity-70 truncate">
                                        {vsOpt.subAr}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                        {/* Global & Per-Point Size and Placement Controls for pts_timeline */}
                        <div
                          className="space-y-3 pt-2 mt-2 border-t border-slate-800/90"
                          data-testid="points-timeline-size-position-controls"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-sky-300">
                              التحكم في حجم ومكان النقاط والنصوص
                            </span>
                            <button
                              type="button"
                              data-testid="btn-reset-timeline-adjustments"
                              onClick={handleResetTimelineAdjustments}
                              className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] text-slate-300 hover:text-white transition-colors"
                            >
                              إعادة ضبط الكل
                            </button>
                          </div>

                          {/* Global Sliders Grid */}
                          <div className="grid grid-cols-2 gap-2.5 bg-slate-950/90 border border-slate-800/90 rounded-xl p-2.5">
                            {/* 1. Node Size */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">حجم العُقد</span>
                                <span className="font-mono-tabular text-sky-400">
                                  {(customization.timelineNodeScale ?? 1.0).toFixed(2)}x
                                </span>
                              </div>
                              <input
                                type="range"
                                data-testid="slider-timeline-node-scale"
                                min={0.6}
                                max={1.6}
                                step={0.05}
                                value={customization.timelineNodeScale ?? 1.0}
                                onChange={(e) =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineNodeScale: parseFloat(e.target.value),
                                  }))
                                }
                                className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* 2. Stem / Text Distance */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">بُعد النص</span>
                                <span className="font-mono-tabular text-sky-400">
                                  {(customization.timelineStemScale ?? 1.0).toFixed(2)}x
                                </span>
                              </div>
                              <input
                                type="range"
                                data-testid="slider-timeline-stem-scale"
                                min={0.5}
                                max={1.8}
                                step={0.05}
                                value={customization.timelineStemScale ?? 1.0}
                                onChange={(e) =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineStemScale: parseFloat(e.target.value),
                                  }))
                                }
                                className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* 3. Path Spread */}
                            <div className="space-y-1 col-span-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">
                                  تمدد واتساع المسار (Path Spread)
                                </span>
                                <span className="font-mono-tabular text-sky-400">
                                  {Math.round((customization.timelineSpread ?? 1.0) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                data-testid="slider-timeline-spread"
                                min={0.6}
                                max={1.35}
                                step={0.05}
                                value={customization.timelineSpread ?? 1.0}
                                onChange={(e) =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineSpread: parseFloat(e.target.value),
                                  }))
                                }
                                className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* 4. Global Offset X */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">إزاحة عامة X</span>
                                <span className="font-mono-tabular text-sky-400">
                                  {Math.round((customization.timelineOffsetX ?? 0) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                data-testid="slider-timeline-offset-x"
                                min={-0.3}
                                max={0.3}
                                step={0.02}
                                value={customization.timelineOffsetX ?? 0}
                                onChange={(e) =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineOffsetX: parseFloat(e.target.value),
                                  }))
                                }
                                className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                              />
                            </div>

                            {/* 5. Global Offset Y */}
                            <div className="space-y-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-300 font-medium">إزاحة عامة Y</span>
                                <span className="font-mono-tabular text-sky-400">
                                  {Math.round((customization.timelineOffsetY ?? 0) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                data-testid="slider-timeline-offset-y"
                                min={-0.3}
                                max={0.3}
                                step={0.02}
                                value={customization.timelineOffsetY ?? 0}
                                onChange={(e) =>
                                  setCustomization((c) => ({
                                    ...c,
                                    timelineOffsetY: parseFloat(e.target.value),
                                  }))
                                }
                                className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                              />
                            </div>
                          </div>

                          {/* Per-Point Individual Controls & Direct Drag Toggle */}
                          {(() => {
                            const ptsList = customization.pointsItems || DEFAULT_POINTS_ITEMS;
                            const safeIdx = clamp(
                              selectedTimelinePointIdx,
                              0,
                              Math.max(0, ptsList.length - 1)
                            );
                            const currentItem = ptsList[safeIdx];
                            if (!currentItem) return null;

                            const updateCurrentItem = (patch: Partial<PointsItem>) => {
                              setCustomization((c) => ({
                                ...c,
                                pointsItems: (c.pointsItems || DEFAULT_POINTS_ITEMS).map(
                                  (it, idx) => (idx === safeIdx ? { ...it, ...patch } : it)
                                ),
                              }));
                            };

                            return (
                              <div
                                className="bg-slate-950/90 border border-slate-800/90 rounded-xl p-2.5 space-y-2.5"
                                data-testid="points-timeline-per-point-controls"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-[11px] font-semibold text-slate-200">
                                    تحريك وتكبير كل نقطة بشكل فردي
                                  </span>
                                  <label className="flex items-center gap-1.5 cursor-pointer text-[10px] text-sky-300">
                                    <input
                                      type="checkbox"
                                      data-testid="checkbox-timeline-canvas-drag"
                                      checked={isTimelineDragEnabled}
                                      onChange={(e) =>
                                        setIsTimelineDragEnabled(e.target.checked)
                                      }
                                      className="rounded accent-sky-400 w-3.5 h-3.5"
                                    />
                                    <span>سحب مباشر بالماوس على المعاينة</span>
                                  </label>
                                </div>

                                {/* Point Selector Pills */}
                                <div className="flex flex-wrap gap-1">
                                  {ptsList.map((pt, idx) => {
                                    const isSel = idx === safeIdx;
                                    const hasCustom =
                                      Boolean(pt.nodeOffsetX) ||
                                      Boolean(pt.nodeOffsetY) ||
                                      Boolean(pt.textOffsetX) ||
                                      Boolean(pt.textOffsetY) ||
                                      (pt.itemScale !== undefined &&
                                        Math.abs(pt.itemScale - 1) > 0.01);
                                    return (
                                      <button
                                        key={pt.id}
                                        type="button"
                                        data-testid={`timeline-select-point-${idx}`}
                                        onClick={() => setSelectedTimelinePointIdx(idx)}
                                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                                          isSel
                                            ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                            : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                                        }`}
                                      >
                                        <span>نقطة {idx + 1}</span>
                                        {hasCustom && (
                                          <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>

                                {/* Selected Point Sliders */}
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                  <div className="space-y-1 col-span-2">
                                    <div className="flex items-center justify-between text-[11px]">
                                      <span className="text-slate-300">
                                        حجم النقطة {safeIdx + 1} (عقدة + نص)
                                      </span>
                                      <span className="font-mono-tabular text-sky-400">
                                        {(currentItem.itemScale ?? 1.0).toFixed(2)}x
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      data-testid="slider-point-item-scale"
                                      min={0.7}
                                      max={1.4}
                                      step={0.05}
                                      value={currentItem.itemScale ?? 1.0}
                                      onChange={(e) =>
                                        updateCurrentItem({
                                          itemScale: parseFloat(e.target.value),
                                        })
                                      }
                                      className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="text-slate-300">مكان العقدة X</span>
                                      <span className="font-mono-tabular text-sky-400">
                                        {currentItem.nodeOffsetX ?? 0}px
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      data-testid="slider-point-node-offset-x"
                                      min={-350}
                                      max={350}
                                      step={5}
                                      value={currentItem.nodeOffsetX ?? 0}
                                      onChange={(e) =>
                                        updateCurrentItem({
                                          nodeOffsetX: parseInt(e.target.value, 10),
                                        })
                                      }
                                      className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="text-slate-300">مكان العقدة Y</span>
                                      <span className="font-mono-tabular text-sky-400">
                                        {currentItem.nodeOffsetY ?? 0}px
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      data-testid="slider-point-node-offset-y"
                                      min={-350}
                                      max={350}
                                      step={5}
                                      value={currentItem.nodeOffsetY ?? 0}
                                      onChange={(e) =>
                                        updateCurrentItem({
                                          nodeOffsetY: parseInt(e.target.value, 10),
                                        })
                                      }
                                      className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="text-slate-300">إزاحة النص X</span>
                                      <span className="font-mono-tabular text-sky-400">
                                        {currentItem.textOffsetX ?? 0}px
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      data-testid="slider-point-text-offset-x"
                                      min={-350}
                                      max={350}
                                      step={5}
                                      value={currentItem.textOffsetX ?? 0}
                                      onChange={(e) =>
                                        updateCurrentItem({
                                          textOffsetX: parseInt(e.target.value, 10),
                                        })
                                      }
                                      className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex items-center justify-between text-[10px]">
                                      <span className="text-slate-300">إزاحة النص Y</span>
                                      <span className="font-mono-tabular text-sky-400">
                                        {currentItem.textOffsetY ?? 0}px
                                      </span>
                                    </div>
                                    <input
                                      type="range"
                                      data-testid="slider-point-text-offset-y"
                                      min={-350}
                                      max={350}
                                      step={5}
                                      value={currentItem.textOffsetY ?? 0}
                                      onChange={(e) =>
                                        updateCurrentItem({
                                          textOffsetY: parseInt(e.target.value, 10),
                                        })
                                      }
                                      className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                                    />
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
                    )}

                  </div>
                )}

                {/* Chat Style 1 ("شات عادي" - chat_modern) Controls */}
                {studioMode === 'chat' && activeStyleId === 'chat_modern' && (
                  <div className="space-y-3 pt-1 border-t border-slate-800/80">
                    {/* Theme Toggle: Dark vs Light */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-300">
                        مظهر نافذة المحادثة (Theme)
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                        {(
                          [
                            { id: 'dark', label: 'داكن (#0F1115)' },
                            { id: 'light', label: 'فاتح (#F4F6FA)' },
                          ] as { id: ChatTheme; label: string }[]
                        ).map((th) => (
                          <button
                            key={th.id}
                            type="button"
                            data-testid={`chat-theme-${th.id}`}
                            onClick={() =>
                              setCustomization((c) => ({ ...c, chatTheme: th.id }))
                            }
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              (customization.chatTheme || 'dark') === th.id
                                ? 'bg-slate-800 text-sky-400 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {th.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* AI Reply Style: Plain text with avatar (default) or Bubble */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-300">
                        شكل الرد (AI Reply Style)
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                        {(
                          [
                            { id: 'plain', label: 'نص مع أيقونة (افتراضي)' },
                            { id: 'bubble', label: 'فقاعة محادثة' },
                          ] as { id: ChatAiReplyStyle; label: string }[]
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`chat-reply-style-${opt.id}`}
                            onClick={() =>
                              setCustomization((c) => ({ ...c, chatAiReplyStyle: opt.id }))
                            }
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              (customization.chatAiReplyStyle || 'plain') === opt.id
                                ? 'bg-slate-800 text-sky-400 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Swap Sides Toggle */}
                    <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 cursor-pointer">
                      <span className="text-xs text-slate-300">
                        عكس اتجاه الفقاعات (المستخدم يسار / الذكاء الاصطناعي يمين)
                      </span>
                      <input
                        type="checkbox"
                        data-testid="chat-swap-sides-checkbox"
                        checked={Boolean(customization.chatSwapSides)}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            chatSwapSides: e.target.checked,
                          }))
                        }
                        className="rounded accent-sky-400 w-4 h-4"
                      />
                    </label>
                  </div>
                )}

                {/* Chat Style 2 ("تيرمينال" - chat_terminal) Pixel Density Selector */}
                {studioMode === 'chat' && activeStyleId === 'chat_terminal' && (
                  <div className="space-y-2.5 pt-2 border-t border-slate-800/80">
                    <div className="space-y-1">
                      <span className="block text-xs font-semibold text-slate-300">
                        كثافة البكسل (Pixel Density)
                      </span>
                      <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                        {PIXEL_DENSITY_OPTIONS.map((opt) => {
                          const isSel = (customization.pixelDensity ?? 2) === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              data-testid={`chat-pixel-density-btn-${opt.id}`}
                              onClick={() =>
                                setCustomization((c) => ({
                                  ...c,
                                  pixelDensity: opt.id,
                                }))
                              }
                              className={`py-1.5 px-1.5 text-center rounded-md transition-colors ${
                                isSel
                                  ? 'bg-slate-800 text-sky-400 font-bold border border-sky-500/30'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              <span className="block text-xs">{opt.labelAr}</span>
                              <span className="block text-[9px] opacity-70">{opt.subAr}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                {/* Geometric Shape & Theme Selector for Quote Style 3 (Modern Minimal) */}
                {studioMode === 'quote' && activeStyleId === 'modern-minimal' && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-300">
                        مظهر الستايل العصري (Theme)
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                        {(
                          [
                            { id: 'dark', label: 'داكن سينمائي (Dark)' },
                            { id: 'light', label: 'فاتح تحريري (Light)' },
                          ] as { id: MinimalTheme; label: string }[]
                        ).map((th) => (
                          <button
                            key={th.id}
                            type="button"
                            data-testid={`minimal-theme-${th.id}`}
                            onClick={() =>
                              setCustomization((c) => ({ ...c, minimalTheme: th.id }))
                            }
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              (customization.minimalTheme || 'dark') === th.id
                                ? 'bg-slate-800 text-sky-400 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {th.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-slate-300">
                        شكل إطار الصورة (الستايل العصري)
                      </span>
                      <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                        {(
                          [
                            { id: 'arch', label: 'قوس معماري' },
                            { id: 'circle', label: 'دائرة' },
                            { id: 'rounded-square', label: 'مربع مستدير' },
                          ] as { id: GeometricShape; label: string }[]
                        ).map((sh) => (
                          <button
                            key={sh.id}
                            type="button"
                            onClick={() =>
                              setCustomization((c) => ({ ...c, minimalShape: sh.id }))
                            }
                            className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              customization.minimalShape === sh.id
                                ? 'bg-slate-800 text-sky-400 font-bold'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sh.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Calligraphy Theme Selector for Phrase Style P1 (calligraphy-ink) */}
                {studioMode === 'phrase' && activeStyleId === 'calligraphy-ink' && (
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-xs font-semibold text-slate-300">
                      مظهر ستايل الخط بالفرشاة (ليلي ذهبي / ورق أرز)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                      {(
                        [
                          { id: 'night', label: 'ليلي فاخر بحبر ذهبي' },
                          { id: 'paper', label: 'ورق أرز كلاسيكي' },
                        ] as { id: CalligraphyTheme; label: string }[]
                      ).map((th) => (
                        <button
                          key={th.id}
                          type="button"
                          data-testid={`calligraphy-theme-${th.id}`}
                          onClick={() =>
                            setCustomization((c) => ({ ...c, calligraphyTheme: th.id }))
                          }
                          className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            (customization.calligraphyTheme || 'night') === th.id
                              ? 'bg-slate-800 text-amber-400 font-bold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {th.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Annotation Shape Selector for Phrase Style P6 (Annotate) */}
                {studioMode === 'phrase' && activeStyleId === 'annotate' && (
                  <div className="space-y-1.5 pt-1">
                    <span className="block text-xs font-semibold text-slate-300">
                      نوع علامة الإبراز المرسومة (ستايل تحليل وإبراز)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                      {ANNOTATION_TYPE_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setCustomization((c) => ({ ...c, annotationType: opt.id }))
                          }
                          className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                            (customization.annotationType || 'auto') === opt.id
                              ? 'bg-slate-800 text-sky-400 font-bold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Typing Speed & Pixel Terminal Controls (Phrase Styles 4 & 5) */}
                {studioMode === 'phrase' &&
                  (activeStyleId === 'pixel_terminal' || activeStyleId === 'old_typewriter') && (
                    <div className="space-y-3 pt-2 border-t border-slate-800/80">
                      {/* Typing Speed Slider (8-30 chars/sec, default 18) */}
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="typing-speed-slider"
                            className="text-slate-300 font-semibold"
                          >
                            سرعة الكتابة (Typing Speed)
                          </label>
                          <div className="flex items-center gap-2">
                            <span
                              data-testid="typing-speed-value"
                              className="font-mono-tabular text-sky-400 font-bold"
                            >
                              {customization.typingSpeed ?? 18} حرف/ثانية
                            </span>
                            {(customization.typingSpeed ?? 18) !== 18 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setCustomization((c) => ({ ...c, typingSpeed: 18 }))
                                }
                                className="text-[10px] text-slate-400 hover:text-sky-300"
                              >
                                [افتراضي 18]
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          id="typing-speed-slider"
                          data-testid="typing-speed-slider"
                          type="range"
                          min={8}
                          max={30}
                          step={1}
                          value={customization.typingSpeed ?? 18}
                          onChange={(e) =>
                            setCustomization((c) => ({
                              ...c,
                              typingSpeed: parseInt(e.target.value, 10),
                            }))
                          }
                          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-slate-500">
                          <span>8 (بطيء متأنٍّ)</span>
                          <span>18 (متوازن)</span>
                          <span>30 (سريع جداً)</span>
                        </div>
                      </div>

                      {/* Pixel Density Selector & Boot Line Toggle (Style 4: pixel_terminal ONLY) */}
                      {activeStyleId === 'pixel_terminal' && (
                        <div className="space-y-2.5 pt-1">
                          <div className="space-y-1">
                            <span className="block text-xs font-semibold text-slate-300">
                              كثافة البكسل (Pixel Density)
                            </span>
                            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-lg">
                              {PIXEL_DENSITY_OPTIONS.map((opt) => {
                                const isSel = (customization.pixelDensity ?? 2) === opt.id;
                                return (
                                  <button
                                    key={opt.id}
                                    type="button"
                                    data-testid={`pixel-density-btn-${opt.id}`}
                                    onClick={() =>
                                      setCustomization((c) => ({
                                        ...c,
                                        pixelDensity: opt.id,
                                      }))
                                    }
                                    className={`py-1.5 px-1.5 text-center rounded-md transition-colors ${
                                      isSel
                                        ? 'bg-slate-800 text-sky-400 font-bold border border-sky-500/30'
                                        : 'text-slate-400 hover:text-white'
                                    }`}
                                  >
                                    <span className="block text-xs">{opt.labelAr}</span>
                                    <span className="block text-[9px] opacity-70">{opt.subAr}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 cursor-pointer">
                            <span className="text-xs text-slate-300">
                              سطر بدء التشغيل اللاتيني (Boot Line) قبل الكتابة
                            </span>
                            <input
                              type="checkbox"
                              data-testid="terminal-boot-line-checkbox"
                              checked={Boolean(customization.terminalBootLine)}
                              onChange={(e) =>
                                setCustomization((c) => ({
                                  ...c,
                                  terminalBootLine: e.target.checked,
                                }))
                              }
                              className="rounded accent-sky-400 w-4 h-4"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}

                {/* Timeline Theme Selector inside Section 2 for pts_timeline */}
                {studioMode === 'points' && activeStyleId === 'pts_timeline' && (
                  <div className="space-y-1.5 pt-2 border-t border-slate-800/80">
                    <div className="flex items-center justify-between gap-2">
                      <span className="block text-xs font-bold text-sky-300">
                        ثيم الخط الزمني (6 ثيمات)
                      </span>
                      <span className="text-[10px] text-slate-400 truncate">
                        {TIMELINE_THEME_PALETTES[resolveTimelineTheme(customization)].descAr}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
                      {TIMELINE_THEME_OPTIONS.map((th) => {
                        const isSel = resolveTimelineTheme(customization) === th.id;
                        const activeClasses =
                          th.id === 'purple'
                            ? 'bg-purple-500/20 text-purple-300 font-bold border border-purple-500/40'
                            : th.id === 'emerald'
                              ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40'
                              : th.id === 'amber'
                                ? 'bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40'
                                : th.id === 'ocean'
                                  ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-500/40'
                                  : 'bg-sky-500/20 text-sky-300 font-bold border border-sky-500/40';
                        const swatchClasses =
                          th.id === 'purple'
                            ? 'from-[#0D0718] to-purple-800 border-purple-400/70'
                            : th.id === 'light'
                              ? 'from-white to-sky-100 border-sky-500/70'
                              : th.id === 'emerald'
                                ? 'from-[#041411] to-emerald-800 border-emerald-400/70'
                                : th.id === 'amber'
                                  ? 'from-[#120B07] to-amber-700 border-amber-400/70'
                                  : th.id === 'ocean'
                                    ? 'from-[#040E1F] to-cyan-800 border-cyan-400/70'
                                    : 'from-[#060A13] to-blue-900 border-sky-400/70';
                        return (
                          <button
                            key={th.id}
                            type="button"
                            data-testid={`sec2-timeline-theme-btn-${th.id}`}
                            onClick={() => handleSelectTimelineTheme(th.id)}
                            className={`py-1.5 px-2 text-[11px] font-medium rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-1.5 ${
                              isSel
                                ? activeClasses
                                : 'text-slate-400 hover:text-white hover:bg-slate-900 border border-transparent'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`w-3 h-3 rounded-full shrink-0 bg-gradient-to-br border ${swatchClasses}`}
                            />
                            <span className="truncate">{th.labelAr}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Flyer Creature Selector (4 creatures with live previews + theme toggle + flight speed slider) for phrase_flyer & pts_flyer */}
                {isFlyerStyleId(activeStyleId) && (
                  <FlyerCreatureSelector
                    selectedCreature={customization.flyerCreature}
                    accentColor={customization.accentColor}
                    hasCustomColor={customization.flyerCustomColor}
                    selectedTheme={resolveFlyerTheme(customization)}
                    isCalmMode={isCalmFlyerStyle(customization)}
                    isStaticReveal={isPointsStaticRevealActive(customization, activeStyleId)}
                    flightSpeed={
                      isCalmFlyerStyle(customization)
                        ? resolveCalmFlyerSpeed(customization)
                        : resolveFlyerFlightSpeed(customization)
                    }
                    pointsLayout={
                      activeStyleId === 'pts_flyer'
                        ? resolvePointsFlyerLayout(customization)
                        : undefined
                    }
                    cricketEnabled={Boolean(customization.flyerCricketEnabled)}
                    cricketPreset={resolveFlyerCricketPreset(customization.flyerCricketPreset)}
                    cricketVolume={resolveFlyerCricketVolume(customization.flyerCricketVolume)}
                    onSelectCreature={handleSelectFlyerCreature}
                    onSelectTheme={handleSelectFlyerTheme}
                    onChangeFlightSpeed={handleChangeFlyerFlightSpeed}
                    onSelectPointsLayout={
                      activeStyleId === 'pts_flyer'
                        ? handleSelectPtsFlyerLayout
                        : undefined
                    }
                    onToggleCricket={handleToggleFlyerCricket}
                    onSelectCricketPreset={handleSelectFlyerCricketPreset}
                    onChangeCricketVolume={handleChangeFlyerCricketVolume}
                    onPreviewCricket={handlePreviewFlyerCricket}
                  />
                )}
              </div>
            )}
          </section>

          {/* SECTION 3: المكان والخلفية (Position & Background Modes) */}
          <section id="section-position-bg" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('positionBg')}
              aria-expanded={openSections.positionBg}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">3. المكان والخلفية</span>
              {openSections.positionBg ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.positionBg && (
              <div className="mt-4 space-y-4">
                {/* Lower Thirds ("شرائط العناوين") 9-Point Anchor, Safe Zones Toggle & Free Box */}
                {studioMode === 'lowerthird' && (
                  <LowerThirdLayoutControls
                    customization={customization}
                    showYoutubeSafeZones={showYoutubeSafeZones}
                    onToggleYoutubeSafeZones={setShowYoutubeSafeZones}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                )}

                {/* Position Selector (Key Phrase, Chat, Points, Image, Branch, Stats, Quiz, and History modes) */}
                {(studioMode === 'phrase' ||
                  studioMode === 'chat' ||
                  studioMode === 'points' ||
                  (studioMode === 'image' && !galleryActive) ||
                  studioMode === 'branch' ||
                  studioMode === 'stats' ||
                  studioMode === 'quiz' ||
                  studioMode === 'history') && (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-300">
                      {studioMode === 'history'
                        ? 'موضع الخط الزمني على الشاشة (Position)'
                        : studioMode === 'quiz'
                          ? 'موضع بطاقة السؤال على الشاشة (Position)'
                          : studioMode === 'stats'
                            ? 'موضع الإحصائيات على الشاشة (Position)'
                            : studioMode === 'branch'
                              ? 'موضع شجرة التفرّع على الشاشة (Position)'
                              : studioMode === 'image'
                                ? 'موضع الصورة على الشاشة (Position)'
                                : studioMode === 'points'
                                  ? 'موضع قائمة النقاط على الشاشة (Position)'
                                  : studioMode === 'chat'
                                    ? 'موضع نافذة المحادثة على الشاشة (Position)'
                                    : 'موضع الجملة على الشاشة (Position)'}
                    </span>
                    <div
                      className={`grid ${
                        studioMode === 'image' ||
                        studioMode === 'chat' ||
                        studioMode === 'points' ||
                        studioMode === 'branch'
                          ? 'grid-cols-2 sm:grid-cols-4'
                          : 'grid-cols-3'
                      } gap-1.5 p-1.5 bg-slate-950 border border-slate-800 rounded-xl`}
                    >
                      {(studioMode === 'history'
                        ? HISTORY_POSITIONS
                        : studioMode === 'quiz'
                          ? QUIZ_POSITIONS
                          : studioMode === 'stats'
                            ? STATS_POSITIONS
                            : studioMode === 'image'
                              ? IMAGE_POSITIONS
                              : studioMode === 'points' || studioMode === 'branch'
                                ? POINTS_POSITIONS
                                : studioMode === 'chat'
                                  ? CHAT_POSITIONS
                                  : PHRASE_POSITIONS
                      ).map((posOpt) => {
                        const isDisabledInVertical =
                          customization.format === '9:16' &&
                          (posOpt.id === 'left' || posOpt.id === 'right');
                        const currentPosVal =
                          studioMode === 'quiz' || studioMode === 'history'
                            ? customization.position || 'fullscreen'
                            : customization.position || 'center';
                        const isSelected = currentPosVal === posOpt.id;
                        return (
                          <button
                            key={posOpt.id}
                            type="button"
                            disabled={isDisabledInVertical}
                            data-testid={`pos-btn-${posOpt.id}`}
                            onClick={() => handlePositionChange(posOpt.id)}
                            title={
                              isDisabledInVertical
                                ? 'غير متاح في الوضع الطولي 9:16'
                                : posOpt.descAr
                            }
                            className={`py-2 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                              isDisabledInVertical
                                ? 'opacity-35 cursor-not-allowed text-slate-600'
                                : isSelected
                                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
                            }`}
                          >
                            {posOpt.labelAr}
                          </button>
                        );
                      })}
                    </div>
                    {(isQuizCompactPos || isHistoryCompactPos) && (
                      <p data-testid="quiz-compact-pos-note" className="text-[11px] text-sky-300/90">
                        الوضع المدمج: يعمل على خلفية خضراء (Chroma Key) أو سوداء (Screen) فقط للدمج فوق الفيديو، وتُعطّل خلفية الستايل تلقائياً.
                      </p>
                    )}
                    {splitScreenActive && (
                      <p data-testid="pos-split-note" className="text-[11px] text-sky-300/90">
                        تقسيم الشاشة مفعّل: يُعرض الستايل تلقائياً بوضع ملء اللوحة دون قص، ويُحفظ موضعك السابق عند الإيقاف.
                      </p>
                    )}
                    {customization.format === '9:16' && !splitScreenActive && (
                      <p data-testid="pos-vertical-note" className="text-[11px] text-amber-300/90">
                        ملاحظة: موضعا (يمين) و(يسار) معطّلان في الأبعاد الطولية 9:16 لضمان وضوح القراءة.
                      </p>
                    )}
                  </div>
                )}

                {/* Image Mode: Size Slider (60-120% of region) + Slow Push-In Toggle (1.0 -> 1.08) */}
                {studioMode === 'image' && !galleryActive && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="image-scale-slider"
                          className="text-slate-300 font-medium"
                        >
                          حجم الكادر داخل المنطقة (60% – 120%)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {Math.round((customization.imageScale ?? 1.0) * 100)}%
                        </span>
                      </div>
                      <input
                        id="image-scale-slider"
                        data-testid="image-scale-slider"
                        type="range"
                        min={0.6}
                        max={1.2}
                        step={0.05}
                        value={customization.imageScale ?? 1.0}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            imageScale: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 cursor-pointer">
                      <div>
                        <span className="block text-xs font-semibold text-slate-200">
                          تقريب سينمائي بطيء للصورة (Slow Push-In 1.0 → 1.08)
                        </span>
                        <span className="block text-[10px] text-slate-400">
                          حركة تقريب انسيابية للصورة طوال فترة العرض
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        data-testid="image-push-in-checkbox"
                        checked={Boolean(customization.imagePushIn)}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            imagePushIn: e.target.checked,
                          }))
                        }
                        className="rounded accent-sky-400 w-4 h-4 shrink-0"
                      />
                    </label>
                  </div>
                )}

                {/* Split Screen ("تقسيم الشاشة") — Available in all modes except Lower Thirds */}
                {splitScreenSupported && (
                  <div
                    data-testid="split-screen-controls"
                    className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-3"
                  >
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <span className="block text-xs font-bold text-slate-100">
                          تقسيم الشاشة (Split Screen)
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          يعرض الستايل في لوحة محصورة وبقية الإطار أخضر نقي (#00FF00) لدمج تصويرك
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        data-testid="split-screen-toggle"
                        checked={splitScreenActive}
                        onChange={(e) => handleToggleSplitScreen(e.target.checked)}
                        className="rounded accent-sky-400 w-4 h-4 shrink-0"
                      />
                    </label>

                    {splitScreenActive && (
                      <div className="space-y-3 pt-2 border-t border-slate-800/80">
                        <div className="space-y-1.5">
                          <span className="block text-[11px] font-semibold text-slate-300">
                            موضع لوحة الستايل
                          </span>
                          <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-900 border border-slate-800 rounded-lg">
                            {(
                              [
                                { id: 'right', labelAr: 'يمين' },
                                { id: 'left', labelAr: 'يسار' },
                                { id: 'top', labelAr: 'أعلى' },
                                { id: 'bottom', labelAr: 'أسفل' },
                              ] as const
                            ).map((sideOpt) => {
                              const isSelected = splitScreenSide === sideOpt.id;
                              return (
                                <button
                                  key={sideOpt.id}
                                  type="button"
                                  data-testid={`split-side-btn-${sideOpt.id}`}
                                  onClick={() => handleSelectSplitScreenSide(sideOpt.id)}
                                  className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-colors ${
                                    isSelected
                                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                      : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                                  }`}
                                >
                                  {sideOpt.labelAr}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <label
                              htmlFor="split-size-slider"
                              className="text-slate-300 font-medium"
                            >
                              حجم اللوحة (25% – 60%)
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                data-testid="split-size-input"
                                min={SPLIT_SCREEN_MIN_PCT}
                                max={SPLIT_SCREEN_MAX_PCT}
                                step={1}
                                value={splitScreenSizePct}
                                onChange={(e) => {
                                  const n = parseInt(e.target.value, 10);
                                  if (!Number.isNaN(n)) {
                                    handleChangeSplitScreenSizePct(n);
                                  }
                                }}
                                aria-label="حجم لوحة تقسيم الشاشة بالنسبة المئوية"
                                className="w-14 bg-slate-900 border border-slate-700 rounded-md px-1.5 py-0.5 text-center font-mono-tabular text-xs font-bold text-sky-300 focus:outline-none focus:border-sky-400"
                              />
                              <span className="text-slate-400 font-mono-tabular text-xs">%</span>
                            </div>
                          </div>
                          <input
                            id="split-size-slider"
                            data-testid="split-size-slider"
                            type="range"
                            min={SPLIT_SCREEN_MIN_PCT}
                            max={SPLIT_SCREEN_MAX_PCT}
                            step={1}
                            value={splitScreenSizePct}
                            onChange={(e) =>
                              handleChangeSplitScreenSizePct(parseInt(e.target.value, 10))
                            }
                            className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono-tabular">
                            <span>
                              اللوحة: {splitScreenGeometry.sizePct}%
                            </span>
                            <span>
                              الأخضر: {splitScreenGeometry.greenPct}% ({splitScreenGeometry.exportGreenWidth}×{splitScreenGeometry.exportGreenHeight} px)
                            </span>
                          </div>
                        </div>

                        <p className="text-[10px] text-sky-300/85">
                          يعمل الستايل بوضع ملء اللوحة تلقائياً مع قص النظارات والأشرطة السينمائية داخل اللوحة فقط.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* Background Mode Selector */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-300">
                      وضع الخلفية (Background Mode)
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-950 border border-slate-800 rounded-xl">
                    {BACKGROUND_MODE_OPTIONS.map((bgOpt) => {
                      const isStyleSupported = supportedBgs.includes(bgOpt.id);
                      const isDisabled = !isStyleSupported;
                      const isSelected = currentBgMode === bgOpt.id;

                      const tooltipAr = !isStyleSupported
                        ? bgOpt.id === 'black' && splitScreenActive
                          ? 'الخلفية السوداء (Screen) غير متاحة في وضع تقسيم الشاشة — استخدم خلفية الستايل أو أخضر Chroma Key'
                          : bgOpt.id === 'style' && (isQuizCompactPos || isHistoryCompactPos)
                            ? 'خلفية الستايل متاحة فقط في وضع (ملء الشاشة) — المواضع المدمجة مخصصة للتركيب فوق الفيديو'
                            : bgOpt.id === 'black'
                              ? studioMode === 'video'
                                ? 'وضع Screen غير متاح في وضع الفيديو لأن المناطق الداكنة في المقطع ستصبح شفافة عند الدمج — استخدم خلفية الستايل أو أخضر Chroma Key'
                                : 'غير مدعوم لهذا الستايل لأن الحبر الداكن والورق يختفيان في وضع Screen — استخدم خلفية الستايل أو أخضر Chroma Key'
                              : 'غير مدعوم لهذا الستايل بسبب التوهج الضوئي المتدرج — استخدم خلفية الستايل أو أسود Screen'
                        : bgOpt.subLabelAr;

                      return (
                        <button
                          key={bgOpt.id}
                          type="button"
                          disabled={isDisabled}
                          data-testid={`bg-btn-${bgOpt.id}`}
                          title={tooltipAr}
                          onClick={() => handleBackgroundModeChange(bgOpt.id)}
                          className={`py-2 px-2 rounded-lg text-center transition-colors ${
                            isDisabled
                              ? 'opacity-35 cursor-not-allowed text-slate-600'
                              : isSelected
                                ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                                : 'text-slate-400 hover:text-white hover:bg-slate-900'
                          }`}
                        >
                          <span className="block text-xs whitespace-nowrap">{bgOpt.labelAr}</span>
                          <span className="block text-[10px] opacity-75 truncate mt-0.5">
                            {bgOpt.subLabelAr}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {splitScreenGreenClash.hasClash && (
                    <div
                      data-testid="split-screen-green-warning"
                      className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>
                        {currentBgMode === 'green'
                          ? `تنبيه تقسيم الشاشة: ${splitScreenGreenClash.reasons.join(' و')} بلون أخضر؛ قد تتداخل اللوحة أو تختفي مع الكروما الخضراء (#00FF00). يُنصح باستخدام «خلفية الستايل» وألوان غير خضراء.`
                          : `تنبيه تقسيم الشاشة: يوجد لون مائل للأخضر في (${splitScreenGreenClash.reasons.join('، ')})، وقد يختفي أو يتأثر عند تفريغ الكروما الخضراء (#00FF00) في المونتاج.`}
                      </span>
                    </div>
                  )}

                  {quizGreenInfo?.correctSwappedToBlue && (
                    <div
                      data-testid="quiz-green-swap-note"
                      className="flex items-center gap-1.5 text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/35 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-sky-400" />
                      <span>
                        أمان الكروما الخضراء: تم استبدال تمييز الإجابة الصحيحة تلقائياً إلى الأزرق الواضح (#2F6BFF) مع علامة ✓، وتمييز الخاطئة بالتعتيم و✕ حتى لا يتداخل التمييز الأخضر مع الخلفية عند المونتاج.
                      </span>
                    </div>
                  )}

                  {historyGreenInfo?.eraSwappedToSafe && (
                    <div
                      data-testid="history-green-era-swap-note"
                      className="flex items-center gap-1.5 text-[11px] text-sky-200 bg-sky-500/10 border border-sky-500/35 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-sky-400" />
                      <span>
                        أمان الكروما الخضراء: تم استبدال ألوان الحقب القريبة من الأخضر بألوان واضحة وآمنة تلقائياً عند التصدير على الكروما الخضراء.
                      </span>
                    </div>
                  )}

                  {hasGreenColorClash && (
                    <div
                      data-testid="green-chroma-warning"
                      className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>
                        تنبيه: اللون المميز أو لون الكلمة المفتاحية قريب من الأخضر أو الأصفر المخضر، وقد يختفي عند إزالة الكروما الخضراء في برامج المونتاج.
                      </span>
                    </div>
                  )}

                  {hasImageGreenPixelClash && (
                    <div
                      data-testid="image-green-pixels-warning"
                      className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>
                        تنبيه: تحتوي الصورة على نسبة {Math.round(imageGreenPixelRatio * 100)}% من البكسلات الخضراء (أكثر من 8%)، مما قد يجعل أجزاءً من الصورة شفافة عند تفريغ الكروما الخضراء.
                      </span>
                    </div>
                  )}

                  {hasGalleryGreenPixelClash && (
                    <div
                      data-testid="gallery-green-pixels-warning"
                      className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-2"
                    >
                      <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                      <span>
                        تنبيه: يحتوي أحد عناصر المعرض على نسبة {Math.round(galleryGreenPixelRatio * 100)}% من البكسلات الخضراء (أكثر من 8%)، مما قد يجعل أجزاءً منه شفافة عند تفريغ الكروما الخضراء.
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* SECTION 4: التوقيت والحركة */}
          <section id="section-timing" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('timing')}
              aria-expanded={openSections.timing}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">
                4. التوقيت والحركة ({effectiveTimeline.total} ثانية)
              </span>
              {openSections.timing ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.timing && (
              <div className="mt-4 space-y-3.5">
                {galleryActive ? (
                  <GalleryGlobalTimingControls
                    customization={customization}
                    setCustomization={setCustomization}
                    itemCount={getEffectiveGalleryItems(undefined, customization).length}
                  />
                ) : studioMode === 'history' ? (
                  <HistoryTimingControls
                    customization={customization}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                ) : studioMode === 'quiz' ? (
                  <QuizTimingControls
                    customization={customization}
                    activeStyleId={resolveQuizStyleId(activeStyleId)}
                    onChange={(patch) => setCustomization((c) => ({ ...c, ...patch }))}
                  />
                ) : studioMode === 'lowerthird' ? (
                  <LowerThirdTimingControls
                    customization={customization}
                    activeStyleId={resolveLowerThirdStyleId(activeStyleId)}
                    onChangeTiming={(nextTiming) =>
                      setCustomization((c) => ({ ...c, ltTiming: nextTiming }))
                    }
                  />
                ) : studioMode === 'stats' ? (
                  <StatsTimingControls
                    customization={customization}
                    activeStyleId={resolveStatsStyleId(activeStyleId)}
                    onChangeTiming={(nextTiming) =>
                      setCustomization((c) => ({ ...c, statsTiming: nextTiming }))
                    }
                  />
                ) : studioMode === 'branch' ? (
                  (() => {
                    const brSchedule = computeBranchSchedule(
                      customization.branchData || DEFAULT_BRANCH_DATA,
                      customization.branchTiming || DEFAULT_BRANCH_TIMING,
                      { cameraActive: resolveBranchCameraMode(customization) === 'follow' }
                    );
                    return (
                      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-300 font-semibold">ملخص توقيت التفرّع</span>
                          <span className="font-mono-tabular text-sky-400 font-bold">
                            {brSchedule.totalDuration.toFixed(1)} ثانية
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 tabular-nums">
                          <span>الدخول الثابت: 0.6 ث</span>
                          <span>الخروج الثابت: 0.6 ث</span>
                          <span>عدد الفروع: {brSchedule.branches.length}</span>
                          <span>
                            ثبات النهاية: {(customization.branchTiming || DEFAULT_BRANCH_TIMING).endHold.toFixed(1)} ث
                          </span>
                        </div>
                        {brSchedule.holdExtended && brSchedule.extendedReasonAr && (
                          <p className="text-[11px] text-amber-300">{brSchedule.extendedReasonAr}</p>
                        )}
                      </div>
                    );
                  })()
                ) : studioMode === 'video' ? (
                  <VideoTimingSummaryControls
                    customization={customization}
                    setCustomization={setCustomization}
                    videoMeta={videoMeta}
                  />
                ) : studioMode === 'points' ? (
                  <div className="space-y-3.5" data-testid="points-schedule-controls">
                    {/* Reveal Interval Slider (0.4 - 3.0 s) + Auto Checkbox */}
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="points-interval-slider"
                          className="text-slate-300 font-medium"
                        >
                          الفاصل الزمني بين ظهور النقاط (Reveal Interval)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.pointsTiming || DEFAULT_POINTS_TIMING).autoInterval
                            ? 'تلقائي (~0.2ث/كلمة)'
                            : `${(
                                customization.pointsTiming || DEFAULT_POINTS_TIMING
                              ).revealInterval.toFixed(1)} ثانية`}
                        </span>
                      </div>
                      <input
                        id="points-interval-slider"
                        data-testid="points-interval-slider"
                        type="range"
                        min={0.4}
                        max={3.0}
                        step={0.1}
                        disabled={(customization.pointsTiming || DEFAULT_POINTS_TIMING).autoInterval}
                        value={(customization.pointsTiming || DEFAULT_POINTS_TIMING).revealInterval}
                        onChange={(e) =>
                          handleUpdatePointsTiming({
                            revealInterval: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
                      />
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          data-testid="points-auto-interval-checkbox"
                          checked={
                            (customization.pointsTiming || DEFAULT_POINTS_TIMING).autoInterval
                          }
                          onChange={(e) =>
                            handleUpdatePointsTiming({ autoInterval: e.target.checked })
                          }
                          className="rounded accent-sky-500"
                        />
                        <span>
                          تلقائي (~0.2 ثانية لكل كلمة، بحد أدنى 0.8 ثانية لكل نقطة)
                        </span>
                      </label>
                    </div>

                    {/* End Hold Slider (1.0 - 6.0 s, default 2.0 s) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="points-end-hold-slider"
                          className="text-slate-300 font-medium"
                        >
                          ثبات النهاية بعد ظهور جميع النقاط (End Hold)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.pointsTiming || DEFAULT_POINTS_TIMING).endHold.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="points-end-hold-slider"
                        data-testid="points-end-hold-slider"
                        type="range"
                        min={1.0}
                        max={6.0}
                        step={0.5}
                        value={(customization.pointsTiming || DEFAULT_POINTS_TIMING).endHold}
                        onChange={(e) =>
                          handleUpdatePointsTiming({
                            endHold: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Flyer Points Sentence Reveal Speed Slider (pts_flyer only) */}
                    {activeStyleId === 'pts_flyer' && (
                      <div
                        className="space-y-1.5 pt-2 border-t border-slate-800/80"
                        data-testid="pts-flyer-reveal-speed-control"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <label
                            htmlFor="pts-flyer-reveal-speed-slider"
                            className="text-slate-300 font-medium"
                          >
                            بطء وسرعة ظهور الجملة (للكائن الطائر)
                          </label>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono-tabular text-sky-400 font-semibold">
                              {(() => {
                                const d = clamp(
                                  (customization.pointsTiming || DEFAULT_POINTS_TIMING)
                                    .flyerRevealDuration ?? 0.65,
                                  0.2,
                                  2.0
                                );
                                const speedLabel =
                                  d <= 0.35
                                    ? 'سريع'
                                    : d <= 0.75
                                      ? 'متوازن'
                                      : d <= 1.25
                                        ? 'هادئ'
                                        : 'بطيء';
                                return `${speedLabel} · ${d.toFixed(2)}ث`;
                              })()}
                            </span>
                            {(customization.pointsTiming?.flyerRevealDuration ?? 0.65) !== 0.65 && (
                              <button
                                type="button"
                                onClick={() =>
                                  handleUpdatePointsTiming({ flyerRevealDuration: 0.65 })
                                }
                                className="text-[11px] text-slate-400 hover:text-sky-300 transition-colors"
                              >
                                افتراضي
                              </button>
                            )}
                          </div>
                        </div>
                        <input
                          id="pts-flyer-reveal-speed-slider"
                          data-testid="pts-flyer-reveal-speed-slider"
                          type="range"
                          min={0.2}
                          max={2.0}
                          step={0.05}
                          value={clamp(
                            (customization.pointsTiming || DEFAULT_POINTS_TIMING)
                              .flyerRevealDuration ?? 0.65,
                            0.2,
                            2.0
                          )}
                          onChange={(e) =>
                            handleUpdatePointsTiming({
                              flyerRevealDuration: parseFloat(e.target.value),
                            })
                          }
                          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                        />
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>سريع (0.20ث)</span>
                          <span>متوازن (0.65ث)</span>
                          <span>بطيء سينمائي (2.00ث)</span>
                        </div>
                      </div>
                    )}

                    {/* Auto-extended End Hold Note (ensuring >= 0.8s full visibility after last item) */}
                    {effectiveTimeline.holdExtended && effectiveTimeline.extendedReasonAr && (
                      <p
                        data-testid="points-hold-extended-note"
                        className="text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg px-2.5 py-1.5 leading-relaxed"
                      >
                        {effectiveTimeline.extendedReasonAr}
                      </p>
                    )}

                    {/* Computed Total Duration Summary */}
                    <div
                      data-testid="points-computed-duration"
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-400">
                        دخول ثابت 0.6ث · خروج 0.6ث · الإجمالي المحسوب:
                      </span>
                      <span className="font-mono-tabular font-bold text-sky-400">
                        {effectiveTimeline.total.toFixed(2)} ثانية
                      </span>
                    </div>
                  </div>
                ) : studioMode === 'chat' ? (
                  <div className="space-y-3.5" data-testid="chat-schedule-controls">
                    {/* User Typing Speed (8-30 chars/s, default 18) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="chat-user-speed-slider"
                          className="text-slate-300 font-medium"
                        >
                          سرعة كتابة السؤال (User Typing)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.chatTiming || DEFAULT_CHAT_TIMING).userTypingSpeed} حرف/ث
                        </span>
                      </div>
                      <input
                        id="chat-user-speed-slider"
                        data-testid="chat-user-speed-slider"
                        type="range"
                        min={8}
                        max={30}
                        step={1}
                        value={(customization.chatTiming || DEFAULT_CHAT_TIMING).userTypingSpeed}
                        onChange={(e) =>
                          handleUpdateChatTiming({
                            userTypingSpeed: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* AI Reply Speed (4-20 words/s, default 9) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="chat-ai-speed-slider"
                          className="text-slate-300 font-medium"
                        >
                          سرعة تدفق رد الذكاء الاصطناعي (AI Reply)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.chatTiming || DEFAULT_CHAT_TIMING).aiReplySpeed} كلمة/ث
                        </span>
                      </div>
                      <input
                        id="chat-ai-speed-slider"
                        data-testid="chat-ai-speed-slider"
                        type="range"
                        min={4}
                        max={20}
                        step={1}
                        value={(customization.chatTiming || DEFAULT_CHAT_TIMING).aiReplySpeed}
                        onChange={(e) =>
                          handleUpdateChatTiming({
                            aiReplySpeed: parseInt(e.target.value, 10),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Thinking Delay (0-10 s, default 0.9) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="chat-thinking-slider"
                          className="text-slate-300 font-medium"
                        >
                          مهلة التفكير قبل كل رد (Thinking Delay)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.chatTiming || DEFAULT_CHAT_TIMING).thinkingDelay.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="chat-thinking-slider"
                        data-testid="chat-thinking-slider"
                        type="range"
                        min={0}
                        max={10.0}
                        step={0.1}
                        value={(customization.chatTiming || DEFAULT_CHAT_TIMING).thinkingDelay}
                        onChange={(e) =>
                          handleUpdateChatTiming({
                            thinkingDelay: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Gap between messages (0.2-3 s, default 0.4) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="chat-gap-slider"
                          className="text-slate-300 font-medium"
                        >
                          الفاصل الزمني بين الرسائل (Gap)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.chatTiming || DEFAULT_CHAT_TIMING).messageGap.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="chat-gap-slider"
                        data-testid="chat-gap-slider"
                        type="range"
                        min={0.2}
                        max={3.0}
                        step={0.1}
                        value={(customization.chatTiming || DEFAULT_CHAT_TIMING).messageGap}
                        onChange={(e) =>
                          handleUpdateChatTiming({
                            messageGap: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* End Hold (1-6 s, default 2) */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label
                          htmlFor="chat-end-hold-slider"
                          className="text-slate-300 font-medium"
                        >
                          ثبات النهاية بعد اكتمال المحادثة (End Hold)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {(customization.chatTiming || DEFAULT_CHAT_TIMING).endHold.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="chat-end-hold-slider"
                        data-testid="chat-end-hold-slider"
                        type="range"
                        min={1.0}
                        max={6.0}
                        step={0.5}
                        value={(customization.chatTiming || DEFAULT_CHAT_TIMING).endHold}
                        onChange={(e) =>
                          handleUpdateChatTiming({
                            endHold: parseFloat(e.target.value),
                          })
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Computed Total Duration Summary */}
                    <div
                      data-testid="chat-computed-duration"
                      className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center justify-between text-xs"
                    >
                      <span className="text-slate-400">
                        دخول ثابت 0.6ث · خروج 0.6ث · الإجمالي المحسوب:
                      </span>
                      <span className="font-mono-tabular font-bold text-sky-400">
                        {effectiveTimeline.total.toFixed(2)} ثانية
                      </span>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Enter Duration Slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label htmlFor="enter-duration-slider" className="text-slate-300 font-medium">
                          مدة الدخول (Enter)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {activeTimeline.enterDuration.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="enter-duration-slider"
                        type="range"
                        min={0.5}
                        max={8.0}
                        step={0.1}
                        value={activeTimeline.enterDuration}
                        onChange={(e) =>
                          setActiveTimeline((t) => ({
                            ...t,
                            enterDuration: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Hold Duration Slider + Auto Hold Checkbox */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="hold-duration-slider" className="text-slate-300 font-medium">
                          مدة الثبات والقراءة (Hold)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {effectiveTimeline.hold.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="hold-duration-slider"
                        type="range"
                        min={studioMode === 'phrase' ? 1.5 : 2.0}
                        max={15.0}
                        step={0.5}
                        disabled={activeTimeline.autoHold}
                        value={effectiveTimeline.hold}
                        onChange={(e) =>
                          setActiveTimeline((t) => ({
                            ...t,
                            holdDuration: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
                      />
                      <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-0.5">
                        <input
                          type="checkbox"
                          checked={activeTimeline.autoHold}
                          onChange={(e) =>
                            setActiveTimeline((t) => ({ ...t, autoHold: e.target.checked }))
                          }
                          className="rounded accent-sky-500"
                        />
                        <span>
                          {studioMode === 'phrase'
                            ? 'حساب وقت القراءة تلقائياً (~0.35 ثانية لكل كلمة، بين 2 و 8 ثوانٍ)'
                            : 'حساب وقت القراءة تلقائياً (0.4 ثانية لكل كلمة، بحد أدنى 4 ثوانٍ)'}
                        </span>
                      </label>

                      {effectiveTimeline.holdExtended && effectiveTimeline.extendedReasonAr && (
                        <p
                          data-testid="hold-extended-note"
                          className="text-[11px] text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg px-2.5 py-1.5 leading-relaxed"
                        >
                          {effectiveTimeline.extendedReasonAr}
                        </p>
                      )}
                    </div>

                    {/* Exit Duration Slider */}
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <label htmlFor="exit-duration-slider" className="text-slate-300 font-medium">
                          مدة الخروج (Exit)
                        </label>
                        <span className="font-mono-tabular text-sky-400 font-semibold">
                          {activeTimeline.exitDuration.toFixed(1)} ثانية
                        </span>
                      </div>
                      <input
                        id="exit-duration-slider"
                        type="range"
                        min={0.4}
                        max={2.0}
                        step={0.1}
                        value={activeTimeline.exitDuration}
                        onChange={(e) =>
                          setActiveTimeline((t) => ({
                            ...t,
                            exitDuration: parseFloat(e.target.value),
                          }))
                        }
                        className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                      />
                    </div>
                  </>
                )}
              </div>
            )}
          </section>

          {/* SECTION 5: الخطوط والألوان */}
          <section id="section-fonts" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('fontsColors')}
              aria-expanded={openSections.fontsColors}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">5. الخطوط والألوان</span>
              {openSections.fontsColors ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.fontsColors && (
              <div className="mt-4 space-y-4">
                {/* Accent Color Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="accent-color-input"
                      className="text-xs font-semibold text-slate-300"
                    >
                      اللون المميز (Accent Color)
                    </label>
                    <button
                      type="button"
                      data-testid="reset-accent-color-btn"
                      onClick={() => {
                        const defaultAcc = isFlyerStyleId(activeStyleId)
                          ? FLYER_DEFAULT_TINTS[resolveFlyerCreature(customization.flyerCreature)]
                          : activeStyleMeta.defaultAccent;
                        applyAccentUpdate(defaultAcc, false);
                      }}
                      className="text-[11px] text-slate-400 hover:text-sky-400"
                    >
                      افتراضي الستايل (
                      {isFlyerStyleId(activeStyleId)
                        ? FLYER_DEFAULT_TINTS[resolveFlyerCreature(customization.flyerCreature)]
                        : activeStyleMeta.defaultAccent}
                      )
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="accent-color-input"
                      type="color"
                      value={customization.accentColor}
                      onChange={(e) => applyAccentUpdate(e.target.value, true)}
                      className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5 shrink-0"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {CURATED_ACCENT_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => applyAccentUpdate(hex, true)}
                          aria-label={`اللون ${hex}`}
                          className={`w-6 h-6 rounded-md border transition-transform ${
                            customization.accentColor.toLowerCase() === hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                  {isGreenishColor(customization.accentColor) && (
                    <div
                      data-testid="accent-green-warning"
                      className="flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5"
                    >
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                      <span>
                        تنبيه: اللون المختار يميل إلى الأخضر وقد يتداخل مع تفريغ الكروما الخضراء (Chroma Key). يُنصح باختيار لون دافئ أو غير أخضر.
                      </span>
                    </div>
                  )}

                  {/* Video Theme Harmonization & Keyword Linking Controls */}
                  <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2.5">
                    <label className="flex items-center justify-between gap-3 cursor-pointer">
                      <div>
                        <span className="block text-xs font-semibold text-slate-200">
                          مواءمة ثيم وخلفية الفيديو تلقائياً
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          تتكيّف خلفية الفيديو والبطاقات والتوهج بتناسق مع اللون المختار مع الحفاظ على الكروما الخضراء
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        data-testid="toggle-harmonize-video-bg"
                        checked={Boolean(customization.harmonizeBackground)}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            harmonizeBackground: e.target.checked,
                          }))
                        }
                        className="rounded accent-sky-400 w-4 h-4 shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-slate-800/80">
                      <div>
                        <span className="block text-xs font-semibold text-slate-200">
                          ربط لون الكلمة المفتاحية باللون المميز
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-0.5">
                          يشتق لوناً متناغماً وواضحاً للكلمات تلقائياً عند تغيير اللون المميز
                        </span>
                      </div>
                      <input
                        type="checkbox"
                        data-testid="toggle-link-keyword-accent"
                        checked={Boolean(customization.linkKeywordToAccent)}
                        onChange={(e) => {
                          const enabled = e.target.checked;
                          setCustomization((c) => ({
                            ...c,
                            linkKeywordToAccent: enabled,
                            ...(enabled
                              ? {
                                  keywordColor: deriveHarmonizedKeywordColor(
                                    c.accentColor || '#6FA8FF'
                                  ),
                                }
                              : {}),
                          }));
                        }}
                        className="rounded accent-sky-400 w-4 h-4 shrink-0"
                      />
                    </label>
                  </div>
                </div>

                {/* Quiz Correct & Wrong Color Pickers */}
                {studioMode === 'quiz' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="quiz-correct-color-input"
                          className="text-xs font-semibold text-slate-300"
                        >
                          لون الإجابة الصحيحة
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomization((c) => ({ ...c, quizCorrectColor: '#22C55E' }))
                          }
                          className="text-[11px] text-slate-400 hover:text-sky-400"
                        >
                          افتراضي (#22C55E)
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          id="quiz-correct-color-input"
                          data-testid="quiz-correct-color-input"
                          type="color"
                          value={customization.quizCorrectColor || '#22C55E'}
                          onChange={(e) =>
                            setCustomization((c) => ({ ...c, quizCorrectColor: e.target.value }))
                          }
                          className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5 shrink-0"
                        />
                        <div className="flex flex-wrap gap-1">
                          {['#22C55E', '#10B981', '#2F6BFF', '#06B6D4', '#F59E0B'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() =>
                                setCustomization((c) => ({ ...c, quizCorrectColor: hex }))
                              }
                              aria-label={`لون الإجابة الصحيحة ${hex}`}
                              className={`w-5 h-5 rounded-md border ${
                                (customization.quizCorrectColor || '#22C55E').toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'border-sky-400 scale-110'
                                  : 'border-white/20'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="quiz-wrong-color-input"
                          className="text-xs font-semibold text-slate-300"
                        >
                          لون الإجابة الخاطئة
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomization((c) => ({ ...c, quizWrongColor: '#EF4444' }))
                          }
                          className="text-[11px] text-slate-400 hover:text-sky-400"
                        >
                          افتراضي (#EF4444)
                        </button>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          id="quiz-wrong-color-input"
                          data-testid="quiz-wrong-color-input"
                          type="color"
                          value={customization.quizWrongColor || '#EF4444'}
                          onChange={(e) =>
                            setCustomization((c) => ({ ...c, quizWrongColor: e.target.value }))
                          }
                          className="w-8 h-8 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5 shrink-0"
                        />
                        <div className="flex flex-wrap gap-1">
                          {['#EF4444', '#F43F5E', '#DC2626', '#F97316', '#94A3B8'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() =>
                                setCustomization((c) => ({ ...c, quizWrongColor: hex }))
                              }
                              aria-label={`لون الإجابة الخاطئة ${hex}`}
                              className={`w-5 h-5 rounded-md border ${
                                (customization.quizWrongColor || '#EF4444').toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'border-sky-400 scale-110'
                                  : 'border-white/20'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Lower Third Secondary Color Picker */}
                {studioMode === 'lowerthird' && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label
                        htmlFor="lt-secondary-color-input"
                        className="text-xs font-semibold text-slate-300"
                      >
                        اللون الثانوي / الخلفية (Secondary Color)
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomization((c) => ({ ...c, ltSecondaryColor: '#0F172A' }))
                        }
                        className="text-[11px] text-slate-400 hover:text-sky-400"
                      >
                        افتراضي (#0F172A)
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        id="lt-secondary-color-input"
                        data-testid="lt-secondary-color-input"
                        type="color"
                        value={customization.ltSecondaryColor || '#0F172A'}
                        onChange={(e) =>
                          setCustomization((c) => ({ ...c, ltSecondaryColor: e.target.value }))
                        }
                        className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5 shrink-0"
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {['#0F172A', '#1E1B4B', '#18181B', '#1C1917', '#F8FAFC', '#FFFBF2'].map(
                          (hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() =>
                                setCustomization((c) => ({ ...c, ltSecondaryColor: hex }))
                              }
                              aria-label={`اللون الثانوي ${hex}`}
                              className={`w-6 h-6 rounded-md border transition-transform ${
                                (customization.ltSecondaryColor || '#0F172A').toLowerCase() ===
                                hex.toLowerCase()
                                  ? 'border-sky-400 scale-110'
                                  : 'border-white/20 hover:scale-105'
                              }`}
                              style={{ backgroundColor: hex }}
                            />
                          )
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Keyword Color Picker ("لون الكلمة المفتاحية") */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="keyword-color-input"
                      className="text-xs font-semibold text-slate-300"
                    >
                      لون الكلمة المفتاحية (Keyword Color)
                    </label>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        data-testid="suggest-harmonized-keyword-btn"
                        onClick={() =>
                          setCustomization((c) => ({
                            ...c,
                            keywordColor: harmonizedKeywordSuggestion,
                          }))
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 font-semibold transition-colors"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/30 inline-block"
                          style={{ backgroundColor: harmonizedKeywordSuggestion }}
                        />
                        <span>مواءمة ذكية</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomization((c) => ({
                            ...c,
                            linkKeywordToAccent: false,
                            keywordColor:
                              activeStyleMeta.defaultKeywordColor || activeStyleMeta.defaultAccent,
                          }))
                        }
                        className="text-[11px] text-slate-400 hover:text-sky-400"
                      >
                        افتراضي ({activeStyleMeta.defaultKeywordColor || activeStyleMeta.defaultAccent})
                      </button>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      id="keyword-color-input"
                      type="color"
                      value={
                        customization.keywordColor ||
                        activeStyleMeta.defaultKeywordColor ||
                        activeStyleMeta.defaultAccent
                      }
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          linkKeywordToAccent: false,
                          keywordColor: e.target.value,
                        }))
                      }
                      className="w-9 h-9 rounded-lg border border-slate-700 bg-slate-950 cursor-pointer p-0.5 shrink-0"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {CURATED_KEYWORD_COLORS.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            setCustomization((c) => ({
                              ...c,
                              linkKeywordToAccent: false,
                              keywordColor: hex,
                            }))
                          }
                          aria-label={`لون الكلمة المفتاحية ${hex}`}
                          className={`w-6 h-6 rounded-md border transition-transform ${
                            (customization.keywordColor || '').toLowerCase() === hex.toLowerCase()
                              ? 'border-white scale-110'
                              : 'border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                {/* Font Pickers */}
                <div
                  className={
                    studioMode === 'quote'
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                      : 'space-y-1'
                  }
                >
                  <div className="space-y-1">
                    <label
                      htmlFor="quote-font-select"
                      className="block text-xs font-semibold text-slate-300"
                    >
                      {studioMode === 'history'
                        ? 'خط الخط الزمني والتواريخ'
                        : studioMode === 'quiz'
                          ? 'خط الأسئلة والاختيارات'
                          : studioMode === 'lowerthird'
                            ? 'خط العنوان الرئيسي'
                            : studioMode === 'video' || studioMode === 'image'
                              ? 'خط التعليق والمصدر'
                              : studioMode === 'points'
                                ? 'خط النقاط والعنوان'
                                : studioMode === 'chat'
                                  ? 'خط رسائل المحادثة'
                                  : studioMode === 'phrase'
                                    ? 'خط الجملة المحورية'
                                    : 'خط نص الاقتباس'}
                    </label>
                    <select
                      id="quote-font-select"
                      value={customization.quoteFontOverride}
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          quoteFontOverride: e.target.value as StudioFontFamily | '',
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                    >
                      <option value="">
                        افتراضي الستايل (
                        {isLtr
                          ? activeStyleMeta.defaultEnglishQuoteFont || activeStyleMeta.defaultQuoteFont
                          : activeStyleMeta.defaultQuoteFont}
                        )
                      </option>
                      {isLtr ? (
                        <>
                          <optgroup label="الخطوط الإنجليزية المناسبة للستايل (Curated English)">
                            {availableEnglishFontsForCurrentStyle.map((f) => (
                              <option key={f.family} value={f.family}>
                                {f.labelEn}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="الخطوط العربية (Arabic Fonts)">
                            {availableFontsForCurrentStyle.map((f) => (
                              <option key={f.family} value={f.family}>
                                {f.labelAr}
                              </option>
                            ))}
                          </optgroup>
                        </>
                      ) : (
                        <>
                          <optgroup label="الخطوط العربية المناسبة للستايل (Arabic Fonts)">
                            {availableFontsForCurrentStyle.map((f) => (
                              <option key={f.family} value={f.family}>
                                {f.labelAr}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="الخطوط الإنجليزية (English Fonts)">
                            {availableEnglishFontsForCurrentStyle.map((f) => (
                              <option key={f.family} value={f.family}>
                                {f.labelEn}
                              </option>
                            ))}
                          </optgroup>
                        </>
                      )}
                    </select>
                  </div>

                  {studioMode === 'quote' && (
                    <div className="space-y-1">
                      <label
                        htmlFor="author-font-select"
                        className="block text-xs font-semibold text-slate-300"
                      >
                        خط اسم القائل
                      </label>
                      <select
                        id="author-font-select"
                        value={customization.authorFontOverride}
                        onChange={(e) =>
                          setCustomization((c) => ({
                            ...c,
                            authorFontOverride: e.target.value as StudioFontFamily | '',
                          }))
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                      >
                        <option value="">
                          افتراضي الستايل (
                          {isLtr
                            ? activeStyleMeta.defaultEnglishAuthorFont || activeStyleMeta.defaultAuthorFont
                            : activeStyleMeta.defaultAuthorFont}
                          )
                        </option>
                        {isLtr ? (
                          <>
                            <optgroup label="الخطوط الإنجليزية المناسبة (English Fonts)">
                              {availableEnglishFontsForCurrentStyle.map((f) => (
                                <option key={f.family} value={f.family}>
                                  {f.labelEn}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="الخطوط العربية (Arabic Fonts)">
                              {AUTHOR_ARABIC_FONTS_LIST.map((f) => (
                                <option key={f.family} value={f.family}>
                                  {f.labelAr}
                                </option>
                              ))}
                            </optgroup>
                          </>
                        ) : (
                          <>
                            <optgroup label="الخطوط العربية (Arabic Fonts)">
                              {AUTHOR_ARABIC_FONTS_LIST.map((f) => (
                                <option key={f.family} value={f.family}>
                                  {f.labelAr}
                                </option>
                              ))}
                            </optgroup>
                            <optgroup label="الخطوط الإنجليزية (English Fonts)">
                              {availableEnglishFontsForCurrentStyle.map((f) => (
                                <option key={f.family} value={f.family}>
                                  {f.labelEn}
                                </option>
                              ))}
                            </optgroup>
                          </>
                        )}
                      </select>
                    </div>
                  )}
                </div>

                {/* Font Size Multiplier (0.7x - 1.3x) */}
                <div className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <label htmlFor="font-scale-slider" className="text-slate-300 font-medium">
                      مقياس حجم الخط اليدوي (مع الملاءمة التلقائية)
                    </label>
                    <span className="font-mono-tabular text-sky-400 font-semibold">
                      {customization.fontSizeMultiplier.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="font-scale-slider"
                    type="range"
                    min={0.7}
                    max={1.3}
                    step={0.05}
                    value={customization.fontSizeMultiplier}
                    onChange={(e) =>
                      setCustomization((c) => ({
                        ...c,
                        fontSizeMultiplier: parseFloat(e.target.value),
                      }))
                    }
                    className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                  />
                </div>

                {/* Background Blur Slider (0 - 16px) — Restricted exclusively to Quote Style 6 (Cinematic) */}
                {studioMode === 'quote' && activeStyleId === 'cinematic' && (
                  <div className="space-y-1.5 bg-slate-950/80 border border-slate-800/80 rounded-xl p-3">
                    <div className="flex items-center justify-between text-xs">
                      <label
                        htmlFor="bg-blur-slider"
                        className="text-slate-200 font-semibold flex items-center gap-1.5"
                      >
                        <span>درجة تمويه الخلفية (Blur)</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-sky-400 font-bold text-xs">
                          {customization.backgroundBlur ?? 6}px
                          {(customization.backgroundBlur ?? 6) === 0
                            ? ' (بدون تمويه)'
                            : (customization.backgroundBlur ?? 6) <= 6
                              ? ' (خفيف سينمائي)'
                              : ' (عزل قوي)'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCustomization((c) => ({
                              ...c,
                              backgroundBlur: 6,
                            }))
                          }
                          className="text-[10px] text-slate-400 hover:text-sky-300 transition-colors"
                        >
                          [افتراضي 6px]
                        </button>
                      </div>
                    </div>
                    <input
                      id="bg-blur-slider"
                      type="range"
                      min={0}
                      max={16}
                      step={1}
                      value={customization.backgroundBlur ?? 6}
                      onChange={(e) =>
                        setCustomization((c) => ({
                          ...c,
                          backgroundBlur: parseInt(e.target.value, 10),
                        }))
                      }
                      className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 font-medium">
                      <span>0px (حادة تماماً)</span>
                      <span>6px (سينمائي خفيف)</span>
                      <span>16px (عزل كامل)</span>
                    </div>
                  </div>
                )}

                {/* Random Seed for Stars / Grain / Particles / Ink Droplets */}
                <div className="flex items-center justify-between bg-slate-950 border border-slate-800/80 rounded-xl px-3 py-2">
                  <div className="text-xs">
                    <span className="text-slate-300 font-medium">
                      البذرة العشوائية للتأثيرات (Seed)
                    </span>
                    <span className="block text-[11px] text-slate-500 font-mono-tabular">
                      Seed #{customization.seed} (حتمي ومطابق في التصدير)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomization((c) => ({
                        ...c,
                        seed: Math.floor(1000 + Math.random() * 9000),
                      }))
                    }
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-sky-400" />
                    <span>توزيع جديد</span>
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* SECTION 6: الصوت (Schedule-Driven Web Audio Synthesis) */}
          <section id="section-sound" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('sound')}
              aria-expanded={openSections.sound}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white flex items-center gap-2">
                <span>6. الصوت</span>
                {soundSettings.enabled && (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 font-semibold">
                    مُفعّل
                  </span>
                )}
              </span>
              {openSections.sound ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.sound && (
              <div className="mt-4 space-y-3.5">
                <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 cursor-pointer">
                  <span className="text-xs font-bold text-slate-200">
                    تفعيل الصوت التلقائي (متزامن مع الرسم وتصدير MP4)
                  </span>
                  <input
                    type="checkbox"
                    data-testid="sound-enable-checkbox"
                    checked={soundSettings.enabled}
                    onChange={(e) => {
                      const nextEnabled = e.target.checked;
                      setSoundSettings((s) => ({ ...s, enabled: nextEnabled }));
                      if (!nextEnabled) stopLiveSfx();
                    }}
                    className="rounded accent-sky-400 w-4 h-4"
                  />
                </label>

                <button
                  type="button"
                  data-testid="sound-audition-btn"
                  onClick={handleToggleAuditionSound}
                  className={`w-full py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                    isAuditioningSound
                      ? 'bg-rose-500/15 border-rose-500/40 text-rose-300 hover:bg-rose-500/25'
                      : 'bg-slate-950 border-slate-800 text-sky-300 hover:border-sky-500/40 hover:bg-slate-900'
                  }`}
                >
                  {isAuditioningSound ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>إيقاف تجربة الصوت</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>تشغيل الصوت فقط ({visibleSoundMarkers.length} حدث)</span>
                    </>
                  )}
                </button>

                <div className="space-y-3.5 bg-slate-950/60 border border-slate-800/80 rounded-xl p-3">
                  {/* Volume Slider (default 60%) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="sound-volume-slider" className="text-slate-300 font-medium">
                        مستوى الصوت
                      </label>
                      <span className="font-mono-tabular text-sky-400 font-semibold">
                        {Math.round(soundSettings.volume * 100)}%
                      </span>
                    </div>
                    <input
                      id="sound-volume-slider"
                      data-testid="sound-volume-slider"
                      type="range"
                      min={0.05}
                      max={1.0}
                      step={0.05}
                      value={soundSettings.volume}
                      onChange={(e) =>
                        setSoundSettings((s) => ({
                          ...s,
                          volume: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Intensity Selector */}
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-300">كثافة الصوت</span>
                    <div className="grid grid-cols-3 gap-1.5" data-testid="sound-intensity-selector">
                      {(
                        [
                          { id: 'light' as SoundIntensity, labelAr: 'خفيف' },
                          { id: 'medium' as SoundIntensity, labelAr: 'متوسط' },
                          { id: 'full' as SoundIntensity, labelAr: 'كامل' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSoundSettings((s) => ({ ...s, intensity: opt.id }))
                          }
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                            soundSettings.intensity === opt.id
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                              : 'bg-slate-900 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Offset Slider (-0.30s to +0.30s) */}
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <label htmlFor="sound-offset-slider" className="text-slate-300 font-medium">
                        إزاحة التوقيت (Offset)
                      </label>
                      <span className="font-mono-tabular text-sky-400 font-semibold">
                        {soundSettings.offset >= 0
                          ? `+${soundSettings.offset.toFixed(2)}s`
                          : `${soundSettings.offset.toFixed(2)}s`}
                      </span>
                    </div>
                    <input
                      id="sound-offset-slider"
                      data-testid="sound-offset-slider"
                      type="range"
                      min={-0.3}
                      max={0.3}
                      step={0.05}
                      value={soundSettings.offset}
                      onChange={(e) =>
                        setSoundSettings((s) => ({
                          ...s,
                          offset: parseFloat(e.target.value),
                        }))
                      }
                      className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
                    />
                  </div>

                  {/* Category Checkboxes */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                    <span className="block text-xs font-semibold text-slate-300">فئات الأصوات</span>
                    <div className="grid grid-cols-1 gap-1.5">
                      {SOUND_CATEGORY_LIST.map((cat) => {
                        const checked = soundSettings.categories[cat.id] !== false;
                        return (
                          <label
                            key={cat.id}
                            className="flex items-center justify-between text-xs text-slate-200 cursor-pointer py-0.5"
                          >
                            <span className="flex items-center gap-2">
                              <span className={`w-2 h-2 rounded-full ${cat.dotBgClass}`} />
                              <span>{cat.labelAr}</span>
                            </span>
                            <input
                              type="checkbox"
                              data-testid={`sound-category-${cat.id}`}
                              checked={checked}
                              onChange={(e) => {
                                const val = e.target.checked;
                                setSoundSettings((s) => ({
                                  ...s,
                                  categories: {
                                    ...s.categories,
                                    [cat.id as SoundCategoryId]: val,
                                  },
                                }));
                              }}
                              className="rounded accent-sky-400"
                            />
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sound Character Variant */}
                  <div className="space-y-1.5 pt-1 border-t border-slate-800/80">
                    <span className="block text-xs font-semibold text-slate-300">طابع الصوت</span>
                    <div className="grid grid-cols-3 gap-1.5" data-testid="sound-variant-selector">
                      {(
                        [
                          { id: 'soft' as SoundVariant, labelAr: 'ناعم' },
                          { id: 'default' as SoundVariant, labelAr: 'افتراضي' },
                          { id: 'mechanical' as SoundVariant, labelAr: 'ميكانيكي' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSoundSettings((s) => ({ ...s, variant: opt.id }))
                          }
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors ${
                            soundSettings.variant === opt.id
                              ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                              : 'bg-slate-900 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.labelAr}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Music Ducking & Timeline Markers Toggles */}
                  <div className="space-y-2 pt-2 border-t border-slate-800/80">
                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="sound-duck-music-checkbox"
                        checked={soundSettings.duckMusic}
                        onChange={(e) =>
                          setSoundSettings((s) => ({ ...s, duckMusic: e.target.checked }))
                        }
                        className="rounded accent-sky-400"
                      />
                      <span>خفض الموسيقى تحت المؤثرات (-4 dB)</span>
                    </label>

                    <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        data-testid="sound-timeline-markers-checkbox"
                        checked={soundSettings.showTimelineMarkers}
                        onChange={(e) =>
                          setSoundSettings((s) => ({
                            ...s,
                            showTimelineMarkers: e.target.checked,
                          }))
                        }
                        className="rounded accent-sky-400"
                      />
                      <span>إظهار علامات الصوت على شريط المعاينة</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* SECTION 7: التصدير (Export MP4, Still PNG, Clean Mode, Audio) */}
          <section id="section-export" className="p-4">
            <button
              type="button"
              onClick={() => toggleSection('export')}
              aria-expanded={openSections.export}
              className="w-full flex items-center justify-between text-right py-1"
            >
              <span className="text-sm font-bold text-white">7. إعدادات التصدير (MP4 / PNG)</span>
              {openSections.export ? (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              ) : (
                <ChevronDown className="w-4 h-4 text-slate-400" />
              )}
            </button>

            {openSections.export && (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label
                      htmlFor="export-res-select"
                      className="block text-[11px] font-semibold text-slate-300"
                    >
                      الدقة (Resolution)
                    </label>
                    <select
                      id="export-res-select"
                      value={exportSettings.resolution}
                      onChange={(e) =>
                        setExportSettings((s) => ({
                          ...s,
                          resolution: e.target.value as ExportResolution,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white font-mono-tabular focus:outline-none focus:border-sky-400"
                    >
                      <option value="1080p">1080p (Full HD)</option>
                      <option value="1440p">1440p (2K QHD)</option>
                      <option value="4K">4K (Ultra HD)</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="export-fps-select"
                      className="block text-[11px] font-semibold text-slate-300"
                    >
                      معدل الإطارات
                    </label>
                    <select
                      id="export-fps-select"
                      value={exportSettings.fps}
                      onChange={(e) =>
                        setExportSettings((s) => ({
                          ...s,
                          fps: Number(e.target.value) as ExportFps,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white font-mono-tabular focus:outline-none focus:border-sky-400"
                    >
                      <option value={30}>30 fps</option>
                      <option value={60}>60 fps</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="export-quality-select"
                      className="block text-[11px] font-semibold text-slate-300"
                    >
                      مستوى الجودة
                    </label>
                    <select
                      id="export-quality-select"
                      value={exportSettings.quality}
                      onChange={(e) =>
                        setExportSettings((s) => ({
                          ...s,
                          quality: e.target.value as ExportQuality,
                        }))
                      }
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
                    >
                      <option value="normal">عادي (12M)</option>
                      <option value="high">عالي (20M)</option>
                      <option value="max">أقصى (35M)</option>
                    </select>
                  </div>
                </div>

                {/* Padding & Quick 3s Test Checkboxes */}
                <div className="space-y-2 text-xs text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={exportSettings.endPadding}
                      onChange={(e) =>
                        setExportSettings((s) => ({ ...s, endPadding: e.target.checked }))
                      }
                      className="rounded accent-sky-500"
                    />
                    <span>إضافة هامش 0.4 ثانية في نهاية المقطع لسهولة الدمج في المونتاج</span>
                  </label>
                  {studioMode === 'quiz' && (
                    <label className="flex items-center gap-2 cursor-pointer text-sky-200">
                      <input
                        type="checkbox"
                        data-testid="quiz-separate-mp4-checkbox"
                        checked={quizSeparateMp4}
                        onChange={(e) => setQuizSeparateMp4(e.target.checked)}
                        className="rounded accent-sky-400"
                      />
                      <span>تصدير كل سؤال كملف MP4 منفصل</span>
                    </label>
                  )}
                </div>

                {!mp4Supported && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
                    متصفحك الحالي لا يدعم ترميز H.264 المباشر عبر WebCodecs. ننصح باستخدام متصفح Chrome أو Edge على سطح المكتب لتصدير MP4، أو يمكنك استخدام زر تصدير WebM الاحتياطي أدناه.
                  </div>
                )}

                <div className="space-y-2 pt-1">
                  <button
                    type="button"
                    onClick={handleStartMp4Export}
                    className="w-full py-3 px-4 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-sky-500/15"
                  >
                    <Film className="w-4 h-4" />
                    <span>
                      {exportSettings.quickTest
                        ? `تصدير اختبار سريع MP4 (3 ثوانٍ — ${exportSettings.resolution})`
                        : `تصدير MP4 (${exportSettings.resolution} · ${exportSettings.fps}fps)`}
                    </span>
                  </button>

                  {!mp4Supported && (
                    <button
                      type="button"
                      onClick={handleStartWebMExport}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-500/40 font-semibold text-xs transition-colors flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>تصدير WebM (احتياطي)</span>
                    </button>
                  )}
                </div>

                {stillToast && (
                  <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-lg p-2.5 text-center">
                    {stillToast}
                  </p>
                )}
              </div>
            )}
          </section>
        </aside>

        {/* Left / Center Studio Preview Viewport & Timeline Scrubber */}
        <section
          aria-label="معاينة الفيديو وشريط التوقيت"
          className="flex flex-col justify-between p-4 lg:p-6 bg-transparent lg:h-[calc(100vh-57px)] overflow-hidden"
        >
          {/* Center Canvas Stage */}
          <div className="flex-1 min-h-0 flex items-center justify-center py-4">
            <div
              ref={previewStageContainerRef}
              onPointerMove={(e) => {
                const drag = videoBoxDragRef.current;
                const stage = previewStageContainerRef.current;
                if (!drag || drag.pointerId !== e.pointerId || !stage) return;
                const rect = stage.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) return;

                const dxPct = ((e.clientX - drag.startClientX) / rect.width) * 100;
                const dyPct = ((e.clientY - drag.startClientY) / rect.height) * 100;

                if (drag.kind === 'crop') {
                  const nx = clamp(drag.startCrop.offsetX - dxPct / 35, -1, 1);
                  const ny = clamp(drag.startCrop.offsetY - dyPct / 35, -1, 1);
                  setVideoCrop((prev) => ({ ...prev, offsetX: nx, offsetY: ny }));
                  return;
                }

                if (studioMode === 'lowerthird') {
                  const allowOut = Boolean(customization.ltAllowOutOfMargin);
                  if (drag.kind === 'move') {
                    const rawNext: VideoLayoutBox = {
                      ...drag.startBox,
                      x: drag.startBox.x + dxPct,
                      y: drag.startBox.y + dyPct,
                    };
                    const snapped = snapLowerThirdBoxToGuides(rawNext, allowOut, 1.35);
                    setVideoDragGuideState({
                      active: true,
                      centerX: snapped.snappedCenterX,
                      centerY: snapped.snappedCenterY,
                      safeLeft: snapped.snappedSafeLeft,
                      safeRight: snapped.snappedSafeRight,
                      safeTop: snapped.snappedSafeTop,
                      safeBottom: snapped.snappedSafeBottom,
                    });
                    setCustomization((c) => ({ ...c, ltAnchor: 'custom', ltBox: snapped.box }));
                    return;
                  }

                  const aspectLock = Boolean(customization.ltAspectLock);
                  const resized = resizeLowerThirdBoxFromCorner(
                    drag.startBox,
                    drag.kind as VideoCornerHandle,
                    dxPct,
                    dyPct,
                    aspectLock,
                    allowOut
                  );
                  setVideoDragGuideState((g) => ({ ...g, active: true }));
                  setCustomization((c) => ({ ...c, ltAnchor: 'custom', ltBox: resized }));
                  return;
                }

                const allowOut = Boolean(customization.videoAllowOutOfMargin);
                if (drag.kind === 'move') {
                  const rawNext: VideoLayoutBox = {
                    ...drag.startBox,
                    x: drag.startBox.x + dxPct,
                    y: drag.startBox.y + dyPct,
                  };
                  const snapped = snapVideoBoxToGuides(rawNext, allowOut, 1.35);
                  setVideoDragGuideState({
                    active: true,
                    centerX: snapped.snappedCenterX,
                    centerY: snapped.snappedCenterY,
                    safeLeft: snapped.snappedSafeLeft,
                    safeRight: snapped.snappedSafeRight,
                    safeTop: snapped.snappedSafeTop,
                    safeBottom: snapped.snappedSafeBottom,
                  });
                  setCustomization((c) => ({ ...c, videoBox: snapped.box }));
                  return;
                }

                const aspectLock = customization.videoAspectLock !== false;
                const resized = resizeVideoBoxFromCorner(
                  drag.startBox,
                  drag.kind,
                  dxPct,
                  dyPct,
                  aspectLock,
                  allowOut
                );
                setVideoDragGuideState((g) => ({ ...g, active: true }));
                setCustomization((c) => ({ ...c, videoBox: resized }));
              }}
              onPointerUp={(e) => {
                const drag = videoBoxDragRef.current;
                if (!drag || drag.pointerId !== e.pointerId) return;
                videoBoxDragRef.current = null;
                setVideoDragGuideState({
                  active: false,
                  centerX: false,
                  centerY: false,
                  safeLeft: false,
                  safeRight: false,
                  safeTop: false,
                  safeBottom: false,
                });
                try {
                  if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
                    (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                  }
                } catch {
                  // Ignore
                }
              }}
              onPointerCancel={() => {
                videoBoxDragRef.current = null;
                setVideoDragGuideState((g) => ({ ...g, active: false }));
              }}
              className={`relative rounded-xl overflow-hidden border border-slate-800 shadow-2xl bg-black flex items-center justify-center ${
                customization.format === '16:9'
                  ? 'w-full max-w-5xl aspect-video max-h-full'
                  : 'h-full max-h-[68vh] lg:max-h-[72vh] aspect-[9/16]'
              }`}
            >
              <canvas
                ref={previewCanvasRef}
                data-testid="quote-preview-canvas"
                onPointerDown={handlePreviewCanvasPointerDown}
                onPointerMove={handlePreviewCanvasPointerMove}
                onPointerUp={handlePreviewCanvasPointerUp}
                onPointerCancel={handlePreviewCanvasPointerUp}
                className={`w-full h-full object-contain block ${
                  studioMode === 'points' &&
                  activeStyleId === 'pts_timeline' &&
                  isTimelineDragEnabled
                    ? isDraggingTimelineTarget
                      ? 'cursor-grabbing touch-none'
                      : 'cursor-grab touch-none'
                    : ''
                }`}
              />

              {/* Split Screen Preview Overlay Label (Preview ONLY, never baked into canvas exports or Clean Mode) */}
              {splitScreenActive && splitScreenGeometry.greenRect.w > 0 && splitScreenGeometry.greenRect.h > 0 && (
                <div
                  data-testid="split-screen-green-label"
                  className="absolute pointer-events-none select-none flex items-center justify-center p-2"
                  style={{
                    left: `${(splitScreenGeometry.greenRect.x / splitScreenGeometry.fullWidth) * 100}%`,
                    top: `${(splitScreenGeometry.greenRect.y / splitScreenGeometry.fullHeight) * 100}%`,
                    width: `${(splitScreenGeometry.greenRect.w / splitScreenGeometry.fullWidth) * 100}%`,
                    height: `${(splitScreenGeometry.greenRect.h / splitScreenGeometry.fullHeight) * 100}%`,
                  }}
                >
                  <div className="bg-slate-950/75 backdrop-blur-sm border border-white/20 text-white rounded-lg px-2.5 py-1 text-center shadow-sm">
                    <div
                      dir="ltr"
                      className="text-[11px] font-bold font-mono-tabular leading-tight"
                    >
                      {splitScreenGeometry.greenPct}% · {splitScreenGeometry.exportGreenWidth}×{splitScreenGeometry.exportGreenHeight} px
                    </div>
                    <div className="text-[10px] text-emerald-200/90 leading-tight mt-0.5">
                      منطقة الكروما الخضراء
                    </div>
                  </div>
                </div>
              )}

              {/* Interactive Layout Box Overlay (Video Mode, Gallery Mode, & Lower Thirds Mode) */}
              {(studioMode === 'video' || galleryActive || studioMode === 'lowerthird') && !splitScreenActive && (() => {
                const isLt = studioMode === 'lowerthird';
                const ltDefaultBox =
                  customization.format === '9:16' ? DEFAULT_LT_BOX_9_16 : DEFAULT_LT_BOX_16_9;
                const activeBox = isLt
                  ? clampLowerThirdBox(
                      customization.ltBox || ltDefaultBox,
                      Boolean(customization.ltAllowOutOfMargin)
                    )
                  : clampVideoBoxToSafeMargin(
                      customization.videoBox || DEFAULT_VIDEO_BOX,
                      Boolean(customization.videoAllowOutOfMargin)
                    );
                const isFillPanAvailable =
                  !isLt &&
                  !galleryActive &&
                  ((customization.videoFit || 'contain') === 'cover' || videoCrop.zoom > 1.01);

                const startVideoDrag = (
                  kind: 'move' | 'crop' | VideoCornerHandle,
                  e: React.PointerEvent
                ) => {
                  e.stopPropagation();
                  e.preventDefault();
                  videoBoxDragRef.current = {
                    kind,
                    pointerId: e.pointerId,
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startBox: activeBox,
                    startCrop: { ...videoCrop },
                  };
                  previewStageContainerRef.current?.setPointerCapture(e.pointerId);
                };

                const corners: { id: VideoCornerHandle; posClass: string; cursorClass: string }[] = [
                  { id: 'nw', posClass: '-top-1.5 -left-1.5', cursorClass: 'cursor-nwse-resize' },
                  { id: 'ne', posClass: '-top-1.5 -right-1.5', cursorClass: 'cursor-nesw-resize' },
                  { id: 'sw', posClass: '-bottom-1.5 -left-1.5', cursorClass: 'cursor-nesw-resize' },
                  { id: 'se', posClass: '-bottom-1.5 -right-1.5', cursorClass: 'cursor-nwse-resize' },
                ];

                return (
                  <div className="absolute inset-0 pointer-events-none select-none">
                    {/* YouTube / Shorts Safe Zones Overlay (Preview ONLY, never baked into canvas exports) */}
                    {isLt && showYoutubeSafeZones && (
                      <div
                        data-testid="lt-youtube-safezones-overlay"
                        className="absolute inset-0 pointer-events-none select-none"
                      >
                        <div className="absolute inset-[6%] border border-dashed border-amber-400/50 rounded-sm" />
                        {customization.format === '16:9' ? (
                          <>
                            <div className="absolute inset-x-0 bottom-0 h-[12%] bg-rose-500/18 border-t border-rose-400/60 flex items-center justify-center">
                              <span className="text-[10px] font-bold text-rose-200 bg-slate-950/75 px-2 py-0.5 rounded">
                                منطقة شريط تحكم يوتيوب (يُفضّل تجنّبها)
                              </span>
                            </div>
                            <div className="absolute top-[6%] right-[4%] w-[20%] h-[10%] bg-amber-500/15 border border-amber-400/50 rounded flex items-center justify-center">
                              <span className="text-[9px] font-semibold text-amber-200">
                                بطاقات يوتيوب
                              </span>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="absolute right-[2%] bottom-[16%] w-[16%] h-[42%] bg-rose-500/18 border border-rose-400/60 rounded flex items-center justify-center">
                              <span className="text-[9px] font-bold text-rose-200 text-center px-1">
                                أزرار شورتس
                              </span>
                            </div>
                            <div className="absolute inset-x-0 bottom-0 h-[18%] bg-rose-500/18 border-t border-rose-400/60 flex items-center justify-center">
                              <span className="text-[10px] font-bold text-rose-200 bg-slate-950/75 px-2 py-0.5 rounded">
                                منطقة وصف شورتس / ريلز
                              </span>
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* Snap & 6% Safe Area Guides (shown when actively dragging) */}
                    {videoDragGuideState.active && (
                      <>
                        <div className="absolute inset-[6%] border border-dashed border-sky-400/35 pointer-events-none" />
                        {videoDragGuideState.centerX && (
                          <div className="absolute inset-y-0 left-1/2 w-px bg-amber-400/90 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
                        )}
                        {videoDragGuideState.centerY && (
                          <div className="absolute inset-x-0 top-1/2 h-px bg-amber-400/90 shadow-[0_0_6px_rgba(251,191,36,0.9)]" />
                        )}
                        {videoDragGuideState.safeLeft && (
                          <div className="absolute inset-y-0 left-[6%] w-px bg-sky-400/90" />
                        )}
                        {videoDragGuideState.safeRight && (
                          <div className="absolute inset-y-0 right-[6%] w-px bg-sky-400/90" />
                        )}
                        {videoDragGuideState.safeTop && (
                          <div className="absolute inset-x-0 top-[6%] h-px bg-sky-400/90" />
                        )}
                        {videoDragGuideState.safeBottom && (
                          <div className="absolute inset-x-0 bottom-[6%] h-px bg-sky-400/90" />
                        )}
                      </>
                    )}

                    {/* Interactive Percentage Box */}
                    <div
                      data-testid={isLt ? 'lt-preview-box-overlay' : 'video-preview-box-overlay'}
                      onPointerDown={(e) =>
                        startVideoDrag(isFillPanAvailable ? 'crop' : 'move', e)
                      }
                      title={
                        isFillPanAvailable
                          ? 'اسحب داخل الشاشة لتحريك القص، أو اسحب الحواف لتحريك الصندوق'
                          : 'اسحب لتحريك الصندوق أو اسحب الزوايا لتغيير الحجم'
                      }
                      className={`absolute pointer-events-auto border border-sky-400/55 hover:border-sky-300 transition-colors group ${
                        isFillPanAvailable ? 'cursor-all-scroll' : 'cursor-move'
                      }`}
                      style={{
                        left: `${activeBox.x}%`,
                        top: `${activeBox.y}%`,
                        width: `${activeBox.w}%`,
                        height: `${activeBox.h}%`,
                      }}
                    >
                      {/* Top Border Grip Bar (always moves the whole box, essential in Fill/Cover mode) */}
                      <button
                        type="button"
                        aria-label={isLt ? 'تحريك شريط العنوان' : 'تحريك صندوق الفيديو'}
                        onPointerDown={(e) => startVideoDrag('move', e)}
                        className="absolute -top-3 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-slate-900/90 border border-sky-400/70 text-[10px] font-bold text-sky-300 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-move shadow"
                      >
                        {isLt ? 'تحريك الشريط' : 'تحريك الصندوق'}
                      </button>

                      {/* Corner Resize Handles */}
                      {corners.map((c) => (
                        <div
                          key={c.id}
                          data-testid={`${isLt ? 'lt' : 'video'}-box-handle-${c.id}`}
                          onPointerDown={(e) => startVideoDrag(c.id, e)}
                          className={`absolute w-3.5 h-3.5 rounded-full bg-white border-2 border-sky-400 shadow opacity-75 group-hover:opacity-100 transition-opacity ${c.posClass} ${c.cursorClass}`}
                        />
                      ))}
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>

          {/* Bottom Playback & Scrubbable Timeline Bar */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-3.5 space-y-2.5">
            <div className="space-y-1.5">
              {soundSettings.showTimelineMarkers && !isCleanMode && visibleSoundMarkers.length > 0 && (
                <div
                  data-testid="sound-timeline-markers"
                  className="relative h-3 w-full select-none"
                  dir="ltr"
                >
                  {visibleSoundMarkers.map((ev, idx) => {
                    const markerT = clamp(
                      ev.t + soundSettings.offset,
                      0,
                      effectiveTimeline.total
                    );
                    const pct = clamp(
                      (markerT / Math.max(0.1, effectiveTimeline.total)) * 100,
                      0,
                      100
                    );
                    const cat = getSoundEventCategory(ev.type);
                    const catMeta = SOUND_CATEGORY_META[cat];
                    const tip = `${ev.label || getSoundEventLabelAr(ev)} (${markerT.toFixed(2)}s)`;
                    return (
                      <button
                        key={`${ev.type}-${idx}-${ev.t.toFixed(3)}`}
                        type="button"
                        onClick={() => handleScrub(markerT)}
                        title={tip}
                        aria-label={tip}
                        style={{ left: `${pct}%` }}
                        className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full ${catMeta.dotBgClass} ring-1 ring-slate-950/90 hover:scale-150 transition-transform cursor-pointer`}
                      />
                    );
                  })}
                </div>
              )}
              <input
                ref={scrubberInputRef}
                type="range"
                min={0}
                max={effectiveTimeline.total}
                step={0.01}
                aria-label="شريط التوقيت الزمني"
                defaultValue={clamp(currentTime, 0, effectiveTimeline.total)}
                onChange={(e) => handleScrub(parseFloat(e.target.value))}
                className="w-full accent-sky-400 h-2 bg-slate-950 rounded-lg cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <div
                  ref={timeReadoutRef}
                  className="font-mono-tabular text-xs font-semibold text-sky-400"
                >
                  {currentTime.toFixed(2)}s / {effectiveTimeline.total.toFixed(2)}s
                </div>
              </div>
            </div>

            {/* Playback Buttons */}
            <div className="flex items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (
                      !isPlaying &&
                      playbackRef.current.currentTime >= effectiveTimeline.total - 0.05
                    ) {
                      handleReplay();
                    } else {
                      const nextPlay = !isPlaying;
                      setCurrentTime(playbackRef.current.currentTime);
                      setIsPlaying(nextPlay);
                      if (nextPlay) {
                        startLiveSfxFrom(playbackRef.current.currentTime);
                      } else {
                        stopLiveSfx();
                      }
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 fill-current" />
                      <span>إيقاف مؤقت</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>تشغيل</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>إعادة</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Modals */}
      <ExportProgressModal
        state={exportProgress}
        onCancel={() => {
          abortExportRef.current.cancelled = true;
        }}
        onClose={() => setExportProgress(null)}
      />

      <PresetsModal
        isOpen={isPresetsOpen}
        presets={savedPresets}
        onClose={() => setIsPresetsOpen(false)}
        onSavePreset={handleSavePreset}
        onLoadPreset={handleLoadPreset}
        onDeletePreset={handleDeletePreset}
        onExportJson={handleExportPresetJson}
        onImportJson={(preset) => {
          handleLoadPreset(preset);
          setIsPresetsOpen(false);
        }}
      />
    </div>
  );
}
