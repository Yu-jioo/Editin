export type StudioMode = 'quote' | 'phrase' | 'chat' | 'points' | 'branch' | 'image' | 'video' | 'stats' | 'lowerthird' | 'quiz' | 'history';

export type SplitScreenSide = 'right' | 'left' | 'top' | 'bottom';

export type QuoteStyleId =
  | 'midnight-blue'
  | 'manuscript'
  | 'modern-minimal'
  | 'glassmorphism'
  | 'documentary'
  | 'cinematic';

export type PhraseStyleId =
  | 'calligraphy-ink'
  | 'torn-paper'
  | 'annotate'
  | 'pixel_terminal'
  | 'old_typewriter'
  | 'phrase_flyer';

export type ChatStyleId =
  | 'chat_modern'
  | 'chat_terminal';

export type PointsStyleId =
  | 'pts_timeline'
  | 'pts_ranking'
  | 'pts_flyer'
  | 'pts_cinematic'
  | 'pts_crystal'
  | 'pts_orbit'
  | 'pts_steps';

export type ImageStyleId =
  | 'img_polaroid'
  | 'img_browser'
  | 'img_newspaper'
  | 'img_cinematic'
  | 'img_floating'
  | 'img_spotlight';

export type VideoStyleId =
  | 'vid_crt'
  | 'vid_phone'
  | 'vid_cinematic'
  | 'vid_floating'
  | 'vid_pip'
  | 'vid_camcorder';

export type GalleryStyleId =
  | 'gal_float'
  | 'gal_orbit'
  | 'gal_polaroid'
  | 'gal_wall'
  | 'gal_bubbles'
  | 'gal_circle';

export type GalleryAppearanceMode = 'stagger' | 'together';

export type GalleryCircleMotionMode = 'continuous' | 'step';
export type GalleryCircleDirection = 'cw' | 'ccw';
export type GalleryCircleFocusPosition = 'top' | 'right' | 'left' | 'bottom';

export type GalleryMediaKind = 'image' | 'video';

export interface GalleryItemConfig {
  id: string;
  kind: GalleryMediaKind;
  fileName: string;
  caption?: string;
  fit: ImageFitMode; // 'cover' | 'contain'
  displayWidth: number;
  displayHeight: number;
  rotation?: 0 | 90 | 180 | 270;
  // Video-only fields
  duration?: number;
  trimIn?: number;
  trimOut?: number;
  speed?: number; // 0.5 - 2.0 (default 1.0)
  audioEnabled?: boolean; // default false
  audioVolume?: number; // 0.0 - 1.0 (default 0.8)
  hasAudio?: boolean;
  endBehavior?: VideoEndBehavior; // 'loop' (default) | 'freeze'
}

export interface GalleryRuntimeMediaEntry {
  id: string;
  kind: GalleryMediaKind;
  poster: HTMLImageElement | HTMLCanvasElement;
  getFrame?: (sourceTime: number) => HTMLImageElement | HTMLCanvasElement | null;
  file?: File;
  displayWidth: number;
  displayHeight: number;
  greenPixelRatio?: number;
  hasAudio?: boolean;
  duration?: number;
}

export type FloatingThemeVariant = 'gems' | 'glass' | 'gold';

export type FlyerCreatureId =
  | 'orb'
  | 'butterfly'
  | 'bat'
  | 'firefly'
  | 'hummingbird'
  | 'dragonfly'
  | 'owl'
  | 'phoenix';

export type FlyerCricketPresetId = 'distant_soft' | 'damp_forest' | 'midnight_calm';

export type PointsFlyerLayout = 'vertical' | 'horizontal-cards';

export type BranchStyleId =
  | 'br_flyer'
  | 'br_metro'
  | 'br_neural'
  | 'br_tree';

export type BranchLayoutMode = 'auto' | 'radial' | 'horizontal' | 'vertical';

export type BranchCameraMode = 'auto' | 'off' | 'follow';

export type PointsCameraMode = 'off' | 'follow' | 'auto';

export type BranchTreeTheme = 'spring' | 'autumn' | 'night' | 'night-spring';

export type BranchTreeLeafPalette = BranchTreeTheme;

export type BranchMetroPalette = 'neon' | 'pastel' | 'duotone';

export interface BranchSubItem {
  id: string;
  text: string;
}

export interface BranchNode {
  id: string;
  text: string;
  subs: BranchSubItem[];
}

export interface BranchTreeData {
  root: string;
  branches: BranchNode[];
}

export interface BranchTimingConfig {
  branchInterval: number; // 0.8 - 3.0s (default 1.4s)
  subInterval: number; // 0.3 - 1.5s (default 0.6s)
  endHold: number; // 1.0 - 6.0s (default 2.0s)
}

export type StatsStyleId =
  | 'num_counter'
  | 'num_rings'
  | 'num_bars'
  | 'num_line'
  | 'num_donut'
  | 'num_kpi';

export type StatsDigitMode = 'western' | 'arabic-indic';
export type StatsPaletteId = 'accent' | 'aurora' | 'editorial' | 'sunset';
export type StatsCounterLayoutMode = 'sequence' | 'grid';
export type StatsUnitPosition = 'auto' | 'prefix' | 'suffix';

export interface StatsRowItem {
  id: string;
  label: string;
  value: number;
  color?: string;
  delta?: string;
}

