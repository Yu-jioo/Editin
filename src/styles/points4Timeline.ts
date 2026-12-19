import {
  ArabicFontFamily,
  BackgroundMode,
  CalmStyleTheme,
  EnglishFontFamily,
  PointsItem,
  PointsMarkerType,
  PointsTimingConfig,
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  ResolvedTextDirection,
  SceneEventTimes,
  StyleCustomization,
  StyleLightPalette,
  TimelineConfig,
  TimelineOrientation,
  TimelinePathShape,
  TimelineStyleTheme,
  TimelineVerticalSide,
} from '../types';
import { getCachedPtsTimelineBackdrop } from '../utils/assetCache';
import {
  clamp,
  computePointsSchedule,
  DEFAULT_POINTS_ITEMS,
  DEFAULT_POINTS_TIMING,
  DEFAULT_POINTS_TITLE,
  detectTextDirection,
  easeInCubic,
  easeInOutCubic,
  easeInOutSine,
  easeOutBack,
  easeOutCubic,
  formatPointMarker,
  getPointsPositionBox,
  hexToRgba,
  isPointsStaticRevealActive,
  lerp,
  progress,
  resolveBackgroundMode,
  ScheduledPointItem,
} from '../utils/math';
import {
  applyStudioCanvasTextProps,
  ArabicQuoteLayout,
  getFontCalibration,
  layoutArabicQuote,
} from '../utils/textLayout';
import { deriveHarmonizedCardPalette } from '../utils/themeHarmony';
import {
  buildAutoFitPointsLayout,
  drawPointTextWithWipeAndKeywords,
  getPointHighlightAlpha,
} from './points1Clean';
import {
  computeUnionBox,
  isPointsCameraActive,
  PointsCameraBox,
  PointsCameraItemBox,
  resolvePointsCameraZoom,
  samplePointsCamera,
  shouldTriggerAutoPointsCamera,
  withPointsCameraLayer,
} from './pointsCamera';

export const PTS_TIMELINE_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  accent: '#1E40AF',
  keyword: '#1E40AF',
  surfaceBg: '#FFFFFF',
  border: '#CBD5E1',
};

export const PTS_TIMELINE_CONFIG = {
  id: 'pts_timeline' as const,
  mode: 'points' as const,
  nameAr: 'خط زمني',
  nameEn: 'Timeline',
  descriptionAr:
    'خط زمني تحريري أنيق بألوان متناسقة وعُقد مضيئة و5 أشكال مسار (مستقيم، موجي، متعرج، دائري، مدرج)',
  defaultAccent: '#1E40AF',
  defaultKeywordColor: '#1E40AF',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Cairo' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'style' as BackgroundMode,
  lightPalette: PTS_TIMELINE_LIGHT_PALETTE,
  allowedFonts: [
    'Cairo',
    'Readex Pro',
    'Tajawal',
    'IBM Plex Sans Arabic',
    'Almarai',
    'Almarai Bold',
    'Almarai ExtraBold',
    'KOMission Black',
    'Zain Rounded instance mob',
    '29LT Azahar Display AL TN Trial Bold',
    'Lifta Swash Fixed Regular',
    'Palestine Regular',
  ] as ArabicFontFamily[],
  allowedEnglishFonts: ['Plus Jakarta Sans', 'Outfit', 'Manrope'] as EnglishFontFamily[],
  supportedMarkerTypes: [
    'arabic-indic',
    'western',
    'bullets',
    'checks',
    'none',
  ] as PointsMarkerType[],
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
  colors: {
    bgDark: '#090D16',
    gradStart: '#60A5FA',
    gradEnd: '#3B82F6',
    textPrimary: '#F8FAFC',
    keyword: '#F5D08A',
    chromaOutline: '#05070D',
  },
  fonts: {
    arabic: 'Cairo' as ArabicFontFamily,
    english: 'Plus Jakarta Sans' as EnglishFontFamily,
    weight: 700,
    titleWeight: 800,
  },
  sizes: {
    minFontSize: 18,
    maxFontSize: 38,
    lineHeightRatio: 1.54,
  },
  timings: {
    introDuration: 0.6,
    exitDuration: 0.6,
    defaultInterval: 1.2,
    nodePopSec: 0.38,
    textSlideSec: 0.42,
  },
};

interface PathPoint {
  x: number;
  y: number;
}

interface PositionedTimelineNode {
  sched: ScheduledPointItem;
  direction: ResolvedTextDirection;
  markerText: string;
  layout: ArabicQuoteLayout;
  nodeX: number;
  nodeY: number;
  nodeRadius: number;
  stemPoints: PathPoint[];
  textX: number;
  textY: number;
  cardW: number;
  slideDirX: number;
  slideDirY: number;
  accentSide: 'right' | 'left' | 'top' | 'bottom';
  keywordTimes: number[];
}

interface UnifiedTimelineScene {
  schedule: ReturnType<typeof computePointsSchedule>;
  posBox: ReturnType<typeof getPointsPositionBox>;
  shape: TimelinePathShape;
  orientation: 'horizontal' | 'vertical' | 'circle';
  baseDir: ResolvedTextDirection;
  fontFamily: string;
  fontSize: number;
  nodeRadius: number;
  titleText: string;
  titleDirection: ResolvedTextDirection;
  titleLayout: ArabicQuoteLayout | null;
  titleX: number;
  titleY: number;
  nodes: PositionedTimelineNode[];
  segments: PathPoint[][];
  circleCenter?: { x: number; y: number; r: number };
  allKeywordTimes: number[];
  belowMinFont?: boolean;
  cameraActive?: boolean;
}

export interface TimelineInteractiveTarget {
  index: number;
  id: string;
  nodeX: number;
  nodeY: number;
  nodeRadius: number;
  textBoxX: number;
  textBoxY: number;
  textBoxW: number;
  textBoxH: number;
}

export interface TimelineThemePalette {
  id: TimelineStyleTheme;
  labelAr: string;
  descAr: string;
  accentStart: string;
  accentEnd: string;
  defaultKeyword: string;
  textColor: string;
  nodeCoreBg: string;
  cardBaseFill: string;
  cardGradTop: string;
  cardGradBottom: string;
  swatchBg: string;
  swatchDot: string;
}

export const TIMELINE_THEME_PALETTES: Record<TimelineStyleTheme, TimelineThemePalette> = {
  light: {
    id: 'light',
    labelAr: 'أبيض تحريري',
    descAr: 'أبيض ناصع بأزرق ياقوتي عميق ونصوص أردوازية متزنة',
    accentStart: '#1E40AF',
    accentEnd: '#3B82F6',
    defaultKeyword: '#1E40AF',
    textColor: '#0F172A',
    nodeCoreBg: '#FFFFFF',
    cardBaseFill: 'rgba(255, 255, 255, 0.94)',
    cardGradTop: 'rgba(248, 250, 252, 0.72)',
    cardGradBottom: 'rgba(241, 245, 249, 0.45)',
    swatchBg: 'linear-gradient(135deg, #FFFFFF 0%, #E2E8F0 100%)',
    swatchDot: '#1E40AF',
  },
  dark: {
    id: 'dark',
    labelAr: 'كحلي أردوازي',
    descAr: 'أردوازي عميق بأزرق ثلجي متزن ولمسات شامبانيا',
    accentStart: '#60A5FA',
    accentEnd: '#3B82F6',
    defaultKeyword: '#F5D08A',
    textColor: '#F8FAFC',
    nodeCoreBg: '#0B1120',
    cardBaseFill: 'rgba(15, 23, 42, 0.84)',
    cardGradTop: 'rgba(96, 165, 250, 0.08)',
    cardGradBottom: 'rgba(9, 13, 22, 0.35)',
    swatchBg: 'linear-gradient(135deg, #090D16 0%, #1E293B 100%)',
    swatchDot: '#60A5FA',
  },
  ocean: {
    id: 'ocean',
    labelAr: 'محيطي عميق',
    descAr: 'كحلي محيطي رصين بدرجات سماوية هادئة ومتناسقة',
    accentStart: '#38BDF8',
    accentEnd: '#0EA5E9',
    defaultKeyword: '#BAE6FD',
    textColor: '#F0F9FF',
    nodeCoreBg: '#071729',
    cardBaseFill: 'rgba(10, 26, 46, 0.84)',
    cardGradTop: 'rgba(56, 189, 248, 0.08)',
    cardGradBottom: 'rgba(6, 16, 28, 0.34)',
    swatchBg: 'linear-gradient(135deg, #06101C 0%, #075985 100%)',
    swatchDot: '#38BDF8',
  },
  emerald: {
    id: 'emerald',
    labelAr: 'زمردي هادئ',
    descAr: 'أخضر غابي عميق بدرجات زمردية ونعناعية متوازنة',
    accentStart: '#34D399',
    accentEnd: '#10B981',
    defaultKeyword: '#A7F3D0',
    textColor: '#ECFDF5',
    nodeCoreBg: '#061B16',
    cardBaseFill: 'rgba(9, 31, 26, 0.84)',
    cardGradTop: 'rgba(52, 211, 153, 0.08)',
    cardGradBottom: 'rgba(5, 19, 16, 0.34)',
    swatchBg: 'linear-gradient(135deg, #051310 0%, #065F46 100%)',
    swatchDot: '#34D399',
  },
  amber: {
    id: 'amber',
    labelAr: 'برونزي دافئ',
    descAr: 'فحمي دافئ بدرجات برونزية وذهبية هادئة',
    accentStart: '#E5A952',
    accentEnd: '#D97706',
    defaultKeyword: '#FDE68A',
    textColor: '#FEF7EC',
    nodeCoreBg: '#19110C',
    cardBaseFill: 'rgba(26, 18, 13, 0.84)',
    cardGradTop: 'rgba(229, 169, 82, 0.08)',
    cardGradBottom: 'rgba(17, 12, 9, 0.34)',
    swatchBg: 'linear-gradient(135deg, #110C09 0%, #78350F 100%)',
    swatchDot: '#E5A952',
  },
  purple: {
    id: 'purple',
    labelAr: 'أرجواني مخملي',
    descAr: 'أرجواني داكن هادئ بدرجات لافندر ولؤلؤي متناغمة',
    accentStart: '#C084FC',
    accentEnd: '#A855F7',
    defaultKeyword: '#E9D5FF',
    textColor: '#F5F2FF',
    nodeCoreBg: '#120C22',
    cardBaseFill: 'rgba(21, 15, 36, 0.82)',
    cardGradTop: 'rgba(192, 132, 252, 0.08)',
    cardGradBottom: 'rgba(13, 9, 22, 0.34)',
    swatchBg: 'linear-gradient(135deg, #0D0916 0%, #2E1065 100%)',
    swatchDot: '#C084FC',
  },
};

export const TIMELINE_THEME_OPTIONS: TimelineThemePalette[] = [
  TIMELINE_THEME_PALETTES.light,
  TIMELINE_THEME_PALETTES.dark,
  TIMELINE_THEME_PALETTES.ocean,
  TIMELINE_THEME_PALETTES.emerald,
  TIMELINE_THEME_PALETTES.amber,
  TIMELINE_THEME_PALETTES.purple,
];

export function resolveTimelineShape(custom: StyleCustomization): TimelinePathShape {
  const s = custom.timelineShape;
  if (
    s === 'straight' ||
    s === 'wave' ||
    s === 'zigzag' ||
    s === 'circle' ||
    s === 'stepped'
  ) {
    return s;
  }
  return 'straight';
}

export function resolveTimelineTheme(custom: StyleCustomization): TimelineStyleTheme {
  const t = custom.timelineTheme ?? custom.styleTheme;
  if (
    t === 'dark' ||
    t === 'purple' ||
    t === 'light' ||
    t === 'emerald' ||
    t === 'amber' ||
    t === 'ocean'
  ) {
    return t;
  }
  return 'light';
}

export function isHorizontalSpan(custom: StyleCustomization, W: number, H: number): boolean {
  if (custom.format !== '16:9') return false;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);
  return posBox.effectivePosition === 'fullscreen' || posBox.effectivePosition === 'center';
}

export function resolveEffectiveTimelineOrientation(
  custom: StyleCustomization,
  W: number,
  H: number
): 'horizontal' | 'vertical' {
  const pref: TimelineOrientation = custom.timelineOrientation || 'auto';
  if (pref === 'horizontal') return 'horizontal';
  if (pref === 'vertical') return 'vertical';
  return isHorizontalSpan(custom, W, H) ? 'horizontal' : 'vertical';
}

export function resolveEffectiveVerticalSide(
  custom: StyleCustomization,
  W: number,
  H: number,
  baseDir: ResolvedTextDirection
): 'alternating' | 'left' | 'right' {
  const pref: TimelineVerticalSide = custom.timelineVerticalSide || 'auto';
  if (pref === 'alternating' || pref === 'left' || pref === 'right') {
    return pref;
  }
  if (isHorizontalSpan(custom, W, H)) {
    return 'alternating';
  }
  return baseDir === 'ltr' ? 'right' : 'left';
}

/**
 * Generates a sampled polyline between p0 and p1 for the requested timeline shape.
 */
