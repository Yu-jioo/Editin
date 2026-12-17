import {
  ArabicFontFamily,
  BackgroundMode,
  CropState,
  EnglishFontFamily,
  HistoryCameraMode,
  HistoryDirectionMode,
  HistoryEraItem,
  HistoryEventImportance,
  HistoryEventItem,
  HistoryImageShape,
  HistoryStyleId,
  QuoteContent,
  RenderSize,
  ResolvedTextDirection,
  SceneEventTimes,
  StatsDigitMode,
  StyleCustomization,
  StyleLightPalette,
  TimelineConfig,
} from '../types';
import { drawCroppedImage } from '../utils/assetCache';
import {
  allHistoryEventsHaveSortKeys,
  clamp,
  computeHistorySchedule,
  DEFAULT_HISTORY_TIMING,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  formatHistoryDigits,
  getHistoryPositionBox,
  hexToRgba,
  HistorySceneSchedule,
  isGreenishColor,
  lerp,
  mixHexColor,
  progress,
  resolveHistoryEraSafeColor,
  resolveTextDirection,
  sanitizeHistoryEras,
  sanitizeHistoryEvents,
  ScheduledHistoryEvent,
} from '../utils/math';
import {
  applyStudioCanvasTextProps,
  ArabicQuoteLayout,
  drawBidiWord,
  layoutArabicQuote,
} from '../utils/textLayout';
import {
  computeSafeFrameBox,
  computeUnionBox,
  evaluateCinematicCameraTrajectory,
  frameCameraTarget,
  FramedCameraTarget,
  intersectCameraBoxes,
  PointsCameraBox,
  withCameraLayer,
} from './pointsCamera';

export const HISTORY_COMMON_ALLOWED_FONTS: ArabicFontFamily[] = [
  'Cairo',
  'Amiri',
  'Aref Ruqaa',
  'Aref Ruqaa Ink',
  'Noto Naskh Arabic',
  'Noto Kufi Arabic',
  'Readex Pro',
  'IBM Plex Sans Arabic',
  'Tajawal',
  'El Messiri',
  'Reem Kufi',
  'Katibeh',
  'Lalezar',
  'Rakkas',
  'Changa',
  'Almarai',
  'Almarai Bold',
  'Almarai ExtraBold',
  'KOMission Black',
  'Zain Rounded instance mob',
  '29LT Azahar Display AL TN Trial Bold',
  'Lifta Swash Fixed Regular',
  'Palestine Regular',
];

export const HISTORY_COMMON_ALLOWED_ENGLISH_FONTS: EnglishFontFamily[] = [
  'Plus Jakarta Sans',
  'Playfair Display',
  'Cormorant Garamond',
  'Lora',
  'Cinzel',
  'Outfit',
  'Manrope',
  'Oswald',
  'Bebas Neue',
  'Special Elite',
  'Share Tech Mono',
  'JetBrains Mono',
  'VT323',
];

export interface HistoryStyleThemeConfig {
  id: HistoryStyleId;
  defaultAccent: string;
  defaultKeywordColor: string;
  defaultFont: ArabicFontFamily;
  defaultEnglishFont: EnglishFontFamily;
  minDateFont: number;
  maxDateFont: number;
  minTitleFont: number;
  maxTitleFont: number;
  minDescFont: number;
  maxDescFont: number;
  lightPalette: StyleLightPalette;
  supportedBackgrounds: BackgroundMode[];
  recommendedBackground: BackgroundMode;
  hideDirectionSelector?: boolean;
}

export interface HistorySplinePoint {
  u: number;
  x: number;
  y: number;
  nx: number;
  ny: number;
  tx: number;
  ty: number;
}

export interface ComputedHistoryEraBand {
  id: string;
  name: string;
  color: string;
  u0: number;
  u1: number;
}

export interface ComputedHistoryNodeLayout {
  index: number;
  event: HistoryEventItem;
  formattedDate: string;
  u: number; // normalized [0..1] position along timeline spine
  nodeX: number;
  nodeY: number;
  side: -1 | 1; // -1 = above/right, +1 = below/left
  nodeRadius: number;
  anchorX: number; // point where stem meets card
  anchorY: number;
  cardBox: PointsCameraBox;
  focusBox: PointsCameraBox; // union of node + card for camera framing
  dateBox: PointsCameraBox;
  titleBox: PointsCameraBox;
  descBox: PointsCameraBox | null;
  imageBox: PointsCameraBox | null;
  imageShape: HistoryImageShape;
  dateLayout: ArabicQuoteLayout;
  titleLayout: ArabicQuoteLayout;
  descLayout: ArabicQuoteLayout | null;
}

export interface ComputedHistoryLayoutPlan {
  styleId: HistoryStyleId;
  frameW: number;
  frameH: number;
  isPortrait: boolean;
  region: PointsCameraBox & { effectivePosition: string; isCompact: boolean };
  workBox: PointsCameraBox;
  titleBannerBox: PointsCameraBox | null;
  titleBannerLayout: ArabicQuoteLayout | null;
  direction: 'horizontal-rtl' | 'vertical' | 'organic';
  spineStart: { x: number; y: number };
  spineEnd: { x: number; y: number };
  spineSamples: HistorySplinePoint[];
  nodes: ComputedHistoryNodeLayout[];
  eraBands: ComputedHistoryEraBand[];
  fullBounds: PointsCameraBox;
  belowMinFont: boolean;
  fontFamily: string;
  textDirection: ResolvedTextDirection;
  digits: StatsDigitMode;
}

export interface EvaluatedHistoryEventState {
  index: number;
  visible: boolean;
  nodePop: number; // 0..1 with easeOutBack
  dateReveal: number; // 0..1
  titleWipe: number; // 0..1
  descReveal: number; // 0..1
  focusBrightness: number; // 0.55..1.0
  isCurrentFocus: boolean;
}

export interface EvaluatedHistorySceneState {
  t: number;
  schedule: HistorySceneSchedule;
  introAlpha: number;
  exitAlpha: number;
  sceneAlpha: number;
  titleReveal: number;
  lineProgress: number; // 0..1 along spine u
  activeEventIndex: number;
  allBrightenFactor: number; // 0 during reveal, eases to 1 after last event settles
  events: EvaluatedHistoryEventState[];
  camera: {
    active: boolean;
    scale: number;
    focusX: number;
    focusY: number;
    viewportCenterX: number;
    viewportCenterY: number;
  };
}

/**
 * Resolves effective background mode for History styles.
 * Non-fullscreen positions disable 'style' background -> auto fallback to 'green'.
 * Unsupported style backgrounds (e.g. hist_scroll 'black') fall back safely.
 */
export function resolveEffectiveHistoryBackground(
  custom: StyleCustomization,
  supportedBackgrounds: BackgroundMode[] = ['style', 'green', 'black']
): {
  bgMode: BackgroundMode;
  isFullscreen: boolean;
} {
  const pos = custom.position || 'fullscreen';
  const effectivePos =
    custom.format === '9:16' && (pos === 'left' || pos === 'right') ? 'center' : pos;
  const isFullscreen = effectivePos === 'fullscreen';

  const rawRequested: BackgroundMode =
    custom.backgroundMode ?? (custom.greenScreen ? 'green' : 'style');

  let effective: BackgroundMode = rawRequested;
  if (!isFullscreen && effective === 'style') {
    effective = supportedBackgrounds.includes('green') ? 'green' : supportedBackgrounds[0];
  }
  if (!supportedBackgrounds.includes(effective)) {
    effective = supportedBackgrounds.includes('green') ? 'green' : supportedBackgrounds[0];
  }

  return { bgMode: effective, isFullscreen };
}