export interface StatsNumberFormatConfig {
  unit: string;
  unitPosition?: StatsUnitPosition;
  decimals: 0 | 1 | 2;
  digits: StatsDigitMode;
  thousandsSeparator: boolean;
  compact: boolean;
  maxValue?: number | null;
}

export interface StatsTimingConfig {
  countDuration: number; // 0.8 - 3.0s (default 1.8)
  rowStagger: number; // 0.0 - 0.6s (default 0.25)
  endHold: number; // 1.0 - 6.0s (default 2.5)
}

export type LowerThirdStyleId =
  | 'lt_bar'
  | 'lt_glass'
  | 'lt_blocks'
  | 'lt_minimal'
  | 'lt_news'
  | 'lt_ink';

export type LowerThirdType = 'name_role' | 'chapter' | 'opening' | 'info';

export type LowerThirdAnchor =
  | 'top-right'
  | 'top-center'
  | 'top-left'
  | 'middle-right'
  | 'middle-center'
  | 'middle-left'
  | 'bottom-right'
  | 'bottom-center'
  | 'bottom-left'
  | 'custom';

export type LowerThirdAvatarShape = 'circle' | 'rounded';

export interface LowerThirdTimingConfig {
  enterDuration: number; // default 0.7s (0.4 - 1.5s)
  holdDuration: number; // default 4.0s (1.5 - 12.0s)
  exitDuration: number; // default 0.6s (0.3 - 1.5s)
  autoHold: boolean; // ~0.3s per word, min 2.5s
  customDurationEnabled?: boolean; // override total clip duration
  customDuration?: number; // 2.0 - 20.0s
}

export type QuizStyleId =
  | 'quiz_stage'
  | 'quiz_cards'
  | 'quiz_blocks'
  | 'quiz_paper'
  | 'quiz_cinema';

export type QuizMarkerType = 'arabic-letters' | 'latin-letters' | 'numbers';

export interface QuizQuestionItem {
  id: string;
  questionText: string; // supports *word*
  options: string[]; // 2..4 options
  correctIndex: number; // 0..options.length - 1
  explanation?: string;
  category?: string;
  imageCrop?: CropState;
}

export interface QuizTimingConfig {
  countdownDuration: number; // 3 - 20s (default 8)
  optionStagger: number; // 0.3 - 0.8s (default 0.5)
  suspenseDuration: number; // 0.6 - 1.5s (default 0.9)
  revealHold: number; // 2.0 - 6.0s (default 3.0)
  questionTransition: number; // fixed 0.6s
}

export type HistoryStyleId =
  | 'hist_scroll'
  | 'hist_neon'
  | 'hist_path'
  | 'hist_film'
  | 'hist_years';

export type HistoryEventImportance = 'normal' | 'major';
export type HistorySpacingMode = 'equal' | 'proportional';
export type HistoryDirectionMode = 'horizontal-rtl' | 'vertical';
export type HistoryCameraMode = 'follow' | 'auto' | 'off';
export type HistoryImageShape = 'circle' | 'rounded';

export interface HistoryEventItem {
  id: string;
  dateText: string; // free text e.g. "٦٣٢ م", "٥٧٠ ق.م", "١٤٤٥ هـ"
  sortKey?: number | null; // auto-parsed numeric year (negative for ق.م)
  title: string; // up to ~8 words (supports *word*)
  description?: string; // optional up to ~20 words (supports *word*)
  importance: HistoryEventImportance;
  imageShape?: HistoryImageShape;
  imageCrop?: CropState;
}

export interface HistoryEraItem {
  id: string;
  name: string;
  start: number;
  end: number;
  color: string;
}

export interface HistoryTimingConfig {
  eventInterval: number; // 1.5 - 5.0s (default 2.6)
  endHold: number; // 1.0 - 6.0s (default 2.5)
  introDuration?: number; // fixed 0.8s
  exitDuration?: number; // fixed 0.6s
}

export type StyleId =
  | QuoteStyleId
  | PhraseStyleId
  | ChatStyleId
  | PointsStyleId
  | BranchStyleId
  | ImageStyleId
  | VideoStyleId
  | GalleryStyleId
  | StatsStyleId
  | LowerThirdStyleId
  | QuizStyleId
  | HistoryStyleId;

export type VideoEndBehavior = 'freeze' | 'loop';
export type VideoPipShape = 'circle' | 'rounded-rect';

export interface VideoLayoutBox {
  x: number; // percentage 0..100 of frame width
  y: number; // percentage 0..100 of frame height
  w: number; // percentage 0..100 of frame width
  h: number; // percentage 0..100 of frame height
}

export interface VideoSourceMetadata {
  duration: number;
  codedWidth: number;
  codedHeight: number;
  displayWidth: number;
  displayHeight: number;
  rotation: 0 | 90 | 180 | 270;
  hasAudio: boolean;
  fileSizeBytes: number;
  fileName: string;
  isVfr?: boolean;
  codec?: string;
}

export type ImageFitMode = 'cover' | 'contain';

export type SpotlightShape = 'circle' | 'rectangle' | 'arrow';

export interface SpotlightRegion {
  x: number; // 0..1 normalized left
  y: number; // 0..1 normalized top
  w: number; // 0..1 normalized width
  h: number; // 0..1 normalized height
}

export type PointsMarkerType =
  | 'western'
  | 'arabic-indic'
  | 'bullets'
  | 'checks'
  | 'none';

