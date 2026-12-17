import {
  FlyerCreatureId,
  SoundCategoryFlags,
  SoundCategoryId,
  SoundEvent,
  SoundEventType,
  SoundIntensity,
  SoundSettings,
  SoundVariant,
  StudioMode,
  StyleCustomization,
  StyleId,
  StyleSfxEventSpec,
  StyleSfxProfile,
} from '../types';
import { clamp } from './math';

export const DEFAULT_SOUND_CATEGORIES: SoundCategoryFlags = {
  text: true,
  numbers: true,
  transitions: true,
  keywords: true,
  motion: true,
  outcomes: true,
};

export const DEFAULT_SOUND_SETTINGS: SoundSettings = {
  enabled: false,
  volume: 0.6,
  intensity: 'medium',
  offset: 0,
  categories: { ...DEFAULT_SOUND_CATEGORIES },
  variant: 'default',
  duckMusic: true,
  showTimelineMarkers: true,
};

export interface SoundCategoryMeta {
  id: SoundCategoryId;
  labelAr: string;
  dotColor: string;
  dotBgClass: string;
  badgeBgClass: string;
  badgeTextClass: string;
}

export const SOUND_CATEGORY_META: Record<SoundCategoryId, SoundCategoryMeta> = {
  text: {
    id: 'text',
    labelAr: 'النصوص والكلمات',
    dotColor: '#38BDF8', // Sky blue
    dotBgClass: 'bg-sky-400',
    badgeBgClass: 'bg-sky-500/20',
    badgeTextClass: 'text-sky-300',
  },
  numbers: {
    id: 'numbers',
    labelAr: 'الأرقام والعدّ',
    dotColor: '#34D399', // Emerald
    dotBgClass: 'bg-emerald-400',
    badgeBgClass: 'bg-emerald-500/20',
    badgeTextClass: 'text-emerald-300',
  },
  transitions: {
    id: 'transitions',
    labelAr: 'الدخول والخروج',
    dotColor: '#F472B6', // Pink
    dotBgClass: 'bg-pink-400',
    badgeBgClass: 'bg-pink-500/20',
    badgeTextClass: 'text-pink-300',
  },
  keywords: {
    id: 'keywords',
    labelAr: 'الكلمة المفتاحية',
    dotColor: '#FBBF24', // Amber
    dotBgClass: 'bg-amber-400',
    badgeBgClass: 'bg-amber-500/20',
    badgeTextClass: 'text-amber-300',
  },
  motion: {
    id: 'motion',
    labelAr: 'حركة الكائن والكاميرا',
    dotColor: '#A78BFA', // Violet
    dotBgClass: 'bg-violet-400',
    badgeBgClass: 'bg-violet-500/20',
    badgeTextClass: 'text-violet-300',
  },
  outcomes: {
    id: 'outcomes',
    labelAr: 'النتيجة والتأكيد',
    dotColor: '#22C55E', // Green
    dotBgClass: 'bg-green-500',
    badgeBgClass: 'bg-green-500/20',
    badgeTextClass: 'text-green-300',
  },
};

export const SOUND_CATEGORY_LIST: readonly SoundCategoryMeta[] = [
  SOUND_CATEGORY_META.text,
  SOUND_CATEGORY_META.numbers,
  SOUND_CATEGORY_META.transitions,
  SOUND_CATEGORY_META.keywords,
  SOUND_CATEGORY_META.motion,
  SOUND_CATEGORY_META.outcomes,
] as const;

export function getSoundEventCategory(type: SoundEventType): SoundCategoryId {
  switch (type) {
    case 'line':
    case 'word':
    case 'keystroke':
    case 'lineEnd':
      return 'text';
    case 'count':
    case 'countEnd':
    case 'tick':
      return 'numbers';
    case 'enter':
    case 'exit':
    case 'power':
    case 'stamp':
      return 'transitions';
    case 'keyword':
      return 'keywords';
    case 'hop':
    case 'camera':
    case 'draw':
    case 'item':
    case 'node':
      return 'motion';
    case 'reveal':
    case 'correct':
    case 'wrong':
      return 'outcomes';
  }
}

const EVENT_TYPE_LABEL_AR: Record<SoundEventType, string> = {
  enter: 'دخول المشهد',
  exit: 'خروج المشهد',
  line: 'ظهور سطر',
  word: 'ظهور كلمة',
  keystroke: 'نقرة كتابة',
  lineEnd: 'نهاية سطر',
  keyword: 'كلمة مفتاحية',
  item: 'ظهور عنصر',
  node: 'ظهور عقدة',
  count: 'تغيّر رقم العدّاد',
  countEnd: 'استقرار الرقم',
  reveal: 'كشف النتيجة',
  hop: 'قفزة الكائن',
  camera: 'حركة الكاميرا',
  draw: 'رسم المسار',
  stamp: 'ختم / تثبيت',
  power: 'تشغيل / إطفاء',
  correct: 'إجابة صحيحة',
  wrong: 'خيار غير صحيح',
  tick: 'تكة المؤقت',
};

export function getSoundEventLabelAr(ev: SoundEvent): string {
  if (ev.label) return ev.label;
  return EVENT_TYPE_LABEL_AR[ev.type] || ev.type;
}

/**
 * Migrates any modern SoundSettings or legacy sfxSettings preset/JSON safely
 * into clean SoundSettings defaults without ever throwing or preserving removed fields.
 */
export function sanitizeSoundSettings(raw?: unknown, legacyRaw?: unknown): SoundSettings {
  const src =
    raw && typeof raw === 'object'
      ? (raw as Record<string, unknown>)
      : legacyRaw && typeof legacyRaw === 'object'
        ? (legacyRaw as Record<string, unknown>)
        : null;

  if (!src) {
    return {
      ...DEFAULT_SOUND_SETTINGS,
      categories: { ...DEFAULT_SOUND_CATEGORIES },
    };
  }

  const enabled = typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_SOUND_SETTINGS.enabled;
  const volume =
    typeof src.volume === 'number' && Number.isFinite(src.volume)
      ? clamp(src.volume, 0.05, 1.0)
      : DEFAULT_SOUND_SETTINGS.volume;
  const offset =
    typeof src.offset === 'number' && Number.isFinite(src.offset)
      ? clamp(src.offset, -0.3, 0.3)
      : DEFAULT_SOUND_SETTINGS.offset;

  const intensity: SoundIntensity =
    src.intensity === 'light' || src.intensity === 'medium' || src.intensity === 'full'
      ? src.intensity
      : DEFAULT_SOUND_SETTINGS.intensity;

  const variant: SoundVariant =
    src.variant === 'soft' || src.variant === 'default' || src.variant === 'mechanical'
      ? src.variant
      : DEFAULT_SOUND_SETTINGS.variant;

  const rawCats =
    src.categories && typeof src.categories === 'object'
      ? (src.categories as Record<string, unknown>)
      : null;

  const categories: SoundCategoryFlags = {
    text: rawCats && typeof rawCats.text === 'boolean' ? rawCats.text : true,
    numbers: rawCats && typeof rawCats.numbers === 'boolean' ? rawCats.numbers : true,
    transitions: rawCats && typeof rawCats.transitions === 'boolean' ? rawCats.transitions : true,
    keywords:
      rawCats && typeof rawCats.keywords === 'boolean'
        ? rawCats.keywords
        : typeof src.keywordHit === 'boolean'
          ? src.keywordHit
          : true,
    motion: rawCats && typeof rawCats.motion === 'boolean' ? rawCats.motion : true,
    outcomes: rawCats && typeof rawCats.outcomes === 'boolean' ? rawCats.outcomes : true,
  };

  return {
    enabled,
    volume,
    intensity,
    offset,
    categories,
    variant,
    duckMusic: typeof src.duckMusic === 'boolean' ? src.duckMusic : DEFAULT_SOUND_SETTINGS.duckMusic,
    showTimelineMarkers:
      typeof src.showTimelineMarkers === 'boolean'
        ? src.showTimelineMarkers
        : DEFAULT_SOUND_SETTINGS.showTimelineMarkers,
  };
}