/**
 * Resolves safe theme colors for any History style across style / green / black modes.
 */
export function resolveHistoryColors(
  custom: StyleCustomization,
  cfg: HistoryStyleThemeConfig,
  bgMode: BackgroundMode
): {
  accent: string;
  keyword: string;
  textPrimary: string;
  textSecondary: string;
} {
  const guardGreen = (hex: string, fallback: string) => {
    const clean = (hex || '').trim() || fallback;
    if (bgMode === 'green' && isGreenishColor(clean)) return fallback;
    return clean;
  };

  const accent =
    bgMode === 'black'
      ? custom.accentColor || cfg.lightPalette.accent
      : guardGreen(custom.accentColor || cfg.defaultAccent, '#2F6BFF');
  const keyword =
    bgMode === 'black'
      ? custom.keywordColor || cfg.lightPalette.keyword
      : guardGreen(custom.keywordColor || cfg.defaultKeywordColor, '#FFD400');

  const textPrimary =
    bgMode === 'black' ? cfg.lightPalette.textPrimary : '#F8FAFC';
  const textSecondary =
    bgMode === 'black' ? cfg.lightPalette.textSecondary : '#CBD5E1';

  return { accent, keyword, textPrimary, textSecondary };
}

/**
 * Resolves Historical Timeline font cleanly respecting Arabic vs English text and user overrides.
 */
export function resolveHistoryFont(
  custom: StyleCustomization,
  cfg: HistoryStyleThemeConfig,
  sampleText: string
): { fontFamily: string; textDir: ResolvedTextDirection } {
  const textDir = resolveTextDirection(custom, sampleText);
  const fontFamily =
    custom.quoteFontOverride ||
    (textDir === 'ltr' ? cfg.defaultEnglishFont : cfg.defaultFont);
  return { fontFamily, textDir };
}

/**
 * Resolves camera mode and zoom safely.
 */
export function resolveHistoryCameraMode(custom?: StyleCustomization): HistoryCameraMode {
  const m = custom?.historyCamera;
  if (m === 'follow' || m === 'auto' || m === 'off') return m;
  return 'follow';
}

export function resolveHistoryCameraZoom(custom?: StyleCustomization): number {
  const z = custom?.historyCameraZoom;
  if (typeof z === 'number' && Number.isFinite(z)) {
    return clamp(z, 1.1, 2.2);
  }
  return 1.4;
}

/**
 * Computes normalized [0..1] coordinates for each event (equal or proportional)
 * and resolves era band [u0..u1] ranges cleanly.
 */
export function computeNormalizedHistoryPositions(
  events: HistoryEventItem[],
  eras: HistoryEraItem[],
  spacing: 'equal' | 'proportional',
  bgMode: BackgroundMode
): {
  nodeU: number[];
  eraBands: ComputedHistoryEraBand[];
} {
  const n = events.length;
  const canProp = allHistoryEventsHaveSortKeys(events);
  const useProp = spacing === 'proportional' && canProp;

  let nodeU: number[] = [];
  let minK = 0;
  let maxK = 1;

  if (useProp) {
    const keys = events.map((e) => e.sortKey as number);
    minK = Math.min(...keys);
    maxK = Math.max(...keys);
    if (Math.abs(maxK - minK) < 1e-6) {
      nodeU = events.map((_, i) => (n <= 1 ? 0.5 : i / (n - 1)));
    } else {
      nodeU = keys.map((k) => clamp((k - minK) / (maxK - minK), 0, 1));
      // Keep strict minimum visual separation so two super-close dates never collide
      const minGap = Math.min(0.075, 0.55 / Math.max(1, n - 1));
      // Sort indices by u to enforce gentle gap
      const order = nodeU.map((u, idx) => ({ u, idx })).sort((a, b) => a.u - b.u);
      for (let pass = 0; pass < 4; pass++) {
        for (let j = 1; j < order.length; j++) {
          const diff = order[j].u - order[j - 1].u;
          if (diff < minGap) {
            const shift = (minGap - diff) * 0.5;
            order[j - 1].u = clamp(order[j - 1].u - shift, 0, 1);
            order[j].u = clamp(order[j].u + shift, 0, 1);
          }
        }
        // Keep ends inside [0.02, 0.98] if squeezed
        if (order[0].u < 0) order[0].u = 0;
        if (order[order.length - 1].u > 1) order[order.length - 1].u = 1;
      }
      const adjusted = new Array<number>(n);
      for (const o of order) adjusted[o.idx] = o.u;
      nodeU = adjusted;
    }
  } else {
    nodeU = events.map((_, i) => (n <= 1 ? 0.5 : i / (n - 1)));
  }

  // Map eras onto [0..1]
  const eraBands: ComputedHistoryEraBand[] = [];
  if (eras.length > 0) {
    const validKeyPairs = events
      .map((ev, idx) => ({ k: ev.sortKey, u: nodeU[idx] }))
      .filter((p): p is { k: number; u: number } => typeof p.k === 'number' && Number.isFinite(p.k))
      .sort((a, b) => a.k - b.k);

    const mapYearToU = (year: number): number | null => {
      if (useProp && Math.abs(maxK - minK) > 1e-6) {
        return clamp((year - minK) / (maxK - minK), 0, 1);
      }
      if (validKeyPairs.length === 0) return null;
      if (validKeyPairs.length === 1) return validKeyPairs[0].u;
      if (year <= validKeyPairs[0].k) {
        const span = Math.max(1, validKeyPairs[1].k - validKeyPairs[0].k);
        const du = validKeyPairs[1].u - validKeyPairs[0].u;
        return clamp(validKeyPairs[0].u - ((validKeyPairs[0].k - year) / span) * du, 0, 1);
      }
      const last = validKeyPairs[validKeyPairs.length - 1];
      const prev = validKeyPairs[validKeyPairs.length - 2];
      if (year >= last.k) {
        const span = Math.max(1, last.k - prev.k);
        const du = last.u - prev.u;
        return clamp(last.u + ((year - last.k) / span) * du, 0, 1);
      }
      for (let i = 0; i < validKeyPairs.length - 1; i++) {
        const a = validKeyPairs[i];
        const b = validKeyPairs[i + 1];
        if (year >= a.k && year <= b.k) {
          const frac = (year - a.k) / Math.max(1e-6, b.k - a.k);
          return lerp(a.u, b.u, frac);
        }
      }
      return null;
    };

    for (let i = 0; i < eras.length; i++) {
      const era = eras[i];
      const mapped0 = mapYearToU(era.start);
      const mapped1 = mapYearToU(era.end);
      const u0 = mapped0 !== null ? mapped0 : clamp(i / eras.length, 0, 1);
      const u1 = mapped1 !== null ? mapped1 : clamp((i + 1) / eras.length, 0, 1);
      if (Math.abs(u1 - u0) < 0.015) continue;
      eraBands.push({
        id: era.id,
        name: era.name,
        color: resolveHistoryEraSafeColor(era.color, bgMode, i),
        u0: Math.min(u0, u1),
        u1: Math.max(u0, u1),
      });
    }
  }

  return { nodeU, eraBands };
}

/**
 * Evaluates a cubic Bezier curve at parameter t in [0..1].
 */
