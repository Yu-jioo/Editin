import {
  ArabicFontFamily,
  BackgroundMode,
  EnglishFontFamily,
  PointsItem,
  PointsMarkerType,
  PointsStyleId,
  PointsTimingConfig,
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  ResolvedTextDirection,
  SceneEventTimes,
  StyleCustomization,
  StyleLightPalette,
  TimelineConfig,
} from '../types';
import {
  getCachedPointsPackBackdrop,
  PointsPackBackdropId,
} from '../utils/assetCache';
import {
  clamp,
  detectTextDirection,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  hexToRgba,
  lerp,
  mixHexColor,
  PointsSceneSchedule,
  progress,
  resolveBackgroundMode,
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
  resolvePointsCameraMode,
  resolvePointsCameraZoom,
  samplePointsCamera,
  withPointsCameraLayer,
} from './pointsCamera';

export const POINTS_PACK_ALLOWED_ARABIC_FONTS: ArabicFontFamily[] = [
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
];

export const POINTS_PACK_ALLOWED_ENGLISH_FONTS: EnglishFontFamily[] = [
  'Plus Jakarta Sans',
  'Outfit',
  'Manrope',
  'Playfair Display',
];

export const POINTS_PACK_SUPPORTED_MARKERS: PointsMarkerType[] = [
  'arabic-indic',
  'western',
  'bullets',
  'checks',
  'none',
];

// ============================================================================
// SHARED HELPERS FOR THE 8 NEW POINTS STYLES
// ============================================================================

export function renderPointsPackBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: PointsPackBackdropId,
  W: number,
  H: number,
  bgMode: BackgroundMode,
  accentColor: string,
  harmonizeBg: boolean = false
): void {
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    const bgCanvas = getCachedPointsPackBackdrop(styleId, W, H, accentColor, harmonizeBg);
    ctx.drawImage(bgCanvas, 0, 0, W, H);
  }
}

export function resolvePointsPackColors(
  custom: StyleCustomization,
  defaultAccent: string,
  defaultKeyword: string
): { accentColor: string; keywordColor: string } {
  const accentColor =
    custom.accentColor && custom.accentColor !== '#6FA8FF' && custom.accentColor !== '#4C8DFF'
      ? custom.accentColor
      : defaultAccent;
  const keywordColor =
    custom.keywordColor && custom.keywordColor !== '#FFD166'
      ? custom.keywordColor
      : defaultKeyword;
  return { accentColor, keywordColor };
}

export function resolvePointsPackFont(
  custom: StyleCustomization,
  baseDir: ResolvedTextDirection,
  defaultAr: ArabicFontFamily = 'Cairo',
  defaultEn: EnglishFontFamily = 'Plus Jakarta Sans'
): string {
  const def = baseDir === 'ltr' ? defaultEn : defaultAr;
  let font: string = custom.quoteFontOverride || def;
  if (
    baseDir === 'rtl' &&
    custom.quoteFontOverride &&
    !POINTS_PACK_ALLOWED_ARABIC_FONTS.includes(custom.quoteFontOverride as ArabicFontFamily)
  ) {
    font = def;
  }
  return font;
}

export function computePointsMasterAlpha(
  t: number,
  schedule: PointsSceneSchedule
): number {
  const introP = easeOutCubic(progress(t, 0.03, schedule.introDuration * 0.85));
  const exitP = progress(t, schedule.exitStart, schedule.totalDuration);
  const exitFactor = 1 - easeInCubic(exitP);
  return clamp(introP * exitFactor, 0, 1);
}

export function drawPointsPackTitle(params: {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  t: number;
  titleLayout: ArabicQuoteLayout | null;
  titleText: string;
  titleDirection: ResolvedTextDirection;
  boxX: number;
  boxW: number;
  titleY: number;
  accentColor: string;
  textColor: string;
  keywordColor: string;
  isGreen: boolean;
  padRatio?: number;
}): PointsCameraBox | null {
  const {
    ctx,
    t,
    titleLayout,
    titleText,
    titleDirection,
    boxX,
    boxW,
    titleY,
    accentColor,
    textColor,
    keywordColor,
    isGreen,
    padRatio = 0.04,
  } = params;
  if (!titleLayout || !titleText) return null;

  const isLtr = titleDirection === 'ltr';
  const titleOriginX = isLtr
    ? boxX + Math.round(boxW * padRatio)
    : boxX + boxW - Math.round(boxW * padRatio) - titleLayout.boxWidth;

  const titleWipe = easeOutCubic(progress(t, 0.08, 0.5));
  drawPointTextWithWipeAndKeywords({
    ctx,
    layout: titleLayout,
    originX: titleOriginX,
    originY: titleY,
    wipeProgress: titleWipe,
    textColor,
    keywordColor,
    underlineKeywords: true,
    outlineColor: isGreen ? '#040812' : undefined,
    outlineWidth: isGreen ? 2.8 : 0,
    hardShadowOffset: isGreen ? 2 : 0,
  });

  const barW = Math.min(190, boxW * 0.25) * titleWipe;
  if (barW > 1) {
    const barY = titleY + titleLayout.totalHeight + 8;
    const barX = isLtr ? titleOriginX : titleOriginX + titleLayout.boxWidth - barW;
    ctx.save();
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 3.5, 2);
    ctx.fill();
    ctx.restore();
  }

  return {
    x: titleOriginX,
    y: titleY,
    w: titleLayout.boxWidth,
    h: titleLayout.totalHeight + 16,
  };
}