function buildSegmentPolyline(
  p0: PathPoint,
  p1: PathPoint,
  shape: TimelinePathShape,
  segIndex: number,
  orientation: 'horizontal' | 'vertical',
  waveMargin: number
): PathPoint[] {
  const steps = 40;
  const pts: PathPoint[] = [];

  if (shape === 'straight') {
    for (let s = 0; s <= 12; s++) {
      const u = s / 12;
      pts.push({
        x: lerp(p0.x, p1.x, u),
        y: lerp(p0.y, p1.y, u),
      });
    }
    return pts;
  }

  if (shape === 'wave') {
    const sign = segIndex % 2 === 0 ? 1 : -1;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const smoothU = u * u * (3 - 2 * u);
      const arch = Math.sin(u * Math.PI) * waveMargin * 0.38 * sign;
      if (orientation === 'horizontal') {
        pts.push({
          x: lerp(p0.x, p1.x, u),
          y: lerp(p0.y, p1.y, smoothU) + arch,
        });
      } else {
        pts.push({
          x: lerp(p0.x, p1.x, smoothU) + arch,
          y: lerp(p0.y, p1.y, u),
        });
      }
    }
    return pts;
  }

  if (shape === 'zigzag') {
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const sign = segIndex % 2 === 0 ? 1 : -1;
    let vertices: PathPoint[];

    if (orientation === 'horizontal') {
      if (Math.abs(dy) < 6) {
        vertices = [
          p0,
          { x: lerp(p0.x, p1.x, 0.33), y: p0.y - waveMargin * sign },
          { x: lerp(p0.x, p1.x, 0.67), y: p0.y + waveMargin * sign },
          p1,
        ];
      } else {
        vertices = [
          p0,
          { x: lerp(p0.x, p1.x, 0.5), y: lerp(p0.y, p1.y, 0.5) + waveMargin * 0.28 * sign },
          p1,
        ];
      }
    } else {
      if (Math.abs(dx) < 6) {
        vertices = [
          p0,
          { x: p0.x - waveMargin * sign, y: lerp(p0.y, p1.y, 0.33) },
          { x: p0.x + waveMargin * sign, y: lerp(p0.y, p1.y, 0.67) },
          p1,
        ];
      } else {
        vertices = [
          p0,
          { x: lerp(p0.x, p1.x, 0.5) + waveMargin * 0.28 * sign, y: lerp(p0.y, p1.y, 0.5) },
          p1,
        ];
      }
    }

    return subdivideVertices(vertices, 14);
  }

  if (shape === 'stepped') {
    let vertices: PathPoint[];
    if (orientation === 'horizontal') {
      const midX = lerp(p0.x, p1.x, 0.5);
      if (Math.abs(p1.y - p0.y) < 8) {
        const stepOff = (segIndex % 2 === 0 ? -1 : 1) * Math.max(18, waveMargin * 0.75);
        vertices = [
          p0,
          { x: lerp(p0.x, p1.x, 0.25), y: p0.y },
          { x: lerp(p0.x, p1.x, 0.25), y: p0.y + stepOff },
          { x: lerp(p0.x, p1.x, 0.75), y: p0.y + stepOff },
          { x: lerp(p0.x, p1.x, 0.75), y: p1.y },
          p1,
        ];
      } else {
        vertices = [p0, { x: midX, y: p0.y }, { x: midX, y: p1.y }, p1];
      }
    } else {
      const midY = lerp(p0.y, p1.y, 0.5);
      if (Math.abs(p1.x - p0.x) < 8) {
        const stepOff = (segIndex % 2 === 0 ? -1 : 1) * Math.max(16, waveMargin * 0.75);
        vertices = [
          p0,
          { x: p0.x, y: lerp(p0.y, p1.y, 0.25) },
          { x: p0.x + stepOff, y: lerp(p0.y, p1.y, 0.25) },
          { x: p0.x + stepOff, y: lerp(p0.y, p1.y, 0.75) },
          { x: p1.x, y: lerp(p0.y, p1.y, 0.75) },
          p1,
        ];
      } else {
        vertices = [p0, { x: p0.x, y: midY }, { x: p1.x, y: midY }, p1];
      }
    }
    return subdivideVertices(vertices, 10);
  }

  return [p0, p1];
}

function subdivideVertices(vertices: PathPoint[], perLeg: number): PathPoint[] {
  const out: PathPoint[] = [];
  for (let i = 0; i < vertices.length - 1; i++) {
    const a = vertices[i];
    const b = vertices[i + 1];
    const startS = i === 0 ? 0 : 1;
    for (let s = startS; s <= perLeg; s++) {
      const u = s / perLeg;
      out.push({
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
      });
    }
  }
  return out;
}

/**
 * Builds the Orbital Circle ('circle') layout.
 */
function buildCircleTimelineScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  effectiveOrientation: 'horizontal' | 'vertical'
): UnifiedTimelineScene {
  const { baseWidth: W, baseHeight: H } = size;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);

  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems: PointsItem[] =
    content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing: PointsTimingConfig = custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_timeline');
  const itemsCount = schedule.items.length;

  let markerType: PointsMarkerType =
    custom.pointsMarkerType || PTS_TIMELINE_CONFIG.defaultMarkerType;
  if (!PTS_TIMELINE_CONFIG.supportedMarkerTypes.includes(markerType)) {
    markerType = PTS_TIMELINE_CONFIG.defaultMarkerType;
  }

  const combinedText = [rawTitle, ...schedule.items.map((it) => it.item.text)].join(' ');
  const baseDir: ResolvedTextDirection =
    custom.textDirection && custom.textDirection !== 'auto'
      ? custom.textDirection
      : detectTextDirection(combinedText, 'auto');

  const defaultFont =
    baseDir === 'ltr'
      ? PTS_TIMELINE_CONFIG.defaultEnglishQuoteFont
      : PTS_TIMELINE_CONFIG.defaultQuoteFont;
  let fontFamily: string = custom.quoteFontOverride || defaultFont;
  if (
    baseDir === 'rtl' &&
    custom.quoteFontOverride &&
    !PTS_TIMELINE_CONFIG.allowedFonts.includes(custom.quoteFontOverride as ArabicFontFamily)
  ) {
    fontFamily = defaultFont;
  }

  const padX = Math.round(posBox.boxWidth * 0.035);
  const padY = Math.round(posBox.boxHeight * 0.04);
  const innerX = posBox.boxX + padX;
  const innerY = posBox.boxY + padY;
  const innerW = Math.max(260, posBox.boxWidth - padX * 2);
  const innerH = Math.max(240, posBox.boxHeight - padY * 2);

  const primaryCount = Math.ceil(itemsCount / 2);
  const secondaryCount = itemsCount - primaryCount;
  const maxSideRows = Math.max(1, primaryCount);

  const isCompactWidth = innerW < 820;
  const ringRatioW = isCompactWidth ? 0.135 : 0.165;
  const baseRingR = clamp(
    Math.round(Math.min(innerW * ringRatioW, innerH * 0.25)),
    52,
    185
  );
  const baseStemGapX = Math.max(22, Math.round(innerW * 0.035));
  const sideCardW = Math.max(
    115,
    Math.floor((innerW - baseRingR * 2 - baseStemGapX * 2) * 0.5)
  );

  const fontCal = getFontCalibration(fontFamily);

  const measureAtSize = (candidateSize: number) => {
    let titleLayout: ArabicQuoteLayout | null = null;
    let titleBlockH = 0;

    if (rawTitle.length > 0) {
      const tSize = Math.round(candidateSize * 1.18);
      titleLayout = layoutArabicQuote(ctx, {
        text: rawTitle,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 800,
        minFontSize: tSize,
        maxFontSize: tSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: 1.42,
        boxX: 0,
        boxY: 0,
        boxWidth: innerW,
        boxHeight: 1000,
        align: 'center',
        direction: baseDir,
        verticalAlign: 'top',
      });
      titleBlockH = Math.ceil(titleLayout.totalHeight) + Math.round(candidateSize * 0.72);
    }

    const stageH = Math.max(160, innerH - titleBlockH);
    const circleDensity = itemsCount <= 8 ? 1 : clamp(1 - (itemsCount - 8) * 0.11, 0.5, 1);
    const slotGapY = Math.max(
      4,
      Math.round(candidateSize * (0.45 + fontCal.lineHeightBonus * 0.35) * circleDensity)
    );
    const maxSlotH = Math.max(
      28,
      Math.floor((stageH - Math.max(0, maxSideRows - 1) * slotGapY) / maxSideRows)
    );

    const itemLayouts: { layout: ArabicQuoteLayout; dir: ResolvedTextDirection }[] = [];
    let fitsAll = titleLayout ? titleLayout.maxLineWidth <= innerW * 1.02 : true;

    for (let i = 0; i < itemsCount; i++) {
      const schedItem = schedule.items[i];
      const itemDir: ResolvedTextDirection =
        custom.textDirection && custom.textDirection !== 'auto'
          ? custom.textDirection
          : detectTextDirection(schedItem.item.text, 'auto');

      const l = layoutArabicQuote(ctx, {
        text: schedItem.item.text,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: PTS_TIMELINE_CONFIG.fonts.weight,
        minFontSize: candidateSize,
        maxFontSize: candidateSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: PTS_TIMELINE_CONFIG.sizes.lineHeightRatio,
        boxX: 0,
        boxY: 0,
        boxWidth: sideCardW,
        boxHeight: 2000,
        align: itemDir === 'ltr' ? 'left' : 'right',
        direction: itemDir,
        verticalAlign: 'top',
      });

      if (l.maxLineWidth > sideCardW * 1.03 || l.totalHeight > maxSlotH) {
        fitsAll = false;
      }
      itemLayouts.push({ layout: l, dir: itemDir });
    }

    return {
      titleLayout,
      titleBlockH,
      stageH,
      slotGapY,
      maxSlotH,
      itemLayouts,
      fits: fitsAll,
    };
  };

  const circleAbsMin = itemsCount > 8 ? 12 : 14;
  let low = circleAbsMin;
  let high = PTS_TIMELINE_CONFIG.sizes.maxFontSize;
  let bestSize = low;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (measureAtSize(mid).fits) {
      bestSize = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  let finalFontSize = clamp(
    Math.round(bestSize * clamp(custom.fontSizeMultiplier ?? 1.0, 0.7, 1.3)),
    circleAbsMin,
    Math.round(PTS_TIMELINE_CONFIG.sizes.maxFontSize * 1.2)
  );
  let measured = measureAtSize(finalFontSize);
  while (finalFontSize > circleAbsMin && !measured.fits) {
    finalFontSize = Math.max(circleAbsMin, finalFontSize - 1);
    measured = measureAtSize(finalFontSize);
  }

  const stageTopY = innerY + measured.titleBlockH;
  const centerX = Math.round(innerX + innerW * 0.5);
  const centerY = Math.round(stageTopY + measured.stageH * 0.5);
  const nodeRadius = clamp(Math.round(finalFontSize * 0.66), itemsCount > 8 ? 11 : 14, 26);

  const spreadMult = clamp(custom.timelineSpread ?? 1.0, 0.6, 1.35);
  const stemMult = clamp(custom.timelineStemScale ?? 1.0, 0.5, 1.8);
  const ringR = Math.round(baseRingR * spreadMult);
  const stemGapX = Math.round(baseStemGapX * stemMult);

  const allKeywordTimes: number[] = [];
  if (measured.titleLayout && measured.titleLayout.keywordGroups.length > 0) {
    for (let g = 0; g < measured.titleLayout.keywordGroups.length; g++) {
      allKeywordTimes.push(0.32);
    }
  }

  const isReverseSweep = effectiveOrientation === 'vertical';
  const angles: number[] = [];
  const deg = Math.PI / 180;

  for (let i = 0; i < itemsCount; i++) {
    const isPrimary = i < primaryCount;
    if (baseDir === 'rtl') {
      if (!isReverseSweep) {
        if (isPrimary) {
          const frac = primaryCount <= 1 ? 0.5 : i / (primaryCount - 1);
          angles.push(lerp(-62 * deg, 62 * deg, frac));
        } else {
          const secIdx = i - primaryCount;
          const frac = secondaryCount <= 1 ? 0.5 : secIdx / (secondaryCount - 1);
          angles.push(lerp(118 * deg, 242 * deg, frac));
        }
      } else {
        if (isPrimary) {
          const frac = primaryCount <= 1 ? 0.5 : i / (primaryCount - 1);
          angles.push(lerp(62 * deg, -62 * deg, frac));
        } else {
          const secIdx = i - primaryCount;
          const frac = secondaryCount <= 1 ? 0.5 : secIdx / (secondaryCount - 1);
          angles.push(lerp(-118 * deg, -242 * deg, frac));
        }
      }
    } else {
      if (!isReverseSweep) {
        if (isPrimary) {
          const frac = primaryCount <= 1 ? 0.5 : i / (primaryCount - 1);
          angles.push(lerp(-118 * deg, -242 * deg, frac));
        } else {
          const secIdx = i - primaryCount;
          const frac = secondaryCount <= 1 ? 0.5 : secIdx / (secondaryCount - 1);
          angles.push(lerp(-62 * deg, 62 * deg, 1 - frac));
        }
      } else {
        if (isPrimary) {
          const frac = primaryCount <= 1 ? 0.5 : i / (primaryCount - 1);
          angles.push(lerp(-242 * deg, -118 * deg, frac));
        } else {
          const secIdx = i - primaryCount;
          const frac = secondaryCount <= 1 ? 0.5 : secIdx / (secondaryCount - 1);
          angles.push(lerp(-62 * deg, 62 * deg, frac));
        }
      }
    }
  }

  const nodes: PositionedTimelineNode[] = [];
  for (let i = 0; i < itemsCount; i++) {
    const schedItem = schedule.items[i];
    const itemData = measured.itemLayouts[i];
    const theta = angles[i];
    const nodeX = Math.round(centerX + Math.cos(theta) * ringR);
    const nodeY = Math.round(centerY + Math.sin(theta) * ringR);

    const isRightHalf = Math.cos(theta) >= 0;
    const isPrimary = i < primaryCount;
    const sideCount = isPrimary ? primaryCount : secondaryCount;
    const rawSideIdx = isPrimary ? i : secondaryCount - 1 - (i - primaryCount);
    const sideIndex = isReverseSweep ? sideCount - 1 - rawSideIdx : rawSideIdx;

    const bandSpanH = Math.min(
      measured.stageH * (itemsCount > 8 ? 0.94 : 0.88),
      Math.max(ringR * 2.1, sideCount * (measured.maxSlotH * 0.84))
    );
    const bandTopY = centerY - bandSpanH * 0.5;
    const targetAnchorY =
      sideCount <= 1
        ? centerY
        : Math.round(
            lerp(
              bandTopY + measured.maxSlotH * 0.35,
              bandTopY + bandSpanH - measured.maxSlotH * 0.35,
              sideIndex / (sideCount - 1)
            )
          );

    const radialOutX = Math.round(centerX + Math.cos(theta) * (ringR + nodeRadius + 14));
    const radialOutY = targetAnchorY;
    const stemEndX = isRightHalf
      ? Math.round(centerX + ringR + stemGapX)
      : Math.round(centerX - ringR - stemGapX);

    const textX = isRightHalf ? stemEndX + 12 : stemEndX - 12 - sideCardW;
    const textY = Math.round(targetAnchorY - itemData.layout.totalHeight * 0.5);

    const kwTimes: number[] = [];
    for (let r = 0; r < itemData.layout.keywordLineRects.length; r++) {
      const kwT = Number((schedItem.startTime + 0.16 + r * 0.06).toFixed(3));
      kwTimes.push(kwT);
      allKeywordTimes.push(kwT);
    }

    nodes.push({
      sched: schedItem,
      direction: itemData.dir,
      markerText: formatPointMarker(i, markerType, itemsCount, false),
      layout: itemData.layout,
      nodeX,
      nodeY,
      nodeRadius,
      stemPoints: [
        { x: nodeX, y: nodeY },
        { x: radialOutX, y: radialOutY },
        { x: stemEndX, y: radialOutY },
      ],
      textX,
      textY,
      cardW: sideCardW,
      slideDirX: isRightHalf ? 20 : -20,
      slideDirY: 0,
      accentSide: isRightHalf ? 'left' : 'right',
      keywordTimes: kwTimes,
    });
  }

  return {
    schedule,
    posBox,
    shape: 'circle',
    orientation: 'circle',
    baseDir,
    fontFamily,
    fontSize: finalFontSize,
    nodeRadius,
    titleText: rawTitle,
    titleDirection: baseDir,
    titleLayout: measured.titleLayout,
    titleX: innerX,
    titleY: innerY,
    nodes,
    segments: [],
    circleCenter: { x: centerX, y: centerY, r: ringR },
    allKeywordTimes,
  };
}