function sampleCubicBezier(
  p0: { x: number; y: number },
  p1: { x: number; y: number },
  p2: { x: number; y: number },
  p3: { x: number; y: number },
  t: number
): { x: number; y: number } {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;
  return {
    x: mt2 * mt * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t2 * t * p3.x,
    y: mt2 * mt * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t2 * t * p3.y,
  };
}

/**
 * Builds an arc-length-parameterized spine sample table along [0..1].
 */
function buildSpineSamples(
  direction: 'horizontal-rtl' | 'vertical' | 'organic',
  workBox: PointsCameraBox,
  isPortraitOrNarrow: boolean
): {
  samples: HistorySplinePoint[];
  start: { x: number; y: number };
  end: { x: number; y: number };
} {
  const count = 160;
  const rawPts: { x: number; y: number }[] = [];

  if (direction === 'horizontal-rtl') {
    const padX = Math.min(150, workBox.w * 0.095);
    const x0 = workBox.x + workBox.w - padX; // Oldest on RIGHT
    const x1 = workBox.x + padX; // Newest on LEFT
    const cy = workBox.y + workBox.h * 0.5;
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      rawPts.push({ x: lerp(x0, x1, f), y: cy });
    }
  } else if (direction === 'vertical') {
    const padY = Math.min(115, workBox.h * 0.085);
    const y0 = workBox.y + padY; // Oldest at TOP
    const y1 = workBox.y + workBox.h - padY; // Newest at BOTTOM
    const cx = workBox.x + workBox.w * 0.5;
    for (let i = 0; i <= count; i++) {
      const f = i / count;
      rawPts.push({ x: cx, y: lerp(y0, y1, f) });
    }
  } else {
    // Organic winding spline for hist_path
    if (isPortraitOrNarrow) {
      const padY = Math.min(110, workBox.h * 0.08);
      const y0 = workBox.y + padY;
      const y1 = workBox.y + workBox.h - padY;
      const cx = workBox.x + workBox.w * 0.5;
      const amp = Math.min(130, workBox.w * 0.16);
      const p0 = { x: cx + amp * 0.55, y: y0 };
      const p1 = { x: cx - amp * 1.15, y: lerp(y0, y1, 0.34) };
      const p2 = { x: cx + amp * 1.15, y: lerp(y0, y1, 0.68) };
      const p3 = { x: cx - amp * 0.45, y: y1 };
      for (let i = 0; i <= count; i++) {
        rawPts.push(sampleCubicBezier(p0, p1, p2, p3, i / count));
      }
    } else {
      const padX = Math.min(145, workBox.w * 0.09);
      const x0 = workBox.x + workBox.w - padX; // RIGHT -> LEFT
      const x1 = workBox.x + padX;
      const cy = workBox.y + workBox.h * 0.5;
      const amp = Math.min(140, workBox.h * 0.22);
      const p0 = { x: x0, y: cy + amp * 0.48 };
      const p1 = { x: lerp(x0, x1, 0.34), y: cy - amp * 1.15 };
      const p2 = { x: lerp(x0, x1, 0.68), y: cy + amp * 1.15 };
      const p3 = { x: x1, y: cy - amp * 0.42 };
      for (let i = 0; i <= count; i++) {
        rawPts.push(sampleCubicBezier(p0, p1, p2, p3, i / count));
      }
    }
  }

  // Arc-length reparameterization so u in [0..1] matches curve length accurately
  const cumLen: number[] = [0];
  let totalLen = 0;
  for (let i = 1; i < rawPts.length; i++) {
    totalLen += Math.hypot(rawPts[i].x - rawPts[i - 1].x, rawPts[i].y - rawPts[i - 1].y);
    cumLen.push(totalLen);
  }
  const safeTotal = Math.max(1, totalLen);

  const samples: HistorySplinePoint[] = [];
  for (let i = 0; i < rawPts.length; i++) {
    const prev = rawPts[Math.max(0, i - 1)];
    const next = rawPts[Math.min(rawPts.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const dLen = Math.max(1e-4, Math.hypot(dx, dy));
    const tx = dx / dLen;
    const ty = dy / dLen;
    samples.push({
      u: cumLen[i] / safeTotal,
      x: rawPts[i].x,
      y: rawPts[i].y,
      tx,
      ty,
      nx: -ty,
      ny: tx,
    });
  }

  return {
    samples,
    start: rawPts[0],
    end: rawPts[rawPts.length - 1],
  };
}

/**
 * Samples spine position and tangent/normal at normalized coordinate u in [0..1].
 */
export function sampleHistorySpineAtU(
  samples: HistorySplinePoint[],
  u: number
): HistorySplinePoint {
  if (samples.length === 0) {
    return { u: 0, x: 0, y: 0, tx: -1, ty: 0, nx: 0, ny: -1 };
  }
  const target = clamp(u, 0, 1);
  if (target <= samples[0].u) return samples[0];
  const last = samples[samples.length - 1];
  if (target >= last.u) return last;

  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    if (target >= a.u && target <= b.u) {
      const span = Math.max(1e-6, b.u - a.u);
      const f = (target - a.u) / span;
      const tx = lerp(a.tx, b.tx, f);
      const ty = lerp(a.ty, b.ty, f);
      const tLen = Math.max(1e-4, Math.hypot(tx, ty));
      return {
        u: target,
        x: lerp(a.x, b.x, f),
        y: lerp(a.y, b.y, f),
        tx: tx / tLen,
        ty: ty / tLen,
        nx: -ty / tLen,
        ny: tx / tLen,
      };
    }
  }
  return last;
}

/**
 * Resolves same-side 1D non-overlap along X (for horizontal) or Y (for vertical)
 * inside container bounds [minBound, maxBound].
 */
function resolve1DNonOverlap(
  rects: { index: number; pos: number; size: number }[],
  minBound: number,
  maxBound: number,
  gap: number
): Map<number, number> {
  const result = new Map<number, number>();
  if (rects.length === 0) return result;
  const sorted = [...rects].sort((a, b) => a.pos - b.pos);

  // Clamp individually first
  for (const r of sorted) {
    r.pos = clamp(r.pos, minBound, Math.max(minBound, maxBound - r.size));
  }

  // Push apart iteratively
  for (let pass = 0; pass < 10; pass++) {
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1];
      const cur = sorted[i];
      const minPos = prev.pos + prev.size + gap;
      if (cur.pos < minPos) {
        const deficit = minPos - cur.pos;
        prev.pos -= deficit * 0.45;
        cur.pos += deficit * 0.55;
      }
    }
    // Clamp back to bounds from both ends
    if (sorted[0].pos < minBound) {
      sorted[0].pos = minBound;
    }
    for (let i = 1; i < sorted.length; i++) {
      const minPos = sorted[i - 1].pos + sorted[i - 1].size + gap;
      if (sorted[i].pos < minPos) sorted[i].pos = minPos;
    }
    const last = sorted[sorted.length - 1];
    if (last.pos + last.size > maxBound) {
      last.pos = Math.max(minBound, maxBound - last.size);
      for (let i = sorted.length - 2; i >= 0; i--) {
        const maxAllowed = sorted[i + 1].pos - sorted[i].size - gap;
        if (sorted[i].pos > maxAllowed) sorted[i].pos = maxAllowed;
      }
    }
    for (const r of sorted) {
      r.pos = clamp(r.pos, minBound, Math.max(minBound, maxBound - r.size));
    }
  }

  for (const r of sorted) {
    result.set(r.index, r.pos);
  }
  return result;
}