export type TimelinePathShape =
  | 'straight'
  | 'wave'
  | 'zigzag'
  | 'circle'
  | 'stepped';

export type TimelineOrientation = 'auto' | 'horizontal' | 'vertical';

export type TimelineVerticalSide = 'auto' | 'alternating' | 'left' | 'right';

export type PointsRankingTheme = 'obsidian' | 'ivory';

export interface PointsItem {
  id: string;
  text: string;
  nodeOffsetX?: number; // per-point node X offset in base canvas px
  nodeOffsetY?: number; // per-point node Y offset in base canvas px
  textOffsetX?: number; // per-point text X offset in base canvas px
  textOffsetY?: number; // per-point text Y offset in base canvas px
  itemScale?: number; // per-point scale multiplier (0.7..1.4, default 1.0)
}

export interface PointsTimingConfig {
  revealInterval: number; // 0.4 - 3.0s (default 1.2s, or 2.5s for pts_ranking)
  autoInterval: boolean; // ~0.2s per word, min 0.8s
  endHold: number; // 1.0 - 6.0s (default 2.0s)
  flyerRevealDuration?: number; // 0.2 - 2.0s (default 0.65s) for pts_flyer sentence wipe speed
}

export type AspectRatioFormat = '16:9' | '9:16';

export type PhrasePosition =
  | 'center'
  | 'top'
  | 'bottom'
  | 'right'
  | 'left'
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'bottom-left'
  | 'fullscreen';

export type BackgroundMode = 'style' | 'green' | 'black';

export type AnnotationType =
  | 'auto'
  | 'underline'
  | 'circle'
  | 'highlight'
  | 'arrow'
  | 'bracket';

export type PixelDensity = 1 | 2 | 3 | 4;

export type SoundEventType =
  | 'enter'
  | 'exit'
  | 'line'
  | 'word'
  | 'keystroke'
  | 'lineEnd'
  | 'keyword'
  | 'item'
  | 'node'
  | 'count'
  | 'countEnd'
  | 'reveal'
  | 'hop'
  | 'camera'
  | 'draw'
  | 'stamp'
  | 'power'
  | 'correct'
  | 'wrong'
  | 'tick';

export type SoundCategoryId =
  | 'text'
  | 'numbers'
  | 'transitions'
  | 'keywords'
  | 'motion'
  | 'outcomes';

export interface SoundEvent {
  t: number; // seconds from start of scene
  type: SoundEventType;
  index: number;
  level: number; // hierarchy depth or normalized 0..1 progress hint
  x: number; // normalized horizontal position 0..1 for subtle stereo panning
  intensity: number; // 0..1
  duration?: number; // optional span for continuous/modulated sounds (draw, hum, riser)
  speed?: number; // optional normalized stroke/motion speed for modulated primitives
  variantHint?: string; // creature id, 'on'/'off', tree theme, etc.
  label?: string; // Arabic display label for preview timeline marker tooltip
}

export type SoundPrimitiveId =
  | 'tick'
  | 'click'
  | 'keyThunk'
  | 'swish'
  | 'whoosh'
  | 'pop'
  | 'bubble'
  | 'glassTap'
  | 'chime'
  | 'bell'
  | 'pluck'
  | 'sparkle'
  | 'riser'
  | 'impact'
  | 'boom'
  | 'stamp'
  | 'paperRustle'
  | 'paperSlap'
  | 'penScribble'
  | 'brushSwish'
  | 'inkDrop'
  | 'zap'
  | 'flicker'
  | 'hum'
  | 'crtOn'
  | 'crtOff'
  | 'beep'
  | 'digitalBlip'
  | 'shutter'
  | 'filmTick'
  | 'flutter'
  | 'heartbeat'
  | 'odometerClick'
  | 'success'
  | 'wrong'
  | 'swell'
  | 'shimmer';

export interface SoundPrimitiveLayer {
  primitive: SoundPrimitiveId;
  delay?: number; // relative seconds offset inside event
  pitch?: number; // pitch multiplier (default 1.0)
  gain?: number; // gain multiplier (default 1.0)
  decay?: number; // decay multiplier (default 1.0)
  reverb?: number; // wet reverb send 0..1
  pentatonicStep?: boolean; // map event.index onto soft pentatonic ratios
  pitchRamp?: number; // pitch multiplier + pitchRamp * event.level
  duration?: number; // override duration in seconds
}

export type StyleSfxEventSpec = SoundPrimitiveLayer | SoundPrimitiveLayer[];

export interface StyleSfxProfile {
  id: string;
  mode: StudioMode;
  events: Partial<Record<SoundEventType, StyleSfxEventSpec>>;
  creatureHops?: Partial<Record<FlyerCreatureId, StyleSfxEventSpec>>;
  powerOff?: StyleSfxEventSpec;
  steadyHumGain?: number;
}

export type SoundIntensity = 'light' | 'medium' | 'full';
export type SoundVariant = 'soft' | 'default' | 'mechanical';

export interface SoundCategoryFlags {
  text: boolean;
  numbers: boolean;
  transitions: boolean;
  keywords: boolean;
  motion: boolean;
  outcomes: boolean;
}