export function traceChamferRectPath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  chamfer: number
): void {
  const c = Math.min(chamfer, w * 0.28, h * 0.35);
  ctx.beginPath();
  ctx.moveTo(x + c, y);
  ctx.lineTo(x + w - c, y);
  ctx.lineTo(x + w, y + c);
  ctx.lineTo(x + w, y + h - c);
  ctx.lineTo(x + w - c, y + h);
  ctx.lineTo(x + c, y + h);
  ctx.lineTo(x, y + h - c);
  ctx.lineTo(x, y + c);
  ctx.closePath();
}

// ============================================================================
// STYLE 3: pts_cinematic — "شرائح سينمائية مضيئة" (Cinematic Rim-Lit Strips)
// ============================================================================

export const PTS_CINEMATIC_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#F8FAFC',
  textSecondary: '#CBD5E1',
  accent: '#F43F5E',
  keyword: '#FDE047',
  surfaceBg: '#0B101B',
  border: '#F43F5E',
};

export const PTS_CINEMATIC_CONFIG = {
  id: 'pts_cinematic' as const,
  mode: 'points' as const,
  nameAr: 'شرائح سينمائية مضيئة',
  nameEn: 'Cinematic Rim Strips',
  descriptionAr:
    'شرائح أفقية سينمائية داكنة مع إضاءة حافة مضيئة منسابّة وعمود فهرسة متوهج',
  defaultAccent: '#F43F5E',
  defaultKeywordColor: '#FDE047',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Cairo' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'style' as BackgroundMode,
  lightPalette: PTS_CINEMATIC_LIGHT_PALETTE,
  allowedFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
  allowedEnglishFonts: POINTS_PACK_ALLOWED_ENGLISH_FONTS,
  supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
};

function buildCinematicLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
) {
  return buildAutoFitPointsLayout({
    ctx,
    content,
    custom,
    size,
    styleId: 'pts_cinematic',
    allowedArabicFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
    defaultArabicFont: 'Cairo',
    defaultEnglishFont: 'Plus Jakarta Sans',
    fontWeight: 700,
    minFontSize: 21,
    maxFontSize: 44,
    lineHeightRatio: 1.48,
    supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
    defaultMarkerType: 'arabic-indic',
    allowTwoByTwoGrid: false,
    innerPadXRatio: 0.04,
    innerPadYRatio: 0.04,
    markerReserveFactor: 1.95,
    itemPadYFactor: 0.4,
    itemGapYFactor: 0.36,
  });
}

export function getPtsCinematicEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void timeline;
  const { schedule, layout } = buildCinematicLayout(ctx, content, custom, size);
  return {
    enterStart: schedule.introDuration,
    itemTimes: schedule.itemTimes,
    keywordTimes: layout.allKeywordTimes,
  };
}