/**
 * Computes the complete deterministic Historical Timeline layout once at base size.
 * Ensures zero overlapping label/card boxes across 3-12 events, 16:9 / 9:16,
 * horizontal RTL / vertical / organic spline, and compact bands.
 */
export function computeHistoryLayoutPlan(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  cfg: HistoryStyleThemeConfig
): ComputedHistoryLayoutPlan {
  const frameW = size.baseWidth;
  const frameH = size.baseHeight;
  const isPortrait = frameH > frameW;
  const events = sanitizeHistoryEvents(content.historyEvents ?? custom.historyEvents);
  const eras = sanitizeHistoryEras(content.historyEras ?? custom.historyEras);
  const digits: StatsDigitMode = custom.historyDigits || 'arabic-indic';
  const historyTitle = (content.historyTitle ?? custom.historyTitle ?? '').trim();
  const rawSample = historyTitle || events[0]?.title || 'معالم التاريخ';
  const { fontFamily, textDir } = resolveHistoryFont(custom, cfg, rawSample);
  const fontMult = clamp(custom.fontSizeMultiplier || 1.0, 0.7, 1.3);

  const region = getHistoryPositionBox(
    custom.position || 'fullscreen',
    custom.format,
    frameW,
    frameH
  );

  // Determine layout direction (9:16 always forces vertical except organic path adapts vertically)
  let direction: 'horizontal-rtl' | 'vertical' | 'organic';
  if (cfg.id === 'hist_path') {
    direction = 'organic';
  } else if (isPortrait || region.effectivePosition === 'left' || region.effectivePosition === 'right') {
    direction = 'vertical';
  } else {
    direction = custom.historyDirection === 'vertical' ? 'vertical' : 'horizontal-rtl';
  }

  const isPortraitOrNarrow = isPortrait || region.effectivePosition === 'left' || region.effectivePosition === 'right';
  const effectiveBg = resolveEffectiveHistoryBackground(custom, cfg.supportedBackgrounds).bgMode;

  // Optional title banner at top of region
  let titleBannerBox: PointsCameraBox | null = null;
  let titleBannerLayout: ArabicQuoteLayout | null = null;
  let titleReserveH = 0;

  if (historyTitle) {
    const maxBannerH = clamp(Math.round(region.h * (region.isCompact ? 0.19 : 0.14)), 44, 128);
    const titleBoxW = Math.round(region.w * 0.88);
    const titleBoxX = Math.round(region.x + (region.w - titleBoxW) * 0.5);
    const titleBoxY = Math.round(region.y + 4);
    titleBannerLayout = layoutArabicQuote(ctx, {
      text: historyTitle,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 800,
      minFontSize: region.isCompact ? 20 : 26,
      maxFontSize: region.isCompact ? 34 : 46,
      fontSizeMultiplier: fontMult,
      lineHeightRatio: 1.32,
      boxX: titleBoxX,
      boxY: titleBoxY,
      boxWidth: titleBoxW,
      boxHeight: maxBannerH,
      align: 'center',
      direction: textDir,
      verticalAlign: 'top',
    });
    const actualTitleH = clamp(Math.ceil(titleBannerLayout.totalHeight) + 14, 40, maxBannerH);
    titleBannerBox = {
      x: titleBoxX,
      y: titleBoxY,
      w: titleBoxW,
      h: actualTitleH,
    };
    titleReserveH = actualTitleH + (region.isCompact ? 10 : 18);
  }

  const workBox: PointsCameraBox = {
    x: region.x,
    y: region.y + titleReserveH,
    w: region.w,
    h: Math.max(160, region.h - titleReserveH),
  };

  const { samples, start: spineStart, end: spineEnd } = buildSpineSamples(
    direction,
    workBox,
    isPortraitOrNarrow
  );

  const spacingMode = custom.historySpacing === 'proportional' ? 'proportional' : 'equal';
  const { nodeU, eraBands } = computeNormalizedHistoryPositions(
    events,
    eras,
    spacingMode,
    effectiveBg
  );

  const n = events.length;
  const perSideCount = Math.max(1, Math.ceil(n / 2));
  const mediaMap = content.historyMedia || {};

  // Compute card base dimensions fitted carefully to workBox so N up to 12 never overlaps
  let baseCardW = 280;
  let baseCardH = 200;
  let stemGap = 36;

  if (direction === 'horizontal-rtl' || (direction === 'organic' && !isPortraitOrNarrow)) {
    const availHalfH = workBox.h * 0.5;
    const minStem = region.isCompact ? 16 : 26;
    stemGap = clamp(Math.round(availHalfH * 0.14), minStem, 52);
    const maxCardH = Math.max(78, Math.floor(availHalfH - stemGap - 16));
    const slotW = (workBox.w - 28) / perSideCount;
    baseCardW = clamp(Math.round(slotW * 0.9), 125, region.isCompact ? 270 : 340);
    baseCardH = clamp(maxCardH, 80, region.isCompact ? 160 : 250);
  } else {
    // Vertical or portrait organic
    const availHalfW = workBox.w * 0.5;
    const minStem = region.isCompact ? 14 : 24;
    stemGap = clamp(Math.round(availHalfW * 0.12), minStem, 46);
    const maxCardW = Math.max(140, Math.floor(availHalfW - stemGap - 14));
    const slotH = (workBox.h - 24) / perSideCount;
    baseCardW = clamp(maxCardW, 140, region.isCompact ? 340 : 410);
    baseCardH = clamp(Math.floor(slotH * 0.88), 76, region.isCompact ? 155 : 220);
  }

  // Initial anchor placement & card sizing
  interface DraftNode {
    index: number;
    event: HistoryEventItem;
    u: number;
    pt: HistorySplinePoint;
    side: -1 | 1;
    isMajor: boolean;
    hasImage: boolean;
    hasDesc: boolean;
    w: number;
    h: number;
    x: number;
    y: number;
    nodeRadius: number;
  }

  const drafts: DraftNode[] = [];
  for (let i = 0; i < n; i++) {
    const ev = events[i];
    const u = nodeU[i];
    const pt = sampleHistorySpineAtU(samples, u);
    const isMajor = ev.importance === 'major';
    const media = mediaMap[ev.id];
    const hasImage = Boolean(media && media.source);
    const hasDesc = Boolean(ev.description && ev.description.trim().length > 0);

    // Alternating sides: 0 -> -1 (top or right), 1 -> +1 (bottom or left)
    let side: -1 | 1 = i % 2 === 0 ? -1 : 1;
    if (direction === 'organic') {
      if (!isPortraitOrNarrow) {
        const roomAbove = pt.y - workBox.y - 20;
        const roomBelow = workBox.y + workBox.h - pt.y - 20;
        if (side === -1 && roomAbove < 95 && roomBelow > roomAbove) side = 1;
        else if (side === 1 && roomBelow < 95 && roomAbove > roomBelow) side = -1;
      } else {
        const roomRight = workBox.x + workBox.w - pt.x - 20;
        const roomLeft = pt.x - workBox.x - 20;
        if (side === -1 && roomRight < 130 && roomLeft > roomRight) side = 1;
        else if (side === 1 && roomLeft < 130 && roomRight > roomLeft) side = -1;
      }
    }
    const majorMult = isMajor ? 1.09 : 1.0;

    let cardW = Math.round(baseCardW * (isMajor ? 1.08 : 0.98));
    let cardH = Math.round(
      baseCardH *
        (hasDesc || hasImage ? (isMajor ? 1.04 : 0.96) : 0.78) *
        majorMult
    );

    if (direction === 'horizontal-rtl' || (direction === 'organic' && !isPortraitOrNarrow)) {
      const availOnSide =
        side === -1
          ? pt.y - workBox.y - stemGap - 4
          : workBox.y + workBox.h - pt.y - stemGap - 4;
      const maxAllowH = Math.max(68, Math.floor(availOnSide));
      cardH = clamp(cardH, 68, maxAllowH);
      cardW = clamp(cardW, 120, Math.min(360, workBox.w - 20));
    } else {
      const availOnSide =
        side === -1
          ? workBox.x + workBox.w - pt.x - stemGap - 6
          : pt.x - workBox.x - stemGap - 6;
      const maxAllowW = Math.max(125, Math.floor(availOnSide));
      cardW = clamp(cardW, 125, maxAllowW);
      cardH = clamp(cardH, 74, Math.min(240, workBox.h - 20));
    }

    let cardX = 0;
    let cardY = 0;
    if (direction === 'horizontal-rtl' || (direction === 'organic' && !isPortraitOrNarrow)) {
      cardX = pt.x - cardW * 0.5;
      if (side === -1) {
        const minTop = workBox.y + 4;
        const maxTop = Math.max(minTop, pt.y - 16 - cardH);
        cardY = clamp(pt.y - stemGap - cardH, minTop, maxTop);
      } else {
        const minTop = pt.y + 16;
        const maxTop = Math.max(minTop, workBox.y + workBox.h - 4 - cardH);
        cardY = clamp(pt.y + stemGap, minTop, maxTop);
      }
      cardX = clamp(cardX, workBox.x + 6, workBox.x + workBox.w - cardW - 6);
    } else {
      cardY = pt.y - cardH * 0.5;
      if (side === -1) {
        const minLeft = pt.x + 16;
        const maxLeft = Math.max(minLeft, workBox.x + workBox.w - 6 - cardW);
        cardX = clamp(pt.x + stemGap, minLeft, maxLeft);
      } else {
        const minLeft = workBox.x + 6;
        const maxLeft = Math.max(minLeft, pt.x - 16 - cardW);
        cardX = clamp(pt.x - stemGap - cardW, minLeft, maxLeft);
      }
      cardY = clamp(cardY, workBox.y + 4, workBox.y + workBox.h - cardH - 4);
    }

    drafts.push({
      index: i,
      event: ev,
      u,
      pt,
      side,
      isMajor,
      hasImage,
      hasDesc,
      w: cardW,
      h: cardH,
      x: cardX,
      y: cardY,
      nodeRadius: isMajor ? (region.isCompact ? 13 : 16) : region.isCompact ? 10 : 12,
    });
  }

  // Non-overlap collision resolution per side so no two cards EVER overlap
  const isHorizFlow =
    direction === 'horizontal-rtl' || (direction === 'organic' && !isPortraitOrNarrow);
  for (const s of [-1, 1] as const) {
    const sideDrafts = drafts.filter((d) => d.side === s);
    if (isHorizFlow) {
      const resolved = resolve1DNonOverlap(
        sideDrafts.map((d) => ({ index: d.index, pos: d.x, size: d.w })),
        workBox.x + 6,
        workBox.x + workBox.w - 6,
        10
      );
      for (const d of sideDrafts) {
        const nextX = resolved.get(d.index);
        if (nextX !== undefined) d.x = Math.round(nextX);
      }
    } else {
      const resolved = resolve1DNonOverlap(
        sideDrafts.map((d) => ({ index: d.index, pos: d.y, size: d.h })),
        workBox.y + 4,
        workBox.y + workBox.h - 4,
        10
      );
      for (const d of sideDrafts) {
        const nextY = resolved.get(d.index);
        if (nextY !== undefined) d.y = Math.round(nextY);
      }
    }
  }

  // Auto-fit internal typography (date HERO -> title -> description -> optional image)
  const nodes: ComputedHistoryNodeLayout[] = [];
  let belowMinFont = false;
  const allBoxes: PointsCameraBox[] = [];
  if (titleBannerBox) allBoxes.push(titleBannerBox);

  for (const d of drafts) {
    const cardPadX = clamp(Math.round(d.w * 0.06), 8, 18);
    const cardPadY = clamp(Math.round(d.h * 0.07), 6, 14);
    const innerX = d.x + cardPadX;
    const innerY = d.y + cardPadY;
    const innerW = Math.max(60, d.w - cardPadX * 2);
    const innerH = Math.max(44, d.h - cardPadY * 2);

    // Optional event thumbnail inside card on the leading edge (right side in RTL, left in LTR)
    let imageBox: PointsCameraBox | null = null;
    let textColX = innerX;
    let textColW = innerW;
    if (d.hasImage && innerW >= 150) {
      const imgSize = clamp(Math.round(Math.min(innerH * 0.72, innerW * 0.28)), 34, 78);
      const imgX = textDir === 'rtl' ? innerX + innerW - imgSize : innerX;
      const imgY = Math.round(d.y + (d.h - imgSize) * 0.5);
      imageBox = { x: imgX, y: imgY, w: imgSize, h: imgSize };
      textColW = Math.max(60, innerW - imgSize - 10);
      if (textDir === 'ltr') {
        textColX = innerX + imgSize + 10;
      }
    }

    const formattedDate = formatHistoryDigits(d.event.dateText, digits);
    const dateBandH = clamp(Math.round(innerH * (d.hasDesc ? 0.3 : 0.38)), 22, 48);
    const titleBandH = clamp(
      Math.round(innerH * (d.hasDesc ? 0.36 : 0.56)),
      24,
      d.hasDesc ? 64 : innerH - dateBandH - 4
    );
    const descBandH = d.hasDesc
      ? Math.max(18, innerH - dateBandH - titleBandH - 8)
      : 0;

    const scaleBoost = d.isMajor ? 1.08 : 1.0;
    const alignMode: 'right' | 'center' | 'left' = isHorizFlow
      ? 'center'
      : textDir === 'rtl'
      ? 'right'
      : 'left';

    const dateBox: PointsCameraBox = {
      x: textColX,
      y: innerY,
      w: textColW,
      h: dateBandH,
    };
    const dateLayout = layoutArabicQuote(ctx, {
      text: formattedDate,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 800,
      minFontSize: Math.max(13, Math.round(cfg.minDateFont * (region.isCompact ? 0.78 : 1))),
      maxFontSize: Math.round(cfg.maxDateFont * scaleBoost),
      fontSizeMultiplier: fontMult,
      lineHeightRatio: 1.18,
      boxX: dateBox.x,
      boxY: dateBox.y,
      boxWidth: dateBox.w,
      boxHeight: dateBox.h,
      align: alignMode,
      direction: resolveTextDirection(custom, formattedDate),
      verticalAlign: 'top',
    });

    const actualDateH = Math.min(dateBandH, Math.ceil(dateLayout.totalHeight) + 2);
    const titleTopY = innerY + actualDateH + 4;
    const availTitleH = d.hasDesc
      ? Math.max(22, Math.round((innerH - actualDateH - 6) * 0.52))
      : Math.max(24, innerH - actualDateH - 4);

    const titleBox: PointsCameraBox = {
      x: textColX,
      y: titleTopY,
      w: textColW,
      h: availTitleH,
    };
    const titleLayout = layoutArabicQuote(ctx, {
      text: d.event.title,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 700,
      minFontSize: Math.max(12, Math.round(cfg.minTitleFont * (region.isCompact ? 0.8 : 1))),
      maxFontSize: Math.round(cfg.maxTitleFont * scaleBoost),
      fontSizeMultiplier: fontMult,
      lineHeightRatio: 1.32,
      boxX: titleBox.x,
      boxY: titleBox.y,
      boxWidth: titleBox.w,
      boxHeight: titleBox.h,
      align: alignMode,
      direction: textDir,
      verticalAlign: 'top',
    });

    if (titleLayout.fontSize <= cfg.minTitleFont + 1) {
      belowMinFont = true;
    }

    let descBox: PointsCameraBox | null = null;
    let descLayout: ArabicQuoteLayout | null = null;
    if (d.hasDesc && d.event.description) {
      const actualTitleH = Math.min(availTitleH, Math.ceil(titleLayout.totalHeight) + 2);
      const descTopY = titleTopY + actualTitleH + 4;
      const availDescH = Math.max(18, innerY + innerH - descTopY);
      if (availDescH >= 18) {
        descBox = {
          x: textColX,
          y: descTopY,
          w: textColW,
          h: availDescH,
        };
        descLayout = layoutArabicQuote(ctx, {
          text: d.event.description,
          quotationMarks: 'none',
          fontFamily,
          fontWeight: 400,
          minFontSize: Math.max(10, Math.round(cfg.minDescFont * (region.isCompact ? 0.82 : 1))),
          maxFontSize: Math.round(cfg.maxDescFont * (d.isMajor ? 1.04 : 1.0)),
          fontSizeMultiplier: fontMult,
          lineHeightRatio: 1.36,
          boxX: descBox.x,
          boxY: descBox.y,
          boxWidth: descBox.w,
          boxHeight: descBox.h,
          align: alignMode,
          direction: textDir,
          verticalAlign: 'top',
        });
      }
    }

    const cardBox: PointsCameraBox = { x: d.x, y: d.y, w: d.w, h: d.h };
    const anchorX = isHorizFlow
      ? clamp(d.pt.x, d.x + 18, d.x + d.w - 18)
      : d.side === -1
      ? d.x
      : d.x + d.w;
    const anchorY = isHorizFlow
      ? d.side === -1
        ? d.y + d.h
        : d.y
      : clamp(d.pt.y, d.y + 16, d.y + d.h - 16);

    const nodeBounds: PointsCameraBox = {
      x: d.pt.x - d.nodeRadius - 8,
      y: d.pt.y - d.nodeRadius - 8,
      w: (d.nodeRadius + 8) * 2,
      h: (d.nodeRadius + 8) * 2,
    };
    const focusBox = computeUnionBox([cardBox, nodeBounds]);
    allBoxes.push(focusBox);

    nodes.push({
      index: d.index,
      event: d.event,
      formattedDate,
      u: d.u,
      nodeX: d.pt.x,
      nodeY: d.pt.y,
      side: d.side,
      nodeRadius: d.nodeRadius,
      anchorX,
      anchorY,
      cardBox,
      focusBox,
      dateBox,
      titleBox,
      descBox,
      imageBox,
      imageShape: d.event.imageShape === 'rounded' ? 'rounded' : 'circle',
      dateLayout,
      titleLayout,
      descLayout,
    });
  }

  const fullBounds =
    allBoxes.length > 0
      ? computeUnionBox(allBoxes)
      : { x: workBox.x, y: workBox.y, w: workBox.w, h: workBox.h };

  return {
    styleId: cfg.id,
    frameW,
    frameH,
    isPortrait,
    region,
    workBox,
    titleBannerBox,
    titleBannerLayout,
    direction,
    spineStart,
    spineEnd,
    spineSamples: samples,
    nodes,
    eraBands,
    fullBounds,
    belowMinFont,
    fontFamily,
    textDirection: textDir,
    digits,
  };
}