export interface SoundSettings {
  enabled: boolean; // default false
  volume: number; // 0.05 to 1.0 (default 0.6)
  intensity: SoundIntensity; // 'light' | 'medium' | 'full' (default 'medium')
  offset: number; // -0.3 to +0.3s (default 0)
  categories: SoundCategoryFlags; // all default true
  variant: SoundVariant; // 'soft' | 'default' | 'mechanical' (default 'default')
  duckMusic: boolean; // default true (-4 dB music ducking under SFX)
  showTimelineMarkers: boolean; // preview-only color-coded timeline dots
}

export interface SceneEventTimes {
  enterStart: number;
  clipStart?: number;
  clipEnd?: number;
  keywordTimes: number[];
  annotationTimes?: number[];
  itemTimes?: number[];
  rowTimes?: number[];
  countEnd?: number[];
  textTimes?: number[];
  tagTime?: number;
  questionTimes?: number[];
  optionTimes?: number[][];
  tickTimes?: number[][];
  countdownFinal3Flags?: boolean[][];
  suspenseTimes?: number[];
  revealTimes?: number[];
  eventTimes?: number[];
  cameraMoveTimes?: number[];
  rootTime?: number;
  branchTimes?: number[];
  subTimes?: number[][];
  sendTimes?: number[];
  receiveTimes?: number[];
  keystrokeTimes?: number[];
  enterKeyTimes?: number[];
  lineEndTimes?: number[];
  isMechanicalTypewriter?: boolean;
}

export type ChatRole = 'user' | 'ai';

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
}

export interface ChatTimingConfig {
  userTypingSpeed: number; // 8-30 chars/s, default 18
  aiReplySpeed: number; // 4-20 words/s, default 9
  thinkingDelay: number; // 0-10 s, default 0.9
  messageGap: number; // 0.2-3 s, default 0.4
  endHold: number; // 1-6 s, default 2
}

export type ChatTheme = 'dark' | 'light';
export type ChatAiReplyStyle = 'plain' | 'bubble';

export type QuotationMarkStyle = 'guillemets' | 'double' | 'none';

export type TextDirection = 'auto' | 'rtl' | 'ltr';
export type ResolvedTextDirection = 'rtl' | 'ltr';

export type GeometricShape = 'circle' | 'rounded-square' | 'arch';
export type MinimalTheme = 'dark' | 'light';
export type CalligraphyTheme = 'night' | 'paper';
export type CalmStyleTheme = 'dark' | 'light';
export type TimelineStyleTheme =
  | 'dark'
  | 'purple'
  | 'light'
  | 'emerald'
  | 'amber'
  | 'ocean';

export type ArabicFontFamily =
  | 'Amiri'
  | 'Aref Ruqaa'
  | 'Aref Ruqaa Ink'
  | 'Noto Naskh Arabic'
  | 'Noto Kufi Arabic'
  | 'Cairo'
  | 'Readex Pro'
  | 'IBM Plex Sans Arabic'
  | 'Reem Kufi'
  | 'El Messiri'
  | 'Tajawal'
  | 'Lalezar'
  | 'Rakkas'
  | 'Changa'
  | 'Almarai'
  | 'Almarai Bold'
  | 'Almarai ExtraBold'
  | 'Katibeh'
  | 'KOMission Black'
  | 'Zain Rounded instance mob'
  | '29LT Azahar Display AL TN Trial Bold'
  | 'Lifta Swash Fixed Regular'
  | 'Palestine Regular';

export type EnglishFontFamily =
  | 'Playfair Display'
  | 'Cormorant Garamond'
  | 'Lora'
  | 'Special Elite'
  | 'Plus Jakarta Sans'
  | 'Outfit'
  | 'Manrope'
  | 'Share Tech Mono'
  | 'VT323'
  | 'JetBrains Mono'
  | 'Oswald'
  | 'Cinzel'
  | 'Bebas Neue';

export type StudioFontFamily = ArabicFontFamily | EnglishFontFamily;

export type ExportResolution = '1080p' | '1440p' | '4K';
export type ExportFps = 30 | 60;
export type ExportQuality = 'normal' | 'high' | 'max';

export interface CropState {
  zoom: number; // 1.0 to 3.0
  offsetX: number; // -1.0 to 1.0 (normalized pan offset)
  offsetY: number; // -1.0 to 1.0 (normalized pan offset)
}

export interface QuoteContent {
  quoteText: string;
  authorName: string;
  subtitle: string;
  photoSource: HTMLImageElement | HTMLCanvasElement | null;
  photoId: string; // Unique key for caching processed images
  crop: CropState;
  quotationMarks: QuotationMarkStyle;
  chatMessages?: ChatMessage[];
  userLabel?: string;
  aiLabel?: string;
  pointsTitle?: string;
  pointsItems?: PointsItem[];
  pointsTiming?: PointsTimingConfig;
  branchData?: BranchTreeData;
  branchTiming?: BranchTimingConfig;
  imageSource?: HTMLImageElement | HTMLCanvasElement | null;
  imageId?: string;
  imageCrop?: CropState;
  imageCaption?: string;
  imageSourceLine?: string;
  videoPosterSource?: HTMLImageElement | HTMLCanvasElement | null;
  videoGetFrame?: (sourceTime: number) => HTMLImageElement | HTMLCanvasElement | null;
  videoId?: string;
  videoMeta?: VideoSourceMetadata | null;
  videoCrop?: CropState;
  videoCaption?: string;
  videoSourceLine?: string;
  galleryItems?: GalleryItemConfig[];
  galleryMedia?: Record<string, GalleryRuntimeMediaEntry>;
  statsTitle?: string;
  statsSource?: string;
  statsRows?: StatsRowItem[];
  statsFormat?: StatsNumberFormatConfig;
  statsTiming?: StatsTimingConfig;
  ltType?: LowerThirdType;
  ltMainText?: string;
  ltSecondaryText?: string;
  ltTagText?: string;
  ltChapterNumber?: string;
  ltAvatarEnabled?: boolean;
  ltAvatarShape?: LowerThirdAvatarShape;
  ltAvatarSource?: HTMLImageElement | HTMLCanvasElement | null;
  ltAvatarId?: string;
  ltAvatarCrop?: CropState;
  quizQuestions?: QuizQuestionItem[];
  quizMedia?: Record<string, { source: HTMLImageElement | HTMLCanvasElement | null; id?: string; crop?: CropState }>;
  historyTitle?: string;
  historyEvents?: HistoryEventItem[];
  historyEras?: HistoryEraItem[];
  historyMedia?: Record<string, { source: HTMLImageElement | HTMLCanvasElement | null; id?: string; crop?: CropState }>;
}

