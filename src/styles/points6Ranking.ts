import {
  ArabicFontFamily,
  BackgroundMode,
  EnglishFontFamily,
  PointsMarkerType,
  PointsRankingTheme,
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleLightPalette,
  TimelineConfig,
} from '../types';
import {
  clamp,
  computePointsSchedule,
  DEFAULT_POINTS_ITEMS,
  DEFAULT_POINTS_TIMING,
  DEFAULT_POINTS_TITLE,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutQuart,
  getPointsPositionBox,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
  resolveBackgroundMode,
  resolveTextDirection,
  toArabicIndicDigits,
} from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import {
  applyStudioCanvasTextProps,
  drawBidiWord,
  layoutArabicQuote,
} from '../utils/textLayout';
import {
  harmonizeBackdropHex,
  paintHarmonizedCanvasGlow,
} from '../utils/themeHarmony';

export const PTS_RANKING_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#F5F3EE',
  textSecondary: '#C8C2B8',
  accent: '#FF4D2E',
  keyword: '#FFD400',
  border: '#F5F3EE',
};

export const PTS_RANKING_CONFIG = {
  id: 'pts_ranking' as const,
  mode: 'points' as const,
  nameAr: 'ترتيب تنازلي',
  nameEn: 'Editorial Countdown',
  descriptionAr:
    'تصميم تحريري نظيف برقم تنازلي عملاق مائي في الخلفية وخطوط فاصلة أنيقة وشريط فهرسة جانبي',
  defaultAccent: '#FF4D2E',
  defaultKeywordColor: '#FFD400',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Readex Pro' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Playfair Display' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'green' as BackgroundMode,
  lightPalette: PTS_RANKING_LIGHT_PALETTE,
  supportedMarkerTypes: ['arabic-indic', 'western'] as PointsMarkerType[],
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
  allowedFonts: [
    'Cairo',
    'Readex Pro',
    'Tajawal',
    'Lalezar',
    'Changa',
    'Amiri',
    'Aref Ruqaa',
    'Almarai',
    'Almarai Bold',
    'Almarai ExtraBold',
    'KOMission Black',
    'Zain Rounded instance mob',
    '29LT Azahar Display AL TN Trial Bold',
    'Lifta Swash Fixed Regular',
    'Palestine Regular',
  ] as ArabicFontFamily[],
  allowedEnglishFonts: [
    'Playfair Display',
    'Oswald',
    'Plus Jakarta Sans',
    'Bebas Neue',
  ] as EnglishFontFamily[],
  colors: {
    bgCharcoal: '#0D0F14',
    bgGlow: '#171A23',
    textPrimary: '#F5F3EE',
    titleText: '#E7E2D8',
    accentRed: '#FF4D2E',
    keywordRectFill: '#FFD400',
    keywordDarkText: '#111216',
    railInactive: 'rgba(245, 243, 238, 0.24)',
  },
  fonts: {
    arabic: 'Cairo' as ArabicFontFamily,
    english: 'Playfair Display' as EnglishFontFamily,
    weight: 700,
    titleWeight: 700,
  },
  sizes: {
    fullscreenHorizMin: 36,
    fullscreenHorizMax: 68,
    fullscreenVertMin: 34,
    fullscreenVertMax: 60,
    colHorizMin: 28,
    colHorizMax: 50,
    colVertMin: 26,
    colVertMax: 44,
  },
  timings: {
    introSec: 0.6,
    exitSec: 0.6,
    defaultInterval: 2.5,
    numberRevealSec: 0.46,
    textRevealDelaySec: 0.08,
    textRevealSec: 0.38,
    prevSlideOutSec: 0.28,
  },
};

export function resolvePointsRankingTheme(
  custom?: Partial<StyleCustomization> | PointsRankingTheme | null
): PointsRankingTheme {
  const raw = typeof custom === 'string' ? custom : custom?.pointsRankingTheme;
  return raw === 'ivory' ? 'ivory' : 'obsidian';
}