const CREATURE_HOP_SPECS: Record<FlyerCreatureId, StyleSfxEventSpec> = {
  orb: [
    { primitive: 'shimmer', pitch: 1.05, gain: 0.42, decay: 0.9, reverb: 0.35 },
    { primitive: 'hum', pitch: 1.15, gain: 0.14, duration: 0.28 },
  ],
  butterfly: { primitive: 'flutter', pitch: 1.0, gain: 0.34, decay: 0.95 },
  bat: { primitive: 'whoosh', pitch: 0.72, gain: 0.38, decay: 0.78 },
  firefly: [
    { primitive: 'sparkle', pitch: 1.25, gain: 0.32, pentatonicStep: true },
    { primitive: 'shimmer', pitch: 1.4, gain: 0.18, decay: 0.7 },
  ],
  hummingbird: [
    { primitive: 'flutter', pitch: 1.42, gain: 0.32, decay: 0.65 },
    { primitive: 'sparkle', delay: 0.02, pitch: 1.38, gain: 0.22, pentatonicStep: true },
  ],
  dragonfly: [
    { primitive: 'shimmer', pitch: 1.34, gain: 0.34, decay: 0.75, reverb: 0.32 },
    { primitive: 'glassTap', delay: 0.018, pitch: 1.3, gain: 0.2, pentatonicStep: true },
  ],
  owl: [
    { primitive: 'brushSwish', pitch: 0.76, gain: 0.34, decay: 0.92, reverb: 0.3 },
    { primitive: 'hum', delay: 0.025, pitch: 0.68, gain: 0.16, duration: 0.32 },
  ],
  phoenix: [
    { primitive: 'whoosh', pitch: 1.12, gain: 0.34, decay: 0.84, reverb: 0.35 },
    { primitive: 'chime', delay: 0.02, pitch: 1.18, gain: 0.26, pentatonicStep: true, reverb: 0.38 },
  ],
};