export interface TimelineConfig {
  enterDuration: number; // 0.5 - 8.0s
  holdDuration: number; // 2.0 - 15.0s
  exitDuration: number; // 0.5 - 2.0s
  autoHold: boolean;
}

export interface StyleLightPalette {
  textPrimary: string;
  textSecondary: string;
  accent: string;
  keyword: string;
  surfaceBg?: string;
  border?: string;
}

export interface StyleCustomization {
  mode?: StudioMode; // 'quote' | 'phrase' | 'chat' | 'points' | 'image' | 'video'
  styleId: StyleId;
  phraseStyleId?: PhraseStyleId;
  chatStyleId?: ChatStyleId;
  pointsStyleId?: PointsStyleId;
  branchStyleId?: BranchStyleId;
  imageStyleId?: ImageStyleId;
  videoStyleId?: VideoStyleId;
  statsStyleId?: StatsStyleId;
  statsTitle?: string;
  statsSource?: string;
  statsRows?: StatsRowItem[];
  statsFormat?: StatsNumberFormatConfig;
  statsTiming?: StatsTimingConfig;
  statsPalette?: StatsPaletteId;
  statsCounterLayout?: StatsCounterLayoutMode;
  statsRingsConcentric?: boolean;
  statsBarsSortDesc?: boolean;
  statsLineFlipAxis?: boolean;
  ltStyleId?: LowerThirdStyleId;
  ltType?: LowerThirdType;
  ltMainText?: string;
  ltSecondaryText?: string;
  ltTagText?: string;
  ltChapterNumber?: string;
  ltAnchor?: LowerThirdAnchor;
  ltBox?: VideoLayoutBox;
  ltAllowOutOfMargin?: boolean;
  ltAspectLock?: boolean;
  ltMirror?: boolean;
  ltSecondaryColor?: string;
  ltAvatarEnabled?: boolean;
  ltAvatarShape?: LowerThirdAvatarShape;
  ltAvatarCrop?: CropState;
  ltTiming?: LowerThirdTimingConfig;
  quizStyleId?: QuizStyleId;
  quizQuestions?: QuizQuestionItem[];
  quizTiming?: QuizTimingConfig;
  quizMarkerType?: QuizMarkerType;
  quizShowProgress?: boolean;
  quizCorrectColor?: string;
  quizWrongColor?: string;
  historyStyleId?: HistoryStyleId;
  historyTitle?: string;
  historyEvents?: HistoryEventItem[];
  historyEras?: HistoryEraItem[];
  historyTiming?: HistoryTimingConfig;
  historySpacing?: HistorySpacingMode;
  historyDirection?: HistoryDirectionMode;
  historyCamera?: HistoryCameraMode;
  historyCameraZoom?: number; // 1.1 - 1.8 (default 1.4)
  historyDigits?: StatsDigitMode;
  galleryEnabled?: boolean;
  galleryStyleId?: GalleryStyleId;
  galleryAppearance?: GalleryAppearanceMode;
  galleryInterval?: number; // 0.3 - 2.0s (default 0.7)
  galleryHighlightCurrent?: boolean; // default true
  galleryFloatIntensity?: number; // 0.0 - 1.5 (default 1.0)
  galleryEndHold?: number; // 1.0 - 8.0s (default 3.0)
  galleryItems?: GalleryItemConfig[];
  galleryCircleMotionMode?: GalleryCircleMotionMode; // 'continuous' (default) | 'step'
  galleryCircleDirection?: GalleryCircleDirection; // 'cw' (default) | 'ccw'
  galleryCircleSpeed?: number; // 4 - 40 deg/s (default 14)
  galleryCircleFocusPosition?: GalleryCircleFocusPosition; // 'top' (default) | 'right' | 'left' | 'bottom'
  galleryCircleShowTrack?: boolean; // default true
  galleryCircleRingThickness?: number; // 1 - 8 px (default 3)
  galleryCircleDoubleOrbit?: boolean; // default false (active only when items >= 5)
  galleryCircleHubTitle?: string; // optional fallback hub title when focused item has no caption
  format: AspectRatioFormat;
  position?: PhrasePosition;
  backgroundMode?: BackgroundMode;
  textDirection?: TextDirection; // 'auto' | 'rtl' | 'ltr' (default 'auto')
  accentColor: string;
  keywordColor?: string;
  annotationType?: AnnotationType;
  quoteFontOverride: StudioFontFamily | ''; // '' means use style default
  authorFontOverride: StudioFontFamily | '';
  fontSizeMultiplier: number; // 0.7 - 1.3
  minimalShape: GeometricShape; // used by Style 3 Modern Minimal
  minimalTheme?: MinimalTheme; // 'dark' | 'light' used by Style 3 Modern Minimal
  calligraphyTheme?: CalligraphyTheme; // 'night' | 'paper' used by Phrase Style 1 Calligraphy Ink
  timelineTheme?: TimelineStyleTheme; // 'dark' | 'purple' | 'light' | 'emerald' | 'amber' | 'ocean' for pts_timeline
  flyerTheme?: CalmStyleTheme; // 'dark' | 'light' (Calm White Gradient) for phrase_flyer & pts_flyer
  styleTheme?: CalmStyleTheme; // 'dark' | 'light' shared alias for timeline & flyer themes
  backgroundBlur?: number; // 0 to 16px background blur
  linkKeywordToAccent?: boolean; // optional: auto-derives chroma-safe keywordColor whenever accentColor changes
  harmonizeBackground?: boolean; // default false: preserves each style's original colors; turns true when user manually picks a color or toggles harmonization
  typingSpeed?: number; // 8 to 30 chars/sec (default 18) for typing styles
  pixelDensity?: PixelDensity; // 1 (smooth), 2 (soft), 3 (medium), 4 (coarse) for pixel_terminal & chat_terminal
  terminalBootLine?: boolean; // optional Latin boot line in pixel_terminal (default false)
  chatTheme?: ChatTheme; // 'dark' | 'light' for chat_modern
  chatAiReplyStyle?: ChatAiReplyStyle; // 'plain' | 'bubble' for chat_modern
  chatSwapSides?: boolean; // swap user/AI bubble sides in chat_modern
  chatUserLabel?: string; // default "أنا"
  chatAiLabel?: string; // default "الذكاء الاصطناعي"
  chatMessages?: ChatMessage[];
  chatTiming?: ChatTimingConfig;
  pointsMarkerType?: PointsMarkerType; // 'western' | 'arabic-indic' | 'bullets' | 'checks' | 'none'
  pointsHighlightCurrent?: boolean; // default true
  pointsStaticReveal?: boolean; // default false: in pts_timeline & pts_flyer, keep path/title static, hide creature/pulses, and fade in points calmly
  pointsRankingTheme?: PointsRankingTheme; // 'obsidian' (default dark editorial) | 'ivory' (warm paper editorial)
  pointsCamera?: PointsCameraMode; // 'off' (default) | 'follow' | 'auto'
  pointsCameraZoom?: number; // 1.1 to 1.6 (default 1.3)
  timelineShape?: TimelinePathShape; // 'straight' | 'wave' | 'zigzag' | 'circle' | 'stepped'
  timelineOrientation?: TimelineOrientation; // 'auto' | 'horizontal' | 'vertical'
  timelineVerticalSide?: TimelineVerticalSide; // 'auto' | 'alternating' | 'left' | 'right'
  timelineNodeScale?: number; // 0.6 to 1.6 (default 1.0)
  timelineStemScale?: number; // 0.5 to 1.8 (default 1.0)
  timelineSpread?: number; // 0.6 to 1.35 (default 1.0)
  timelineOffsetX?: number; // -0.3 to +0.3 normalized (default 0)
  timelineOffsetY?: number; // -0.3 to +0.3 normalized (default 0)
  pointsTitle?: string;
  pointsItems?: PointsItem[];
  pointsTiming?: PointsTimingConfig;
  branchData?: BranchTreeData;
  branchTiming?: BranchTimingConfig;
  branchLayout?: BranchLayoutMode; // 'auto' | 'radial' | 'horizontal' | 'vertical'
  branchCamera?: BranchCameraMode; // 'follow' (default) | 'auto' | 'off'
  branchCameraZoom?: number; // 1.1 to 1.8 (default 1.4)
  branchHighlightCurrent?: boolean; // default true
  branchTreeTheme?: BranchTreeTheme; // 'spring' | 'autumn' | 'night' | 'night-spring' for br_tree
  branchLeafPalette?: BranchTreeLeafPalette; // legacy alias for branchTreeTheme
  branchMetroPalette?: BranchMetroPalette; // 'neon' | 'pastel' | 'duotone' for br_metro
  branchMetroTrainPulse?: boolean; // default true: luminous express train pulses moving along br_metro rails
  imageFit?: ImageFitMode; // 'cover' | 'contain'
  imageScale?: number; // 0.6 to 1.2 (60-120% of the region, default 1.0)
  imagePushIn?: boolean; // slow push-in (1.0 -> 1.08)
  imageCaption?: string; // optional caption (supports *keyword*)
  imageSourceLine?: string; // optional small source line ("المصدر: ...")
  newspaperKeepColor?: boolean; // toggle to keep color in img_newspaper (default false = B&W halftone)
  cinematicGrade?: boolean; // optional teal-and-orange grade in img_cinematic & vid_cinematic
  spotlightRegion?: SpotlightRegion; // normalized { x, y, w, h } in [0, 1]
  spotlightShape?: SpotlightShape; // 'circle' | 'rectangle' | 'arrow'
  videoBox?: VideoLayoutBox; // single percentage layout box { x, y, w, h } (0..100)
  videoAllowOutOfMargin?: boolean; // default false -> clamped inside 6% safe area
  videoAspectLock?: boolean; // default true when dragging corner handles
  videoAdaptFrameToClip?: boolean; // default true ("تكييف الإطار حسب المقطع")
  videoFit?: ImageFitMode; // 'contain' (default) | 'cover'
  videoScale?: number; // 0.3 to 1.2 (30% - 120%)
  videoTrimIn?: number; // seconds
  videoTrimOut?: number; // seconds
  videoDurationSec?: number; // cached source duration in seconds for timeline computation
  videoSpeed?: number; // 0.5 to 2.0 (default 1.0)
  videoEndBehavior?: VideoEndBehavior; // 'freeze' (default) | 'loop'
  videoAudioEnabled?: boolean; // default true (muted when speed !== 1)
  videoAudioVolume?: number; // 0.0 to 1.0 (default 0.85)
  videoCustomDurationEnabled?: boolean; // default false
  videoCustomDuration?: number; // seconds (middle span override when customDurationEnabled)
  videoCaption?: string; // optional caption (supports *keyword*)
  videoSourceLine?: string; // optional small source line
  videoPipShape?: VideoPipShape; // 'circle' | 'rounded-rect'
  videoPipNameTag?: string; // optional name badge in vid_pip
  showFloatingObjects?: boolean; // toggle surrounding 3D floating objects (default true)
  flyerCreature?: FlyerCreatureId; // 'orb' | 'butterfly' | 'bat' | 'firefly' (default 'orb')
  flyerFlightSpeed?: number; // 0.25 to 1.4 (default 0.42; 0.60 for calm br_flyer / pts_flyer horizontal cards)
  flyerCustomColor?: boolean; // whether the user manually customized the flyer accent color
  flyerCricketEnabled?: boolean; // quiet ambient cricket sound in phrase_flyer & pts_flyer
  flyerCricketPreset?: FlyerCricketPresetId; // 'distant_soft' | 'damp_forest' | 'midnight_calm'
  flyerCricketVolume?: number; // 0.05 to 1.0 (default 0.35)
  ptsFlyerLayout?: PointsFlyerLayout; // 'vertical' (default) | 'horizontal-cards' for pts_flyer
  greenScreen: boolean; // replaces background with solid #00FF00 (synced with backgroundMode === 'green')
  splitScreenEnabled?: boolean; // splits canvas into style panel + flat #00FF00 chroma green area (except lowerthird)
  splitScreenSide?: SplitScreenSide; // 'right' | 'left' | 'top' | 'bottom' (defaults: 'right' in 16:9, 'bottom' in 9:16)
  splitScreenSizePct?: number; // 25..60 (default 40), stored as percentage
  seed: number; // deterministic seed for particles/grain
}