/**
 * Builds the Horizontal Timeline Scene for straight, wave, zigzag, or stepped shapes.
 */
function buildHorizontalTimelineScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  shape: TimelinePathShape
): UnifiedTimelineScene {
  const { baseWidth: W, baseHeight: H } = size;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);

  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems: PointsItem[] =
    content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing: PointsTimingConfig = custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_timeline');
  const itemsCount = schedule.items.length;

  let markerType: PointsMarkerType =
    custom.pointsMarkerType || PTS_TIMELINE_CONFIG.defaultMarkerType;
  if (!PTS_TIMELINE_CONFIG.supportedMarkerTypes.includes(markerType)) {
    markerType = PTS_TIMELINE_CONFIG.defaultMarkerType;
  }

  const combinedText = [rawTitle, ...schedule.items.map((it) => it.item.text)].join(' ');
  const baseDir: ResolvedTextDirection =
    custom.textDirection && custom.textDirection !== 'auto'
      ? custom.textDirection
      : detectTextDirection(combinedText, 'auto');

  const defaultFont =
    baseDir === 'ltr'
      ? PTS_TIMELINE_CONFIG.defaultEnglishQuoteFont
      : PTS_TIMELINE_CONFIG.defaultQuoteFont;
  let fontFamily: string = custom.quoteFontOverride || defaultFont;
  if (
    baseDir === 'rtl' &&
    custom.quoteFontOverride &&
    !PTS_TIMELINE_CONFIG.allowedFonts.includes(custom.quoteFontOverride as ArabicFontFamily)
  ) {
    fontFamily = defaultFont;
  }

  const padX = Math.round(posBox.boxWidth * 0.04);
  const padY = Math.round(posBox.boxHeight * 0.045);
  const innerX = posBox.boxX + padX;
  const innerY = posBox.boxY + padY;
  const innerW = Math.max(240, posBox.boxWidth - padX * 2);
  const innerH = Math.max(220, posBox.boxHeight - padY * 2);

  const stepSpanX = itemsCount > 1 ? innerW / itemsCount : innerW * 0.6;
  const maxCardW = Math.max(
    108,
    Math.min(
      Math.round(innerW * 0.45),
      Math.round(stepSpanX * (itemsCount <= 3 ? 1.1 : itemsCount > 8 ? 1.72 : 1.62))
    )
  );

  const hasVerticalWave = shape === 'wave' || shape === 'zigzag' || shape === 'stepped';

  const measureAtSize = (candidateSize: number) => {
    let titleLayout: ArabicQuoteLayout | null = null;
    let titleBlockH = 0;

    if (rawTitle.length > 0) {
      const tSize = Math.round(candidateSize * 1.2);
      titleLayout = layoutArabicQuote(ctx, {
        text: rawTitle,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 800,
        minFontSize: tSize,
        maxFontSize: tSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: 1.42,
        boxX: 0,
        boxY: 0,
        boxWidth: innerW,
        boxHeight: 1000,
        align: 'center',
        direction: baseDir,
        verticalAlign: 'top',
      });
      titleBlockH = Math.ceil(titleLayout.totalHeight) + Math.round(candidateSize * 0.8);
    }

    const stageH = Math.max(120, innerH - titleBlockH);
    const halfStageH = stageH * 0.5;
    const nodeRadius = Math.max(itemsCount > 8 ? 11 : 15, Math.round(candidateSize * 0.66));
    const waveAmpY = hasVerticalWave ? Math.min(34, Math.round(halfStageH * 0.16)) : 0;
    const stemLen = Math.max(
      itemsCount > 8 ? 14 : 20,
      Math.round(candidateSize * (itemsCount > 8 ? 0.64 : 0.78))
    );
    const availableHalfTextH = Math.max(
      40,
      halfStageH - waveAmpY - nodeRadius - stemLen - 12
    );

    const itemLayouts: { layout: ArabicQuoteLayout; dir: ResolvedTextDirection }[] = [];
    let fitsAll = titleLayout ? titleLayout.maxLineWidth <= innerW * 1.02 : true;

    for (let i = 0; i < itemsCount; i++) {
      const schedItem = schedule.items[i];
      const itemDir: ResolvedTextDirection =
        custom.textDirection && custom.textDirection !== 'auto'
          ? custom.textDirection
          : detectTextDirection(schedItem.item.text, 'auto');

      const l = layoutArabicQuote(ctx, {
        text: schedItem.item.text,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: PTS_TIMELINE_CONFIG.fonts.weight,
        minFontSize: candidateSize,
        maxFontSize: candidateSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: PTS_TIMELINE_CONFIG.sizes.lineHeightRatio,
        boxX: 0,
        boxY: 0,
        boxWidth: maxCardW,
        boxHeight: 2000,
        align: 'center',
        direction: itemDir,
        verticalAlign: 'top',
      });

      if (l.maxLineWidth > maxCardW * 1.02 || l.totalHeight > availableHalfTextH) {
        fitsAll = false;
      }
      itemLayouts.push({ layout: l, dir: itemDir });
    }

    return {
      titleLayout,
      titleBlockH,
      stageH,
      nodeRadius,
      waveAmpY,
      stemLen,
      itemLayouts,
      fits: fitsAll,
    };
  };

  const horizAbsMin = itemsCount > 8 ? 12 : 14;
  let low = horizAbsMin;
  let high = PTS_TIMELINE_CONFIG.sizes.maxFontSize;
  let bestSize = low;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (measureAtSize(mid).fits) {
      bestSize = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  let finalFontSize = clamp(
    Math.round(bestSize * clamp(custom.fontSizeMultiplier ?? 1.0, 0.7, 1.3)),
    horizAbsMin,
    Math.round(PTS_TIMELINE_CONFIG.sizes.maxFontSize * 1.2)
  );
  let measured = measureAtSize(finalFontSize);
  while (finalFontSize > horizAbsMin && !measured.fits) {
    finalFontSize = Math.max(horizAbsMin, finalFontSize - 1);
    measured = measureAtSize(finalFontSize);
  }

  const titleY = innerY;
  const stageTopY = innerY + measured.titleBlockH;
  const axisY = Math.round(stageTopY + measured.stageH * 0.5);

  const spreadMult = clamp(custom.timelineSpread ?? 1.0, 0.6, 1.35);
  const stemMult = clamp(custom.timelineStemScale ?? 1.0, 0.5, 1.8);
  const baseUsableSpanW = Math.max(110, innerW - maxCardW * (itemsCount > 8 ? 1.02 : 0.85));
  const usableSpanW = Math.round(baseUsableSpanW * spreadMult);
  const axisLeftX = innerX + Math.round((innerW - usableSpanW) * 0.5);
  const axisRightX = axisLeftX + usableSpanW;
  const effectiveStemLen = Math.round(measured.stemLen * stemMult);

  const nodes: PositionedTimelineNode[] = [];
  const allKeywordTimes: number[] = [];

  if (measured.titleLayout && measured.titleLayout.keywordGroups.length > 0) {
    for (let g = 0; g < measured.titleLayout.keywordGroups.length; g++) {
      allKeywordTimes.push(0.32);
    }
  }

  for (let i = 0; i < itemsCount; i++) {
    const schedItem = schedule.items[i];
    const itemData = measured.itemLayouts[i];
    const frac = itemsCount <= 1 ? 0.5 : i / (itemsCount - 1);
    const nodeX = Math.round(
      baseDir === 'ltr'
        ? lerp(axisLeftX, axisRightX, frac)
        : lerp(axisRightX, axisLeftX, frac)
    );
    const isAbove = i % 2 === 0;
    const nodeYOffset = hasVerticalWave
      ? isAbove
        ? -Math.round(measured.waveAmpY * spreadMult)
        : Math.round(measured.waveAmpY * spreadMult)
      : 0;
    const nodeY = axisY + nodeYOffset;

    const stemEndY = isAbove
      ? nodeY - measured.nodeRadius - effectiveStemLen
      : nodeY + measured.nodeRadius + effectiveStemLen;

    const textX = Math.round(nodeX - maxCardW * 0.5);
    const textY = isAbove
      ? Math.round(stemEndY - itemData.layout.totalHeight - 10)
      : Math.round(stemEndY + 10);

    const kwTimes: number[] = [];
    for (let r = 0; r < itemData.layout.keywordLineRects.length; r++) {
      const kwT = Number((schedItem.startTime + 0.16 + r * 0.06).toFixed(3));
      kwTimes.push(kwT);
      allKeywordTimes.push(kwT);
    }

    nodes.push({
      sched: schedItem,
      direction: itemData.dir,
      markerText: formatPointMarker(i, markerType, itemsCount, false),
      layout: itemData.layout,
      nodeX,
      nodeY,
      nodeRadius: measured.nodeRadius,
      stemPoints: [
        { x: nodeX, y: nodeY },
        { x: nodeX, y: stemEndY },
      ],
      textX,
      textY,
      cardW: maxCardW,
      slideDirX: 0,
      slideDirY: isAbove ? -18 : 18,
      accentSide: isAbove ? 'bottom' : 'top',
      keywordTimes: kwTimes,
    });
  }

  return {
    schedule,
    posBox,
    shape,
    orientation: 'horizontal',
    baseDir,
    fontFamily,
    fontSize: finalFontSize,
    nodeRadius: measured.nodeRadius,
    titleText: rawTitle,
    titleDirection: baseDir,
    titleLayout: measured.titleLayout,
    titleX: innerX,
    titleY,
    nodes,
    segments: [],
    allKeywordTimes,
  };
}