export const renderPtsCinematic: PureStyleRenderer = (
  ctx,
  t,
  content,
  timeline,
  custom,
  size
) => {
  void timeline;
  const { baseWidth: W, baseHeight: H } = size;
  const bgMode = resolveBackgroundMode(custom);
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';
  const { accentColor, keywordColor } = resolvePointsPackColors(custom, '#F43F5E', '#FDE047');
  const textColor = '#F8FAFC';

  const { schedule, layout } = buildCinematicLayout(ctx, content, custom, size);

  ctx.save();
  renderPointsPackBackdrop(
    ctx,
    'pts_cinematic',
    W,
    H,
    bgMode,
    accentColor,
    custom.harmonizeBackground === true
  );

  const masterAlpha = computePointsMasterAlpha(t, schedule);
  if (masterAlpha <= 0.005) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = masterAlpha;

  const camItems: PointsCameraItemBox[] = layout.items.map((slot) => ({
    x: slot.slotX,
    y: slot.slotY,
    w: slot.slotW,
    h: slot.slotH,
    startTime: slot.sched.startTime,
    revealEnd: slot.sched.revealEnd,
  }));
  const titleCamBox =
    layout.titleLayout && layout.titleText
      ? {
          x:
            layout.titleDirection === 'ltr'
              ? layout.boxX + Math.round(layout.boxW * 0.04)
              : layout.boxX +
                layout.boxW -
                Math.round(layout.boxW * 0.04) -
                layout.titleLayout.boxWidth,
          y: layout.titleY,
          w: layout.titleLayout.boxWidth,
          h: layout.titleLayout.totalHeight + 16,
        }
      : null;

  const cam = samplePointsCamera({
    items: camItems,
    fullBounds: computeUnionBox(titleCamBox ? [titleCamBox, ...camItems] : camItems),
    viewportBox: { x: layout.boxX, y: layout.boxY, w: layout.boxW, h: layout.boxH },
    frameW: W,
    frameH: H,
    schedule,
    zoom: resolvePointsCameraZoom(custom),
    t,
    active: layout.cameraActive,
    titleBox: titleCamBox,
  });

  withPointsCameraLayer(ctx, cam, { frameW: W, frameH: H, pixelScale: size.scale, bgMode }, (lctx) => {
    drawPointsPackTitle({
      ctx: lctx,
      t,
      titleLayout: layout.titleLayout,
      titleText: layout.titleText,
      titleDirection: layout.titleDirection,
      boxX: layout.boxX,
      boxW: layout.boxW,
      titleY: layout.titleY,
      accentColor,
      textColor,
      keywordColor,
      isGreen,
    });

    const highlightCurrent = custom.pointsHighlightCurrent ?? true;
    const warmEdge = mixHexColor(accentColor, '#FBBF24', 0.48);
    const hotCore = mixHexColor(accentColor, '#FFFFFF', 0.62);

    // Subtle drifting cinema bokeh dust motes in background depth (style/black only)
    if (!isGreen) {
      lctx.save();
      for (let m = 0; m < 14; m++) {
        const seedX = ((m * 173 + 47) % 100) / 100;
        const seedY = ((m * 251 + 83) % 100) / 100;
        const mx = layout.boxX + seedX * layout.boxW + Math.sin(t * 0.42 + m * 1.7) * 26;
        const my = layout.boxY + seedY * layout.boxH + Math.cos(t * 0.35 + m * 2.1) * 18;
        const mr = 2.2 + (m % 4) * 1.4;
        const pulseA = 0.06 + 0.08 * (0.5 + 0.5 * Math.sin(t * 1.3 + m));
        lctx.globalAlpha = masterAlpha * pulseA;
        lctx.fillStyle = m % 3 === 0 ? warmEdge : accentColor;
        lctx.beginPath();
        lctx.arc(mx, my, mr, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.restore();
    }

    for (let i = 0; i < layout.items.length; i++) {
      const slot = layout.items[i];
      const sched = slot.sched;
      if (t < sched.startTime) continue;

      const enterP = easeOutCubic(progress(t, sched.startTime, sched.startTime + 0.42));
      const itemAlpha = getPointHighlightAlpha(t, i, schedule.items, highlightCurrent, 0.44);
      const isActive =
        !schedule.items[i + 1] || t < schedule.items[i + 1].startTime + 0.15;
      const isLtr = slot.direction === 'ltr';
      const slideX = lerp(isLtr ? -42 : 42, 0, enterP);
      const stripR = Math.min(14, Math.max(8, slot.slotH * 0.16));
      const activeScale = isActive ? lerp(1, 1.015, enterP) : 1;
      const cx = slot.slotX + slot.slotW * 0.5;
      const cy = slot.slotY + slot.slotH * 0.5;

      lctx.save();
      lctx.globalAlpha = masterAlpha * itemAlpha * enterP;
      lctx.translate(cx + slideX, cy);
      lctx.scale(activeScale, activeScale);
      lctx.translate(-cx, -cy);

      // Soft cinema atmospheric spotlight behind active strip (style/black only)
      if (!isGreen && isActive) {
        const halo = lctx.createRadialGradient(
          cx,
          cy,
          slot.slotH * 0.2,
          cx,
          cy,
          slot.slotW * 0.58
        );
        halo.addColorStop(0, hexToRgba(accentColor, 0.18));
        halo.addColorStop(0.55, hexToRgba(warmEdge, 0.05));
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = halo;
        lctx.beginPath();
        lctx.roundRect(slot.slotX - 18, slot.slotY - 12, slot.slotW + 36, slot.slotH + 24, stripR + 8);
        lctx.fill();
      }

      // Strip container
      if (isGreen) {
        lctx.fillStyle = '#04060A';
        lctx.beginPath();
        lctx.roundRect(slot.slotX + 6, slot.slotY + 6, slot.slotW, slot.slotH, stripR);
        lctx.fill();
        lctx.fillStyle = isActive ? '#12192B' : '#0B0F19';
      } else if (isBlack) {
        lctx.fillStyle = isActive ? '#111728' : '#090C14';
      } else {
        const harmonizeBg = custom.harmonizeBackground === true;
        const cardPalette = deriveHarmonizedCardPalette(accentColor, {
          enabled: harmonizeBg,
          baseDarkHex: '#0D1322',
          alpha: isActive ? 0.92 : 0.78,
        });
        const stripGrad = lctx.createLinearGradient(
          slot.slotX,
          slot.slotY,
          slot.slotX + slot.slotW,
          slot.slotY
        );
        if (isLtr) {
          stripGrad.addColorStop(0, hexToRgba(accentColor, isActive ? 0.3 : 0.12));
          stripGrad.addColorStop(0.32, cardPalette.fillStart);
          stripGrad.addColorStop(1, cardPalette.fillEnd);
        } else {
          stripGrad.addColorStop(0, cardPalette.fillEnd);
          stripGrad.addColorStop(0.68, cardPalette.fillStart);
          stripGrad.addColorStop(1, hexToRgba(accentColor, isActive ? 0.3 : 0.12));
        }
        lctx.fillStyle = stripGrad;
      }

      lctx.beginPath();
      lctx.roundRect(slot.slotX, slot.slotY, slot.slotW, slot.slotH, stripR);
      lctx.fill();

      // Animated diagonal satin sheen sweep inside active/entering strip (style/black only)
      if (!isGreen) {
        const sheenCycle = isActive ? ((t - sched.startTime) % 3.2) / 1.15 : progress(t, sched.startTime, sched.startTime + 0.9);
        if (sheenCycle >= 0 && sheenCycle <= 1) {
          const sx = lerp(slot.slotX - slot.slotW * 0.25, slot.slotX + slot.slotW * 1.15, isLtr ? sheenCycle : 1 - sheenCycle);
          lctx.save();
          lctx.beginPath();
          lctx.roundRect(slot.slotX, slot.slotY, slot.slotW, slot.slotH, stripR);
          lctx.clip();
          const sheenW = slot.slotW * 0.22;
          const sheenG = lctx.createLinearGradient(sx - sheenW, slot.slotY, sx + sheenW, slot.slotY + slot.slotH);
          sheenG.addColorStop(0, 'rgba(255,255,255,0)');
          sheenG.addColorStop(0.5, isActive ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.06)');
          sheenG.addColorStop(1, 'rgba(255,255,255,0)');
          lctx.fillStyle = sheenG;
          lctx.fillRect(slot.slotX, slot.slotY, slot.slotW, slot.slotH);
          lctx.restore();
        }
      }

      // Crisp cinematic edge-rim light beam on top & bottom edge
      const rimSweep = isActive
        ? ((t - sched.startTime) * 0.42) % 1
        : progress(t, sched.startTime, sched.startTime + 0.85);
      const beamCenter = clamp(isLtr ? rimSweep : 1 - rimSweep, 0.08, 0.92);
      const rimGrad = isGreen
        ? isActive
          ? hotCore
          : accentColor
        : (() => {
            const g = lctx.createLinearGradient(
              slot.slotX,
              slot.slotY,
              slot.slotX + slot.slotW,
              slot.slotY
            );
            const c0 = clamp(beamCenter - 0.22, 0, 1);
            const c1 = clamp(beamCenter + 0.22, 0, 1);
            g.addColorStop(0, hexToRgba(accentColor, isActive ? 0.42 : 0.14));
            g.addColorStop(c0, hexToRgba(accentColor, isActive ? 0.55 : 0.16));
            g.addColorStop(beamCenter, hexToRgba('#FFFFFF', isActive ? 0.96 : 0.28));
            g.addColorStop(c1, hexToRgba(warmEdge, isActive ? 0.65 : 0.18));
            g.addColorStop(1, hexToRgba(accentColor, isActive ? 0.32 : 0.12));
            return g;
          })();
      lctx.strokeStyle = rimGrad;
      lctx.lineWidth = isActive ? 2.1 : 1.1;
      lctx.beginPath();
      lctx.roundRect(slot.slotX, slot.slotY, slot.slotW, slot.slotH, stripR);
      lctx.stroke();

      // Anamorphic pinpoint lens flare spark along top rim of active strip (style/black only)
      if (!isGreen && isActive) {
        const fx = slot.slotX + slot.slotW * beamCenter;
        const fy = slot.slotY;
        const flareW = Math.min(72, slot.slotW * 0.12);
        const fg = lctx.createLinearGradient(fx - flareW, fy, fx + flareW, fy);
        fg.addColorStop(0, 'rgba(255,255,255,0)');
        fg.addColorStop(0.5, 'rgba(255,255,255,0.92)');
        fg.addColorStop(1, 'rgba(255,255,255,0)');
        lctx.fillStyle = fg;
        lctx.fillRect(fx - flareW, fy - 1.2, flareW * 2, 2.4);

        lctx.fillStyle = 'rgba(255,255,255,0.95)';
        lctx.beginPath();
        lctx.arc(fx, fy, 2.5, 0, Math.PI * 2);
        lctx.fill();
      }

      // Slim vertical glowing accent rail at start edge of cinema strip
      const railW = isActive ? 5 : 4;
      const railX = isLtr ? slot.slotX + 8 : slot.slotX + slot.slotW - 8 - railW;
      const railPadY = Math.max(8, slot.slotH * 0.16);
      lctx.fillStyle = isActive ? accentColor : hexToRgba(accentColor, 0.45);
      lctx.beginPath();
      lctx.roundRect(railX, slot.slotY + railPadY, railW, slot.slotH - railPadY * 2, 2.5);
      lctx.fill();
      if (isActive && !isGreen) {
        lctx.fillStyle = 'rgba(255,255,255,0.75)';
        lctx.beginPath();
        lctx.roundRect(railX + 1.2, slot.slotY + railPadY + 4, Math.max(1.5, railW - 2.4), Math.max(6, (slot.slotH - railPadY * 2) * 0.45), 1);
        lctx.fill();
      }

      // Marker numeral with reveal shockwave pulse
      if (slot.markerText) {
        if (!isGreen) {
          const badgeAge = t - sched.startTime;
          if (badgeAge >= 0 && badgeAge < 0.75) {
            const rp = easeOutCubic(badgeAge / 0.75);
            lctx.strokeStyle = hexToRgba(warmEdge, (1 - rp) * 0.72);
            lctx.lineWidth = 1.8;
            lctx.beginPath();
            lctx.arc(slot.markerCenterX, slot.markerCenterY, lerp(10, 30, rp), 0, Math.PI * 2);
            lctx.stroke();
          }
          if (isActive) {
            const haloG = lctx.createRadialGradient(
              slot.markerCenterX,
              slot.markerCenterY,
              2,
              slot.markerCenterX,
              slot.markerCenterY,
              layout.fontSize * 0.95
            );
            haloG.addColorStop(0, hexToRgba(accentColor, 0.34));
            haloG.addColorStop(1, 'rgba(0,0,0,0)');
            lctx.fillStyle = haloG;
            lctx.beginPath();
            lctx.arc(slot.markerCenterX, slot.markerCenterY, layout.fontSize * 0.95, 0, Math.PI * 2);
            lctx.fill();
          }
        }
        const mSize = Math.round(layout.fontSize * (slot.markerText.length >= 2 ? 0.92 : 1.1));
        applyStudioCanvasTextProps(lctx, layout.fontFamily, 800, mSize, slot.direction);
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillStyle = isActive ? hotCore : hexToRgba(accentColor, 0.75);
        lctx.fillText(slot.markerText, slot.markerCenterX, slot.markerCenterY + 1);
      }

      const wipeP = easeOutCubic(progress(t, sched.startTime + 0.04, sched.startTime + 0.38));
      drawPointTextWithWipeAndKeywords({
        ctx: lctx,
        layout: slot.layout,
        originX: slot.textX,
        originY: slot.textY,
        wipeProgress: wipeP,
        textColor,
        keywordColor,
        underlineKeywords: true,
      });

      lctx.restore();
    }
  });

  ctx.restore();
};

// ============================================================================
// STYLE 4: pts_crystal — "لوحات كريستالية عائمة" (Floating Crystal Facet Panels)
// ============================================================================

export const PTS_CRYSTAL_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#F8FAFC',
  textSecondary: '#DDD6FE',
  accent: '#A78BFA',
  keyword: '#38BDF8',
  surfaceBg: '#151332',
  border: '#A78BFA',
};

export const PTS_CRYSTAL_CONFIG = {
  id: 'pts_crystal' as const,
  mode: 'points' as const,
  nameAr: 'لوحات كريستالية عائمة',
  nameEn: 'Floating Crystal Facets',
  descriptionAr:
    'لوحات كريستالية مشطوفة الزوايا مع انعكاسات ضوئية منشورية وحركة طفو ناعمة هادئة',
  defaultAccent: '#A78BFA',
  defaultKeywordColor: '#38BDF8',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Cairo' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'style' as BackgroundMode,
  lightPalette: PTS_CRYSTAL_LIGHT_PALETTE,
  allowedFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
  allowedEnglishFonts: POINTS_PACK_ALLOWED_ENGLISH_FONTS,
  supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
};

function buildCrystalLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
) {
  return buildAutoFitPointsLayout({
    ctx,
    content,
    custom,
    size,
    styleId: 'pts_crystal',
    allowedArabicFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
    defaultArabicFont: 'Cairo',
    defaultEnglishFont: 'Plus Jakarta Sans',
    fontWeight: 700,
    minFontSize: 21,
    maxFontSize: 42,
    lineHeightRatio: 1.5,
    supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
    defaultMarkerType: 'arabic-indic',
    allowTwoByTwoGrid: true,
    innerPadXRatio: 0.045,
    innerPadYRatio: 0.045,
    markerReserveFactor: 2.15,
    itemPadYFactor: 0.42,
    itemGapYFactor: 0.44,
  });
}