export interface ExportSettings {
  resolution: ExportResolution;
  fps: ExportFps;
  quality: ExportQuality;
  endPadding: boolean; // 0.4s padding at the end
  quickTest: boolean; // exports first 3 seconds only
  audioFile: File | null;
  audioVolume: number; // 0.0 to 1.0
}

export interface RenderSize {
  width: number; // actual target pixel width (e.g. 1920, 2560, 3840)
  height: number; // actual target pixel height (e.g. 1080, 1440, 2160)
  baseWidth: number; // 1920 for 16:9, 1080 for 9:16
  baseHeight: number; // 1080 for 16:9, 1920 for 1920
  scale: number; // width / baseWidth
}

export interface StyleMetadata {
  id: StyleId;
  mode?: StudioMode;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  defaultAccent: string;
  defaultKeywordColor?: string;
  defaultQuoteFont: ArabicFontFamily;
  defaultAuthorFont: ArabicFontFamily;
  defaultEnglishQuoteFont?: EnglishFontFamily;
  defaultEnglishAuthorFont?: EnglishFontFamily;
  supportedBackgrounds?: BackgroundMode[];
  recommendedBackground?: BackgroundMode;
  lightPalette?: StyleLightPalette;
  allowedFonts?: ArabicFontFamily[];
  allowedEnglishFonts?: EnglishFontFamily[];
  supportedMarkerTypes?: PointsMarkerType[];
  defaultMarkerType?: PointsMarkerType;
  supportedBranchLayouts?: BranchLayoutMode[];
  hideBranchLayoutSelector?: boolean;
  hideHistoryDirectionSelector?: boolean;
  defaultImageFit?: ImageFitMode;
  sfxProfile?: StyleSfxProfile;
}