function getRelativeLuminance(hex: string): number {
  const clean = (hex || '#FFD400').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return 0.65;
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// Cached editorial canvas backdrop per (theme, W, H, accent)
let rankingBackdropCacheKey = '';
let rankingBackdropCache: HTMLCanvasElement | OffscreenCanvas | null = null;

function drawEditorialBackdropContent(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  theme: PointsRankingTheme,
  accentColor: string,
  harmonizeBg: boolean
): void {
  if (theme === 'ivory') {
    const grad = ctx.createLinearGradient(0, 0, W * 0.4, H);
    grad.addColorStop(0, harmonizeBackdropHex('#F8F5EE', accentColor, 0.14, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#EFE9DD', accentColor, 0.18, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, W, H, accentColor, { isLight: true, intensity: 0.48 });
    }

    // Warm paper subtle vignette
    const vig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.48,
      Math.min(W, H) * 0.26,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.78
    );
    vig.addColorStop(0, 'rgba(248, 245, 238, 0)');
    vig.addColorStop(1, 'rgba(196, 184, 165, 0.26)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  } else {
    const grad = ctx.createLinearGradient(0, 0, W * 0.5, H);
    grad.addColorStop(0, harmonizeBackdropHex('#0C0E13', accentColor, 0.3, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#13161F', accentColor, 0.32, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, W, H, accentColor, { intensity: 0.78 });
    }

    const glow = ctx.createRadialGradient(
      W * 0.5,
      H * 0.46,
      24,
      W * 0.5,
      H * 0.48,
      Math.max(W, H) * 0.72
    );
    glow.addColorStop(0, hexToRgba(accentColor, harmonizeBg ? 0.16 : 0.09));
    glow.addColorStop(0.55, 'rgba(20, 24, 34, 0.14)');
    glow.addColorStop(1, 'rgba(7, 9, 13, 0.48)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
}

function drawEditorialBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  theme: PointsRankingTheme,
  accentColor: string,
  harmonizeBg: boolean = false
): void {
  const key = `rank_bg_v2_${theme}_${W}x${H}_${accentColor}_${harmonizeBg ? 1 : 0}`;
  if (rankingBackdropCache && rankingBackdropCacheKey === key) {
    ctx.drawImage(rankingBackdropCache as CanvasImageSource, 0, 0, W, H);
    return;
  }
  try {
    let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (typeof OffscreenCanvas !== 'undefined') {
      canvas = new OffscreenCanvas(W, H);
    } else if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      canvas = c;
    }
    if (canvas) {
      const cctx = canvas.getContext('2d') as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (cctx) {
        drawEditorialBackdropContent(cctx, W, H, theme, accentColor, harmonizeBg);
        rankingBackdropCache = canvas;
        rankingBackdropCacheKey = key;
        ctx.drawImage(canvas as CanvasImageSource, 0, 0, W, H);
        return;
      }
    }
  } catch {
    // Headless mock fallback
  }
  drawEditorialBackdropContent(ctx, W, H, theme, accentColor, harmonizeBg);
}

interface DustMoteSpec {
  xFrac: number;
  yFrac: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
}

const rankingDustCache = new Map<number, DustMoteSpec[]>();

function getRankingDustMotes(seed: number): DustMoteSpec[] {
  const key = combineSeed(seed || 1042, 709);
  const existing = rankingDustCache.get(key);
  if (existing) return existing;
  const rng = mulberry32(key);
  const motes: DustMoteSpec[] = [];
  for (let i = 0; i < 22; i++) {
    motes.push({
      xFrac: 0.06 + rng() * 0.88,
      yFrac: rng(),
      radius: 1.2 + rng() * 2.4,
      speedY: 14 + rng() * 24,
      driftAmp: 10 + rng() * 20,
      driftFreq: 0.45 + rng() * 0.65,
      phase: rng() * Math.PI * 2,
      alpha: 0.24 + rng() * 0.42,
    });
  }
  rankingDustCache.set(key, motes);
  return motes;
}

function drawTheatricalCinemaAtmosphere(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  seed: number,
  W: number,
  H: number,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  isIvory: boolean,
  isBlack: boolean,
  accentColor: string,
  globalAlpha: number
): void {
  const centerX = boxX + boxW * 0.5;
  const centerY = boxY + boxH * 0.48;
  const sweepPhase = Math.sin(t * 0.48 + ((seed % 97) * 0.07));
  const counterPhase = Math.cos(t * 0.34 + ((seed % 53) * 0.11));

  // Primary sweeping overhead theatrical light cone
  const originX = centerX + sweepPhase * boxW * 0.18;
  const originY = Math.max(-H * 0.14, boxY - boxH * 0.34);
  const targetX = centerX - sweepPhase * boxW * 0.14;
  const targetY = boxY + boxH * 0.96;
  const coneHalfSpread = Math.max(boxW * 0.36, 200);

  ctx.save();
  ctx.globalAlpha = globalAlpha;
  ctx.globalCompositeOperation = isIvory ? 'source-over' : 'screen';

  const beamGrad = ctx.createLinearGradient(originX, originY, targetX, targetY);
  if (isIvory) {
    beamGrad.addColorStop(0, 'rgba(255, 248, 232, 0.28)');
    beamGrad.addColorStop(0.55, hexToRgba('#FFF4D6', 0.12));
    beamGrad.addColorStop(1, 'rgba(248, 245, 238, 0)');
  } else {
    const beamTint = mixHexColor(accentColor, '#FFF2DC', 0.58);
    beamGrad.addColorStop(0, hexToRgba(beamTint, isBlack ? 0.16 : 0.13));
    beamGrad.addColorStop(0.52, hexToRgba(accentColor, isBlack ? 0.08 : 0.065));
    beamGrad.addColorStop(1, 'rgba(10, 12, 18, 0)');
  }

  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(originX - coneHalfSpread * 0.14, originY);
  ctx.lineTo(originX + coneHalfSpread * 0.14, originY);
  ctx.lineTo(targetX + coneHalfSpread, targetY);
  ctx.lineTo(targetX - coneHalfSpread, targetY);
  ctx.closePath();
  ctx.fill();

  // Secondary subtle counter-rim light shaft for volumetric cinema depth
  const rimOriginX = boxX + boxW * (0.82 + counterPhase * 0.08);
  const rimGrad = ctx.createLinearGradient(rimOriginX, originY, centerX, boxY + boxH * 0.78);
  rimGrad.addColorStop(0, isIvory ? 'rgba(255, 244, 214, 0.14)' : hexToRgba('#CFE4FF', 0.065));
  rimGrad.addColorStop(0.7, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = rimGrad;
  ctx.beginPath();
  ctx.moveTo(rimOriginX - coneHalfSpread * 0.08, originY);
  ctx.lineTo(rimOriginX + coneHalfSpread * 0.08, originY);
  ctx.lineTo(centerX + coneHalfSpread * 0.45, boxY + boxH * 0.78);
  ctx.lineTo(centerX - coneHalfSpread * 0.55, boxY + boxH * 0.78);
  ctx.closePath();
  ctx.fill();

  // Soft stage floor reflection halo under headline stage
  const floorHalo = ctx.createRadialGradient(
    targetX,
    centerY + boxH * 0.14,
    12,
    targetX,
    centerY + boxH * 0.14,
    Math.max(boxW * 0.42, 160)
  );
  floorHalo.addColorStop(
    0,
    isIvory ? 'rgba(255, 247, 230, 0.22)' : hexToRgba(accentColor, isBlack ? 0.09 : 0.075)
  );
  floorHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = floorHalo;
  ctx.fillRect(boxX, boxY, boxW, boxH);

  // Floating cinema dust motes drifting slowly through the spotlight beam
  const motes = getRankingDustMotes(seed);
  const particleTint = isIvory
    ? mixHexColor(accentColor, '#7C4D1E', 0.45)
    : mixHexColor(accentColor, '#FFF8E7', 0.72);
  for (let i = 0; i < motes.length; i++) {
    const m = motes[i];
    const px =
      boxX +
      m.xFrac * boxW +
      Math.sin(t * m.driftFreq + m.phase) * m.driftAmp;
    const rawY = m.yFrac * boxH - t * m.speedY;
    const py = boxY + (((rawY % boxH) + boxH) % boxH);

    // Particles shimmer slightly brighter when inside the sweeping light cone
    const distFromBeam = Math.abs(px - lerp(originX, targetX, (py - boxY) / Math.max(1, boxH)));
    const beamFactor = clamp(1 - distFromBeam / (coneHalfSpread * 0.85), 0.18, 1);
    const twinkle = 0.68 + 0.32 * Math.sin(t * 1.45 + m.phase * 1.7);
    const pAlpha = m.alpha * beamFactor * twinkle;
    if (pAlpha <= 0.03) continue;

    ctx.fillStyle = hexToRgba(particleTint, isIvory ? pAlpha * 0.55 : pAlpha);
    ctx.beginPath();
    ctx.arc(px, py, m.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function getPtsRankingEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void ctx;
  void timeline;
  void size;

  const rawTitle = content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE;
  const rawItems = content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing = content.pointsTiming || custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_ranking');

  const keywordTimes: number[] = [];
  if (rawTitle && /\*[^*]+\*/.test(rawTitle)) {
    keywordTimes.push(Number((schedule.introDuration + 0.16).toFixed(3)));
  }
  for (const item of schedule.items) {
    if (/\*[^*]+\*/.test(item.item.text)) {
      keywordTimes.push(Number((item.startTime + 0.28).toFixed(3)));
    }
  }

  return {
    enterStart: schedule.introDuration,
    itemTimes: schedule.itemTimes,
    keywordTimes,
  };
}

export const renderPtsRanking: PureStyleRenderer = (
  ctx,
  t,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
) => {
  void timeline;
  const { baseWidth: W, baseHeight: H } = size;
  const isHorizontal = custom.format === '16:9';
  const bgMode = resolveBackgroundMode(custom);
  const isGreenMode = bgMode === 'green';
  const isBlackMode = bgMode === 'black';
  const rankingTheme = resolvePointsRankingTheme(custom);
  const isIvory = !isBlackMode && rankingTheme === 'ivory';

  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems = content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing = content.pointsTiming || custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_ranking');
  const itemCount = schedule.items.length;

  const firstText = schedule.items[0]?.item.text || rawTitle || '';
  const direction = resolveTextDirection(custom, firstText);
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);
  const isFullscreen = posBox.effectivePosition === 'fullscreen';

  const accentColor =
    custom.accentColor && custom.accentColor !== '#6FA8FF'
      ? custom.accentColor
      : PTS_RANKING_CONFIG.defaultAccent;
  const keywordRectFill =
    custom.keywordColor && custom.keywordColor !== '#FFD166'
      ? custom.keywordColor
      : PTS_RANKING_CONFIG.defaultKeywordColor;
  const keywordTextColor =
    getRelativeLuminance(keywordRectFill) > 0.44 ? '#111216' : '#FFFFFF';

  // Ensure crisp readable accent on warm ivory paper if accent is very bright pastel
  const legibleAccent =
    isIvory && getRelativeLuminance(accentColor) > 0.62
      ? mixHexColor(accentColor, '#181614', 0.42)
      : accentColor;

  const markerType: PointsMarkerType =
    custom.pointsMarkerType &&
    PTS_RANKING_CONFIG.supportedMarkerTypes.includes(custom.pointsMarkerType)
      ? custom.pointsMarkerType
      : PTS_RANKING_CONFIG.defaultMarkerType;

  const formatNum = (n: number) =>
    markerType === 'western' ? String(n) : toArabicIndicDigits(n);

  const defaultFont =
    direction === 'ltr'
      ? PTS_RANKING_CONFIG.defaultEnglishQuoteFont
      : PTS_RANKING_CONFIG.defaultQuoteFont;
  const fontFamily = custom.quoteFontOverride || defaultFont;

  const globalExitP = easeInCubic(progress(t, schedule.exitStart, schedule.totalDuration));
  const globalAlpha = clamp(1 - globalExitP, 0, 1);

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  // Palette tokens per mode + theme
  const primaryInk = isIvory ? '#181614' : '#F5F3EE';
  const secondaryInk = isIvory ? '#635B52' : '#A9A296';
  const hairlineColor = isGreenMode
    ? isIvory
      ? '#CFC6B6'
      : '#2B3140'
    : isBlackMode
      ? 'rgba(255, 255, 255, 0.24)'
      : isIvory
        ? 'rgba(24, 22, 20, 0.16)'
        : 'rgba(245, 243, 238, 0.16)';

  const folioBg = isIvory ? '#F6F2EA' : '#12151C';
  const folioShadow = isIvory ? '#1C1917' : '#06080C';
  const folioBorder = isIvory ? '#26211D' : accentColor;

  // 1. Background Layer
  if (isGreenMode) {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (isBlackMode) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    drawEditorialBackdrop(
      ctx,
      W,
      H,
      rankingTheme,
      accentColor,
      custom.harmonizeBackground === true
    );
  }

  if (globalAlpha <= 0.005) {
    ctx.restore();
    return;
  }

  if (!isGreenMode) {
    drawTheatricalCinemaAtmosphere(
      ctx,
      t,
      custom.seed || 1042,
      W,
      H,
      posBox.boxX,
      posBox.boxY,
      posBox.boxWidth,
      posBox.boxHeight,
      isIvory,
      isBlackMode,
      accentColor,
      globalAlpha
    );
  }

  ctx.globalAlpha = isGreenMode ? (globalExitP > 0.85 ? 0 : 1) : globalAlpha;
  if (ctx.globalAlpha <= 0.005) {
    ctx.restore();
    return;
  }

  // Reserve side space for the editorial chapter progress rail
  const railSideMargin = Math.max(40, Math.round(posBox.boxWidth * 0.072));
  const railX =
    direction === 'rtl'
      ? posBox.boxX + railSideMargin * 0.45
      : posBox.boxX + posBox.boxWidth - railSideMargin * 0.45;

  const stageBoxX = direction === 'rtl' ? posBox.boxX + railSideMargin : posBox.boxX;
  const stageBoxW = Math.max(160, posBox.boxWidth - railSideMargin);
  const stageCenterX = stageBoxX + stageBoxW * 0.5;

  // Determine active item index
  let activeIndex = 0;
  for (let i = 0; i < itemCount; i++) {
    if (t >= schedule.items[i].startTime) {
      activeIndex = i;
    }
  }

  // Optional cohesive Editorial Folio Card in Green mode (solid opaque, sharp shadow, zero blur)
  const cardPadX = isGreenMode ? clamp(Math.round(stageBoxW * 0.03), 12, 26) : 0;
  const cardPadY = isGreenMode ? clamp(Math.round(posBox.boxHeight * 0.02), 8, 18) : 0;
  const folioX = stageBoxX + cardPadX;
  const folioW = Math.max(150, stageBoxW - cardPadX * 2);
  const folioY = posBox.boxY + cardPadY;
  const folioH = Math.max(160, posBox.boxHeight - cardPadY * 2);

  if (isGreenMode) {
    const enterFolioP = easeOutQuart(progress(t, 0.04, 0.28));
    if (enterFolioP > 0.05) {
      ctx.save();
      ctx.shadowBlur = 0;
      // Sharp offset shadow
      ctx.fillStyle = folioShadow;
      ctx.beginPath();
      ctx.roundRect(folioX + 8, folioY + 8, folioW, folioH, 18);
      ctx.fill();

      // Solid folio plate
      ctx.fillStyle = folioBg;
      ctx.strokeStyle = folioBorder;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(folioX, folioY, folioW, folioH, 18);
      ctx.fill();
      ctx.stroke();

      // Subtle inner editorial frame hairline
      ctx.strokeStyle = hairlineColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(folioX + 10, folioY + 10, folioW - 20, folioH - 20, 11);
      ctx.stroke();
      ctx.restore();
    }
  }

  const innerX = folioX + (isGreenMode ? 28 : 14);
  const innerW = Math.max(120, folioW - (isGreenMode ? 56 : 28));
  const innerCenterX = innerX + innerW * 0.5;
  const innerTopY = folioY + (isGreenMode ? 26 : 12);
  const innerBottomY = folioY + folioH - (isGreenMode ? 26 : 12);

  // Subtle cinema frame corner brackets in non-green modes
  if (!isGreenMode) {
    const gateEnter = easeOutCubic(progress(t, 0.05, 0.35));
    if (gateEnter > 0.02) {
      const bracketArm = clamp(Math.round(Math.min(folioW, folioH) * 0.032), 10, 22);
      const bx1 = folioX + 6;
      const by1 = folioY + 4;
      const bx2 = folioX + folioW - 6;
      const by2 = folioY + folioH - 4;
      ctx.save();
      ctx.globalAlpha *= gateEnter * 0.34;
      ctx.strokeStyle = isIvory ? '#635B52' : legibleAccent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(bx1, by1 + bracketArm);
      ctx.lineTo(bx1, by1);
      ctx.lineTo(bx1 + bracketArm, by1);
      // Top-right
      ctx.moveTo(bx2 - bracketArm, by1);
      ctx.lineTo(bx2, by1);
      ctx.lineTo(bx2, by1 + bracketArm);
      // Bottom-left
      ctx.moveTo(bx1, by2 - bracketArm);
      ctx.lineTo(bx1, by2);
      ctx.lineTo(bx1 + bracketArm, by2);
      // Bottom-right
      ctx.moveTo(bx2 - bracketArm, by2);
      ctx.lineTo(bx2, by2);
      ctx.lineTo(bx2, by2 - bracketArm);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Editorial Masthead Header (Optional Title + Crisp Hairline Rule)
  let stageTopY = innerTopY + 8;

  if (rawTitle.length > 0) {
    const titleP = easeOutQuart(progress(t, 0.06, schedule.introDuration));
    const titleFontSize = Math.round(
      clamp(isFullscreen ? (isHorizontal ? 34 : 30) : 25, 20, 42) *
        (custom.fontSizeMultiplier || 1)
    );
    const titleLayout = layoutArabicQuote(ctx, {
      text: rawTitle,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 700,
      minFontSize: Math.max(17, Math.round(titleFontSize * 0.74)),
      maxFontSize: titleFontSize,
      fontSizeMultiplier: 1,
      lineHeightRatio: 1.32,
      boxX: 0,
      boxY: 0,
      boxWidth: innerW,
      boxHeight: Math.round(posBox.boxHeight * 0.17),
      align: 'center',
      direction,
      verticalAlign: 'top',
    });

    const ruleY = innerTopY + titleLayout.totalHeight + 16;
    stageTopY = ruleY + 14;

    if (titleP > 0.01) {
      ctx.save();
      if (!isGreenMode) {
        ctx.globalAlpha *= titleP;
      }
      const mastY = innerTopY + (isGreenMode ? 0 : (1 - titleP) * 8);

      applyStudioCanvasTextProps(ctx, fontFamily, 700, titleLayout.fontSize, direction);
      for (const w of titleLayout.words) {
        ctx.fillStyle = w.isKeyword ? legibleAccent : primaryInk;
        drawBidiWord(ctx, w.text, innerX + w.x, mastY + w.y, direction);
      }

      // Crisp editorial hairline rule beneath title with expanding span
      const ruleW = innerW * 0.84 * titleP;
      ctx.strokeStyle = hairlineColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(innerCenterX - ruleW * 0.5, ruleY);
      ctx.lineTo(innerCenterX + ruleW * 0.5, ruleY);
      ctx.stroke();

      // Small accent center tick on the masthead divider
      const centerTickW = Math.min(48, ruleW * 0.18);
      ctx.strokeStyle = legibleAccent;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(innerCenterX - centerTickW * 0.5, ruleY);
      ctx.lineTo(innerCenterX + centerTickW * 0.5, ruleY);
      ctx.stroke();

      ctx.restore();
    }
  }

  // 3. Editorial Chapter Progress Rail on reading side
  const railSpanH = Math.min(posBox.boxHeight * 0.54, Math.max(88, itemCount * 28));
  const railStartY = posBox.boxY + (posBox.boxHeight - railSpanH) * 0.5;
  const tickSpacing = itemCount > 1 ? railSpanH / (itemCount - 1) : 0;
  const railActive = t >= (schedule.items[0]?.startTime ?? 0.6);

  ctx.save();
  ctx.shadowBlur = 0;

  if (isGreenMode) {
    const stripW = 28;
    const stripX = railX - stripW * 0.5;
    const stripY = railStartY - 18;
    const stripH = railSpanH + 36;
    ctx.fillStyle = folioShadow;
    ctx.beginPath();
    ctx.roundRect(stripX + 4, stripY + 4, stripW, stripH, 12);
    ctx.fill();

    ctx.fillStyle = folioBg;
    ctx.strokeStyle = folioBorder;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(stripX, stripY, stripW, stripH, 12);
    ctx.fill();
    ctx.stroke();
  }

  // Vertical hairline spine
  if (itemCount > 1) {
    ctx.strokeStyle = hairlineColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(railX, railStartY);
    ctx.lineTo(railX, railStartY + railSpanH);
    ctx.stroke();
  }

  for (let i = 0; i < itemCount; i++) {
    const tickY =
      itemCount > 1 ? railStartY + i * tickSpacing : posBox.boxY + posBox.boxHeight * 0.5;
    const isCurrent = i === activeIndex && railActive;
    const isPast = i < activeIndex && railActive;

    const tickHalfW = isCurrent ? 9 : isPast ? 6 : 4;
    ctx.strokeStyle = isCurrent
      ? legibleAccent
      : isPast
        ? isGreenMode
          ? legibleAccent
          : hexToRgba(legibleAccent, 0.52)
        : isGreenMode
          ? isIvory
            ? '#B5AC9D'
            : '#3D4559'
          : hairlineColor;
    ctx.lineWidth = isCurrent ? 3.2 : 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(railX - tickHalfW, tickY);
    ctx.lineTo(railX + tickHalfW, tickY);
    ctx.stroke();

    if (isCurrent) {
      ctx.fillStyle = legibleAccent;
      ctx.beginPath();
      ctx.arc(railX, tickY, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // 4. Helper to render one editorial countdown spread (active entering or previous exiting)
  const stageAvailH = Math.max(140, innerBottomY - stageTopY);

  const minFont = isFullscreen
    ? isHorizontal
      ? PTS_RANKING_CONFIG.sizes.fullscreenHorizMin
      : PTS_RANKING_CONFIG.sizes.fullscreenVertMin
    : isHorizontal
      ? PTS_RANKING_CONFIG.sizes.colHorizMin
      : PTS_RANKING_CONFIG.sizes.colVertMin;

  const maxFont = isFullscreen
    ? isHorizontal
      ? PTS_RANKING_CONFIG.sizes.fullscreenHorizMax
      : PTS_RANKING_CONFIG.sizes.fullscreenVertMax
    : isHorizontal
      ? PTS_RANKING_CONFIG.sizes.colHorizMax
      : PTS_RANKING_CONFIG.sizes.colVertMax;

  const renderStageItem = (idx: number, isExitingPrev: boolean, transitionTime: number) => {
    const item = schedule.items[idx];
    if (!item) return;

    const countdownNum = item.displayNumber;
    const numStr = formatNum(countdownNum);
    const totalStr = formatNum(itemCount);
    const nextStart =
      idx + 1 < schedule.items.length ? schedule.items[idx + 1].startTime : schedule.exitStart;
    const itemHoldSpan = Math.max(0.9, nextStart - item.startTime);

    let stageAlpha = 1;
    let slideOffsetX = 0;
    let wmScale = 1;
    let wmLiftY = 0;
    let stagePushZoom = 1;
    let ruleExpandP = 1;
    let textRevealP = 1;
    let kwScaleP = 1;

    if (isExitingPrev) {
      const outP = easeInCubic(
        progress(
          t,
          transitionTime,
          transitionTime + PTS_RANKING_CONFIG.timings.prevSlideOutSec
        )
      );
      if (outP >= 1) return;
      stageAlpha = isGreenMode ? (outP > 0.6 ? 0 : 1) : 1 - outP;
      slideOffsetX = (direction === 'rtl' ? 1 : -1) * 76 * outP;
      stagePushZoom = 1.052;
      wmScale = 1.032;
    } else {
      const numRaw = progress(
        t,
        item.startTime,
        item.startTime + PTS_RANKING_CONFIG.timings.numberRevealSec
      );
      if (numRaw <= 0) return;

      const holdDriftP = clamp((t - item.startTime) / itemHoldSpan, 0, 1);
      const numEased = easeOutQuart(numRaw);
      wmScale = lerp(1.12, 1.0, numEased) + easeInOutCubic(holdDriftP) * 0.032;
      wmLiftY = (1 - numEased) * 18;
      stagePushZoom = lerp(1.0, 1.052, easeOutCubic(holdDriftP));
      stageAlpha = isGreenMode ? (numRaw >= 0.08 ? 1 : 0) : clamp(numRaw * 2.2, 0, 1);

      ruleExpandP = easeOutQuart(progress(t, item.startTime + 0.04, item.startTime + 0.44));

      const textStart = item.startTime + PTS_RANKING_CONFIG.timings.textRevealDelaySec;
      const textRaw = progress(
        t,
        textStart,
        textStart + PTS_RANKING_CONFIG.timings.textRevealSec
      );
      textRevealP = easeOutCubic(textRaw);

      kwScaleP = easeOutBack(progress(t, textStart + 0.08, textStart + 0.4), 1.6);
    }

    if (stageAlpha <= 0.005) return;

    // Layout text first so watermark + rank lockup + copy compose cleanly together
    const textPadX = Math.round(innerW * 0.04);
    const textBoxW = Math.max(100, innerW - textPadX * 2);
    const textOriginX = innerX + textPadX;
    const maxTextH = Math.max(70, stageAvailH * 0.56);

    const itemLayout = layoutArabicQuote(ctx, {
      text: item.item.text,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 700,
      minFontSize: Math.max(18, Math.round(minFont * (custom.fontSizeMultiplier || 1))),
      maxFontSize: Math.max(24, Math.round(maxFont * (custom.fontSizeMultiplier || 1))),
      fontSizeMultiplier: 1,
      lineHeightRatio: 1.42,
      boxX: 0,
      boxY: 0,
      boxWidth: textBoxW,
      boxHeight: maxTextH,
      align: 'center',
      direction,
      verticalAlign: 'top',
    });

    const lockupH = Math.round(clamp(stageAvailH * 0.11, 30, 44));
    const totalContentH = lockupH + 14 + itemLayout.totalHeight;
    const contentTopY =
      stageTopY + Math.max(8, (stageAvailH - totalContentH) * 0.52);
    const textBoxY = contentTopY + lockupH + 14;

    // Giant watermark countdown numeral centered in the editorial stage behind copy
    const wmFontSize = Math.round(
      clamp(Math.min(innerW * 0.58, stageAvailH * 0.72), 140, isFullscreen ? 420 : 280)
    );
    const wmCenterX = innerCenterX;
    const wmCenterY = stageTopY + stageAvailH * 0.48;

    ctx.save();
    if (!isGreenMode) {
      ctx.globalAlpha *= stageAlpha;
    }

    // Clip watermark & sliding spread strictly inside the safe folio / stage region
    ctx.beginPath();
    ctx.rect(folioX + 6, stageTopY - 4, folioW - 12, Math.max(80, innerBottomY - stageTopY + 12));
    ctx.clip();

    ctx.translate(slideOffsetX, 0);

    // 4a. Monumental Metallic/Lit Architectural Watermark Numeral in Background
    ctx.save();
    ctx.translate(wmCenterX, wmCenterY + wmLiftY);
    ctx.scale(wmScale, wmScale);
    applyStudioCanvasTextProps(ctx, fontFamily, 900, wmFontSize, direction);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowBlur = 0;

    if (isGreenMode) {
      ctx.fillStyle = isIvory ? '#EBE4D6' : '#191D27';
      ctx.fillText(numStr, 0, 0);
      ctx.strokeStyle = isIvory ? '#D5CBB8' : '#262C3C';
      ctx.lineWidth = 2;
      ctx.strokeText(numStr, 0, 0);
    } else {
      // Soft ambient back-glow behind the numeral so it lifts off the theatrical stage
      const numHalo = ctx.createRadialGradient(0, 0, wmFontSize * 0.08, 0, 0, wmFontSize * 0.65);
      numHalo.addColorStop(
        0,
        isIvory ? hexToRgba(legibleAccent, 0.11) : hexToRgba(accentColor, isBlackMode ? 0.18 : 0.15)
      );
      numHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = numHalo;
      ctx.fillRect(-wmFontSize * 0.75, -wmFontSize * 0.75, wmFontSize * 1.5, wmFontSize * 1.5);

      const numGrad = ctx.createLinearGradient(0, -wmFontSize * 0.42, 0, wmFontSize * 0.42);
      if (isBlackMode) {
        numGrad.addColorStop(0, 'rgba(255, 255, 255, 0.20)');
        numGrad.addColorStop(0.48, hexToRgba(accentColor, 0.18));
        numGrad.addColorStop(1, 'rgba(255, 255, 255, 0.04)');
        ctx.fillStyle = numGrad;
        ctx.fillText(numStr, 0, 0);
        ctx.strokeStyle = hexToRgba(accentColor, 0.46);
        ctx.lineWidth = 2.2;
        ctx.strokeText(numStr, 0, 0);
      } else if (isIvory) {
        numGrad.addColorStop(0, hexToRgba(legibleAccent, 0.14));
        numGrad.addColorStop(0.55, 'rgba(24, 22, 20, 0.085)');
        numGrad.addColorStop(1, 'rgba(24, 22, 20, 0.02)');
        ctx.fillStyle = numGrad;
        ctx.fillText(numStr, 0, 0);
        ctx.strokeStyle = hexToRgba(legibleAccent, 0.28);
        ctx.lineWidth = 1.8;
        ctx.strokeText(numStr, 0, 0);
      } else {
        numGrad.addColorStop(0, hexToRgba(mixHexColor(accentColor, '#FFFFFF', 0.45), 0.2));
        numGrad.addColorStop(0.5, hexToRgba(accentColor, 0.13));
        numGrad.addColorStop(1, 'rgba(245, 243, 238, 0.025)');
        ctx.fillStyle = numGrad;
        ctx.fillText(numStr, 0, 0);
        ctx.strokeStyle = hexToRgba('#F5F3EE', 0.22);
        ctx.lineWidth = 1.8;
        ctx.strokeText(numStr, 0, 0);
      }
    }
    ctx.restore();

    // Smooth gradual theatrical push-in zoom around stage center for foreground lockup & copy
    ctx.save();
    ctx.translate(innerCenterX, wmCenterY);
    ctx.scale(stagePushZoom, stagePushZoom);
    ctx.translate(-innerCenterX, -wmCenterY);

    // 4b. Crisp Editorial Rank Lockup + Flanking Hairline Dividers (NO pill badges)
    const lockupCenterY = contentTopY + lockupH * 0.5;
    const rankLabel =
      direction === 'rtl'
        ? `المرتبة ${numStr}  ·  من ${totalStr}`
        : `RANK ${numStr}  ·  OF ${totalStr}`;
    const lockupFontSize = Math.round(clamp(itemLayout.fontSize * 0.44, 15, 24));

    ctx.save();
    applyStudioCanvasTextProps(ctx, fontFamily, 700, lockupFontSize, direction);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelMetrics = ctx.measureText(rankLabel);
    const labelW = Math.min(innerW * 0.65, labelMetrics.width + 26);

    const sideLineMaxW = Math.max(
      16,
      (Math.min(innerW * 0.72, itemLayout.maxLineWidth + 120) - labelW) * 0.5
    );
    const sideLineW = sideLineMaxW * ruleExpandP;

    if (sideLineW > 2) {
      ctx.strokeStyle = hairlineColor;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(innerCenterX - labelW * 0.5 - sideLineW, lockupCenterY);
      ctx.lineTo(innerCenterX - labelW * 0.5, lockupCenterY);
      ctx.moveTo(innerCenterX + labelW * 0.5, lockupCenterY);
      ctx.lineTo(innerCenterX + labelW * 0.5 + sideLineW, lockupCenterY);
      ctx.stroke();

      // Short accent inner dashes flanking the editorial rank label
      const accentDash = Math.min(18, sideLineW);
      ctx.strokeStyle = legibleAccent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(innerCenterX - labelW * 0.5 - accentDash, lockupCenterY);
      ctx.lineTo(innerCenterX - labelW * 0.5, lockupCenterY);
      ctx.moveTo(innerCenterX + labelW * 0.5, lockupCenterY);
      ctx.lineTo(innerCenterX + labelW * 0.5 + accentDash, lockupCenterY);
      ctx.stroke();
    }

    ctx.fillStyle = legibleAccent;
    if (!isGreenMode) {
      ctx.globalAlpha *= clamp(ruleExpandP * 1.4, 0, 1);
    }
    ctx.fillText(rankLabel, innerCenterX, lockupCenterY);
    ctx.restore();

    // 4c. Foreground Editorial Point Copy + Masked Shutter Reveal + Keyword Highlight Boxes
    if (isExitingPrev || textRevealP > 0.01) {
      const textLiftY = isExitingPrev ? 0 : (1 - textRevealP) * 16;
      ctx.save();
      if (!isGreenMode) {
        ctx.globalAlpha *= clamp(isExitingPrev ? 1 : textRevealP, 0, 1);
      }

      // Masked theatrical shutter reveal smoothly opening vertically over the copy
      if (!isExitingPrev && textRevealP < 0.99) {
        const maskH = Math.max(24, (itemLayout.totalHeight + 36) * textRevealP);
        ctx.beginPath();
        ctx.rect(textOriginX - 24, textBoxY - 16, textBoxW + 48, maskH);
        ctx.clip();
      }

      ctx.translate(0, textLiftY);

      if (itemLayout.keywordLineRects.length > 0 && kwScaleP > 0.01) {
        for (const rect of itemLayout.keywordLineRects) {
          const padX = Math.max(8, Math.round(itemLayout.fontSize * 0.16));
          const padY = Math.max(4, Math.round(itemLayout.fontSize * 0.08));
          const rx = textOriginX + rect.leftX - padX;
          const ry = textBoxY + rect.topY - padY;
          const rw = rect.width + padX * 2;
          const rh = Math.max(24, rect.bottomY - rect.topY) + padY * 2;
          const rcx = rx + rw * 0.5;
          const rcy = ry + rh * 0.5;

          ctx.save();
          ctx.translate(rcx, rcy);
          ctx.scale(kwScaleP, kwScaleP);
          ctx.translate(-rcx, -rcy);

          if (isGreenMode) {
            ctx.fillStyle = folioShadow;
            ctx.beginPath();
            ctx.roundRect(rx + 3, ry + 3, rw, rh, 8);
            ctx.fill();
          }

          ctx.fillStyle = keywordRectFill;
          ctx.beginPath();
          ctx.roundRect(rx, ry, rw, rh, 8);
          ctx.fill();
          ctx.restore();
        }
      }

      applyStudioCanvasTextProps(ctx, fontFamily, 700, itemLayout.fontSize, direction);
      for (const w of itemLayout.words) {
        if (!w.isKeyword && !isGreenMode && !isIvory) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
          drawBidiWord(ctx, w.text, textOriginX + w.x + 1.5, textBoxY + w.y + 2.8, direction);
        }
        ctx.fillStyle = w.isKeyword ? keywordTextColor : primaryInk;
        drawBidiWord(ctx, w.text, textOriginX + w.x, textBoxY + w.y, direction);
      }

      ctx.restore();
    }

    ctx.restore(); // end gradual push-in zoom
    ctx.restore(); // end folio clip
  };

  // Render previous item sliding out right as the next rank enters
  if (activeIndex > 0) {
    const activeStartT = schedule.items[activeIndex].startTime;
    if (
      t >= activeStartT &&
      t <= activeStartT + PTS_RANKING_CONFIG.timings.prevSlideOutSec
    ) {
      renderStageItem(activeIndex - 1, true, activeStartT);
    }
  }

  // Render active rank spread
  if (schedule.items.length > 0 && t >= schedule.items[0].startTime) {
    renderStageItem(activeIndex, false, schedule.items[activeIndex].startTime);
  }

  ctx.restore();
};