/**
 * Builds the Alternating Central-Spine Vertical Timeline Scene.
 */
function buildAlternatingVerticalTimelineScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  shape: TimelinePathShape
): UnifiedTimelineScene {
  const { baseWidth: W, baseHeight: H } = size;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);

  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems: PointsItem[] =
    content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing: PointsTimingConfig = custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_timeline');
  const itemsCount = schedule.items.length;

  let markerType: PointsMarkerType =
    custom.pointsMarkerType || PTS_TIMELINE_CONFIG.defaultMarkerType;
  if (!PTS_TIMELINE_CONFIG.supportedMarkerTypes.includes(markerType)) {
    markerType = PTS_TIMELINE_CONFIG.defaultMarkerType;
  }

  const combinedText = [rawTitle, ...schedule.items.map((it) => it.item.text)].join(' ');
  const baseDir: ResolvedTextDirection =
    custom.textDirection && custom.textDirection !== 'auto'
      ? custom.textDirection
      : detectTextDirection(combinedText, 'auto');

  const defaultFont =
    baseDir === 'ltr'
      ? PTS_TIMELINE_CONFIG.defaultEnglishQuoteFont
      : PTS_TIMELINE_CONFIG.defaultQuoteFont;
  let fontFamily: string = custom.quoteFontOverride || defaultFont;
  if (
    baseDir === 'rtl' &&
    custom.quoteFontOverride &&
    !PTS_TIMELINE_CONFIG.allowedFonts.includes(custom.quoteFontOverride as ArabicFontFamily)
  ) {
    fontFamily = defaultFont;
  }

  const padX = Math.round(posBox.boxWidth * 0.04);
  const padY = Math.round(posBox.boxHeight * 0.045);
  const innerX = posBox.boxX + padX;
  const innerY = posBox.boxY + padY;
  const innerW = Math.max(240, posBox.boxWidth - padX * 2);
  const innerH = Math.max(220, posBox.boxHeight - padY * 2);

  const hasLateralShape = shape === 'wave' || shape === 'zigzag' || shape === 'stepped';
  const fontCal = getFontCalibration(fontFamily);

  const measureAtSize = (candidateSize: number) => {
    let titleLayout: ArabicQuoteLayout | null = null;
    let titleBlockH = 0;

    if (rawTitle.length > 0) {
      const tSize = Math.round(candidateSize * 1.18);
      titleLayout = layoutArabicQuote(ctx, {
        text: rawTitle,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 800,
        minFontSize: tSize,
        maxFontSize: tSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: 1.42,
        boxX: 0,
        boxY: 0,
        boxWidth: innerW,
        boxHeight: 1000,
        align: 'center',
        direction: baseDir,
        verticalAlign: 'top',
      });
      titleBlockH = Math.ceil(titleLayout.totalHeight) + Math.round(candidateSize * 0.72);
    }

    const altDensity = itemsCount <= 8 ? 1 : clamp(1 - (itemsCount - 8) * 0.12, 0.48, 1);
    const stageH = Math.max(150, innerH - titleBlockH);
    const nodeRadius = Math.max(itemsCount > 8 ? 11 : 15, Math.round(candidateSize * 0.64));
    const lateralAmpX = hasLateralShape ? Math.max(14, Math.round(candidateSize * 0.48)) : 0;
    const stemLenX = Math.max(20, Math.round(candidateSize * 0.82));
    const centerCorridorHalfW = lateralAmpX + nodeRadius + stemLenX + 14;
    const sideCardW = Math.max(105, Math.floor(innerW * 0.5 - centerCorridorHalfW));

    const itemGapY = Math.max(
      4,
      Math.round(candidateSize * (0.38 + fontCal.lineHeightBonus * 0.3) * altDensity)
    );
    const itemLayouts: {
      layout: ArabicQuoteLayout;
      dir: ResolvedTextDirection;
      isRightSide: boolean;
      rowH: number;
    }[] = [];

    let fitsAll = titleLayout ? titleLayout.maxLineWidth <= innerW * 1.02 : true;

    for (let i = 0; i < itemsCount; i++) {
      const schedItem = schedule.items[i];
      const itemDir: ResolvedTextDirection =
        custom.textDirection && custom.textDirection !== 'auto'
          ? custom.textDirection
          : detectTextDirection(schedItem.item.text, 'auto');

      const isRightSide = baseDir === 'rtl' ? i % 2 === 0 : i % 2 === 1;

      const l = layoutArabicQuote(ctx, {
        text: schedItem.item.text,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: PTS_TIMELINE_CONFIG.fonts.weight,
        minFontSize: candidateSize,
        maxFontSize: candidateSize,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: PTS_TIMELINE_CONFIG.sizes.lineHeightRatio,
        boxX: 0,
        boxY: 0,
        boxWidth: sideCardW,
        boxHeight: 2000,
        align: isRightSide ? 'right' : 'left',
        direction: itemDir,
        verticalAlign: 'top',
      });

      if (l.maxLineWidth > sideCardW * 1.03) {
        fitsAll = false;
      }

      const rowH = Math.max(
        nodeRadius * (itemsCount > 8 ? 2.0 : 2.2),
        Math.ceil(l.totalHeight) + (itemsCount > 8 ? 4 : 8)
      );
      itemLayouts.push({ layout: l, dir: itemDir, isRightSide, rowH });
    }

    const totalItemsH =
      itemLayouts.reduce((acc, it) => acc + it.rowH, 0) +
      Math.max(0, itemsCount - 1) * itemGapY;

    if (totalItemsH > stageH) {
      fitsAll = false;
    }

    return {
      titleLayout,
      titleBlockH,
      stageH,
      nodeRadius,
      lateralAmpX,
      stemLenX,
      sideCardW,
      itemGapY,
      totalItemsH,
      itemLayouts,
      fits: fitsAll,
    };
  };

  const altAbsMin = itemsCount > 8 ? 12 : 14;
  let low = altAbsMin;
  let high = PTS_TIMELINE_CONFIG.sizes.maxFontSize;
  let bestSize = low;

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (measureAtSize(mid).fits) {
      bestSize = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }

  let finalFontSize = clamp(
    Math.round(bestSize * clamp(custom.fontSizeMultiplier ?? 1.0, 0.7, 1.3)),
    altAbsMin,
    Math.round(PTS_TIMELINE_CONFIG.sizes.maxFontSize * 1.2)
  );
  let measured = measureAtSize(finalFontSize);
  while (finalFontSize > altAbsMin && !measured.fits) {
    finalFontSize = Math.max(altAbsMin, finalFontSize - 1);
    measured = measureAtSize(finalFontSize);
  }

  const spreadMult = clamp(custom.timelineSpread ?? 1.0, 0.6, 1.35);
  const stemMult = clamp(custom.timelineStemScale ?? 1.0, 0.5, 1.8);
  const effectiveGapY = Math.round(measured.itemGapY * spreadMult);
  const effectiveTotalH =
    measured.itemLayouts.reduce((acc, it) => acc + it.rowH, 0) +
    Math.max(0, itemsCount - 1) * effectiveGapY;

  const stageTopY =
    innerY +
    measured.titleBlockH +
    Math.round((measured.stageH - effectiveTotalH) * 0.5);
  const spineCenterX = Math.round(innerX + innerW * 0.5);
  const effectiveStemLenX = Math.round(measured.stemLenX * stemMult);

  const allKeywordTimes: number[] = [];
  if (measured.titleLayout && measured.titleLayout.keywordGroups.length > 0) {
    for (let g = 0; g < measured.titleLayout.keywordGroups.length; g++) {
      allKeywordTimes.push(0.32);
    }
  }

  const nodes: PositionedTimelineNode[] = [];
  let curY = stageTopY;

  for (let i = 0; i < itemsCount; i++) {
    const schedItem = schedule.items[i];
    const itemData = measured.itemLayouts[i];
    const isRightSide = itemData.isRightSide;
    const nodeY = Math.round(curY + itemData.rowH * 0.5);
    const xSign = isRightSide ? 1 : -1;
    const nodeX = Math.round(spineCenterX + xSign * measured.lateralAmpX * spreadMult);

    const stemEndX = isRightSide
      ? nodeX + measured.nodeRadius + effectiveStemLenX
      : nodeX - measured.nodeRadius - effectiveStemLenX;

    const textX = isRightSide
      ? stemEndX + 12
      : stemEndX - 12 - measured.sideCardW;
    const textY = Math.round(nodeY - itemData.layout.totalHeight * 0.5);

    const kwTimes: number[] = [];
    for (let r = 0; r < itemData.layout.keywordLineRects.length; r++) {
      const kwT = Number((schedItem.startTime + 0.16 + r * 0.06).toFixed(3));
      kwTimes.push(kwT);
      allKeywordTimes.push(kwT);
    }

    nodes.push({
      sched: schedItem,
      direction: itemData.dir,
      markerText: formatPointMarker(i, markerType, itemsCount, false),
      layout: itemData.layout,
      nodeX,
      nodeY,
      nodeRadius: measured.nodeRadius,
      stemPoints: [
        { x: nodeX, y: nodeY },
        { x: stemEndX, y: nodeY },
      ],
      textX,
      textY,
      cardW: measured.sideCardW,
      slideDirX: isRightSide ? 22 : -22,
      slideDirY: 0,
      accentSide: isRightSide ? 'left' : 'right',
      keywordTimes: kwTimes,
    });

    curY += itemData.rowH + effectiveGapY;
  }

  return {
    schedule,
    posBox,
    shape,
    orientation: 'vertical',
    baseDir,
    fontFamily,
    fontSize: finalFontSize,
    nodeRadius: measured.nodeRadius,
    titleText: rawTitle,
    titleDirection: baseDir,
    titleLayout: measured.titleLayout,
    titleX: innerX,
    titleY: innerY,
    nodes,
    segments: [],
    allKeywordTimes,
  };
}

/**
 * Builds the Single-Side Vertical Timeline Scene.
 */
function buildSingleSideVerticalTimelineScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  shape: TimelinePathShape,
  textSide: 'left' | 'right'
): UnifiedTimelineScene {
  const hasLateralShape = shape === 'wave' || shape === 'zigzag' || shape === 'stepped';
  const spreadMult = clamp(custom.timelineSpread ?? 1.0, 0.6, 1.35);
  const stemMult = clamp(custom.timelineStemScale ?? 1.0, 0.5, 1.8);

  const { schedule, layout } = buildAutoFitPointsLayout({
    ctx,
    content,
    custom,
    size,
    styleId: 'pts_timeline',
    allowedArabicFonts: PTS_TIMELINE_CONFIG.allowedFonts,
    defaultArabicFont: PTS_TIMELINE_CONFIG.defaultQuoteFont,
    defaultEnglishFont: PTS_TIMELINE_CONFIG.defaultEnglishQuoteFont,
    fontWeight: PTS_TIMELINE_CONFIG.fonts.weight,
    minFontSize: PTS_TIMELINE_CONFIG.sizes.minFontSize,
    maxFontSize: PTS_TIMELINE_CONFIG.sizes.maxFontSize,
    lineHeightRatio: PTS_TIMELINE_CONFIG.sizes.lineHeightRatio,
    supportedMarkerTypes: PTS_TIMELINE_CONFIG.supportedMarkerTypes,
    defaultMarkerType: PTS_TIMELINE_CONFIG.defaultMarkerType,
    markerReserveFactor: (hasLateralShape ? 2.55 : 2.25) * clamp(stemMult, 0.75, 1.35),
    itemPadYFactor: 0.42,
    itemGapYFactor: 0.5 * spreadMult,
  });

  const posBox = getPointsPositionBox(
    custom.position || 'center',
    custom.format,
    size.baseWidth,
    size.baseHeight
  );
  const nodeRadius = Math.max(
    layout.items.length > 8 ? 11 : 15,
    Math.round(layout.fontSize * 0.64)
  );
  const lateralAmpX = hasLateralShape
    ? Math.max(12, Math.round(layout.fontSize * 0.42 * spreadMult))
    : 0;

  const isTextOnRight = textSide === 'right';
  const itemPadX = Math.round(layout.fontSize * 0.55);
  const markerReserveW = Math.round(
    layout.fontSize * (hasLateralShape ? 2.55 : 2.25) * clamp(stemMult, 0.75, 1.35)
  );
  const extraStemPush = Math.round((stemMult - 1.0) * 28);

  const isTitleLtr = layout.titleDirection === 'ltr';
  const titleOriginX = layout.titleLayout
    ? isTitleLtr
      ? layout.boxX + Math.round(layout.boxW * 0.04)
      : layout.boxX +
        layout.boxW -
        Math.round(layout.boxW * 0.04) -
        layout.titleLayout.boxWidth
    : layout.boxX;

  const nodes: PositionedTimelineNode[] = [];
  for (let i = 0; i < layout.items.length; i++) {
    const slot = layout.items[i];
    const xSign = i % 2 === 0 ? -1 : 1;

    const spineBaseX = isTextOnRight
      ? slot.slotX + itemPadX + markerReserveW * 0.42
      : slot.slotX + slot.slotW - itemPadX - markerReserveW * 0.42;
    const nodeX = Math.round(spineBaseX + xSign * lateralAmpX);
    const nodeY = Math.round(slot.markerCenterY);

    const textX = isTextOnRight
      ? slot.slotX + itemPadX + markerReserveW + extraStemPush
      : slot.slotX + itemPadX - extraStemPush;
    const stemEndX = isTextOnRight
      ? Math.round(textX - 10)
      : Math.round(textX + slot.textW + 10);

    nodes.push({
      sched: slot.sched,
      direction: slot.direction,
      markerText: slot.markerText,
      layout: slot.layout,
      nodeX,
      nodeY,
      nodeRadius,
      stemPoints: [
        { x: nodeX, y: nodeY },
        { x: stemEndX, y: nodeY },
      ],
      textX,
      textY: slot.textY,
      cardW: slot.textW,
      slideDirX: isTextOnRight ? 24 : -24,
      slideDirY: 0,
      accentSide: isTextOnRight ? 'left' : 'right',
      keywordTimes: slot.keywordTimes,
    });
  }

  return {
    schedule,
    posBox,
    shape,
    orientation: 'vertical',
    baseDir: layout.titleDirection,
    fontFamily: layout.fontFamily,
    fontSize: layout.fontSize,
    nodeRadius,
    titleText: layout.titleText,
    titleDirection: layout.titleDirection,
    titleLayout: layout.titleLayout,
    titleX: titleOriginX,
    titleY: layout.titleY,
    nodes,
    segments: [],
    allKeywordTimes: layout.allKeywordTimes,
  };
}