/**
 * Pure deterministic evaluator of the Historical Timeline at time t (seconds):
 * - Progressive line length trim
 * - Camera glide (~0.9s easeInOutCubic) framing active event + hint of previous event,
 *   never pulling back between events, easing out to full view only after last event settles + 0.6s hold
 * - Node pop (easeOutBack) -> Date -> Title (RTL wipe) -> Description & image
 * - Active crisp vs earlier dimmed (~0.55), brightening all back to 100% at the end
 */
export function evaluateHistorySceneAtTime(
  t: number,
  plan: ComputedHistoryLayoutPlan,
  custom: StyleCustomization
): EvaluatedHistorySceneState {
  const camMode = resolveHistoryCameraMode(custom);
  const cameraActive =
    camMode === 'follow' ||
    (camMode === 'auto' &&
      (plan.belowMinFont ||
        plan.nodes.length >= 5 ||
        (plan.isPortrait && plan.nodes.length >= 4)));
  const schedule = computeHistorySchedule(
    plan.nodes.map((n) => n.event),
    custom.historyTiming ?? DEFAULT_HISTORY_TIMING,
    { cameraActive }
  );

  const introAlpha = easeOutCubic(progress(t, 0, 0.42));
  const exitAlpha =
    t >= schedule.exitStart
      ? 1 - easeInCubic(progress(t, schedule.exitStart, schedule.totalDuration))
      : 1;
  const sceneAlpha = clamp(introAlpha * exitAlpha, 0, 1);
  const titleReveal = easeOutCubic(progress(t, 0.1, 0.68));

  // Determine active event index (most recently started event)
  let activeEventIndex = -1;
  for (let i = 0; i < schedule.events.length; i++) {
    if (t >= schedule.events[i].startTime) {
      activeEventIndex = i;
    }
  }

  // After all events settle (holdBeforePullbackStart), brighten everyone cleanly back to 1.0
  const allBrightenFactor = easeOutCubic(
    progress(t, schedule.holdBeforePullbackStart, schedule.holdBeforePullbackStart + 0.45)
  );

  // Progressive spine line draw in u in [0..1]
  let lineProgress = 0;
  if (plan.nodes.length > 0 && schedule.events.length > 0) {
    const firstEv = schedule.events[0];
    const firstU = plan.nodes[0].u;
    if (t < firstEv.popTime) {
      const p0 = easeOutCubic(progress(t, 0.25, firstEv.popTime));
      lineProgress = lerp(0, Math.max(0.02, firstU), p0);
    } else {
      lineProgress = firstU;
      for (let i = 0; i < schedule.events.length - 1; i++) {
        const curEv = schedule.events[i];
        const nextEv = schedule.events[i + 1];
        const curU = plan.nodes[i].u;
        const nextU = plan.nodes[i + 1].u;
        if (t >= curEv.popTime && t < nextEv.popTime) {
          const segP = easeInOutCubic(progress(t, curEv.popTime + 0.12, nextEv.popTime));
          lineProgress = lerp(curU, nextU, segP);
          break;
        } else if (t >= nextEv.popTime) {
          lineProgress = nextU;
        }
      }
      const lastEv = schedule.events[schedule.events.length - 1];
      const lastU = plan.nodes[plan.nodes.length - 1].u;
      if (t >= lastEv.popTime) {
        const tailP = easeOutCubic(progress(t, lastEv.popTime, lastEv.popTime + 0.45));
        lineProgress = lerp(lastU, 1.0, tailP);
      }
    }
  }

  // Per-event visual state
  const eventStates: EvaluatedHistoryEventState[] = schedule.events.map((ev, i) => {
    const visible = t >= ev.popTime - 0.02;
    const nodePop = visible ? easeOutBack(progress(t, ev.popTime, ev.popTime + 0.34), 1.55) : 0;
    const dateReveal = visible ? easeOutCubic(progress(t, ev.dateTime, ev.dateTime + 0.28)) : 0;
    const titleWipe = visible ? easeOutCubic(progress(t, ev.titleTime, ev.titleTime + 0.38)) : 0;
    const descReveal = visible ? easeOutCubic(progress(t, ev.descTime, ev.descTime + 0.36)) : 0;

    const isCurrentFocus = i === activeEventIndex && t < schedule.holdBeforePullbackStart;
    let focusBrightness = 1.0;
    if (activeEventIndex >= 0 && i < activeEventIndex) {
      // Smoothly dim earlier events down to ~0.55 while newer event appears,
      // then restore back to 1.0 cleanly once all events finish.
      const dimStart = schedule.events[activeEventIndex].startTime;
      const dimIn = easeOutCubic(progress(t, dimStart, dimStart + 0.3));
      const dimmedAlpha = lerp(1.0, 0.55, dimIn);
      focusBrightness = lerp(dimmedAlpha, 1.0, allBrightenFactor);
    }

    return {
      index: i,
      visible,
      nodePop,
      dateReveal,
      titleWipe,
      descReveal,
      focusBrightness,
      isCurrentFocus,
    };
  });

  // Deterministic camera framing (content layer only)
  const safeBox = computeSafeFrameBox(plan.frameW, plan.frameH);
  const effBox = intersectCameraBoxes(plan.region, safeBox);
  const vpCx = effBox.x + effBox.w * 0.5;
  const vpCy = effBox.y + effBox.h * 0.5;

  let camScale = 1;
  let camFx = vpCx;
  let camFy = vpCy;

  if (cameraActive && plan.nodes.length > 0 && schedule.events.length > 0) {
    const targetZoom = resolveHistoryCameraZoom(custom);

    const fullView = frameCameraTarget({
      targetRect: plan.fullBounds,
      maxScale: 1.0,
      padPx: 14,
      effBox,
      clampToFull: false,
      minScale: 0.72,
    });

    // Direct active-event focus (no diluted peekBox from previous event so deep zoom & center focus work)
    const itemViews = plan.nodes.map((node) =>
      frameCameraTarget({
        targetRect: node.focusBox,
        maxScale: targetZoom,
        padPx: 26,
        effBox,
        fullBounds: plan.fullBounds,
        clampToFull: true,
        minScale: 0.72,
      })
    );

    const introView: FramedCameraTarget = plan.titleBannerBox
      ? frameCameraTarget({
          targetRect: plan.titleBannerBox,
          maxScale: Math.min(targetZoom, 1.38),
          padPx: 26,
          effBox,
          fullBounds: plan.fullBounds,
          clampToFull: true,
          minScale: 0.72,
        })
      : {
          focusX: lerp(fullView.focusX, itemViews[0].focusX, 0.68),
          focusY: lerp(fullView.focusY, itemViews[0].focusY, 0.68),
          scale: lerp(fullView.scale, itemViews[0].scale, 0.68),
          maxSafeScale: itemViews[0].maxSafeScale,
          targetRect: itemViews[0].targetRect,
          padPx: 26,
        };

    const traj = evaluateCinematicCameraTrajectory({
      introView,
      stages: schedule.events.map((ev, idx) => ({
        startTime: ev.popTime,
        moveStartOverride:
          idx === 0
            ? Math.max(0.24, ev.cameraGlideStart - 0.14)
            : Math.max(0.32, ev.cameraGlideStart - 0.18),
        maxGlideSec: Math.max(0.45, ev.cameraArrival - ev.cameraGlideStart + 0.14),
        view: itemViews[idx],
      })),
      fullView,
      pullBackStart: schedule.pullbackStart,
      pullBackEnd: schedule.pullbackEnd,
      effBox,
      t,
    });

    camScale = traj.scale;
    camFx = traj.focusX;
    camFy = traj.focusY;
  }

  return {
    t,
    schedule,
    introAlpha,
    exitAlpha,
    sceneAlpha,
    titleReveal,
    lineProgress,
    activeEventIndex,
    allBrightenFactor,
    events: eventStates,
    camera: {
      active: cameraActive,
      scale: camScale,
      focusX: camFx,
      focusY: camFy,
      viewportCenterX: vpCx,
      viewportCenterY: vpCy,
    },
  };
}