export interface StudioPreset {
  id: string;
  name: string;
  createdAt: string;
  mode?: StudioMode;
  phraseText?: string;
  chatMessages?: ChatMessage[];
  chatUserLabel?: string;
  chatAiLabel?: string;
  chatTiming?: ChatTimingConfig;
  pointsTitle?: string;
  pointsItems?: PointsItem[];
  pointsTiming?: PointsTimingConfig;
  pointsMarkerType?: PointsMarkerType;
  pointsHighlightCurrent?: boolean;
  pointsStaticReveal?: boolean;
  pointsRankingTheme?: PointsRankingTheme;
  pointsCamera?: PointsCameraMode;
  pointsCameraZoom?: number;
  branchStyleId?: BranchStyleId;
  branchData?: BranchTreeData;
  branchTiming?: BranchTimingConfig;
  branchLayout?: BranchLayoutMode;
  branchCamera?: BranchCameraMode;
  branchCameraZoom?: number;
  branchHighlightCurrent?: boolean;
  branchTreeTheme?: BranchTreeTheme;
  branchLeafPalette?: BranchTreeLeafPalette;
  branchMetroPalette?: BranchMetroPalette;
  branchMetroTrainPulse?: boolean;
  timelineShape?: TimelinePathShape;
  timelineOrientation?: TimelineOrientation;
  timelineVerticalSide?: TimelineVerticalSide;
  timelineNodeScale?: number;
  timelineStemScale?: number;
  timelineSpread?: number;
  timelineOffsetX?: number;
  timelineOffsetY?: number;
  imageCaption?: string;
  imageSourceLine?: string;
  imageFit?: ImageFitMode;
  imageScale?: number;
  imagePushIn?: boolean;
  newspaperKeepColor?: boolean;
  cinematicGrade?: boolean;
  spotlightRegion?: SpotlightRegion;
  spotlightShape?: SpotlightShape;
  showFloatingObjects?: boolean;
  flyerCreature?: FlyerCreatureId;
  flyerFlightSpeed?: number;
  flyerCricketEnabled?: boolean;
  flyerCricketPreset?: FlyerCricketPresetId;
  flyerCricketVolume?: number;
  timelineTheme?: TimelineStyleTheme;
  flyerTheme?: CalmStyleTheme;
  ptsFlyerLayout?: PointsFlyerLayout;
  styleTheme?: CalmStyleTheme;
  videoStyleId?: VideoStyleId;
  videoBox?: VideoLayoutBox;
  videoAllowOutOfMargin?: boolean;
  videoAspectLock?: boolean;
  videoAdaptFrameToClip?: boolean;
  videoFit?: ImageFitMode;
  videoScale?: number;
  videoCrop?: CropState;
  videoTrimIn?: number;
  videoTrimOut?: number;
  videoSpeed?: number;
  videoEndBehavior?: VideoEndBehavior;
  videoAudioEnabled?: boolean;
  videoAudioVolume?: number;
  videoCustomDurationEnabled?: boolean;
  videoCustomDuration?: number;
  videoCaption?: string;
  videoSourceLine?: string;
  videoPipShape?: VideoPipShape;
  videoPipNameTag?: string;
  galleryEnabled?: boolean;
  galleryStyleId?: GalleryStyleId;
  galleryAppearance?: GalleryAppearanceMode;
  galleryInterval?: number;
  galleryHighlightCurrent?: boolean;
  galleryFloatIntensity?: number;
  galleryEndHold?: number;
  galleryItems?: GalleryItemConfig[];
  galleryCircleMotionMode?: GalleryCircleMotionMode;
  galleryCircleDirection?: GalleryCircleDirection;
  galleryCircleSpeed?: number;
  galleryCircleFocusPosition?: GalleryCircleFocusPosition;
  galleryCircleShowTrack?: boolean;
  galleryCircleRingThickness?: number;
  galleryCircleDoubleOrbit?: boolean;
  galleryCircleHubTitle?: string;
  statsStyleId?: StatsStyleId;
  statsTitle?: string;
  statsSource?: string;
  statsRows?: StatsRowItem[];
  statsFormat?: StatsNumberFormatConfig;
  statsTiming?: StatsTimingConfig;
  statsPalette?: StatsPaletteId;
  statsCounterLayout?: StatsCounterLayoutMode;
  statsRingsConcentric?: boolean;
  statsBarsSortDesc?: boolean;
  statsLineFlipAxis?: boolean;
  ltStyleId?: LowerThirdStyleId;
  ltType?: LowerThirdType;
  ltMainText?: string;
  ltSecondaryText?: string;
  ltTagText?: string;
  ltChapterNumber?: string;
  ltAnchor?: LowerThirdAnchor;
  ltBox?: VideoLayoutBox;
  ltAllowOutOfMargin?: boolean;
  ltAspectLock?: boolean;
  ltMirror?: boolean;
  ltSecondaryColor?: string;
  ltAvatarEnabled?: boolean;
  ltAvatarShape?: LowerThirdAvatarShape;
  ltAvatarCrop?: CropState;
  ltTiming?: LowerThirdTimingConfig;
  quizStyleId?: QuizStyleId;
  quizQuestions?: QuizQuestionItem[];
  quizTiming?: QuizTimingConfig;
  quizMarkerType?: QuizMarkerType;
  quizShowProgress?: boolean;
  quizCorrectColor?: string;
  quizWrongColor?: string;
  historyStyleId?: HistoryStyleId;
  historyTitle?: string;
  historyEvents?: HistoryEventItem[];
  historyEras?: HistoryEraItem[];
  historyTiming?: HistoryTimingConfig;
  historySpacing?: HistorySpacingMode;
  historyDirection?: HistoryDirectionMode;
  historyCamera?: HistoryCameraMode;
  historyCameraZoom?: number;
  historyDigits?: StatsDigitMode;
  splitScreenEnabled?: boolean;
  splitScreenSide?: SplitScreenSide;
  splitScreenSizePct?: number;
  timeline: TimelineConfig;
  customization: StyleCustomization;
  exportSettings: Omit<ExportSettings, 'audioFile'>;
  quotationMarks: QuotationMarkStyle;
  soundSettings?: SoundSettings;
}

export type PureStyleRenderer = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
) => void;