/**
 * Applies global and per-point size/position adjustments and reconstructs all connector stems
 * and inter-node timeline segments so the path flows smoothly through moved nodes.
 */
function applyTimelineUserAdjustments(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  scene: UnifiedTimelineScene,
  custom: StyleCustomization,
  size: RenderSize
): UnifiedTimelineScene {
  const { baseWidth: W, baseHeight: H } = size;
  const globalNodeScale = clamp(custom.timelineNodeScale ?? 1.0, 0.6, 1.6);
  const globalDx = Math.round(clamp(custom.timelineOffsetX ?? 0, -0.35, 0.35) * W);
  const globalDy = Math.round(clamp(custom.timelineOffsetY ?? 0, -0.35, 0.35) * H);

  scene.titleX += globalDx;
  scene.titleY += globalDy;
  if (scene.circleCenter) {
    scene.circleCenter = {
      x: scene.circleCenter.x + globalDx,
      y: scene.circleCenter.y + globalDy,
      r: scene.circleCenter.r,
    };
  }

  for (let i = 0; i < scene.nodes.length; i++) {
    const nd = scene.nodes[i];
    const item = nd.sched.item;
    const itemScale = clamp(item.itemScale ?? 1.0, 0.7, 1.4);
    const nodeDx = Math.round(item.nodeOffsetX ?? 0);
    const nodeDy = Math.round(item.nodeOffsetY ?? 0);
    const textDx = Math.round(item.textOffsetX ?? 0);
    const textDy = Math.round(item.textOffsetY ?? 0);

    nd.nodeRadius = clamp(
      Math.round(scene.nodeRadius * globalNodeScale * itemScale),
      10,
      54
    );

    if (Math.abs(itemScale - 1.0) > 0.02) {
      const scaledFont = clamp(Math.round(scene.fontSize * itemScale), 12, 58);
      nd.layout = layoutArabicQuote(ctx, {
        text: item.text,
        quotationMarks: 'none',
        fontFamily: scene.fontFamily,
        fontWeight: PTS_TIMELINE_CONFIG.fonts.weight,
        minFontSize: scaledFont,
        maxFontSize: scaledFont,
        fontSizeMultiplier: 1.0,
        keywordScaleMultiplier: 1.0,
        lineHeightRatio: PTS_TIMELINE_CONFIG.sizes.lineHeightRatio,
        boxX: 0,
        boxY: 0,
        boxWidth: nd.cardW,
        boxHeight: 2000,
        align: nd.layout.align,
        direction: nd.direction,
        verticalAlign: 'top',
      });
    }

    nd.nodeX += globalDx + nodeDx;
    nd.nodeY += globalDy + nodeDy;
    nd.textX += globalDx + nodeDx + textDx;
    nd.textY += globalDy + nodeDy + textDy;

    // Recompute articulated connector stem between final (nodeX, nodeY) and final text callout box
    const textCenterX = Math.round(nd.textX + nd.cardW * 0.5);
    const textCenterY = Math.round(nd.textY + nd.layout.totalHeight * 0.5);

    if (nd.accentSide === 'top' || nd.accentSide === 'bottom') {
      const targetY =
        nd.accentSide === 'top'
          ? Math.round(nd.textY - 10)
          : Math.round(nd.textY + nd.layout.totalHeight + 10);
      if (Math.abs(textCenterX - nd.nodeX) <= 6) {
        nd.stemPoints = [
          { x: nd.nodeX, y: nd.nodeY },
          { x: textCenterX, y: targetY },
        ];
      } else {
        const midY = Math.round(lerp(nd.nodeY, targetY, 0.55));
        nd.stemPoints = [
          { x: nd.nodeX, y: nd.nodeY },
          { x: nd.nodeX, y: midY },
          { x: textCenterX, y: midY },
          { x: textCenterX, y: targetY },
        ];
      }
    } else {
      const targetX =
        nd.accentSide === 'left'
          ? Math.round(nd.textX - 10)
          : Math.round(nd.textX + nd.cardW + 10);
      if (Math.abs(textCenterY - nd.nodeY) <= 6) {
        nd.stemPoints = [
          { x: nd.nodeX, y: nd.nodeY },
          { x: targetX, y: textCenterY },
        ];
      } else {
        const midX = Math.round(lerp(nd.nodeX, targetX, 0.45));
        nd.stemPoints = [
          { x: nd.nodeX, y: nd.nodeY },
          { x: midX, y: textCenterY },
          { x: targetX, y: textCenterY },
        ];
      }
    }
  }

  // Rebuild inter-node timeline segments through the final node positions
  const segments: PathPoint[][] = [];
  if (scene.shape === 'circle' && scene.circleCenter) {
    const { x: cx, y: cy } = scene.circleCenter;
    for (let i = 0; i < scene.nodes.length - 1; i++) {
      const n0 = scene.nodes[i];
      const n1 = scene.nodes[i + 1];
      const r0 = Math.max(16, Math.hypot(n0.nodeX - cx, n0.nodeY - cy));
      const r1 = Math.max(16, Math.hypot(n1.nodeX - cx, n1.nodeY - cy));
      const a0 = Math.atan2(n0.nodeY - cy, n0.nodeX - cx);
      let a1 = Math.atan2(n1.nodeY - cy, n1.nodeX - cx);
      let delta = a1 - a0;
      while (delta > Math.PI) delta -= Math.PI * 2;
      while (delta < -Math.PI) delta += Math.PI * 2;
      a1 = a0 + delta;

      const segPts: PathPoint[] = [];
      const arcSteps = 36;
      for (let s = 0; s <= arcSteps; s++) {
        const u = s / arcSteps;
        const ang = lerp(a0, a1, u);
        const rad = lerp(r0, r1, u);
        segPts.push({
          x: cx + Math.cos(ang) * rad,
          y: cy + Math.sin(ang) * rad,
        });
      }
      segments.push(segPts);
    }
  } else {
    const orient: 'horizontal' | 'vertical' =
      scene.orientation === 'horizontal' ? 'horizontal' : 'vertical';
    const waveMargin = orient === 'horizontal' ? 26 : 20;
    for (let i = 0; i < scene.nodes.length - 1; i++) {
      segments.push(
        buildSegmentPolyline(
          { x: scene.nodes[i].nodeX, y: scene.nodes[i].nodeY },
          { x: scene.nodes[i + 1].nodeX, y: scene.nodes[i + 1].nodeY },
          scene.shape,
          i,
          orient,
          waveMargin
        )
      );
    }
  }

  scene.segments = segments;
  return scene;
}

function buildUnifiedTimelineScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
): UnifiedTimelineScene {
  const shape = resolveTimelineShape(custom);
  const effectiveOrientation = resolveEffectiveTimelineOrientation(
    custom,
    size.baseWidth,
    size.baseHeight
  );

  let baseScene: UnifiedTimelineScene;

  if (shape === 'circle') {
    baseScene = buildCircleTimelineScene(ctx, content, custom, size, effectiveOrientation);
  } else if (effectiveOrientation === 'horizontal') {
    baseScene = buildHorizontalTimelineScene(ctx, content, custom, size, shape);
  } else {
    const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
    const rawItems: PointsItem[] =
      content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
    const combinedText = [rawTitle, ...rawItems.map((it) => it.text)].join(' ');
    const baseDir: ResolvedTextDirection =
      custom.textDirection && custom.textDirection !== 'auto'
        ? custom.textDirection
        : detectTextDirection(combinedText, 'auto');

    const verticalSide = resolveEffectiveVerticalSide(
      custom,
      size.baseWidth,
      size.baseHeight,
      baseDir
    );

    if (verticalSide === 'alternating') {
      baseScene = buildAlternatingVerticalTimelineScene(ctx, content, custom, size, shape);
    } else {
      baseScene = buildSingleSideVerticalTimelineScene(
        ctx,
        content,
        custom,
        size,
        shape,
        verticalSide
      );
    }
  }

  const adjusted = applyTimelineUserAdjustments(ctx, baseScene, custom, size);
  const belowMinFont = adjusted.fontSize < PTS_TIMELINE_CONFIG.sizes.minFontSize;
  const autoTriggered = shouldTriggerAutoPointsCamera({
    belowMinFont,
    finalFontSize: adjusted.fontSize,
    minFontSize: PTS_TIMELINE_CONFIG.sizes.minFontSize,
    itemsCount: adjusted.nodes.length,
    boxW: adjusted.posBox.boxWidth,
    frameW: size.baseWidth,
  });
  const cameraActive = isPointsCameraActive(custom, 'pts_timeline', autoTriggered);
  if (cameraActive && adjusted.schedule.pullBackStart === undefined) {
    const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
    const rawItems: PointsItem[] =
      content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
    const timing: PointsTimingConfig = custom.pointsTiming || DEFAULT_POINTS_TIMING;
    const camSchedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_timeline', {
      cameraActive: true,
    });
    adjusted.schedule = camSchedule;
    for (let i = 0; i < adjusted.nodes.length && i < camSchedule.items.length; i++) {
      adjusted.nodes[i].sched = camSchedule.items[i];
    }
  }
  adjusted.belowMinFont = belowMinFont;
  adjusted.cameraActive = cameraActive;
  return adjusted;
}

function getTimelineCardBounds(
  nd: PositionedTimelineNode,
  drawX: number,
  drawY: number
): { boxX: number; boxY: number; boxW: number; boxH: number } {
  const padBx = 16;
  const padBy = 11;
  const boxW = Math.min(
    nd.cardW + padBx * 2,
    Math.ceil(nd.layout.maxLineWidth) + padBx * 2 + 14
  );
  const boxX =
    nd.layout.align === 'center'
      ? drawX + (nd.cardW - boxW) * 0.5
      : nd.layout.align === 'left'
        ? drawX - padBx
        : drawX + nd.cardW - boxW + padBx;
  const boxY = drawY - padBy;
  const boxH = Math.ceil(nd.layout.totalHeight) + padBy * 2;
  return { boxX, boxY, boxW, boxH };
}

/**
 * Returns the interactive hit-test bounding boxes for all nodes and text callout cards
 * in base canvas coordinates (1920x1080 or 1080x1920) for direct mouse/touch dragging.
 */
export function getPtsTimelineInteractiveTargets(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
): TimelineInteractiveTarget[] {
  const scene = buildUnifiedTimelineScene(ctx, content, custom, size);
  return scene.nodes.map((nd, index) => {
    const { boxX, boxY, boxW, boxH } = getTimelineCardBounds(nd, nd.textX, nd.textY);
    return {
      index,
      id: nd.sched.item.id,
      nodeX: nd.nodeX,
      nodeY: nd.nodeY,
      nodeRadius: Math.round(nd.nodeRadius * 1.45),
      textBoxX: boxX,
      textBoxY: boxY,
      textBoxW: boxW,
      textBoxH: boxH,
    };
  });
}

/**
 * Rounds interior sharp bends of a polyline via deterministic quadratic Bezier fillets
 * while preserving exact start and end coordinates.
 */
function roundPolylineCorners(points: PathPoint[], cornerRadius: number = 18): PathPoint[] {
  if (points.length <= 2) return points;
  const out: PathPoint[] = [points[0]];
  const arcSteps = 7;

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];

    const v1x = curr.x - prev.x;
    const v1y = curr.y - prev.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;

    const len1 = Math.hypot(v1x, v1y);
    const len2 = Math.hypot(v2x, v2y);

    if (len1 < 2 || len2 < 2) {
      out.push(curr);
      continue;
    }

    const r = Math.min(cornerRadius, len1 * 0.42, len2 * 0.42);
    const enterPt: PathPoint = {
      x: curr.x - (v1x / len1) * r,
      y: curr.y - (v1y / len1) * r,
    };
    const exitPt: PathPoint = {
      x: curr.x + (v2x / len2) * r,
      y: curr.y + (v2y / len2) * r,
    };

    out.push(enterPt);
    for (let s = 1; s < arcSteps; s++) {
      const u = s / arcSteps;
      const inv = 1 - u;
      out.push({
        x: inv * inv * enterPt.x + 2 * inv * u * curr.x + u * u * exitPt.x,
        y: inv * inv * enterPt.y + 2 * inv * u * curr.y + u * u * exitPt.y,
      });
    }
    out.push(exitPt);
  }

  out.push(points[points.length - 1]);
  return out;
}