export const STYLE_SFX_PROFILES: Record<string, StyleSfxProfile> = {
  // ======================= QUOTE (6) =======================
  'midnight-blue': {
    id: 'midnight-blue',
    mode: 'quote',
    events: {
      enter: { primitive: 'swell', pitch: 0.95, gain: 0.55, reverb: 0.4 },
      line: { primitive: 'glassTap', pitch: 0.92, gain: 0.24, pentatonicStep: true, reverb: 0.2 },
      word: { primitive: 'tick', pitch: 1.15, gain: 0.22, pentatonicStep: true, reverb: 0.18 },
      keyword: [
        { primitive: 'chime', pitch: 1.0, gain: 0.65, reverb: 0.45 },
        { primitive: 'sparkle', delay: 0.03, pitch: 1.1, gain: 0.26, reverb: 0.35 },
      ],
      exit: { primitive: 'swell', pitch: 0.75, gain: 0.3, decay: 0.85, reverb: 0.35 },
    },
  },
  manuscript: {
    id: 'manuscript',
    mode: 'quote',
    events: {
      enter: { primitive: 'paperRustle', pitch: 0.96, gain: 0.52 },
      line: { primitive: 'brushSwish', pitch: 1.0, gain: 0.44, decay: 0.9 },
      word: { primitive: 'penScribble', pitch: 1.05, gain: 0.18, duration: 0.08 },
      item: { primitive: 'penScribble', pitch: 0.95, gain: 0.32, duration: 0.22 }, // author quill scratch
      keyword: [
        { primitive: 'penScribble', pitch: 1.08, gain: 0.42, duration: 0.18 },
        { primitive: 'inkDrop', delay: 0.05, pitch: 1.0, gain: 0.38 },
      ],
      exit: { primitive: 'paperRustle', pitch: 0.88, gain: 0.28, decay: 0.8 },
    },
  },
  'modern-minimal': {
    id: 'modern-minimal',
    mode: 'quote',
    events: {
      enter: { primitive: 'pop', pitch: 0.95, gain: 0.52 },
      item: { primitive: 'pop', pitch: 1.05, gain: 0.44 }, // geometric shape
      line: { primitive: 'swish', pitch: 1.12, gain: 0.38, decay: 0.68 },
      word: { primitive: 'tick', pitch: 1.18, gain: 0.18 },
      keyword: [
        { primitive: 'tick', pitch: 1.25, gain: 0.48 },
        { primitive: 'glassTap', delay: 0.02, pitch: 1.15, gain: 0.32 },
      ],
      exit: { primitive: 'swish', pitch: 0.85, gain: 0.28, decay: 0.65 },
    },
  },
  glassmorphism: {
    id: 'glassmorphism',
    mode: 'quote',
    events: {
      enter: { primitive: 'whoosh', pitch: 1.05, gain: 0.45, decay: 0.85, reverb: 0.25 },
      line: { primitive: 'glassTap', pitch: 1.0, gain: 0.42, pentatonicStep: true, reverb: 0.3 },
      word: { primitive: 'glassTap', pitch: 1.28, gain: 0.18, pentatonicStep: true },
      item: { primitive: 'bubble', pitch: 0.95, gain: 0.48 }, // portrait bubble
      keyword: [
        { primitive: 'chime', pitch: 1.12, gain: 0.52, reverb: 0.4 },
        { primitive: 'glassTap', delay: 0.01, pitch: 1.3, gain: 0.28 },
      ],
      exit: { primitive: 'whoosh', pitch: 0.88, gain: 0.28, decay: 0.75 },
    },
  },
  documentary: {
    id: 'documentary',
    mode: 'quote',
    events: {
      enter: { primitive: 'swish', pitch: 0.9, gain: 0.48, decay: 0.8 },
      word: { primitive: 'click', pitch: 0.95, gain: 0.22 },
      line: { primitive: 'click', pitch: 0.88, gain: 0.26 },
      item: { primitive: 'swish', pitch: 1.04, gain: 0.45, decay: 0.72 }, // lower-third swipe
      keyword: [
        { primitive: 'impact', pitch: 0.92, gain: 0.42, decay: 0.7 },
        { primitive: 'click', pitch: 1.1, gain: 0.28 },
      ],
      exit: { primitive: 'swish', pitch: 0.78, gain: 0.28, decay: 0.7 },
    },
  },
  cinematic: {
    id: 'cinematic',
    mode: 'quote',
    events: {
      enter: [
        { primitive: 'boom', pitch: 0.85, gain: 0.6, decay: 1.15, reverb: 0.4 },
        { primitive: 'swell', delay: 0.05, pitch: 0.9, gain: 0.35, reverb: 0.45 },
      ],
      camera: { primitive: 'riser', pitch: 1.0, gain: 0.42, duration: 0.65, reverb: 0.35 },
      line: { primitive: 'impact', pitch: 0.78, gain: 0.46, decay: 0.9, reverb: 0.3 },
      word: { primitive: 'impact', pitch: 0.86, gain: 0.2, decay: 0.55 },
      keyword: [
        { primitive: 'boom', pitch: 0.78, gain: 0.72, decay: 1.25, reverb: 0.5 },
        { primitive: 'shimmer', delay: 0.04, pitch: 1.0, gain: 0.3, reverb: 0.45 },
      ],
      exit: { primitive: 'swell', pitch: 0.65, gain: 0.38, decay: 1.35, reverb: 0.5 },
    },
  },

  // ======================= PHRASE (6 + aliases) =======================
  'calligraphy-ink': {
    id: 'calligraphy-ink',
    mode: 'phrase',
    events: {
      enter: { primitive: 'paperRustle', pitch: 0.95, gain: 0.4 },
      line: { primitive: 'brushSwish', pitch: 1.0, gain: 0.52, reverb: 0.22 },
      word: { primitive: 'brushSwish', pitch: 1.18, gain: 0.22, decay: 0.55 },
      draw: { primitive: 'penScribble', pitch: 0.88, gain: 0.36, duration: 0.25 },
      keyword: [
        { primitive: 'inkDrop', pitch: 1.0, gain: 0.56, reverb: 0.3 },
        { primitive: 'inkDrop', delay: 0.045, pitch: 1.26, gain: 0.32, reverb: 0.25 },
      ],
      exit: { primitive: 'brushSwish', pitch: 0.82, gain: 0.28, decay: 0.75 },
    },
  },
  'torn-paper': {
    id: 'torn-paper',
    mode: 'phrase',
    events: {
      enter: { primitive: 'paperRustle', pitch: 1.0, gain: 0.48 },
      line: { primitive: 'paperSlap', pitch: 1.0, gain: 0.56 },
      item: { primitive: 'tick', pitch: 0.9, gain: 0.36 }, // tape stick
      keyword: [
        { primitive: 'penScribble', pitch: 1.15, gain: 0.46, duration: 0.16 },
        { primitive: 'paperSlap', delay: 0.02, pitch: 1.1, gain: 0.26 },
      ],
      exit: { primitive: 'paperRustle', pitch: 0.9, gain: 0.32 },
    },
  },
  annotate: {
    id: 'annotate',
    mode: 'phrase',
    events: {
      enter: { primitive: 'paperRustle', pitch: 0.95, gain: 0.35 },
      line: { primitive: 'tick', pitch: 1.05, gain: 0.3 },
      draw: { primitive: 'penScribble', pitch: 1.05, gain: 0.4, duration: 0.22 },
      keyword: { primitive: 'glassTap', pitch: 1.18, gain: 0.46 },
      reveal: { primitive: 'glassTap', pitch: 1.25, gain: 0.44 },
      exit: { primitive: 'swish', pitch: 0.88, gain: 0.28, decay: 0.7 },
    },
  },
  pixel_terminal: {
    id: 'pixel_terminal',
    mode: 'phrase',
    events: {
      enter: { primitive: 'crtOn', pitch: 1.0, gain: 0.54 },
      power: { primitive: 'crtOn', pitch: 1.0, gain: 0.52 },
      keystroke: { primitive: 'digitalBlip', pitch: 1.15, gain: 0.28 },
      lineEnd: { primitive: 'beep', pitch: 1.0, gain: 0.34, decay: 0.75 },
      line: { primitive: 'beep', pitch: 1.25, gain: 0.22, decay: 0.6 },
      keyword: { primitive: 'digitalBlip', pitch: 1.45, gain: 0.48 },
      exit: { primitive: 'crtOff', pitch: 1.0, gain: 0.5 },
    },
    powerOff: { primitive: 'crtOff', pitch: 1.0, gain: 0.52 },
  },
  old_typewriter: {
    id: 'old_typewriter',
    mode: 'phrase',
    events: {
      enter: { primitive: 'paperSlap', pitch: 0.94, gain: 0.48 },
      keystroke: { primitive: 'keyThunk', pitch: 1.0, gain: 0.44 },
      lineEnd: [
        { primitive: 'bell', pitch: 1.05, gain: 0.5, reverb: 0.25 },
        { primitive: 'swish', delay: 0.04, pitch: 0.82, gain: 0.35, decay: 0.8 },
      ],
      keyword: { primitive: 'keyThunk', pitch: 0.85, gain: 0.55 },
      exit: { primitive: 'paperRustle', pitch: 0.95, gain: 0.36 },
    },
  },
  phrase_flyer: {
    id: 'phrase_flyer',
    mode: 'phrase',
    events: {
      enter: { primitive: 'shimmer', pitch: 1.0, gain: 0.28, reverb: 0.35 },
      hop: CREATURE_HOP_SPECS.orb,
      item: { primitive: 'chime', pitch: 1.04, gain: 0.42, pentatonicStep: true, reverb: 0.32 },
      keyword: { primitive: 'chime', pitch: 1.12, gain: 0.55, pentatonicStep: true, reverb: 0.4 },
      exit: { primitive: 'swell', pitch: 0.82, gain: 0.25, decay: 0.9, reverb: 0.3 },
    },
    creatureHops: CREATURE_HOP_SPECS,
  },
  'punch-words': {
    id: 'punch-words',
    mode: 'phrase',
    events: {
      enter: { primitive: 'impact', pitch: 0.9, gain: 0.52 },
      word: [
        { primitive: 'impact', pitch: 0.95, gain: 0.44, decay: 0.6, pentatonicStep: true },
        { primitive: 'click', pitch: 1.15, gain: 0.3 },
      ],
      keyword: [
        { primitive: 'boom', pitch: 0.88, gain: 0.68, reverb: 0.3 },
        { primitive: 'impact', pitch: 1.05, gain: 0.5 },
      ],
      exit: { primitive: 'whoosh', pitch: 0.85, gain: 0.35 },
    },
  },
  'cinematic-title': {
    id: 'cinematic-title',
    mode: 'phrase',
    events: {
      enter: { primitive: 'swell', pitch: 0.9, gain: 0.55, reverb: 0.45 },
      line: { primitive: 'swell', pitch: 1.05, gain: 0.45, reverb: 0.4 },
      camera: { primitive: 'shimmer', pitch: 1.1, gain: 0.42, reverb: 0.45 },
      keyword: { primitive: 'boom', pitch: 0.82, gain: 0.68, reverb: 0.5 },
      exit: { primitive: 'swell', pitch: 0.72, gain: 0.34, reverb: 0.4 },
    },
  },
  neon: {
    id: 'neon',
    mode: 'phrase',
    steadyHumGain: 0.08,
    events: {
      enter: { primitive: 'flicker', pitch: 1.0, gain: 0.45 },
      power: { primitive: 'zap', pitch: 1.0, gain: 0.48 },
      line: { primitive: 'zap', pitch: 1.15, gain: 0.3 },
      keyword: { primitive: 'zap', pitch: 1.32, gain: 0.5 },
      exit: { primitive: 'zap', pitch: 0.78, gain: 0.42 },
    },
    powerOff: { primitive: 'zap', pitch: 0.75, gain: 0.42 },
  },

  // ======================= CHAT (2) =======================
  chat_modern: {
    id: 'chat_modern',
    mode: 'chat',
    events: {
      enter: { primitive: 'pop', pitch: 1.05, gain: 0.38 },
      keystroke: { primitive: 'click', pitch: 1.2, gain: 0.2 },
      lineEnd: [
        { primitive: 'whoosh', pitch: 1.15, gain: 0.36, decay: 0.65 },
        { primitive: 'pop', delay: 0.03, pitch: 1.18, gain: 0.48 },
      ],
      item: [
        { primitive: 'whoosh', pitch: 1.15, gain: 0.34, decay: 0.65 },
        { primitive: 'pop', delay: 0.03, pitch: 1.12, gain: 0.48 },
      ],
      tick: { primitive: 'bubble', pitch: 1.25, gain: 0.2 }, // thinking dots
      line: { primitive: 'pop', pitch: 0.82, gain: 0.48 }, // AI receive pop (lower)
      word: { primitive: 'tick', pitch: 1.25, gain: 0.16 }, // reply subtle word tick
      keyword: { primitive: 'chime', pitch: 1.08, gain: 0.42, reverb: 0.25 },
      exit: { primitive: 'swish', pitch: 0.85, gain: 0.25, decay: 0.7 },
    },
  },
  chat_terminal: {
    id: 'chat_terminal',
    mode: 'chat',
    events: {
      enter: { primitive: 'crtOn', pitch: 1.02, gain: 0.44 },
      keystroke: { primitive: 'click', pitch: 1.05, gain: 0.28 },
      lineEnd: { primitive: 'keyThunk', pitch: 0.88, gain: 0.48 },
      item: { primitive: 'keyThunk', pitch: 0.9, gain: 0.46 },
      tick: { primitive: 'tick', pitch: 1.35, gain: 0.15 }, // spinner
      line: { primitive: 'digitalBlip', pitch: 1.12, gain: 0.34 },
      word: { primitive: 'digitalBlip', pitch: 1.32, gain: 0.2 },
      keyword: { primitive: 'beep', pitch: 1.2, gain: 0.42 },
      exit: { primitive: 'crtOff', pitch: 1.0, gain: 0.44 },
    },
  },

  // ======================= POINTS =======================
  pts_timeline: {
    id: 'pts_timeline',
    mode: 'points',
    events: {
      enter: { primitive: 'swish', pitch: 0.95, gain: 0.42 },
      draw: { primitive: 'swish', pitch: 1.05, gain: 0.38, decay: 0.85 },
      node: { primitive: 'chime', pitch: 0.92, gain: 0.46, pitchRamp: 0.28, reverb: 0.3 },
      item: { primitive: 'digitalBlip', pitch: 0.95, gain: 0.42, pitchRamp: 0.25 },
      line: { primitive: 'swish', pitch: 1.05, gain: 0.26, decay: 0.65 },
      keyword: { primitive: 'sparkle', pitch: 1.12, gain: 0.44, reverb: 0.32 },
      camera: { primitive: 'whoosh', pitch: 0.92, gain: 0.26, decay: 0.8 },
      exit: { primitive: 'whoosh', pitch: 0.82, gain: 0.28, decay: 0.75 },
    },
  },
  pts_ranking: {
    id: 'pts_ranking',
    mode: 'points',
    events: {
      enter: { primitive: 'boom', pitch: 0.92, gain: 0.46, decay: 0.85 },
      item: [
        { primitive: 'impact', pitch: 0.95, gain: 0.56, pitchRamp: 0.14 },
        { primitive: 'click', pitch: 1.1, gain: 0.25 },
      ],
      countEnd: { primitive: 'stamp', pitch: 1.0, gain: 0.48 },
      keyword: { primitive: 'chime', pitch: 1.08, gain: 0.48, reverb: 0.3 },
      camera: { primitive: 'whoosh', pitch: 1.0, gain: 0.28 },
      exit: { primitive: 'whoosh', pitch: 1.18, gain: 0.42, decay: 0.65 },
    },
  },
  pts_flyer: {
    id: 'pts_flyer',
    mode: 'points',
    events: {
      enter: { primitive: 'shimmer', pitch: 1.0, gain: 0.28, reverb: 0.35 },
      hop: CREATURE_HOP_SPECS.orb,
      item: { primitive: 'chime', pitch: 1.0, gain: 0.45, pentatonicStep: true, reverb: 0.35 },
      keyword: { primitive: 'chime', pitch: 1.14, gain: 0.54, pentatonicStep: true, reverb: 0.4 },
      camera: { primitive: 'whoosh', pitch: 0.9, gain: 0.22 },
      exit: { primitive: 'swell', pitch: 0.8, gain: 0.25, reverb: 0.3 },
    },
    creatureHops: CREATURE_HOP_SPECS,
  },
  pts_cinematic: {
    id: 'pts_cinematic',
    mode: 'points',
    events: {
      enter: [
        { primitive: 'swell', pitch: 0.78, gain: 0.42, reverb: 0.38 },
        { primitive: 'riser', delay: 0.05, pitch: 0.95, gain: 0.3 },
      ],
      item: [
        { primitive: 'impact', pitch: 0.88, gain: 0.44, decay: 0.85 },
        { primitive: 'shimmer', delay: 0.025, pitch: 1.08, gain: 0.26, reverb: 0.32 },
      ],
      keyword: [
        { primitive: 'boom', pitch: 0.92, gain: 0.4 },
        { primitive: 'chime', delay: 0.02, pitch: 1.12, gain: 0.42, reverb: 0.36 },
      ],
      camera: { primitive: 'whoosh', pitch: 0.86, gain: 0.24, decay: 0.85 },
      exit: { primitive: 'swell', pitch: 0.72, gain: 0.3, reverb: 0.36 },
    },
  },
  pts_crystal: {
    id: 'pts_crystal',
    mode: 'points',
    events: {
      enter: { primitive: 'chime', pitch: 1.04, gain: 0.4, reverb: 0.38 },
      item: [
        { primitive: 'glassTap', pitch: 1.16, gain: 0.42, pentatonicStep: true, reverb: 0.34 },
        { primitive: 'sparkle', delay: 0.02, pitch: 1.24, gain: 0.32, reverb: 0.36 },
      ],
      keyword: { primitive: 'chime', pitch: 1.28, gain: 0.48, reverb: 0.42 },
      camera: { primitive: 'shimmer', pitch: 1.05, gain: 0.22, decay: 0.7 },
      exit: { primitive: 'shimmer', pitch: 0.9, gain: 0.28, reverb: 0.38 },
    },
  },
  pts_orbit: {
    id: 'pts_orbit',
    mode: 'points',
    events: {
      enter: { primitive: 'shimmer', pitch: 0.96, gain: 0.36, reverb: 0.38 },
      draw: { primitive: 'swish', pitch: 1.04, gain: 0.28, decay: 0.75 },
      node: [
        { primitive: 'bell', pitch: 0.96, gain: 0.38, pentatonicStep: true, reverb: 0.36 },
        { primitive: 'chime', delay: 0.015, pitch: 1.18, gain: 0.3, reverb: 0.36 },
      ],
      item: { primitive: 'chime', pitch: 1.02, gain: 0.42, pentatonicStep: true, reverb: 0.34 },
      keyword: { primitive: 'sparkle', pitch: 1.18, gain: 0.48, reverb: 0.4 },
      camera: { primitive: 'whoosh', pitch: 0.9, gain: 0.22 },
      exit: { primitive: 'swell', pitch: 0.82, gain: 0.28, reverb: 0.35 },
    },
  },
  pts_steps: {
    id: 'pts_steps',
    mode: 'points',
    events: {
      enter: { primitive: 'swish', pitch: 0.96, gain: 0.4 },
      draw: { primitive: 'shimmer', pitch: 1.02, gain: 0.26, decay: 0.7, reverb: 0.28 },
      node: [
        { primitive: 'pluck', pitch: 0.9, gain: 0.44, pentatonicStep: true },
        { primitive: 'glassTap', delay: 0.02, pitch: 1.14, gain: 0.34, pitchRamp: 0.22 },
      ],
      item: { primitive: 'pluck', pitch: 0.94, gain: 0.44, pentatonicStep: true },
      keyword: { primitive: 'sparkle', pitch: 1.16, gain: 0.46, reverb: 0.34 },
      camera: { primitive: 'whoosh', pitch: 0.94, gain: 0.24 },
      exit: { primitive: 'whoosh', pitch: 0.84, gain: 0.26 },
    },
  },
  pts_cards: {
    id: 'pts_cards',
    mode: 'points',
    events: {
      enter: { primitive: 'paperSlap', pitch: 0.95, gain: 0.48 },
      item: [
        { primitive: 'paperSlap', pitch: 1.0, gain: 0.5 },
        { primitive: 'pluck', delay: 0.03, pitch: 1.15, gain: 0.34 },
      ],
      keyword: { primitive: 'chime', pitch: 1.1, gain: 0.45 },
      exit: { primitive: 'whoosh', pitch: 0.9, gain: 0.3 },
    },
  },
  pts_checklist: {
    id: 'pts_checklist',
    mode: 'points',
    events: {
      enter: { primitive: 'paperRustle', pitch: 1.0, gain: 0.42 },
      line: { primitive: 'penScribble', pitch: 1.0, gain: 0.35, duration: 0.16 },
      item: { primitive: 'penScribble', pitch: 1.05, gain: 0.36, duration: 0.15 },
      correct: { primitive: 'tick', pitch: 1.32, gain: 0.44 },
      keyword: { primitive: 'glassTap', pitch: 1.18, gain: 0.42 },
      exit: { primitive: 'paperRustle', pitch: 0.9, gain: 0.28 },
    },
  },
  pts_terminal: {
    id: 'pts_terminal',
    mode: 'points',
    events: {
      enter: { primitive: 'crtOn', pitch: 1.0, gain: 0.45 },
      keystroke: { primitive: 'click', pitch: 1.1, gain: 0.26 },
      item: { primitive: 'digitalBlip', pitch: 1.1, gain: 0.38 },
      keyword: { primitive: 'beep', pitch: 1.25, gain: 0.42 },
      exit: { primitive: 'crtOff', pitch: 1.0, gain: 0.45 },
    },
  },

  // ======================= BRANCHING (4) =======================
  br_flyer: {
    id: 'br_flyer',
    mode: 'branch',
    events: {
      enter: { primitive: 'shimmer', pitch: 1.0, gain: 0.26, reverb: 0.35 },
      hop: CREATURE_HOP_SPECS.orb,
      node: { primitive: 'chime', pitch: 0.95, gain: 0.46, pentatonicStep: true, reverb: 0.35 },
      keyword: { primitive: 'sparkle', pitch: 1.15, gain: 0.46, reverb: 0.35 },
      camera: { primitive: 'whoosh', pitch: 0.88, gain: 0.22 },
      exit: { primitive: 'swell', pitch: 0.82, gain: 0.25 },
    },
    creatureHops: CREATURE_HOP_SPECS,
  },
  br_metro: {
    id: 'br_metro',
    mode: 'branch',
    events: {
      enter: { primitive: 'bell', pitch: 0.96, gain: 0.45, reverb: 0.3 },
      draw: { primitive: 'swish', pitch: 0.94, gain: 0.36, decay: 0.85 },
      node: [
        { primitive: 'digitalBlip', pitch: 1.0, gain: 0.38, pitchRamp: 0.18 },
        { primitive: 'glassTap', delay: 0.02, pitch: 1.15, gain: 0.32 },
      ],
      camera: { primitive: 'whoosh', pitch: 0.9, gain: 0.28 },
      keyword: { primitive: 'bell', pitch: 1.15, gain: 0.46, reverb: 0.35 },
      exit: { primitive: 'swish', pitch: 0.84, gain: 0.28 },
    },
  },
  br_neural: {
    id: 'br_neural',
    mode: 'branch',
    events: {
      enter: { primitive: 'shimmer', pitch: 0.95, gain: 0.36, reverb: 0.4 },
      draw: { primitive: 'shimmer', pitch: 1.15, gain: 0.22, decay: 0.7 },
      node: [
        { primitive: 'digitalBlip', pitch: 1.05, gain: 0.36, pentatonicStep: true },
        { primitive: 'sparkle', delay: 0.015, pitch: 1.2, gain: 0.26, reverb: 0.35 },
      ],
      camera: { primitive: 'whoosh', pitch: 1.02, gain: 0.24 },
      keyword: { primitive: 'sparkle', pitch: 1.25, gain: 0.5, reverb: 0.4 },
      exit: { primitive: 'swell', pitch: 0.78, gain: 0.28 },
    },
  },
  br_tree: {
    id: 'br_tree',
    mode: 'branch',
    events: {
      enter: { primitive: 'swish', pitch: 0.9, gain: 0.38, decay: 0.9 },
      draw: { primitive: 'swish', pitch: 1.02, gain: 0.34, decay: 0.85 },
      node: { primitive: 'pluck', pitch: 1.0, gain: 0.44, pentatonicStep: true, reverb: 0.28 },
      keyword: { primitive: 'chime', pitch: 1.15, gain: 0.46, reverb: 0.35 },
      camera: { primitive: 'whoosh', pitch: 0.86, gain: 0.24 },
      exit: { primitive: 'paperRustle', pitch: 0.95, gain: 0.26 },
    },
  },

  // ======================= IMAGE (6) =======================
  img_polaroid: {
    id: 'img_polaroid',
    mode: 'image',
    events: {
      enter: [
        { primitive: 'shutter', pitch: 1.0, gain: 0.55 },
        { primitive: 'paperSlap', delay: 0.14, pitch: 0.96, gain: 0.44 },
      ],
      line: { primitive: 'tick', pitch: 1.12, gain: 0.26 },
      keyword: { primitive: 'chime', pitch: 1.12, gain: 0.45, reverb: 0.28 },
      exit: { primitive: 'paperRustle', pitch: 0.9, gain: 0.32 },
    },
  },
  img_browser: {
    id: 'img_browser',
    mode: 'image',
    events: {
      enter: [
        { primitive: 'click', pitch: 1.12, gain: 0.46 },
        { primitive: 'swish', delay: 0.04, pitch: 1.08, gain: 0.38 },
      ],
      line: { primitive: 'tick', pitch: 1.2, gain: 0.24 },
      keyword: { primitive: 'glassTap', pitch: 1.2, gain: 0.45 },
      exit: { primitive: 'whoosh', pitch: 0.9, gain: 0.32, decay: 0.7 },
    },
  },
  img_newspaper: {
    id: 'img_newspaper',
    mode: 'image',
    events: {
      enter: [
        { primitive: 'paperRustle', pitch: 0.96, gain: 0.52 },
        { primitive: 'stamp', delay: 0.12, pitch: 0.95, gain: 0.5 },
      ],
      line: { primitive: 'tick', pitch: 0.96, gain: 0.26 },
      keyword: { primitive: 'stamp', pitch: 1.08, gain: 0.46 },
      exit: { primitive: 'paperRustle', pitch: 0.88, gain: 0.32 },
    },
  },
  img_cinematic: {
    id: 'img_cinematic',
    mode: 'image',
    events: {
      enter: [
        { primitive: 'swell', pitch: 0.92, gain: 0.52, reverb: 0.42 },
        { primitive: 'riser', delay: 0.05, pitch: 0.96, gain: 0.35, duration: 0.45 },
      ],
      camera: { primitive: 'whoosh', pitch: 0.85, gain: 0.32 },
      line: { primitive: 'impact', pitch: 0.84, gain: 0.36, decay: 0.85 },
      keyword: { primitive: 'boom', pitch: 0.86, gain: 0.58, reverb: 0.4 },
      exit: { primitive: 'swell', pitch: 0.74, gain: 0.32, reverb: 0.4 },
    },
  },
  img_floating: {
    id: 'img_floating',
    mode: 'image',
    events: {
      enter: [
        { primitive: 'whoosh', pitch: 1.02, gain: 0.44, reverb: 0.3 },
        { primitive: 'shimmer', delay: 0.05, pitch: 1.06, gain: 0.28, reverb: 0.35 },
      ],
      line: { primitive: 'glassTap', pitch: 1.1, gain: 0.28 },
      keyword: { primitive: 'sparkle', pitch: 1.15, gain: 0.45, reverb: 0.35 },
      exit: { primitive: 'whoosh', pitch: 0.86, gain: 0.28 },
    },
  },
  img_spotlight: {
    id: 'img_spotlight',
    mode: 'image',
    events: {
      enter: { primitive: 'flicker', pitch: 1.05, gain: 0.46 },
      power: { primitive: 'zap', pitch: 1.1, gain: 0.44 },
      reveal: { primitive: 'impact', pitch: 0.9, gain: 0.5, reverb: 0.32 },
      line: { primitive: 'tick', pitch: 1.05, gain: 0.26 },
      keyword: { primitive: 'impact', pitch: 0.96, gain: 0.52, reverb: 0.3 },
      exit: { primitive: 'zap', pitch: 0.78, gain: 0.34 },
    },
  },

  // ======================= VIDEO (6) =======================
  vid_crt: {
    id: 'vid_crt',
    mode: 'video',
    steadyHumGain: 0.05,
    events: {
      enter: { primitive: 'crtOn', pitch: 1.0, gain: 0.52 },
      power: { primitive: 'crtOn', pitch: 1.0, gain: 0.48 },
      line: { primitive: 'digitalBlip', pitch: 1.1, gain: 0.24 },
      word: { primitive: 'tick', pitch: 1.15, gain: 0.16 },
      keyword: { primitive: 'zap', pitch: 1.25, gain: 0.42 },
      exit: { primitive: 'crtOff', pitch: 1.0, gain: 0.5 },
    },
    powerOff: { primitive: 'crtOff', pitch: 1.0, gain: 0.5 },
  },
  vid_phone: {
    id: 'vid_phone',
    mode: 'video',
    events: {
      enter: [
        { primitive: 'pop', pitch: 1.08, gain: 0.48 },
        { primitive: 'swish', delay: 0.03, pitch: 1.1, gain: 0.32 },
      ],
      line: { primitive: 'click', pitch: 1.1, gain: 0.24 },
      word: { primitive: 'tick', pitch: 1.2, gain: 0.16 },
      keyword: { primitive: 'pop', pitch: 1.24, gain: 0.44 },
      exit: { primitive: 'swish', pitch: 0.88, gain: 0.3 },
    },
  },
  vid_cinematic: {
    id: 'vid_cinematic',
    mode: 'video',
    events: {
      enter: [
        { primitive: 'swell', pitch: 0.9, gain: 0.5, reverb: 0.4 },
        { primitive: 'riser', delay: 0.04, pitch: 0.95, gain: 0.32, duration: 0.4 },
      ],
      line: { primitive: 'impact', pitch: 0.85, gain: 0.34 },
      word: { primitive: 'tick', pitch: 0.95, gain: 0.16 },
      keyword: { primitive: 'boom', pitch: 0.84, gain: 0.54, reverb: 0.38 },
      exit: { primitive: 'swell', pitch: 0.72, gain: 0.32, reverb: 0.38 },
    },
  },
  vid_floating: {
    id: 'vid_floating',
    mode: 'video',
    events: {
      enter: [
        { primitive: 'whoosh', pitch: 1.0, gain: 0.44, reverb: 0.28 },
        { primitive: 'shimmer', delay: 0.05, pitch: 1.05, gain: 0.26, reverb: 0.32 },
      ],
      line: { primitive: 'glassTap', pitch: 1.08, gain: 0.24 },
      word: { primitive: 'tick', pitch: 1.15, gain: 0.15 },
      keyword: { primitive: 'sparkle', pitch: 1.12, gain: 0.42 },
      exit: { primitive: 'whoosh', pitch: 0.85, gain: 0.28 },
    },
  },
  vid_pip: {
    id: 'vid_pip',
    mode: 'video',
    events: {
      enter: [
        { primitive: 'pop', pitch: 1.0, gain: 0.45 },
        { primitive: 'swish', delay: 0.02, pitch: 1.12, gain: 0.32 },
      ],
      line: { primitive: 'click', pitch: 1.05, gain: 0.24 },
      word: { primitive: 'tick', pitch: 1.18, gain: 0.15 },
      keyword: { primitive: 'glassTap', pitch: 1.15, gain: 0.4 },
      exit: { primitive: 'pop', pitch: 0.85, gain: 0.3 },
    },
  },
  vid_camcorder: {
    id: 'vid_camcorder',
    mode: 'video',
    events: {
      enter: [
        { primitive: 'beep', pitch: 1.08, gain: 0.44 },
        { primitive: 'shutter', delay: 0.05, pitch: 1.0, gain: 0.38 },
      ],
      tick: { primitive: 'filmTick', pitch: 1.0, gain: 0.18 },
      line: { primitive: 'click', pitch: 1.0, gain: 0.24 },
      word: { primitive: 'tick', pitch: 1.1, gain: 0.15 },
      keyword: { primitive: 'beep', pitch: 1.25, gain: 0.4 },
      exit: { primitive: 'beep', pitch: 0.82, gain: 0.38 },
    },
  },

  // ======================= GALLERY (6) =======================
  gal_float: {
    id: 'gal_float',
    mode: 'image',
    events: {
      enter: { primitive: 'whoosh', pitch: 1.0, gain: 0.42, reverb: 0.25 },
      item: [
        { primitive: 'whoosh', pitch: 1.05, gain: 0.32, decay: 0.72 },
        { primitive: 'bubble', delay: 0.02, pitch: 1.02, gain: 0.38, pentatonicStep: true },
      ],
      keyword: { primitive: 'chime', pitch: 1.12, gain: 0.44, reverb: 0.3 },
      exit: { primitive: 'whoosh', pitch: 0.84, gain: 0.28 },
    },
  },
  gal_orbit: {
    id: 'gal_orbit',
    mode: 'image',
    events: {
      enter: { primitive: 'swish', pitch: 0.96, gain: 0.44, reverb: 0.28 },
      item: { primitive: 'glassTap', pitch: 1.0, gain: 0.44, pentatonicStep: true, reverb: 0.28 },
      camera: { primitive: 'swish', pitch: 1.08, gain: 0.3, decay: 0.8 },
      keyword: { primitive: 'sparkle', pitch: 1.15, gain: 0.45, reverb: 0.32 },
      exit: { primitive: 'whoosh', pitch: 0.86, gain: 0.28 },
    },
  },
  gal_polaroid: {
    id: 'gal_polaroid',
    mode: 'image',
    events: {
      enter: { primitive: 'paperRustle', pitch: 1.0, gain: 0.42 },
      item: [
        { primitive: 'shutter', pitch: 1.0, gain: 0.42 },
        { primitive: 'paperSlap', delay: 0.07, pitch: 0.98, gain: 0.36 },
      ],
      keyword: { primitive: 'chime', pitch: 1.1, gain: 0.42 },
      exit: { primitive: 'paperRustle', pitch: 0.9, gain: 0.28 },
    },
  },
  gal_wall: {
    id: 'gal_wall',
    mode: 'image',
    events: {
      enter: { primitive: 'impact', pitch: 0.9, gain: 0.44 },
      item: [
        { primitive: 'pop', pitch: 0.98, gain: 0.46, pitchRamp: 0.14 },
        { primitive: 'impact', delay: 0.015, pitch: 0.95, gain: 0.24, decay: 0.6 },
      ],
      keyword: { primitive: 'chime', pitch: 1.08, gain: 0.46, reverb: 0.25 },
      exit: { primitive: 'swish', pitch: 0.86, gain: 0.3 },
    },
  },
  gal_bubbles: {
    id: 'gal_bubbles',
    mode: 'image',
    events: {
      enter: { primitive: 'bubble', pitch: 0.92, gain: 0.44 },
      item: [
        { primitive: 'bubble', pitch: 1.0, gain: 0.46, pentatonicStep: true },
        { primitive: 'pop', delay: 0.02, pitch: 1.18, gain: 0.28 },
      ],
      keyword: { primitive: 'sparkle', pitch: 1.18, gain: 0.44, reverb: 0.3 },
      exit: { primitive: 'bubble', pitch: 0.8, gain: 0.26 },
    },
  },
  gal_circle: {
    id: 'gal_circle',
    mode: 'image',
    events: {
      enter: { primitive: 'chime', pitch: 0.95, gain: 0.42, reverb: 0.35 },
      item: [
        { primitive: 'chime', pitch: 0.98, gain: 0.38, pentatonicStep: true, reverb: 0.32 },
        { primitive: 'glassTap', delay: 0.01, pitch: 1.18, gain: 0.3 },
      ],
      camera: { primitive: 'swish', pitch: 1.02, gain: 0.24 },
      keyword: { primitive: 'sparkle', pitch: 1.2, gain: 0.48, reverb: 0.38 },
      exit: { primitive: 'swell', pitch: 0.84, gain: 0.26 },
    },
  },

  // ======================= STATS (6) =======================
  num_counter: {
    id: 'num_counter',
    mode: 'stats',
    events: {
      enter: { primitive: 'swish', pitch: 0.95, gain: 0.4 },
      item: { primitive: 'pop', pitch: 1.02, gain: 0.38 },
      count: { primitive: 'odometerClick', pitch: 0.92, gain: 0.3, pitchRamp: 0.42 },
      countEnd: [
        { primitive: 'chime', pitch: 1.08, gain: 0.54, reverb: 0.32 },
        { primitive: 'impact', pitch: 0.88, gain: 0.34, decay: 0.65 },
      ],
      keyword: { primitive: 'sparkle', pitch: 1.15, gain: 0.4 },
      exit: { primitive: 'swish', pitch: 0.82, gain: 0.28 },
    },
  },
  num_rings: {
    id: 'num_rings',
    mode: 'stats',
    events: {
      enter: { primitive: 'whoosh', pitch: 0.98, gain: 0.38 },
      item: { primitive: 'swish', pitch: 1.0, gain: 0.36, pitchRamp: 0.16 },
      draw: { primitive: 'swish', pitch: 1.05, gain: 0.3, decay: 0.9 },
      count: { primitive: 'tick', pitch: 0.96, gain: 0.22, pitchRamp: 0.38 },
      countEnd: { primitive: 'chime', pitch: 1.04, gain: 0.52, pitchRamp: 0.18, reverb: 0.35 },
      exit: { primitive: 'swish', pitch: 0.84, gain: 0.26 },
    },
  },
  num_bars: {
    id: 'num_bars',
    mode: 'stats',
    events: {
      enter: { primitive: 'swish', pitch: 0.95, gain: 0.38 },
      item: { primitive: 'whoosh', pitch: 0.94, gain: 0.4, pitchRamp: 0.24, decay: 0.72 },
      count: { primitive: 'odometerClick', pitch: 0.96, gain: 0.22, pitchRamp: 0.35 },
      countEnd: { primitive: 'glassTap', pitch: 1.08, gain: 0.48, pitchRamp: 0.15 },
      exit: { primitive: 'swish', pitch: 0.85, gain: 0.26 },
    },
  },
  num_line: {
    id: 'num_line',
    mode: 'stats',
    events: {
      enter: { primitive: 'swish', pitch: 0.95, gain: 0.36 },
      draw: { primitive: 'penScribble', pitch: 1.0, gain: 0.38, duration: 0.24 },
      count: { primitive: 'tick', pitch: 0.98, gain: 0.2, pitchRamp: 0.35 },
      countEnd: [
        { primitive: 'sparkle', pitch: 1.12, gain: 0.48, reverb: 0.32 },
        { primitive: 'glassTap', pitch: 1.2, gain: 0.34 },
      ],
      item: { primitive: 'glassTap', pitch: 1.05, gain: 0.34, pitchRamp: 0.18 },
      exit: { primitive: 'swish', pitch: 0.82, gain: 0.26 },
    },
  },
  num_donut: {
    id: 'num_donut',
    mode: 'stats',
    events: {
      enter: { primitive: 'swish', pitch: 0.98, gain: 0.4 },
      draw: { primitive: 'swish', pitch: 1.08, gain: 0.34, decay: 0.85 },
      item: { primitive: 'pop', pitch: 0.98, gain: 0.44, pitchRamp: 0.22 },
      count: { primitive: 'tick', pitch: 1.0, gain: 0.2, pitchRamp: 0.35 },
      countEnd: { primitive: 'bell', pitch: 1.18, gain: 0.48, reverb: 0.3 },
      exit: { primitive: 'swish', pitch: 0.84, gain: 0.26 },
    },
  },
  num_kpi: {
    id: 'num_kpi',
    mode: 'stats',
    events: {
      enter: { primitive: 'pop', pitch: 0.95, gain: 0.42 },
      item: { primitive: 'pop', pitch: 0.98, gain: 0.42, pitchRamp: 0.16 },
      count: { primitive: 'odometerClick', pitch: 0.95, gain: 0.24, pitchRamp: 0.38 },
      countEnd: { primitive: 'chime', pitch: 1.08, gain: 0.5, pitchRamp: 0.12, reverb: 0.3 },
      exit: { primitive: 'swish', pitch: 0.85, gain: 0.28 },
    },
  },

  // ======================= LOWER THIRDS (6) =======================
  lt_bar: {
    id: 'lt_bar',
    mode: 'lowerthird',
    events: {
      enter: { primitive: 'swish', pitch: 1.08, gain: 0.5, decay: 0.72 },
      line: { primitive: 'click', pitch: 1.05, gain: 0.28 },
      item: { primitive: 'glassTap', pitch: 1.15, gain: 0.42 },
      keyword: { primitive: 'chime', pitch: 1.12, gain: 0.42 },
      exit: { primitive: 'swish', pitch: 0.84, gain: 0.34, decay: 0.65 },
    },
  },
  lt_glass: {
    id: 'lt_glass',
    mode: 'lowerthird',
    events: {
      enter: { primitive: 'whoosh', pitch: 1.05, gain: 0.44, decay: 0.8, reverb: 0.25 },
      line: { primitive: 'glassTap', pitch: 1.05, gain: 0.36 },
      item: { primitive: 'glassTap', pitch: 1.24, gain: 0.42, reverb: 0.25 },
      keyword: { primitive: 'chime', pitch: 1.15, gain: 0.42 },
      exit: { primitive: 'whoosh', pitch: 0.86, gain: 0.28, decay: 0.7 },
    },
  },
  lt_blocks: {
    id: 'lt_blocks',
    mode: 'lowerthird',
    events: {
      enter: { primitive: 'click', pitch: 1.0, gain: 0.46 },
      line: { primitive: 'pop', pitch: 1.04, gain: 0.44, pitchRamp: 0.14 },
      item: { primitive: 'pop', pitch: 1.18, gain: 0.46 },
      keyword: { primitive: 'pop', pitch: 1.28, gain: 0.48 },
      exit: { primitive: 'pop', pitch: 0.82, gain: 0.3 },
    },
  },
  lt_minimal: {
    id: 'lt_minimal',
    mode: 'lowerthird',
    events: {
      enter: { primitive: 'tick', pitch: 1.15, gain: 0.42 },
      line: { primitive: 'swish', pitch: 1.22, gain: 0.34, decay: 0.55 },
      item: { primitive: 'tick', pitch: 1.28, gain: 0.36 },
      keyword: { primitive: 'glassTap', pitch: 1.2, gain: 0.38 },
      exit: { primitive: 'tick', pitch: 0.9, gain: 0.24 },
    },
  },
  lt_news: {
    id: 'lt_news',
    mode: 'lowerthird',
    events: {
      enter: [
        { primitive: 'digitalBlip', pitch: 1.12, gain: 0.42 },
        { primitive: 'swish', delay: 0.03, pitch: 1.15, gain: 0.42, decay: 0.68 },
      ],
      line: { primitive: 'beep', pitch: 1.1, gain: 0.32, decay: 0.65 },
      item: { primitive: 'digitalBlip', pitch: 1.28, gain: 0.42 },
      keyword: { primitive: 'beep', pitch: 1.25, gain: 0.46 },
      exit: { primitive: 'swish', pitch: 0.88, gain: 0.32 },
    },
  },
  lt_ink: {
    id: 'lt_ink',
    mode: 'lowerthird',
    events: {
      enter: { primitive: 'brushSwish', pitch: 1.02, gain: 0.48 },
      line: { primitive: 'brushSwish', pitch: 1.12, gain: 0.34, decay: 0.7 },
      item: { primitive: 'inkDrop', pitch: 1.08, gain: 0.4 },
      keyword: { primitive: 'inkDrop', pitch: 1.18, gain: 0.5, reverb: 0.25 },
      exit: { primitive: 'brushSwish', pitch: 0.84, gain: 0.3 },
    },
  },

  // ======================= QUIZ (5) =======================
  quiz_stage: {
    id: 'quiz_stage',
    mode: 'quiz',
    events: {
      enter: { primitive: 'swell', pitch: 1.0, gain: 0.46, reverb: 0.3 },
      line: { primitive: 'swish', pitch: 1.05, gain: 0.3 },
      item: { primitive: 'whoosh', pitch: 1.08, gain: 0.38, pitchRamp: 0.16, decay: 0.68 },
      tick: { primitive: 'tick', pitch: 0.96, gain: 0.42, pitchRamp: 0.36 },
      camera: { primitive: 'riser', pitch: 1.0, gain: 0.42, duration: 0.55 },
      reveal: [
        { primitive: 'success', pitch: 1.0, gain: 0.62, reverb: 0.35 },
        { primitive: 'chime', delay: 0.05, pitch: 1.15, gain: 0.44, reverb: 0.4 },
      ],
      correct: { primitive: 'success', pitch: 1.02, gain: 0.6, reverb: 0.35 },
      wrong: { primitive: 'wrong', pitch: 1.0, gain: 0.52 },
      keyword: { primitive: 'chime', pitch: 1.1, gain: 0.42 },
      exit: { primitive: 'swish', pitch: 0.85, gain: 0.28 },
    },
  },
  quiz_cards: {
    id: 'quiz_cards',
    mode: 'quiz',
    events: {
      enter: { primitive: 'paperSlap', pitch: 0.98, gain: 0.48 },
      item: { primitive: 'swish', pitch: 1.06, gain: 0.4, pitchRamp: 0.14 },
      tick: { primitive: 'tick', pitch: 1.0, gain: 0.38, pitchRamp: 0.32 },
      camera: { primitive: 'heartbeat', pitch: 1.0, gain: 0.48 },
      reveal: [
        { primitive: 'success', pitch: 1.04, gain: 0.6, reverb: 0.32 },
        { primitive: 'chime', delay: 0.04, pitch: 1.2, gain: 0.42, reverb: 0.38 },
      ],
      correct: { primitive: 'success', pitch: 1.04, gain: 0.58, reverb: 0.32 },
      wrong: { primitive: 'wrong', pitch: 0.98, gain: 0.5 },
      keyword: { primitive: 'glassTap', pitch: 1.15, gain: 0.4 },
      exit: { primitive: 'paperRustle', pitch: 0.92, gain: 0.28 },
    },
  },
  quiz_blocks: {
    id: 'quiz_blocks',
    mode: 'quiz',
    events: {
      enter: { primitive: 'pop', pitch: 0.98, gain: 0.48 },
      item: { primitive: 'pop', pitch: 1.0, gain: 0.44, pitchRamp: 0.18 },
      tick: { primitive: 'digitalBlip', pitch: 1.02, gain: 0.36, pitchRamp: 0.35 },
      camera: { primitive: 'riser', pitch: 1.08, gain: 0.38, duration: 0.5 },
      reveal: { primitive: 'success', pitch: 1.05, gain: 0.6, reverb: 0.32 },
      correct: { primitive: 'success', pitch: 1.05, gain: 0.58, reverb: 0.32 },
      wrong: { primitive: 'wrong', pitch: 1.0, gain: 0.52 },
      keyword: { primitive: 'pop', pitch: 1.22, gain: 0.4 },
      exit: { primitive: 'swish', pitch: 0.88, gain: 0.28 },
    },
  },
  quiz_paper: {
    id: 'quiz_paper',
    mode: 'quiz',
    events: {
      enter: { primitive: 'paperRustle', pitch: 0.98, gain: 0.5 },
      item: { primitive: 'penScribble', pitch: 1.05, gain: 0.34, duration: 0.14 },
      tick: { primitive: 'tick', pitch: 0.9, gain: 0.32, pitchRamp: 0.28 },
      camera: { primitive: 'paperRustle', pitch: 1.06, gain: 0.34 },
      reveal: [
        { primitive: 'stamp', pitch: 1.02, gain: 0.5 },
        { primitive: 'chime', delay: 0.04, pitch: 1.05, gain: 0.52, reverb: 0.32 },
      ],
      correct: { primitive: 'chime', pitch: 1.08, gain: 0.52, reverb: 0.32 },
      wrong: { primitive: 'wrong', pitch: 0.94, gain: 0.48 },
      keyword: { primitive: 'penScribble', pitch: 1.15, gain: 0.38, duration: 0.15 },
      exit: { primitive: 'paperRustle', pitch: 0.88, gain: 0.28 },
    },
  },
  quiz_cinema: {
    id: 'quiz_cinema',
    mode: 'quiz',
    events: {
      enter: [
        { primitive: 'boom', pitch: 0.86, gain: 0.52, reverb: 0.38 },
        { primitive: 'swell', delay: 0.04, pitch: 0.95, gain: 0.36, reverb: 0.4 },
      ],
      item: { primitive: 'swish', pitch: 0.86, gain: 0.42, pitchRamp: 0.14 },
      tick: { primitive: 'heartbeat', pitch: 0.95, gain: 0.38, pitchRamp: 0.25 },
      camera: { primitive: 'riser', pitch: 0.92, gain: 0.48, duration: 0.6, reverb: 0.35 },
      reveal: [
        { primitive: 'impact', pitch: 0.9, gain: 0.5, reverb: 0.35 },
        { primitive: 'success', delay: 0.03, pitch: 1.0, gain: 0.58, reverb: 0.4 },
      ],
      correct: { primitive: 'success', pitch: 1.0, gain: 0.58, reverb: 0.4 },
      wrong: { primitive: 'wrong', pitch: 0.88, gain: 0.55, reverb: 0.25 },
      keyword: { primitive: 'boom', pitch: 0.9, gain: 0.48 },
      exit: { primitive: 'swell', pitch: 0.72, gain: 0.34, reverb: 0.4 },
    },
  },

  // ======================= HISTORY (5) =======================
  hist_scroll: {
    id: 'hist_scroll',
    mode: 'history',
    events: {
      enter: { primitive: 'paperRustle', pitch: 0.94, gain: 0.52 },
      camera: { primitive: 'paperRustle', pitch: 1.04, gain: 0.32 },
      node: { primitive: 'stamp', pitch: 0.96, gain: 0.48 },
      item: { primitive: 'penScribble', pitch: 1.02, gain: 0.36, duration: 0.18 },
      countEnd: { primitive: 'stamp', pitch: 1.0, gain: 0.46 },
      keyword: { primitive: 'inkDrop', pitch: 1.05, gain: 0.44, reverb: 0.25 },
      exit: { primitive: 'paperRustle', pitch: 0.86, gain: 0.3 },
    },
  },
  hist_neon: {
    id: 'hist_neon',
    mode: 'history',
    steadyHumGain: 0.06,
    events: {
      enter: { primitive: 'flicker', pitch: 1.02, gain: 0.46 },
      power: { primitive: 'zap', pitch: 1.05, gain: 0.44 },
      camera: { primitive: 'whoosh', pitch: 0.98, gain: 0.34 },
      node: { primitive: 'digitalBlip', pitch: 0.98, gain: 0.44, pitchRamp: 0.22 },
      item: { primitive: 'zap', pitch: 1.18, gain: 0.32 },
      keyword: { primitive: 'sparkle', pitch: 1.2, gain: 0.48, reverb: 0.32 },
      exit: { primitive: 'zap', pitch: 0.78, gain: 0.36 },
    },
  },
  hist_path: {
    id: 'hist_path',
    mode: 'history',
    events: {
      enter: { primitive: 'swish', pitch: 0.95, gain: 0.42 },
      draw: { primitive: 'swish', pitch: 1.02, gain: 0.36, decay: 0.85 },
      camera: { primitive: 'whoosh', pitch: 0.92, gain: 0.32 },
      node: { primitive: 'glassTap', pitch: 0.95, gain: 0.48, pitchRamp: 0.28, reverb: 0.28 },
      item: { primitive: 'pop', pitch: 1.04, gain: 0.38, pitchRamp: 0.16 },
      keyword: { primitive: 'chime', pitch: 1.12, gain: 0.48, reverb: 0.32 },
      exit: { primitive: 'swish', pitch: 0.84, gain: 0.28 },
    },
  },
  hist_film: {
    id: 'hist_film',
    mode: 'history',
    events: {
      enter: { primitive: 'shutter', pitch: 0.96, gain: 0.48 },
      tick: { primitive: 'filmTick', pitch: 1.0, gain: 0.22 },
      camera: { primitive: 'whoosh', pitch: 0.9, gain: 0.32 },
      node: { primitive: 'shutter', pitch: 1.02, gain: 0.48 },
      item: { primitive: 'filmTick', pitch: 1.12, gain: 0.34 },
      keyword: { primitive: 'impact', pitch: 0.92, gain: 0.45, reverb: 0.25 },
      exit: { primitive: 'shutter', pitch: 0.85, gain: 0.36 },
    },
  },
  hist_years: {
    id: 'hist_years',
    mode: 'history',
    events: {
      enter: { primitive: 'boom', pitch: 0.88, gain: 0.46, decay: 0.9 },
      count: { primitive: 'odometerClick', pitch: 0.95, gain: 0.26, pitchRamp: 0.35 },
      tick: { primitive: 'odometerClick', pitch: 1.0, gain: 0.28 },
      countEnd: { primitive: 'stamp', pitch: 0.95, gain: 0.52 },
      node: [
        { primitive: 'stamp', pitch: 0.94, gain: 0.54 },
        { primitive: 'boom', delay: 0.015, pitch: 0.82, gain: 0.38, decay: 0.85 },
      ],
      camera: { primitive: 'whoosh', pitch: 0.9, gain: 0.3 },
      keyword: { primitive: 'chime', pitch: 1.08, gain: 0.46, reverb: 0.3 },
      exit: { primitive: 'swish', pitch: 0.82, gain: 0.28 },
    },
  },
};