/**
 * Wraps content rendering in deterministic History camera transform (backgrounds stay stationary!).
 */
export function withHistoryCameraLayer(
  mainCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  state: EvaluatedHistorySceneState,
  plan: ComputedHistoryLayoutPlan,
  bgMode: BackgroundMode,
  pixelScale: number,
  drawFn: (drawCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void
): void {
  withCameraLayer(
    mainCtx,
    {
      active: state.camera.active,
      scale: state.camera.scale,
      focusX: state.camera.focusX,
      focusY: state.camera.focusY,
      viewportCenterX: state.camera.viewportCenterX,
      viewportCenterY: state.camera.viewportCenterY,
      frameW: plan.frameW,
      frameH: plan.frameH,
      pixelScale,
      clipToBox: false,
      featherScreenEdges: true,
      bgMode,
      featherRatio: 0.045,
    },
    drawFn
  );
}

/**
 * Renders an ArabicQuoteLayout with line-level right-to-left (or LTR) clip wipe.
 * Never splits Arabic letters; preserves tashkeel and mixed bidi words/dates.
 */
export function drawHistoryLayoutWithWipe(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  layout: ArabicQuoteLayout,
  wipeProgress: number,
  primaryColor: string,
  keywordColor: string,
  opts?: {
    alpha?: number;
    yOffset?: number;
    keywordHighlightColor?: string;
    bgMode?: BackgroundMode;
  }
): void {
  const wp = clamp(wipeProgress, 0, 1);
  if (wp <= 0.004) return;
  const alpha = opts?.alpha ?? 1;
  if (alpha <= 0.004) return;
  const yOffset = opts?.yOffset ?? 0;

  ctx.save();
  ctx.globalAlpha *= alpha;

  const lineCount = Math.max(1, layout.lines.length);
  for (let li = 0; li < layout.lines.length; li++) {
    const line = layout.lines[li];
    const staggerStart = li * (0.28 / lineCount);
    const localWipe = clamp((wp - staggerStart) / Math.max(0.25, 1 - staggerStart), 0, 1);
    if (localWipe <= 0.004) continue;

    ctx.save();
    if (localWipe < 0.995) {
      const pad = 10;
      const lineW = Math.max(10, line.rightX - line.leftX + pad * 2);
      const visW = lineW * localWipe;
      const clipX =
        layout.direction === 'rtl' ? line.rightX + pad - visW : line.leftX - pad;
      ctx.beginPath();
      ctx.rect(clipX, line.topY - 8 + yOffset, visW, line.bottomY - line.topY + 18);
      ctx.clip();
    }

    for (const w of line.words) {
      if (w.isKeyword && opts?.keywordHighlightColor) {
        ctx.save();
        ctx.fillStyle = opts.keywordHighlightColor;
        const padH = 3;
        ctx.beginPath();
        ctx.roundRect(
          w.x - w.width - padH,
          line.topY + 1 + yOffset,
          w.width + padH * 2,
          line.bottomY - line.topY - 1,
          4
        );
        ctx.fill();
        ctx.restore();
      }

      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        layout.fontWeight,
        w.fontSize,
        layout.direction
      );
      ctx.fillStyle = w.isKeyword ? keywordColor : primaryColor;
      drawBidiWord(ctx, w.text, w.x, w.y + yOffset, layout.direction);
    }

    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws a cropped event image inside a circle or rounded frame, respecting Green Mode safety.
 */
export function drawHistoryEventMedia(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  mediaEntry: { source: HTMLImageElement | HTMLCanvasElement | null; crop?: CropState } | undefined,
  box: PointsCameraBox,
  shape: HistoryImageShape,
  borderColor: string,
  reveal: number,
  bgMode: BackgroundMode
): void {
  if (!mediaEntry || !mediaEntry.source || reveal <= 0.01) return;
  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;
  const scale = lerp(0.84, 1.0, easeOutCubic(reveal));

  ctx.save();
  ctx.globalAlpha *= clamp(reveal, 0, 1);
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  const radius = shape === 'circle' ? box.w * 0.5 : clamp(box.w * 0.16, 6, 14);
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, Math.min(box.w, box.h) * 0.5, 0, Math.PI * 2);
  } else {
    ctx.roundRect(box.x, box.y, box.w, box.h, radius);
  }
  ctx.save();
  ctx.clip();
  drawCroppedImage(
    ctx,
    mediaEntry.source,
    mediaEntry.crop || { zoom: 1, offsetX: 0, offsetY: 0 },
    box.x,
    box.y,
    box.w,
    box.h
  );
  ctx.restore();

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = bgMode === 'green' ? 2.5 : 2;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draws the progressive trimmed timeline path along `plan.spineSamples` from u=0 to `lineProgress`.
 */
export function drawHistoryTrimmedSpine(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  samples: HistorySplinePoint[],
  fromU: number,
  toU: number
): void {
  if (samples.length < 2 || toU <= fromU + 1e-4) return;
  const startU = clamp(fromU, 0, 1);
  const endU = clamp(toU, startU, 1);
  const startPt = sampleHistorySpineAtU(samples, startU);
  const endPt = sampleHistorySpineAtU(samples, endU);

  ctx.beginPath();
  ctx.moveTo(startPt.x, startPt.y);
  for (let i = 0; i < samples.length; i++) {
    const pt = samples[i];
    if (pt.u > startU && pt.u < endU) {
      ctx.lineTo(pt.x, pt.y);
    }
  }
  ctx.lineTo(endPt.x, endPt.y);
}

/**
 * Draws optional Era bands cleanly behind the timeline spine.
 */
export function drawHistoryEraBands(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  plan: ComputedHistoryLayoutPlan,
  bgMode: BackgroundMode,
  labelColor: string,
  bandAlpha: number = 1
): void {
  if (plan.eraBands.length === 0 || bandAlpha <= 0.01) return;
  const isHoriz =
    plan.direction === 'horizontal-rtl' ||
    (plan.direction === 'organic' && !plan.isPortrait);

  ctx.save();
  ctx.globalAlpha *= bandAlpha;

  for (let i = 0; i < plan.eraBands.length; i++) {
    const band = plan.eraBands[i];
    const p0 = sampleHistorySpineAtU(plan.spineSamples, band.u0);
    const p1 = sampleHistorySpineAtU(plan.spineSamples, band.u1);
    const bandColor = band.color;

    if (isHoriz) {
      const leftX = Math.min(p0.x, p1.x) - 18;
      const rightX = Math.max(p0.x, p1.x) + 18;
      const w = Math.max(24, rightX - leftX);
      const y = plan.workBox.y + 4;
      const h = plan.workBox.h - 8;

      if (bgMode !== 'green') {
        ctx.fillStyle = hexToRgba(bandColor, 0.11);
        ctx.beginPath();
        ctx.roundRect(leftX, y, w, h, 14);
        ctx.fill();
      }

      ctx.strokeStyle = bgMode === 'green' ? bandColor : hexToRgba(bandColor, 0.35);
      ctx.lineWidth = bgMode === 'green' ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(leftX, y, w, h, 14);
      ctx.stroke();

      // Small era label chip at top of band
      ctx.save();
      ctx.font = `700 15px "${plan.fontFamily}", "Cairo", sans-serif`;
      const textW = Math.min(w - 16, ctx.measureText(band.name).width + 18);
      const chipX = leftX + (w - textW) * 0.5;
      const chipY = y + 6;
      ctx.fillStyle = bgMode === 'green' ? bandColor : hexToRgba(bandColor, 0.22);
      ctx.beginPath();
      ctx.roundRect(chipX, chipY, Math.max(40, textW), 24, 6);
      ctx.fill();
      ctx.fillStyle = bgMode === 'green' ? '#FFFFFF' : labelColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      ctx.fillText(band.name, chipX + Math.max(40, textW) * 0.5, chipY + 12, Math.max(30, textW - 10));
      ctx.restore();
    } else {
      const topY = Math.min(p0.y, p1.y) - 16;
      const botY = Math.max(p0.y, p1.y) + 16;
      const h = Math.max(24, botY - topY);
      const x = plan.workBox.x + 6;
      const w = plan.workBox.w - 12;

      if (bgMode !== 'green') {
        ctx.fillStyle = hexToRgba(bandColor, 0.11);
        ctx.beginPath();
        ctx.roundRect(x, topY, w, h, 14);
        ctx.fill();
      }

      ctx.strokeStyle = bgMode === 'green' ? bandColor : hexToRgba(bandColor, 0.35);
      ctx.lineWidth = bgMode === 'green' ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.roundRect(x, topY, w, h, 14);
      ctx.stroke();

      ctx.save();
      ctx.font = `700 14px "${plan.fontFamily}", "Cairo", sans-serif`;
      const textW = Math.min(w * 0.45, ctx.measureText(band.name).width + 16);
      const chipX = x + w - textW - 10;
      const chipY = topY + 6;
      ctx.fillStyle = bgMode === 'green' ? bandColor : hexToRgba(bandColor, 0.22);
      ctx.beginPath();
      ctx.roundRect(chipX, chipY, Math.max(40, textW), 22, 6);
      ctx.fill();
      ctx.fillStyle = bgMode === 'green' ? '#FFFFFF' : labelColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      ctx.fillText(band.name, chipX + Math.max(40, textW) * 0.5, chipY + 11, Math.max(30, textW - 10));
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Shared getEventTimes helper for all 5 Historical Timeline styles.
 */
export function getHistoryEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize,
  cfg?: HistoryStyleThemeConfig
): SceneEventTimes {
  const events = sanitizeHistoryEvents(content.historyEvents ?? custom.historyEvents);
  const camMode = resolveHistoryCameraMode(custom);
  const cameraActive = camMode !== 'off';
  const schedule = computeHistorySchedule(
    events,
    custom.historyTiming ?? DEFAULT_HISTORY_TIMING,
    { cameraActive }
  );

  // Also estimate keyword times accurately from events containing *keyword*
  const keywordTimes: number[] = [];
  const titleText = (content.historyTitle ?? custom.historyTitle ?? '').trim();
  if (/\*[^*]+\*/.test(titleText)) {
    keywordTimes.push(0.25);
  }
  for (let i = 0; i < schedule.events.length; i++) {
    const se = schedule.events[i];
    if (/\*[^*]+\*/.test(se.event.title)) {
      keywordTimes.push(se.titleTime);
    }
    if (se.event.description && /\*[^*]+\*/.test(se.event.description)) {
      keywordTimes.push(se.descTime);
    }
  }

  return {
    enterStart: schedule.enterStart,
    eventTimes: schedule.eventTimes,
    cameraMoveTimes: schedule.cameraMoveTimes,
    keywordTimes,
  };
}