function measurePolylineLength(points: PathPoint[]): number {
  let len = 0;
  for (let i = 1; i < points.length; i++) {
    len += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  return len;
}

function samplePolylineAtDistance(
  points: PathPoint[],
  targetDist: number
): { x: number; y: number; angle: number } {
  if (points.length === 0) return { x: 0, y: 0, angle: 0 };
  if (points.length === 1) return { x: points[0].x, y: points[0].y, angle: 0 };

  let acc = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + segLen >= targetDist || i === points.length - 1) {
      const u = segLen > 0.001 ? clamp((targetDist - acc) / segLen, 0, 1) : 0;
      return {
        x: lerp(a.x, b.x, u),
        y: lerp(a.y, b.y, u),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
      };
    }
    acc += segLen;
  }

  const last = points[points.length - 1];
  const prev = points[points.length - 2];
  return {
    x: last.x,
    y: last.y,
    angle: Math.atan2(last.y - prev.y, last.x - prev.x),
  };
}

function slicePolylineAtProgress(
  points: PathPoint[],
  p: number
): { sliced: PathPoint[]; head: PathPoint } {
  if (points.length === 0) {
    return { sliced: [], head: { x: 0, y: 0 } };
  }
  if (points.length === 1 || p <= 0) {
    return { sliced: [points[0]], head: points[0] };
  }
  if (p >= 1) {
    return { sliced: points, head: points[points.length - 1] };
  }

  const lengths: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x;
    const dy = points[i].y - points[i - 1].y;
    totalLen += Math.hypot(dx, dy);
    lengths.push(totalLen);
  }

  if (totalLen <= 0.001) {
    return { sliced: [points[0]], head: points[0] };
  }

  const targetLen = totalLen * clamp(p, 0, 1);
  const sliced: PathPoint[] = [points[0]];
  let head = points[0];

  for (let i = 1; i < points.length; i++) {
    const prevL = lengths[i - 1];
    const curL = lengths[i];
    if (targetLen >= curL) {
      sliced.push(points[i]);
      head = points[i];
    } else {
      const segLen = Math.max(0.0001, curL - prevL);
      const localU = clamp((targetLen - prevL) / segLen, 0, 1);
      head = {
        x: lerp(points[i - 1].x, points[i].x, localU),
        y: lerp(points[i - 1].y, points[i].y, localU),
      };
      sliced.push(head);
      break;
    }
  }

  return { sliced, head };
}

function tracePolylinePath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  pts: PathPoint[]
) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
}