export function getPtsCrystalEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void timeline;
  const { schedule, layout } = buildCrystalLayout(ctx, content, custom, size);
  return {
    enterStart: schedule.introDuration,
    itemTimes: schedule.itemTimes,
    keywordTimes: layout.allKeywordTimes,
  };
}

export const renderPtsCrystal: PureStyleRenderer = (
  ctx,
  t,
  content,
  timeline,
  custom,
  size
) => {
  void timeline;
  const { baseWidth: W, baseHeight: H } = size;
  const bgMode = resolveBackgroundMode(custom);
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';
  const { accentColor, keywordColor } = resolvePointsPackColors(custom, '#A78BFA', '#38BDF8');
  const textColor = '#F8FAFC';

  const { schedule, layout } = buildCrystalLayout(ctx, content, custom, size);

  ctx.save();
  renderPointsPackBackdrop(
    ctx,
    'pts_crystal',
    W,
    H,
    bgMode,
    accentColor,
    custom.harmonizeBackground === true
  );

  const masterAlpha = computePointsMasterAlpha(t, schedule);
  if (masterAlpha <= 0.005) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = masterAlpha;

  const camItems: PointsCameraItemBox[] = layout.items.map((slot) => ({
    x: slot.slotX,
    y: slot.slotY,
    w: slot.slotW,
    h: slot.slotH,
    startTime: slot.sched.startTime,
    revealEnd: slot.sched.revealEnd,
  }));
  const titleCamBox =
    layout.titleLayout && layout.titleText
      ? {
          x:
            layout.titleDirection === 'ltr'
              ? layout.boxX + Math.round(layout.boxW * 0.045)
              : layout.boxX +
                layout.boxW -
                Math.round(layout.boxW * 0.045) -
                layout.titleLayout.boxWidth,
          y: layout.titleY,
          w: layout.titleLayout.boxWidth,
          h: layout.titleLayout.totalHeight + 16,
        }
      : null;

  const cam = samplePointsCamera({
    items: camItems,
    fullBounds: computeUnionBox(titleCamBox ? [titleCamBox, ...camItems] : camItems),
    viewportBox: { x: layout.boxX, y: layout.boxY, w: layout.boxW, h: layout.boxH },
    frameW: W,
    frameH: H,
    schedule,
    zoom: resolvePointsCameraZoom(custom),
    t,
    active: layout.cameraActive,
    titleBox: titleCamBox,
  });

  withPointsCameraLayer(ctx, cam, { frameW: W, frameH: H, pixelScale: size.scale, bgMode }, (lctx) => {
    drawPointsPackTitle({
      ctx: lctx,
      t,
      titleLayout: layout.titleLayout,
      titleText: layout.titleText,
      titleDirection: layout.titleDirection,
      boxX: layout.boxX,
      boxW: layout.boxW,
      titleY: layout.titleY,
      accentColor,
      textColor,
      keywordColor,
      isGreen,
      padRatio: 0.045,
    });

    const highlightCurrent = custom.pointsHighlightCurrent ?? true;
    const prismCyan = mixHexColor(accentColor, '#38BDF8', 0.58);
    const prismRose = mixHexColor(accentColor, '#F472B6', 0.45);

    // Floating ambient micro-crystal diamond shards in depth (style/black only)
    if (!isGreen) {
      lctx.save();
      for (let s = 0; s < 12; s++) {
        const sx = layout.boxX + (((s * 197 + 31) % 100) / 100) * layout.boxW + Math.sin(t * 0.65 + s * 1.3) * 20;
        const sy = layout.boxY + (((s * 263 + 59) % 100) / 100) * layout.boxH + Math.cos(t * 0.55 + s * 1.9) * 16;
        const sz = 4 + (s % 3) * 2.5;
        const twinkle = 0.08 + 0.14 * (0.5 + 0.5 * Math.sin(t * 2.2 + s * 1.7));
        lctx.save();
        lctx.globalAlpha = masterAlpha * twinkle;
        lctx.translate(sx, sy);
        lctx.rotate(t * 0.35 + s);
        lctx.fillStyle = s % 2 === 0 ? prismCyan : prismRose;
        lctx.beginPath();
        lctx.moveTo(0, -sz);
        lctx.lineTo(sz * 0.72, 0);
        lctx.lineTo(0, sz);
        lctx.lineTo(-sz * 0.72, 0);
        lctx.closePath();
        lctx.fill();
        lctx.restore();
      }
      lctx.restore();
    }

    for (let i = 0; i < layout.items.length; i++) {
      const slot = layout.items[i];
      const sched = slot.sched;
      if (t < sched.startTime) continue;

      const enterP = easeOutCubic(progress(t, sched.startTime, sched.startTime + 0.45));
      const itemAlpha = getPointHighlightAlpha(t, i, schedule.items, highlightCurrent, 0.48);
      const isActive =
        !schedule.items[i + 1] || t < schedule.items[i + 1].startTime + 0.15;

      // Calm crystalline harmonic float & active emphasis
      const idleFloatY = Math.sin(t * 1.55 + i * 1.15) * 4.2 * enterP;
      const enterLiftY = lerp(24, 0, enterP);
      const dy = enterLiftY + idleFloatY;
      const chamfer = Math.max(11, Math.min(20, slot.slotH * 0.22));
      const cx = slot.slotX + slot.slotW * 0.5;
      const cy = slot.slotY + slot.slotH * 0.5;
      const cardScale = isActive ? lerp(0.96, 1.015, enterP) : lerp(0.95, 1, enterP);

      lctx.save();
      lctx.globalAlpha = masterAlpha * itemAlpha * enterP;
      lctx.translate(cx, cy + dy);
      lctx.scale(cardScale, cardScale);
      lctx.translate(-cx, -cy);

      // Prismatic ambient aura behind active crystal panel (style/black only)
      if (!isGreen && isActive) {
        const aura = lctx.createRadialGradient(
          cx,
          cy,
          slot.slotH * 0.2,
          cx,
          cy,
          slot.slotW * 0.62
        );
        aura.addColorStop(0, hexToRgba(accentColor, 0.22));
        aura.addColorStop(0.55, hexToRgba(prismCyan, 0.08));
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = aura;
        traceChamferRectPath(lctx, slot.slotX - 14, slot.slotY - 12, slot.slotW + 28, slot.slotH + 24, chamfer + 6);
        lctx.fill();
      }

      if (isGreen) {
        lctx.fillStyle = '#070614';
        traceChamferRectPath(lctx, slot.slotX + 6, slot.slotY + 6, slot.slotW, slot.slotH, chamfer);
        lctx.fill();
        lctx.fillStyle = isActive ? '#1A1742' : '#12102C';
      } else if (isBlack) {
        lctx.fillStyle = isActive ? 'rgba(26, 22, 62, 0.94)' : 'rgba(14, 13, 34, 0.84)';
      } else {
        const harmonizeBg = custom.harmonizeBackground === true;
        const prismPalette = deriveHarmonizedCardPalette(accentColor, {
          enabled: harmonizeBg,
          baseDarkHex: isActive ? '#1A1E46' : '#10122A',
          alpha: isActive ? 0.92 : 0.78,
        });
        const facetGrad = lctx.createLinearGradient(
          slot.slotX,
          slot.slotY,
          slot.slotX + slot.slotW,
          slot.slotY + slot.slotH
        );
        facetGrad.addColorStop(0, prismPalette.fillStart);
        facetGrad.addColorStop(0.5, prismPalette.fillMid);
        facetGrad.addColorStop(1, prismPalette.fillEnd);
        lctx.fillStyle = facetGrad;
      }

      traceChamferRectPath(lctx, slot.slotX, slot.slotY, slot.slotW, slot.slotH, chamfer);
      lctx.fill();

      // Animated internal diagonal prism caustic refraction planes (style/black only)
      if (!isGreen) {
        const phaseShift = Math.sin(t * 1.15 + i * 1.4) * slot.slotW * 0.06;
        lctx.save();
        traceChamferRectPath(lctx, slot.slotX, slot.slotY, slot.slotW, slot.slotH, chamfer);
        lctx.clip();

        lctx.fillStyle = hexToRgba('#FFFFFF', isActive ? 0.11 : 0.04);
        lctx.beginPath();
        lctx.moveTo(slot.slotX + phaseShift * 0.5, slot.slotY);
        lctx.lineTo(slot.slotX + slot.slotW * 0.44 + phaseShift, slot.slotY);
        lctx.lineTo(slot.slotX + slot.slotW * 0.18 + phaseShift, slot.slotY + slot.slotH);
        lctx.lineTo(slot.slotX + phaseShift * 0.5, slot.slotY + slot.slotH);
        lctx.closePath();
        lctx.fill();

        lctx.fillStyle = hexToRgba(prismCyan, isActive ? 0.13 : 0.035);
        lctx.beginPath();
        lctx.moveTo(slot.slotX + slot.slotW * 0.62 - phaseShift, slot.slotY);
        lctx.lineTo(slot.slotX + slot.slotW, slot.slotY);
        lctx.lineTo(slot.slotX + slot.slotW, slot.slotY + slot.slotH);
        lctx.lineTo(slot.slotX + slot.slotW * 0.4 - phaseShift, slot.slotY + slot.slotH);
        lctx.closePath();
        lctx.fill();

        // Moving subtle rose-prism caustic glint
        if (isActive) {
          const glintX = slot.slotX + slot.slotW * (0.5 + 0.38 * Math.sin(t * 0.9 + i));
          const glintG = lctx.createRadialGradient(glintX, slot.slotY + slot.slotH * 0.2, 4, glintX, slot.slotY + slot.slotH * 0.2, slot.slotW * 0.28);
          glintG.addColorStop(0, hexToRgba(prismRose, 0.18));
          glintG.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = glintG;
          lctx.fillRect(slot.slotX, slot.slotY, slot.slotW, slot.slotH);
        }
        lctx.restore();
      }

      // Inner cut-gemstone bevel highlight frame
      if (slot.slotW > 40 && slot.slotH > 24) {
        lctx.strokeStyle = isGreen
          ? hexToRgba(prismCyan, isActive ? 0.65 : 0.35)
          : hexToRgba('#FFFFFF', isActive ? 0.18 : 0.06);
        lctx.lineWidth = 1;
        traceChamferRectPath(lctx, slot.slotX + 5, slot.slotY + 5, slot.slotW - 10, slot.slotH - 10, Math.max(6, chamfer - 4));
        lctx.stroke();
      }

      // Iridescent outer prismatic stroke
      const shimmerAngle = Math.sin(t * 1.25 + i * 1.1) * 0.5 + 0.5;
      lctx.strokeStyle = isGreen
        ? accentColor
        : (() => {
            const pg = lctx.createLinearGradient(
              slot.slotX,
              slot.slotY,
              slot.slotX + slot.slotW,
              slot.slotY + slot.slotH
            );
            pg.addColorStop(0, hexToRgba('#FFFFFF', isActive ? 0.78 : 0.28));
            pg.addColorStop(clamp(0.25 + shimmerAngle * 0.45, 0.15, 0.85), hexToRgba(accentColor, isActive ? 0.9 : 0.36));
            pg.addColorStop(1, hexToRgba(prismCyan, isActive ? 0.85 : 0.28));
            return pg;
          })();
      lctx.lineWidth = isActive ? 2.2 : 1.25;
      traceChamferRectPath(lctx, slot.slotX, slot.slotY, slot.slotW, slot.slotH, chamfer);
      lctx.stroke();

      // Active crystal corner starlight glints (style/black only)
      if (!isGreen && isActive) {
        const starPositions = [
          [slot.slotX + chamfer * 0.65, slot.slotY + chamfer * 0.65],
          [slot.slotX + slot.slotW - chamfer * 0.65, slot.slotY + slot.slotH - chamfer * 0.65],
        ];
        starPositions.forEach(([sx, sy], si) => {
          const pulse = 0.55 + 0.45 * Math.sin(t * 3.1 + si * 2.1 + i);
          const arm = 6.5 * pulse;
          lctx.save();
          lctx.globalAlpha = masterAlpha * pulse * 0.85;
          lctx.strokeStyle = '#FFFFFF';
          lctx.lineWidth = 1.4;
          lctx.beginPath();
          lctx.moveTo(sx - arm, sy);
          lctx.lineTo(sx + arm, sy);
          lctx.moveTo(sx, sy - arm);
          lctx.lineTo(sx, sy + arm);
          lctx.stroke();
          lctx.restore();
        });
      }

      // Diamond-rotated crystal marker emblem with reveal spin & diamond pulse wave
      if (slot.markerText) {
        const r = Math.max(15, Math.min(24, layout.fontSize * 0.72));
        const bx = slot.markerCenterX;
        const by = slot.markerCenterY;
        const badgeRot = lerp(Math.PI * 0.58, Math.PI / 4, easeOutBack(enterP, 1.35));

        if (!isGreen) {
          const age = t - sched.startTime;
          if (age >= 0 && age < 0.85) {
            const rp = easeOutCubic(age / 0.85);
            const rr = lerp(r * 0.9, r * 1.9, rp);
            lctx.save();
            lctx.translate(bx, by);
            lctx.rotate(Math.PI / 4);
            lctx.strokeStyle = hexToRgba(prismCyan, (1 - rp) * 0.75);
            lctx.lineWidth = 1.8;
            lctx.beginPath();
            lctx.roundRect(-rr, -rr, rr * 2, rr * 2, 5);
            lctx.stroke();
            lctx.restore();
          }
        }

        lctx.save();
        lctx.translate(bx, by);
        lctx.rotate(badgeRot);
        lctx.fillStyle = isGreen
          ? accentColor
          : isActive
            ? hexToRgba(accentColor, 0.95)
            : hexToRgba(accentColor, 0.28);
        lctx.strokeStyle = hexToRgba('#FFFFFF', isActive ? 0.88 : 0.34);
        lctx.lineWidth = 1.6;
        lctx.beginPath();
        lctx.roundRect(-r * 0.85, -r * 0.85, r * 1.7, r * 1.7, 4);
        lctx.fill();
        lctx.stroke();
        lctx.rotate(-badgeRot);

        const mSize = Math.round(layout.fontSize * (slot.markerText.length >= 2 ? 0.72 : 0.86));
        applyStudioCanvasTextProps(lctx, layout.fontFamily, 800, mSize, slot.direction);
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillStyle = isGreen || isActive ? '#09071A' : '#F8FAFC';
        lctx.fillText(slot.markerText, 0, 1);
        lctx.restore();
      }

      const wipeP = easeOutCubic(progress(t, sched.startTime + 0.05, sched.startTime + 0.42));
      drawPointTextWithWipeAndKeywords({
        ctx: lctx,
        layout: slot.layout,
        originX: slot.textX,
        originY: slot.textY,
        wipeProgress: wipeP,
        textColor,
        keywordColor,
        underlineKeywords: true,
      });

      lctx.restore();
    }
  });

  ctx.restore();
};