export const MODE_DEFAULT_SFX_PROFILES: Record<StudioMode, StyleSfxProfile> = {
  quote: STYLE_SFX_PROFILES['midnight-blue'],
  phrase: STYLE_SFX_PROFILES['calligraphy-ink'],
  chat: STYLE_SFX_PROFILES.chat_modern,
  points: STYLE_SFX_PROFILES.pts_timeline,
  branch: STYLE_SFX_PROFILES.br_metro,
  image: STYLE_SFX_PROFILES.img_polaroid,
  video: STYLE_SFX_PROFILES.vid_floating,
  stats: STYLE_SFX_PROFILES.num_counter,
  lowerthird: STYLE_SFX_PROFILES.lt_bar,
  quiz: STYLE_SFX_PROFILES.quiz_stage,
  history: STYLE_SFX_PROFILES.hist_path,
};

/**
 * Resolves the active StyleSfxProfile with dynamic creature/theme adaptations
 * and safe fallback to the active mode's default profile for unknown/missing IDs.
 */
export function getStyleSfxProfile(
  styleId: StyleId | string | undefined | null,
  mode: StudioMode = 'quote',
  custom?: Partial<StyleCustomization>
): StyleSfxProfile {
  const base =
    (styleId && STYLE_SFX_PROFILES[styleId]) ||
    MODE_DEFAULT_SFX_PROFILES[mode] ||
    STYLE_SFX_PROFILES['midnight-blue'];

  // Dynamic creature hop selection for flyer styles
  if (base.creatureHops && custom?.flyerCreature) {
    const hopSpec = base.creatureHops[custom.flyerCreature] || base.creatureHops.orb;
    if (hopSpec) {
      return {
        ...base,
        events: {
          ...base.events,
          hop: hopSpec,
        },
      };
    }
  }

  // Dynamic leaf/night adaptation for br_tree
  if (base.id === 'br_tree' && custom?.branchTreeTheme) {
    const theme = custom.branchTreeTheme;
    if (theme === 'autumn') {
      return {
        ...base,
        events: {
          ...base.events,
          node: [
            { primitive: 'pluck', pitch: 0.92, gain: 0.42, pentatonicStep: true },
            { primitive: 'paperRustle', delay: 0.01, pitch: 1.15, gain: 0.22 },
          ],
        },
      };
    }
    if (theme === 'night' || theme === 'night-spring') {
      return {
        ...base,
        events: {
          ...base.events,
          node: [
            { primitive: 'chime', pitch: 1.06, gain: 0.36, pentatonicStep: true, reverb: 0.38 },
            { primitive: 'sparkle', delay: 0.02, pitch: 1.25, gain: 0.22, reverb: 0.35 },
          ],
        },
      };
    }
  }

  return base;
}