function drawTravelingPathPulses(params: {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  revealedSegments: PathPoint[][];
  accentColor: string;
  secondaryColor: string;
  isGreen: boolean;
  isLight: boolean;
  t: number;
}) {
  const { ctx, revealedSegments, accentColor, secondaryColor, isGreen, isLight, t } = params;
  if (revealedSegments.length === 0) return;

  const combined: PathPoint[] = [];
  for (let i = 0; i < revealedSegments.length; i++) {
    const seg = revealedSegments[i];
    if (seg.length === 0) continue;
    for (let k = i === 0 ? 0 : 1; k < seg.length; k++) {
      combined.push(seg[k]);
    }
  }
  if (combined.length < 2) return;

  const totalLen = measurePolylineLength(combined);
  if (totalLen < 48) return;

  const pulseCount = totalLen > 420 ? 3 : 2;
  const trailLen = Math.min(44, totalLen * 0.16);

  ctx.save();
  for (let idx = 0; idx < pulseCount; idx++) {
    const phase = ((t * 0.34 + idx / pulseCount) % 1 + 1) % 1;
    const dist = phase * totalLen;
    const edgeFade = clamp(Math.min(phase * 7, (1 - phase) * 7), 0, 1);
    if (edgeFade <= 0.02) continue;

    const head = samplePolylineAtDistance(combined, dist);
    const tailDist = Math.max(0, dist - trailLen);
    const tail = samplePolylineAtDistance(combined, tailDist);
    const pulseColor = idx % 2 === 0 ? accentColor : secondaryColor;

    if (isGreen) {
      const beadR = 3.2 * edgeFade + 1.0;
      ctx.fillStyle = PTS_TIMELINE_CONFIG.colors.chromaOutline;
      ctx.beginPath();
      ctx.arc(head.x, head.y, beadR + 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(head.x, head.y, beadR, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    // Tapered glowing energy trail
    const cometGrad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
    cometGrad.addColorStop(0, hexToRgba(pulseColor, 0));
    cometGrad.addColorStop(0.55, hexToRgba(pulseColor, (isLight ? 0.55 : 0.72) * edgeFade));
    cometGrad.addColorStop(
      1,
      isLight ? hexToRgba(pulseColor, 0.92 * edgeFade) : `rgba(255, 255, 255, ${(0.95 * edgeFade).toFixed(3)})`
    );

    ctx.save();
    ctx.lineCap = 'round';
    ctx.shadowColor = pulseColor;
    ctx.shadowBlur = isLight ? 8 : 14;
    ctx.strokeStyle = cometGrad;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(tail.x, tail.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();

    // Bright luminous droplet head
    ctx.fillStyle = isLight
      ? hexToRgba(pulseColor, 0.96 * edgeFade)
      : `rgba(255, 255, 255, ${(0.96 * edgeFade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawNodeArrivalShockwaves(params: {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  nodeX: number;
  nodeY: number;
  radius: number;
  startTime: number;
  ringColor: string;
  secondaryColor: string;
  isGreen: boolean;
  isLight: boolean;
  t: number;
}) {
  const { ctx, nodeX, nodeY, radius, startTime, ringColor, secondaryColor, isGreen, isLight, t } =
    params;

  const ripples: { rp: number; color: string; maxMult: number }[] = [
    { rp: progress(t, startTime, startTime + 0.74), color: ringColor, maxMult: 2.38 },
    { rp: progress(t, startTime + 0.14, startTime + 0.92), color: secondaryColor, maxMult: 2.02 },
  ];

  for (const rSpec of ripples) {
    if (rSpec.rp <= 0.005 || rSpec.rp >= 0.995) continue;
    const e = easeOutCubic(rSpec.rp);
    const rr = lerp(radius * 0.96, radius * (isGreen ? 1.82 : rSpec.maxMult), e);

    ctx.save();
    if (isGreen) {
      const solidWidth = Math.max(0, lerp(3.4, 0, rSpec.rp));
      if (solidWidth > 0.4) {
        ctx.strokeStyle = rSpec.color;
        ctx.lineWidth = solidWidth;
        ctx.beginPath();
        ctx.arc(nodeX, nodeY, rr, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const alpha = Math.pow(1 - rSpec.rp, 1.85) * (isLight ? 0.56 : 0.72);
      ctx.strokeStyle = hexToRgba(rSpec.color, alpha);
      ctx.lineWidth = lerp(2.8, 0.8, rSpec.rp);
      ctx.shadowColor = rSpec.color;
      ctx.shadowBlur = isLight ? 6 : 12;
      ctx.beginPath();
      ctx.arc(nodeX, nodeY, rr, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawLuxuryTimelineNode(params: {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  nodeX: number;
  nodeY: number;
  radius: number;
  scale: number;
  ringColor: string;
  secondaryColor: string;
  nodeCoreBg: string;
  textColor: string;
  markerText: string;
  fontFamily: string;
  direction: ResolvedTextDirection;
  isCurrentActive: boolean;
  isGreen: boolean;
  isBlack: boolean;
  isLight?: boolean;
  t: number;
  staticReveal?: boolean;
}) {
  const {
    ctx,
    nodeX,
    nodeY,
    radius,
    scale,
    ringColor,
    secondaryColor,
    nodeCoreBg,
    textColor,
    markerText,
    fontFamily,
    direction,
    isCurrentActive,
    isGreen,
    isBlack,
    isLight = false,
    t,
    staticReveal = false,
  } = params;

  if (scale <= 0.01) return;

  ctx.save();
  ctx.translate(nodeX, nodeY);
  ctx.scale(scale, scale);

  const outerHaloR = Math.round(radius * 1.36);
  const innerCoreR = Math.round(radius * 0.75);

  if (isGreen) {
    ctx.fillStyle = PTS_TIMELINE_CONFIG.colors.chromaOutline;
    ctx.beginPath();
    ctx.arc(4, 4, outerHaloR + 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, outerHaloR + 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Layer 1: Outer orbital halo ring + rotating active energy arcs + 4 cardinal micro-ticks
  ctx.save();
  const rotAngle = staticReveal ? 0.35 : isCurrentActive ? t * 0.65 : 0.35;
  ctx.rotate(rotAngle);
  ctx.strokeStyle = isGreen
    ? ringColor
    : hexToRgba(ringColor, isCurrentActive ? (isLight ? 0.68 : 0.60) : (isLight ? 0.34 : 0.25));
  ctx.lineWidth = isGreen ? 2 : 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, outerHaloR, 0, Math.PI * 2);
  ctx.stroke();

  if (isCurrentActive && !isGreen) {
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, outerHaloR, -0.35, 0.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, outerHaloR, Math.PI - 0.35, Math.PI + 0.75);
    ctx.stroke();
  }

  const tickLen = Math.max(3, Math.round(radius * 0.19));
  ctx.strokeStyle = isCurrentActive ? ringColor : secondaryColor;
  ctx.lineWidth = 2;
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const tx0 = Math.cos(a) * (outerHaloR - tickLen * 0.5);
    const ty0 = Math.sin(a) * (outerHaloR - tickLen * 0.5);
    const tx1 = Math.cos(a) * (outerHaloR + tickLen * 0.5);
    const ty1 = Math.sin(a) * (outerHaloR + tickLen * 0.5);
    ctx.beginPath();
    ctx.moveTo(tx0, ty0);
    ctx.lineTo(tx1, ty1);
    ctx.stroke();
  }
  ctx.restore();

  // Layer 2: Main bezel disc + luminous glass dome highlight
  ctx.save();
  if (!isGreen) {
    ctx.shadowColor = isLight ? hexToRgba(ringColor, 0.42) : ringColor;
    ctx.shadowBlur = isCurrentActive ? (isLight ? 16 : 22) : (isLight ? 8 : 11);
  }
  ctx.fillStyle = isBlack ? '#05070E' : isGreen ? PTS_TIMELINE_CONFIG.colors.bgDark : nodeCoreBg;
  ctx.strokeStyle = ringColor;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  if (!isGreen) {
    const domeGrad = ctx.createRadialGradient(
      -radius * 0.32,
      -radius * 0.36,
      radius * 0.05,
      0,
      0,
      radius
    );
    domeGrad.addColorStop(
      0,
      isLight
        ? 'rgba(255, 255, 255, 0.72)'
        : hexToRgba(ringColor, isCurrentActive ? 0.30 : 0.16)
    );
    domeGrad.addColorStop(0.55, hexToRgba(secondaryColor, isCurrentActive ? 0.10 : 0.04));
    domeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 1.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.stroke();
  ctx.restore();

  // Layer 3: Inner specular accent ring
  ctx.strokeStyle = hexToRgba(secondaryColor, isGreen ? 0.85 : isCurrentActive ? 0.72 : 0.45);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, innerCoreR, 0, Math.PI * 2);
  ctx.stroke();

  // Layer 4: Marker numeral / icon
  if (markerText) {
    const nodeTextScale = markerText.length >= 2 ? 0.74 : 0.92;
    applyStudioCanvasTextProps(
      ctx,
      fontFamily,
      800,
      Math.round(radius * nodeTextScale),
      direction
    );
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = textColor;
    ctx.fillText(markerText, 0, 1);
  } else {
    ctx.fillStyle = ringColor;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(4, radius * 0.32), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawTimelineProgressHead(params: {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  head: PathPoint;
  accentColor: string;
  secondaryColor: string;
  isGreen: boolean;
  t: number;
}) {
  const { ctx, head, accentColor, secondaryColor, isGreen, t } = params;
  const pulse = 1 + 0.15 * Math.sin(t * 7.5);
  const outerR = 11.5 * pulse;
  const innerR = 5.4;

  ctx.save();
  ctx.translate(head.x, head.y);

  if (isGreen) {
    ctx.fillStyle = PTS_TIMELINE_CONFIG.colors.chromaOutline;
    ctx.beginPath();
    ctx.arc(2.5, 2.5, outerR + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const bloom = ctx.createRadialGradient(0, 0, 1, 0, 0, outerR * 2.1);
    bloom.addColorStop(0, hexToRgba(accentColor, 0.52));
    bloom.addColorStop(0.55, hexToRgba(secondaryColor, 0.18));
    bloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 0, outerR * 2.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = accentColor;
    ctx.shadowBlur = 16;
  }

  ctx.save();
  ctx.rotate(t * 2.4);
  ctx.strokeStyle = secondaryColor;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 1.45);
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, outerR * 1.24, Math.PI * 0.2, Math.PI * 0.95);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.restore();
}

export function getPtsTimelineEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void timeline;
  const scene = buildUnifiedTimelineScene(ctx, content, custom, size);
  return {
    enterStart: scene.schedule.introDuration,
    itemTimes: scene.schedule.itemTimes,
    keywordTimes: scene.allKeywordTimes,
  };
}

export const renderPtsTimeline: PureStyleRenderer = (
  ctx,
  t,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
) => {
  void timeline;
  const { baseWidth: W, baseHeight: H } = size;
  const bgMode = resolveBackgroundMode(custom);
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';
  const theme = resolveTimelineTheme(custom);
  const palette = TIMELINE_THEME_PALETTES[theme] || TIMELINE_THEME_PALETTES.light;
  const isLight = !isGreen && !isBlack && theme === 'light';

  const upperAccent = (custom.accentColor || '').toUpperCase();
  const hasCustomAccent =
    Boolean(upperAccent) &&
    upperAccent !== '#6FA8FF' &&
    upperAccent !== '#4DD8FF' &&
    upperAccent !== '#1E40AF';
  const accentStart = hasCustomAccent
    ? custom.accentColor!
    : isGreen || isBlack
      ? PTS_TIMELINE_CONFIG.colors.gradStart
      : palette.accentStart;
  const accentEnd =
    isGreen || isBlack ? PTS_TIMELINE_CONFIG.colors.gradEnd : palette.accentEnd;
  const upperKeyword = (custom.keywordColor || '').toUpperCase();
  const hasCustomKeyword =
    Boolean(upperKeyword) && upperKeyword !== '#FFD166' && upperKeyword !== '#1E40AF';
  const keywordColor = hasCustomKeyword
    ? custom.keywordColor!
    : isGreen || isBlack
      ? PTS_TIMELINE_CONFIG.colors.keyword
      : palette.defaultKeyword;
  const textColor =
    isGreen || isBlack ? PTS_TIMELINE_CONFIG.colors.textPrimary : palette.textColor;
  const highlightCurrent = custom.pointsHighlightCurrent ?? true;
  const chromaOutline = PTS_TIMELINE_CONFIG.colors.chromaOutline;

  // 1. Background — In Green mode, 100% pure #00FF00 with NO full-box dark container panel
  ctx.save();
  if (isGreen) {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (isBlack) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bgCanvas = getCachedPtsTimelineBackdrop(
      W,
      H,
      accentStart,
      theme,
      custom.harmonizeBackground === true
    );
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }

  const scene = buildUnifiedTimelineScene(ctx, content, custom, size);
  const { schedule, nodes, segments } = scene;

  const staticReveal = isPointsStaticRevealActive(custom, 'pts_timeline');
  const introP = staticReveal
    ? 1
    : easeOutCubic(progress(t, 0.04, schedule.introDuration * 0.85));
  const exitP = progress(t, schedule.exitStart, schedule.totalDuration);
  const exitFactor = 1 - easeInCubic(exitP);
  const masterAlpha = clamp(introP * exitFactor, 0, 1);

  if (masterAlpha <= 0.005) {
    ctx.restore();
    return;
  }

  ctx.globalAlpha = masterAlpha;

  // Deterministic Points Camera (content layer only — backdrop never moves)
  const camViewportBox: PointsCameraBox = {
    x: scene.posBox.boxX,
    y: scene.posBox.boxY,
    w: scene.posBox.boxWidth,
    h: scene.posBox.boxHeight,
  };
  const camItems: PointsCameraItemBox[] = nodes.map((nd) => {
    const nr = nd.nodeRadius + 20;
    const nodeBox: PointsCameraBox = {
      x: nd.nodeX - nr,
      y: nd.nodeY - nr,
      w: nr * 2,
      h: nr * 2,
    };
    const bounds = getTimelineCardBounds(nd, nd.textX, nd.textY);
    const calloutBox: PointsCameraBox = {
      x: bounds.boxX - 4,
      y: bounds.boxY - 4,
      w: bounds.boxW + 8,
      h: bounds.boxH + 8,
    };
    const merged = computeUnionBox([nodeBox, calloutBox]);
    return {
      ...merged,
      startTime: nd.sched.startTime,
      revealEnd: nd.sched.revealEnd,
    };
  });
  const titleCamBox: PointsCameraBox | null =
    scene.titleLayout && scene.titleText.length > 0
      ? {
          x: scene.titleX,
          y: scene.titleY,
          w: scene.titleLayout.boxWidth,
          h: scene.titleLayout.totalHeight + 18,
        }
      : null;
  const fullCamBounds = computeUnionBox(
    titleCamBox ? [titleCamBox, ...camItems] : camItems
  );
  const cam = samplePointsCamera({
    items: camItems,
    fullBounds: fullCamBounds,
    viewportBox: camViewportBox,
    frameW: W,
    frameH: H,
    schedule,
    zoom: resolvePointsCameraZoom(custom),
    t,
    active: Boolean(scene.cameraActive),
    titleBox: titleCamBox,
  });
  withPointsCameraLayer(ctx, cam, { frameW: W, frameH: H, pixelScale: size.scale, bgMode }, (ctx) => {

  // 2. Optional Title + Luminous Underline Accent Rule
  if (scene.titleLayout && scene.titleText.length > 0) {
    const titleP = staticReveal ? 1 : easeOutCubic(progress(t, 0.1, 0.5));
    drawPointTextWithWipeAndKeywords({
      ctx,
      layout: scene.titleLayout,
      originX: scene.titleX,
      originY: scene.titleY,
      wipeProgress: titleP,
      textColor,
      keywordColor,
      underlineKeywords: true,
      outlineColor: isGreen ? chromaOutline : undefined,
      outlineWidth: isGreen ? 3.2 : undefined,
      hardShadowOffset: isGreen ? 4 : 0,
    });

    const ruleW = Math.min(240, Math.max(90, scene.titleLayout.maxLineWidth * 0.42)) * titleP;
    if (ruleW > 8) {
      const ruleCx =
        scene.titleLayout.align === 'center'
          ? scene.titleX + scene.titleLayout.boxWidth * 0.5
          : scene.titleLayout.align === 'left'
            ? scene.titleX + ruleW * 0.5
            : scene.titleX + scene.titleLayout.boxWidth - ruleW * 0.5;
      const ruleY = scene.titleY + scene.titleLayout.totalHeight + 8;

      ctx.save();
      ctx.lineCap = 'round';
      if (isGreen) {
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(ruleCx - ruleW * 0.5, ruleY);
        ctx.lineTo(ruleCx + ruleW * 0.5, ruleY);
        ctx.stroke();
      } else {
        ctx.shadowColor = accentStart;
        ctx.shadowBlur = isLight ? 6 : 12;
      }
      const ruleGrad = ctx.createLinearGradient(
        ruleCx - ruleW * 0.5,
        ruleY,
        ruleCx + ruleW * 0.5,
        ruleY
      );
      ruleGrad.addColorStop(0, accentStart);
      ruleGrad.addColorStop(1, accentEnd);
      ctx.strokeStyle = ruleGrad;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ruleCx - ruleW * 0.5, ruleY);
      ctx.lineTo(ruleCx + ruleW * 0.5, ruleY);
      ctx.stroke();
      ctx.restore();
    }
  }

  if (nodes.length === 0) {
    return;
  }

  // 3. Decorative Orbital Compass Rings when shape === 'circle'
  if (scene.circleCenter) {
    const { x: cx, y: cy, r: cr } = scene.circleCenter;
    ctx.save();
    if (isGreen) {
      ctx.strokeStyle = chromaOutline;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.save();
      ctx.setLineDash([6, 8]);
      ctx.strokeStyle = hexToRgba(accentStart, isBlack ? 0.24 : isLight ? 0.28 : 0.22);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(18, cr * 0.62), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const hubGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, 18);
      hubGrad.addColorStop(0, hexToRgba(accentStart, isLight ? 0.42 : 0.48));
      hubGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hubGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hexToRgba(accentEnd, isLight ? 0.50 : 0.65);
      ctx.beginPath();
      ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 4. Dual-Rail Base Track + Active Glass-Fiber Progressive Path + Traveling Light Pulses
  const firstNode = nodes[0];
  const lastNode = nodes[nodes.length - 1];
  const pathGrad = ctx.createLinearGradient(
    firstNode.nodeX,
    firstNode.nodeY,
    lastNode.nodeX,
    lastNode.nodeY
  );
  pathGrad.addColorStop(0, accentStart);
  pathGrad.addColorStop(1, accentEnd);

  if (segments.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (isGreen) {
      for (const seg of segments) {
        ctx.save();
        ctx.translate(3, 3);
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 11;
        tracePolylinePath(ctx, seg);
        ctx.stroke();
        ctx.restore();

        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 11;
        tracePolylinePath(ctx, seg);
        ctx.stroke();

        ctx.strokeStyle = '#1E293B';
        ctx.lineWidth = 4;
        tracePolylinePath(ctx, seg);
        ctx.stroke();
      }
    } else {
      // Soft outer guide channel
      ctx.strokeStyle = hexToRgba(accentStart, isBlack ? 0.08 : isLight ? 0.12 : 0.08);
      ctx.lineWidth = 9;
      for (const seg of segments) {
        tracePolylinePath(ctx, seg);
        ctx.stroke();
      }

      // Crisp inner architectural rail
      ctx.strokeStyle = hexToRgba(accentStart, isBlack ? 0.26 : isLight ? 0.28 : 0.22);
      ctx.lineWidth = 2.8;
      for (const seg of segments) {
        tracePolylinePath(ctx, seg);
        ctx.stroke();
      }

      // Subtle milestone midpoint dot along each guide segment
      ctx.fillStyle = hexToRgba(accentEnd, isLight ? 0.34 : 0.36);
      for (const seg of segments) {
        if (seg.length >= 3) {
          const midPt = seg[Math.floor(seg.length * 0.5)];
          ctx.beginPath();
          ctx.arc(midPt.x, midPt.y, 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  let leadingHead: PathPoint = { x: firstNode.nodeX, y: firstNode.nodeY };
  const hasStartedFirst = t >= firstNode.sched.startTime - 0.1;
  const revealedSegments: PathPoint[][] = [];

  if ((staticReveal || hasStartedFirst) && segments.length > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (let i = 1; i < nodes.length; i++) {
      const nd = nodes[i];
      const seg = segments[i - 1];
      const segP = staticReveal
        ? 1
        : easeInOutCubic(
            progress(t, nd.sched.startTime - 0.18, nd.sched.startTime + 0.24)
          );
      if (segP <= 0.001) break;

      const { sliced, head } = slicePolylineAtProgress(seg, segP);
      leadingHead = head;

      if (sliced.length >= 2) {
        revealedSegments.push(sliced);

        if (isGreen) {
          ctx.strokeStyle = chromaOutline;
          ctx.lineWidth = 12;
          tracePolylinePath(ctx, sliced);
          ctx.stroke();

          ctx.strokeStyle = pathGrad;
          ctx.lineWidth = 5.5;
          tracePolylinePath(ctx, sliced);
          ctx.stroke();
        } else {
          // Outer luminous aura pass
          ctx.save();
          ctx.shadowColor = isLight ? hexToRgba(accentStart, 0.42) : accentStart;
          ctx.shadowBlur = isLight ? 10 : 18;
          ctx.strokeStyle = pathGrad;
          ctx.lineWidth = 5.6;
          tracePolylinePath(ctx, sliced);
          ctx.stroke();
          ctx.restore();

          // Bright optical-fiber inner filament
          ctx.strokeStyle = isLight
            ? 'rgba(255, 255, 255, 0.72)'
            : 'rgba(255, 255, 255, 0.44)';
          ctx.lineWidth = 1.6;
          tracePolylinePath(ctx, sliced);
          ctx.stroke();
        }
      }
    }
    ctx.restore();

    // Traveling light pulses continuously flowing along the active revealed path (hidden in calm static reveal)
    if (!staticReveal) {
      drawTravelingPathPulses({
        ctx,
        revealedSegments,
        accentColor: accentStart,
        secondaryColor: accentEnd,
        isGreen,
        isLight,
        t,
      });
    }
  }

  // 5. Render Revealed Nodes, Arrival Shockwaves, Curved Stems, Glass Cards & Text
  for (let i = 0; i < nodes.length; i++) {
    const nd = nodes[i];
    if (t < nd.sched.startTime) continue;

    const itemAlpha = getPointHighlightAlpha(
      t,
      i,
      schedule.items,
      highlightCurrent,
      0.45
    );
    const isCurrentActive =
      i === nodes.length - 1 || t < nodes[i + 1].sched.startTime;

    const itemFadeP = staticReveal
      ? easeInOutSine(progress(t, nd.sched.startTime, nd.sched.startTime + 0.32))
      : 1;
    if (staticReveal && itemFadeP <= 0.004) continue;

    const popP = progress(
      t,
      nd.sched.startTime,
      nd.sched.startTime + PTS_TIMELINE_CONFIG.timings.nodePopSec
    );
    const nodeScale = staticReveal ? 1 : easeOutBack(popP, 1.85);
    const slideP = staticReveal
      ? 1
      : easeOutCubic(
          progress(
            t,
            nd.sched.startTime + 0.05,
            nd.sched.startTime + PTS_TIMELINE_CONFIG.timings.textSlideSec
          )
        );

    // Unified single-accent node/card color across the entire timeline for calm editorial harmony
    const nodeColor = accentStart;
    const altColor = accentEnd;

    ctx.save();
    ctx.globalAlpha =
      isGreen && staticReveal
        ? itemFadeP >= 0.2
          ? masterAlpha
          : 0
        : masterAlpha * itemAlpha * itemFadeP;

    // 5a. Smooth Curved Connector Stem + Ringed Socket Anchor
    const smoothedStem = roundPolylineCorners(nd.stemPoints, 18);
    const { sliced: activeStem, head: stemTip } = slicePolylineAtProgress(
      smoothedStem,
      slideP
    );
    if (activeStem.length >= 2) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const stemFirst = activeStem[0];
      const stemLast = activeStem[activeStem.length - 1];
      const stemGrad = ctx.createLinearGradient(
        stemFirst.x,
        stemFirst.y,
        stemLast.x,
        stemLast.y
      );
      stemGrad.addColorStop(0, nodeColor);
      stemGrad.addColorStop(1, altColor);

      if (isGreen) {
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 8.2;
        tracePolylinePath(ctx, activeStem);
        ctx.stroke();

        ctx.strokeStyle = nodeColor;
        ctx.lineWidth = 2.8;
        tracePolylinePath(ctx, activeStem);
        ctx.stroke();
      } else {
        if (isCurrentActive) {
          ctx.save();
          ctx.shadowColor = nodeColor;
          ctx.shadowBlur = isLight ? 6 : 12;
          ctx.strokeStyle = stemGrad;
          ctx.lineWidth = 2.8;
          tracePolylinePath(ctx, activeStem);
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.strokeStyle = nodeColor;
          ctx.lineWidth = 2.4;
          tracePolylinePath(ctx, activeStem);
          ctx.stroke();
        }

        // Delicate specular core along the stem
        ctx.strokeStyle = isLight
          ? 'rgba(255, 255, 255, 0.55)'
          : 'rgba(255, 255, 255, 0.28)';
        ctx.lineWidth = 0.95;
        tracePolylinePath(ctx, activeStem);
        ctx.stroke();
      }

      if (slideP > 0.25) {
        if (isGreen) {
          ctx.fillStyle = chromaOutline;
          ctx.beginPath();
          ctx.arc(stemTip.x, stemTip.y, 7.2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = nodeColor;
          ctx.beginPath();
          ctx.arc(stemTip.x, stemTip.y, 4.2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = isBlack ? '#05070E' : palette.nodeCoreBg;
          ctx.strokeStyle = nodeColor;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(stemTip.x, stemTip.y, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = isLight ? nodeColor : '#FFFFFF';
          ctx.beginPath();
          ctx.arc(stemTip.x, stemTip.y, 2.0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 5b. Node Arrival Shockwave Ripples + Multi-Layered Glassmorphic Node
    if (!staticReveal) {
      drawNodeArrivalShockwaves({
        ctx,
        nodeX: nd.nodeX,
        nodeY: nd.nodeY,
        radius: nd.nodeRadius,
        startTime: nd.sched.startTime,
        ringColor: nodeColor,
        secondaryColor: altColor,
        isGreen,
        isLight,
        t,
      });
    }

    drawLuxuryTimelineNode({
      ctx,
      nodeX: nd.nodeX,
      nodeY: nd.nodeY,
      radius: nd.nodeRadius,
      scale: nodeScale,
      ringColor: nodeColor,
      secondaryColor: altColor,
      nodeCoreBg: palette.nodeCoreBg,
      textColor,
      markerText: nd.markerText,
      fontFamily: scene.fontFamily,
      direction: nd.direction,
      isCurrentActive,
      isGreen,
      isBlack,
      isLight,
      t,
      staticReveal,
    });

    // 5c. Modern Luminous Glassmorphic Card + Colored Side Accent Ribbon + Text Block
    const offsetX = nd.slideDirX * (1 - slideP);
    const offsetY = nd.slideDirY * (1 - slideP);
    const drawX = nd.textX + offsetX;
    const drawY = nd.textY + offsetY;

    ctx.save();
    ctx.globalAlpha *= slideP;

    const cardBounds = getTimelineCardBounds(nd, drawX, drawY);
    const { boxX, boxY, boxW, boxH } = cardBounds;

    if (!isBlack) {
      const cardRadius = 14;
      ctx.save();
      if (isGreen) {
        // Single roundRect path with outer chroma outline + 100% opaque high-contrast dark card + colored border
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, cardRadius);
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 6.5;
        ctx.stroke();

        ctx.fillStyle = '#0A0F1D';
        ctx.fill();

        ctx.strokeStyle = nodeColor;
        ctx.lineWidth = 2.0;
        ctx.stroke();
      } else {
        const harmonizeBg = custom.harmonizeBackground === true;
        const tlCardPalette = deriveHarmonizedCardPalette(nodeColor, {
          isLight,
          enabled: harmonizeBg,
          baseDarkHex: '#0F172A',
          alpha: isLight ? 0.94 : 0.86,
        });
        if (isLight) {
          ctx.shadowColor = isCurrentActive
            ? hexToRgba(nodeColor, 0.16)
            : harmonizeBg
              ? tlCardPalette.shadowTint
              : 'rgba(15, 23, 42, 0.06)';
          ctx.shadowBlur = isCurrentActive ? 16 : 9;
          ctx.shadowOffsetY = 4;
        } else if (isCurrentActive) {
          ctx.shadowColor = hexToRgba(nodeColor, 0.24);
          ctx.shadowBlur = 16;
          ctx.shadowOffsetY = 4;
        } else {
          ctx.shadowColor = harmonizeBg ? tlCardPalette.shadowTint : 'rgba(0, 0, 0, 0.28)';
          ctx.shadowBlur = 8;
          ctx.shadowOffsetY = 3;
        }

        // Unified calm editorial card base fill
        if (hasCustomAccent && harmonizeBg && !isLight) {
          const baseGrad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
          baseGrad.addColorStop(0, tlCardPalette.fillStart);
          baseGrad.addColorStop(0.55, tlCardPalette.fillMid);
          baseGrad.addColorStop(1, tlCardPalette.fillEnd);
          ctx.fillStyle = baseGrad;
        } else {
          ctx.fillStyle = palette.cardBaseFill;
        }
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, cardRadius);
        ctx.fill();
        ctx.restore();

        // Clipped subtle glass/paper wash + clean top specular edge (zero noisy side blotches)
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, cardRadius);
        ctx.clip();

        const glassWash = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
        glassWash.addColorStop(
          0,
          hasCustomAccent && isLight && harmonizeBg ? tlCardPalette.fillStart : palette.cardGradTop
        );
        glassWash.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
        glassWash.addColorStop(
          1,
          hasCustomAccent && isLight && harmonizeBg ? tlCardPalette.fillEnd : palette.cardGradBottom
        );
        ctx.fillStyle = glassWash;
        ctx.fillRect(boxX, boxY, boxW, boxH);

        const sheenGrad = ctx.createLinearGradient(boxX, boxY, boxX, boxY + boxH * 0.38);
        sheenGrad.addColorStop(
          0,
          isLight
            ? 'rgba(255, 255, 255, 0.72)'
            : `rgba(255, 255, 255, ${isCurrentActive ? 0.09 : 0.04})`
        );
        sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheenGrad;
        ctx.fillRect(boxX, boxY, boxW, boxH * 0.38);

        if (!isLight) {
          const tintX =
            nd.accentSide === 'left'
              ? boxX
              : nd.accentSide === 'right'
                ? boxX + boxW
                : boxX + boxW * 0.5;
          const tintY =
            nd.accentSide === 'top'
              ? boxY
              : nd.accentSide === 'bottom'
                ? boxY + boxH
                : boxY + boxH * 0.5;
          const sideGlow = ctx.createRadialGradient(
            tintX,
            tintY,
            2,
            tintX,
            tintY,
            Math.max(boxW, boxH) * 0.65
          );
          sideGlow.addColorStop(
            0,
            hexToRgba(nodeColor, isCurrentActive ? 0.11 : 0.04)
          );
          sideGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = sideGlow;
          ctx.fillRect(boxX, boxY, boxW, boxH);
        }
        ctx.restore();

        // Crisp hairline editorial border unified across all cards
        ctx.save();
        ctx.strokeStyle = isLight
          ? isCurrentActive
            ? hexToRgba(nodeColor, 0.55)
            : 'rgba(148, 163, 184, 0.42)'
          : isCurrentActive
            ? hexToRgba(nodeColor, 0.58)
            : 'rgba(148, 163, 184, 0.22)';
        ctx.lineWidth = isCurrentActive ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, boxW, boxH, cardRadius);
        ctx.stroke();
        ctx.restore();
      }
      if (isGreen) {
        ctx.restore();
      }
    }

    // Integrated Colored Side/Edge Accent Ribbon inside the modern card boundary
    ctx.save();
    ctx.lineCap = 'round';
    const ribbonThick = 4.5;
    const ribbonInset = 7.25;
    if (nd.accentSide === 'top' || nd.accentSide === 'bottom') {
      const rW = Math.min(92, Math.max(40, (isBlack ? nd.cardW : boxW) * 0.44)) * slideP;
      const rCx = isBlack ? drawX + nd.cardW * 0.5 : boxX + boxW * 0.5;
      const rY = isBlack
        ? nd.accentSide === 'top'
          ? drawY - 6
          : drawY + nd.layout.totalHeight + 6
        : nd.accentSide === 'top'
          ? boxY + ribbonInset
          : boxY + boxH - ribbonInset;

      const x0 = rCx - rW * 0.5;
      const x1 = rCx + rW * 0.5;
      const ribGrad = ctx.createLinearGradient(x0, rY, x1, rY);
      ribGrad.addColorStop(0, nodeColor);
      ribGrad.addColorStop(1, altColor);

      if (isGreen) {
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 8.0;
        ctx.beginPath();
        ctx.moveTo(x0, rY);
        ctx.lineTo(x1, rY);
        ctx.stroke();
      } else if (isCurrentActive) {
        ctx.shadowColor = nodeColor;
        ctx.shadowBlur = isLight ? 6 : 10;
      }

      ctx.strokeStyle = ribGrad;
      ctx.lineWidth = ribbonThick;
      ctx.beginPath();
      ctx.moveTo(x0, rY);
      ctx.lineTo(x1, rY);
      ctx.stroke();
    } else {
      const rH = Math.max(20, (isBlack ? nd.layout.totalHeight * 0.8 : boxH - 22)) * slideP;
      const rCy = isBlack ? drawY + nd.layout.totalHeight * 0.5 : boxY + boxH * 0.5;
      const rX = isBlack
        ? nd.accentSide === 'left'
          ? drawX - 8
          : drawX + nd.cardW + 8
        : nd.accentSide === 'left'
          ? boxX + ribbonInset
          : boxX + boxW - ribbonInset;

      const y0 = rCy - rH * 0.5;
      const y1 = rCy + rH * 0.5;
      const ribGrad = ctx.createLinearGradient(rX, y0, rX, y1);
      ribGrad.addColorStop(0, nodeColor);
      ribGrad.addColorStop(1, altColor);

      if (isGreen) {
        ctx.strokeStyle = chromaOutline;
        ctx.lineWidth = 8.0;
        ctx.beginPath();
        ctx.moveTo(rX, y0);
        ctx.lineTo(rX, y1);
        ctx.stroke();
      } else if (isCurrentActive) {
        ctx.shadowColor = nodeColor;
        ctx.shadowBlur = isLight ? 6 : 10;
      }

      ctx.strokeStyle = ribGrad;
      ctx.lineWidth = ribbonThick;
      ctx.beginPath();
      ctx.moveTo(rX, y0);
      ctx.lineTo(rX, y1);
      ctx.stroke();
    }
    ctx.restore();

    drawPointTextWithWipeAndKeywords({
      ctx,
      layout: nd.layout,
      originX: drawX,
      originY: drawY,
      wipeProgress: 1.0,
      textColor,
      keywordColor,
      underlineKeywords: true,
      outlineColor: isGreen ? chromaOutline : undefined,
      outlineWidth: isGreen ? 2.6 : undefined,
      hardShadowOffset: isGreen ? 3 : 0,
    });

    ctx.restore();
    ctx.restore();
  }

  // 6. Animated Progress Head (Leading Beacon) on top of the active path (hidden in calm static reveal)
  if (hasStartedFirst && !staticReveal) {
    drawTimelineProgressHead({
      ctx,
      head: leadingHead,
      accentColor: accentStart,
      secondaryColor: accentEnd,
      isGreen,
      t,
    });
  }

  });
  ctx.restore();
};
