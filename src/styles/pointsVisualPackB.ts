import {
  ArabicFontFamily,
  BackgroundMode,
  EnglishFontFamily,
  PointsMarkerType,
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
  clamp,
  computePointsSchedule,
  DEFAULT_POINTS_ITEMS,
  DEFAULT_POINTS_TIMING,
  DEFAULT_POINTS_TITLE,
  detectTextDirection,
  easeOutBack,
  easeOutCubic,
  formatPointMarker,
  getPointsPositionBox,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
  resolveBackgroundMode,
  ScheduledPointItem,
} from '../utils/math';
import {
  applyStudioCanvasTextProps,
  ArabicQuoteLayout,
  layoutArabicQuote,
} from '../utils/textLayout';
import { deriveHarmonizedCardPalette } from '../utils/themeHarmony';
import {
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
  shouldTriggerAutoPointsCamera,
  withPointsCameraLayer,
} from './pointsCamera';
import {
  computePointsMasterAlpha,
  drawPointsPackTitle,
  POINTS_PACK_ALLOWED_ARABIC_FONTS,
  POINTS_PACK_ALLOWED_ENGLISH_FONTS,
  POINTS_PACK_SUPPORTED_MARKERS,
  renderPointsPackBackdrop,
  resolvePointsPackColors,
  resolvePointsPackFont,
} from './pointsVisualPackA';

// ============================================================================
// STYLE 5: pts_orbit — "مدار مضيء" (Illuminated Central Orbit)
// ============================================================================

export const PTS_ORBIT_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#F8FAFC',
  textSecondary: '#C7D2FE',
  accent: '#818CF8',
  keyword: '#38BDF8',
  surfaceBg: '#0C1432',
  border: '#818CF8',
};

export const PTS_ORBIT_CONFIG = {
  id: 'pts_orbit' as const,
  mode: 'points' as const,
  nameAr: 'مدار مضيء',
  nameEn: 'Illuminated Orbit',
  descriptionAr:
    'مدار دائري مضيء بتركيز مركزي ومسارات متصلة تنساب عبرها النبضات الضوئية إلى كل نقطة',
  defaultAccent: '#818CF8',
  defaultKeywordColor: '#38BDF8',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Cairo' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'style' as BackgroundMode,
  lightPalette: PTS_ORBIT_LIGHT_PALETTE,
  allowedFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
  allowedEnglishFonts: POINTS_PACK_ALLOWED_ENGLISH_FONTS,
  supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
};

interface OrbitNodeSlot {
  sched: ScheduledPointItem;
  nodeAngle: number;
  nodeX: number;
  nodeY: number;
  dockX: number;
  dockY: number;
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  markerX: number;
  markerY: number;
  markerR: number;
  textX: number;
  textY: number;
  direction: ResolvedTextDirection;
  markerText: string;
  layout: ArabicQuoteLayout;
  keywordTimes: number[];
}

function minDistRectToPoint(
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  px: number,
  py: number
): number {
  const closestX = clamp(px, rx, rx + rw);
  const closestY = clamp(py, ry, ry + rh);
  return Math.hypot(closestX - px, closestY - py);
}

function evalCubicBezierPoint(
  x0: number,
  y0: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  x1: number,
  y1: number,
  u: number
): { x: number; y: number } {
  const omt = 1 - u;
  return {
    x: omt * omt * omt * x0 + 3 * omt * omt * u * c1x + 3 * omt * u * u * c2x + u * u * u * x1,
    y: omt * omt * omt * y0 + 3 * omt * omt * u * c1y + 3 * omt * u * u * c2y + u * u * u * y1,
  };
}

function tracePartialCubicBezier(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x0: number,
  y0: number,
  c1x: number,
  c1y: number,
  c2x: number,
  c2y: number,
  x1: number,
  y1: number,
  u: number
): { endX: number; endY: number } {
  const t = clamp(u, 0, 1);
  if (t >= 0.999) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
    return { endX: x1, endY: y1 };
  }
  const q0x = lerp(x0, c1x, t);
  const q0y = lerp(y0, c1y, t);
  const q1x = lerp(c1x, c2x, t);
  const q1y = lerp(c1y, c2y, t);
  const q2x = lerp(c2x, x1, t);
  const q2y = lerp(c2y, y1, t);

  const r0x = lerp(q0x, q1x, t);
  const r0y = lerp(q0y, q1y, t);
  const r1x = lerp(q1x, q2x, t);
  const r1y = lerp(q1y, q2y, t);

  const sx = lerp(r0x, r1x, t);
  const sy = lerp(r0y, r1y, t);

  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.bezierCurveTo(q0x, q0y, r0x, r0y, sx, sy);
  return { endX: sx, endY: sy };
}

function buildOrbitPlan(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
) {
  const { baseWidth: W, baseHeight: H } = size;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);
  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems = content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing = custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const requestedCamMode = resolvePointsCameraMode(custom, 'pts_orbit');
  let schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_orbit', {
    cameraActive: requestedCamMode === 'follow',
  });
  const count = schedule.items.length;

  let markerType: PointsMarkerType = custom.pointsMarkerType || 'arabic-indic';
  if (!POINTS_PACK_SUPPORTED_MARKERS.includes(markerType)) markerType = 'arabic-indic';

  const combinedText = [rawTitle, ...schedule.items.map((it) => it.item.text)].join(' ');
  const baseDir: ResolvedTextDirection =
    custom.textDirection && custom.textDirection !== 'auto'
      ? custom.textDirection
      : detectTextDirection(combinedText, 'auto');
  const fontFamily = resolvePointsPackFont(custom, baseDir, 'Cairo', 'Plus Jakarta Sans');

  const padX = Math.round(posBox.boxWidth * 0.04);
  const padY = Math.round(posBox.boxHeight * 0.04);
  const innerX = posBox.boxX + padX;
  const innerY = posBox.boxY + padY;
  const innerW = Math.max(200, posBox.boxWidth - padX * 2);
  const innerH = Math.max(180, posBox.boxHeight - padY * 2);

  // Wide bilateral wings around a central circle vs single-flank cards beside a complete side circle
  const isNarrow = innerW / Math.max(1, innerH) < 1.02;

  const measureOrbit = (candidateSize: number) => {
    let titleLayout: ArabicQuoteLayout | null = null;
    let titleBlockH = 0;
    const titleDir =
      custom.textDirection && custom.textDirection !== 'auto'
        ? custom.textDirection
        : detectTextDirection(rawTitle || combinedText, 'auto');
    if (rawTitle) {
      const tSize = Math.round(candidateSize * 1.14);
      titleLayout = layoutArabicQuote(ctx, {
        text: rawTitle,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 800,
        minFontSize: tSize,
        maxFontSize: tSize,
        fontSizeMultiplier: 1,
        keywordScaleMultiplier: 1,
        lineHeightRatio: 1.4,
        boxX: 0,
        boxY: 0,
        boxWidth: innerW - 20,
        boxHeight: 1200,
        align: titleDir === 'ltr' ? 'left' : 'right',
        direction: titleDir,
        verticalAlign: 'top',
      });
      titleBlockH = Math.ceil(titleLayout.totalHeight) + Math.round(candidateSize * 0.65);
    }

    const stageX = innerX;
    const stageY = innerY + titleBlockH;
    const stageW = innerW;
    const stageH = Math.max(160, innerH - titleBlockH);

    // True circular orbit sizing (rx === ry === orbitR)
    const orbitR = isNarrow
      ? clamp(Math.round(Math.min(stageW * 0.16, stageH * 0.125)), 52, 126)
      : clamp(Math.round(Math.min(stageW * 0.145, stageH * 0.27)), 74, 165);
    const hubR = clamp(Math.round(orbitR * 0.39), 26, 62);
    const clearance = isNarrow
      ? clamp(Math.round(stageW * 0.055), 24, 52)
      : clamp(Math.round(stageW * 0.042), 32, 68);

    const cx = isNarrow
      ? baseDir === 'ltr'
        ? stageX + orbitR + 8
        : stageX + stageW - orbitR - 8
      : stageX + stageW * 0.5;
    const cy = stageY + stageH * 0.5;

    const availCardW = isNarrow
      ? Math.max(130, stageW - orbitR * 2 - clearance - 12)
      : Math.max(140, stageW * 0.5 - orbitR - clearance);
    const maxCardW = isNarrow
      ? clamp(Math.round(availCardW * 0.96), 130, Math.round(stageW * 0.66))
      : clamp(Math.round(availCardW * 0.92), 140, 420);

    const cardPadX = Math.max(12, Math.round(candidateSize * 0.62));
    const cardPadY = Math.max(8, Math.round(candidateSize * 0.38));
    const markerR = markerType === 'none' ? 0 : clamp(Math.round(candidateSize * 0.62), 10, 18);
    const markerGap = markerType === 'none' ? 0 : markerR * 2 + Math.round(candidateSize * 0.42);
    const gapY = Math.max(10, Math.round(candidateSize * 0.48));

    interface TempMeasured {
      dir: ResolvedTextDirection;
      layout: ArabicQuoteLayout;
      cardW: number;
      cardH: number;
      wing: 'right' | 'left';
    }
    const measuredItems: TempMeasured[] = [];
    let allFit = titleLayout ? titleLayout.maxLineWidth <= innerW : true;

    const firstWingCount = isNarrow ? count : count <= 1 ? 1 : Math.ceil(count / 2);
    const firstWing: 'right' | 'left' = baseDir === 'ltr' ? 'left' : 'right';
    const secondWing: 'right' | 'left' = firstWing === 'right' ? 'left' : 'right';

    for (let i = 0; i < count; i++) {
      const itemDir: ResolvedTextDirection =
        custom.textDirection && custom.textDirection !== 'auto'
          ? custom.textDirection
          : detectTextDirection(schedule.items[i].item.text, 'auto');
      const textW = Math.max(80, maxCardW - cardPadX * 2 - markerGap);
      const l = layoutArabicQuote(ctx, {
        text: schedule.items[i].item.text,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 700,
        minFontSize: candidateSize,
        maxFontSize: candidateSize,
        fontSizeMultiplier: 1,
        keywordScaleMultiplier: 1,
        lineHeightRatio: 1.42,
        boxX: 0,
        boxY: 0,
        boxWidth: textW,
        boxHeight: 1600,
        align: itemDir === 'ltr' ? 'left' : 'right',
        direction: itemDir,
        verticalAlign: 'top',
      });
      if (l.maxLineWidth > textW * 1.03) allFit = false;
      const cardH = Math.max(
        candidateSize * 1.9 + cardPadY * 2,
        Math.ceil(l.totalHeight) + cardPadY * 2
      );
      const wing: 'right' | 'left' =
        isNarrow
          ? baseDir === 'ltr'
            ? 'right'
            : 'left'
          : i < firstWingCount
            ? firstWing
            : secondWing;

      measuredItems.push({ dir: itemDir, layout: l, cardW: maxCardW, cardH, wing });
    }

    const wingIndices = {
      right: measuredItems.map((m, idx) => ({ m, idx })).filter((x) => x.m.wing === 'right'),
      left: measuredItems.map((m, idx) => ({ m, idx })).filter((x) => x.m.wing === 'left'),
    };

    const slotsData: {
      nodeAngle: number;
      nodeX: number;
      nodeY: number;
      dockX: number;
      dockY: number;
      cp1x: number;
      cp1y: number;
      cp2x: number;
      cp2y: number;
      cardX: number;
      cardY: number;
      cardW: number;
      cardH: number;
      markerX: number;
      markerY: number;
      markerR: number;
      textX: number;
      textY: number;
      dir: ResolvedTextDirection;
      layout: ArabicQuoteLayout;
    }[] = new Array(count);

    for (const side of ['right', 'left'] as const) {
      const list = wingIndices[side];
      if (list.length === 0) continue;

      const totalH =
        list.reduce((acc, item) => acc + item.m.cardH, 0) +
        Math.max(0, list.length - 1) * gapY;
      if (totalH > stageH) allFit = false;

      let cursorY = clamp(cy - totalH * 0.5, stageY, Math.max(stageY, stageY + stageH - totalH));
      const wingMaxXAllowance = Math.min(clearance * 0.42, 26);

      for (let j = 0; j < list.length; j++) {
        const { m, idx } = list[j];
        const cardY = cursorY;
        const cardCenterY = cardY + m.cardH * 0.5;
        cursorY += m.cardH + gapY;

        // Subtle outer orbital arc contour: cards near equator sit slightly wider, top/bottom tuck softly
        const dyNorm = clamp((cardCenterY - cy) / Math.max(1, stageH * 0.46), -1, 1);
        const arcBulge = Math.sqrt(Math.max(0, 1 - dyNorm * dyNorm * 0.72)) * wingMaxXAllowance;

        let cardX: number;
        if (side === 'right') {
          const baseInnerX = cx + orbitR + clearance + (isNarrow ? 0 : arcBulge);
          cardX = clamp(baseInnerX, cx + orbitR + 24, stageX + stageW - m.cardW);
        } else {
          const baseInnerRight = cx - orbitR - clearance - (isNarrow ? 0 : arcBulge);
          cardX = clamp(baseInnerRight - m.cardW, stageX, cx - orbitR - 24 - m.cardW);
        }

        // Hard geometric safety guard: card must remain strictly outside orbitR + 20
        const minClearDist = orbitR + 20;
        const dist = minDistRectToPoint(cardX, cardY, m.cardW, m.cardH, cx, cy);
        if (dist < minClearDist) {
          const push = minClearDist - dist;
          if (side === 'right') {
            cardX = clamp(cardX + push, cx + orbitR + 20, stageX + stageW - m.cardW);
          } else {
            cardX = clamp(cardX - push, stageX, cx - orbitR - 20 - m.cardW);
          }
          if (minDistRectToPoint(cardX, cardY, m.cardW, m.cardH, cx, cy) < orbitR + 12) {
            allFit = false;
          }
        }

        // Symmetric angular distribution along the facing hemisphere of the circular orbit
        const nWing = list.length;
        const maxHalfSpan = nWing <= 1 ? 0 : Math.min(Math.PI * 0.36, (nWing - 1) * 0.28);
        const relAng =
          nWing <= 1 ? 0 : lerp(-maxHalfSpan, maxHalfSpan, j / Math.max(1, nWing - 1));
        const nodeAngle = side === 'right' ? relAng : Math.PI - relAng;
        const nodeX = cx + Math.cos(nodeAngle) * orbitR;
        const nodeY = cy + Math.sin(nodeAngle) * orbitR;

        // Dock socket on the inner facing edge of the card
        const dockX = side === 'right' ? cardX : cardX + m.cardW;
        const dockY = cardCenterY;
        const span = Math.max(28, Math.hypot(dockX - nodeX, dockY - nodeY));
        const inwardSign = side === 'right' ? -1 : 1;

        const cp1x = nodeX + Math.cos(nodeAngle) * span * 0.42;
        const cp1y = nodeY + Math.sin(nodeAngle) * span * 0.42;
        const cp2x = dockX + inwardSign * span * 0.42;
        const cp2y = dockY;

        const isItemLtr = m.dir === 'ltr';
        const markerX = isItemLtr
          ? cardX + cardPadX + markerR
          : cardX + m.cardW - cardPadX - markerR;
        const markerY = cardY + m.cardH * 0.5;
        const textX = isItemLtr ? cardX + cardPadX + markerGap : cardX + cardPadX;
        const textY = cardY + Math.round((m.cardH - m.layout.totalHeight) * 0.5);

        slotsData[idx] = {
          nodeAngle,
          nodeX,
          nodeY,
          dockX,
          dockY,
          cp1x,
          cp1y,
          cp2x,
          cp2y,
          cardX,
          cardY,
          cardW: m.cardW,
          cardH: m.cardH,
          markerX,
          markerY,
          markerR,
          textX,
          textY,
          dir: m.dir,
          layout: m.layout,
        };
      }
    }

    return {
      titleLayout,
      titleDir,
      titleBlockH,
      stageX,
      stageY,
      stageW,
      stageH,
      cx,
      cy,
      hubR,
      orbitR,
      cardPadX,
      cardPadY,
      slotsData,
      fits: allFit,
    };
  };

  const minFont = 18;
  const absMin = 11;
  let lo = absMin;
  let hi = 32;
  let best = lo;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (measureOrbit(mid).fits) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  let finalFont = clamp(
    Math.round(best * clamp(custom.fontSizeMultiplier ?? 1, 0.7, 1.25)),
    absMin,
    36
  );
  let measured = measureOrbit(finalFont);
  while (finalFont > absMin && !measured.fits) {
    finalFont--;
    measured = measureOrbit(finalFont);
  }

  const belowMinFont = finalFont < minFont;
  const autoTriggered = shouldTriggerAutoPointsCamera({
    belowMinFont,
    finalFontSize: finalFont,
    minFontSize: minFont,
    itemsCount: count,
    boxW: posBox.boxWidth,
    frameW: W,
  });
  const cameraActive = isPointsCameraActive(custom, 'pts_orbit', autoTriggered);
  if (cameraActive && requestedCamMode === 'auto') {
    schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_orbit', { cameraActive: true });
  }

  const allKeywordTimes: number[] = [];
  if (measured.titleLayout && measured.titleLayout.keywordGroups.length > 0) {
    allKeywordTimes.push(0.32);
  }

  const slots: OrbitNodeSlot[] = schedule.items.map((sched, i) => {
    const sd = measured.slotsData[i];
    const kwTimes: number[] = [];
    for (const rect of sd.layout.keywordLineRects) {
      const rel =
        sd.dir === 'ltr'
          ? rect.leftX / Math.max(1, sd.cardW)
          : (sd.cardW - rect.rightX) / Math.max(1, sd.cardW);
      const kwT = Number((sched.startTime + 0.08 + clamp(rel, 0, 1) * 0.24).toFixed(3));
      kwTimes.push(kwT);
      allKeywordTimes.push(kwT);
    }
    return {
      sched,
      nodeAngle: sd.nodeAngle,
      nodeX: sd.nodeX,
      nodeY: sd.nodeY,
      dockX: sd.dockX,
      dockY: sd.dockY,
      cp1x: sd.cp1x,
      cp1y: sd.cp1y,
      cp2x: sd.cp2x,
      cp2y: sd.cp2y,
      cardX: sd.cardX,
      cardY: sd.cardY,
      cardW: sd.cardW,
      cardH: sd.cardH,
      markerX: sd.markerX,
      markerY: sd.markerY,
      markerR: sd.markerR,
      textX: sd.textX,
      textY: sd.textY,
      direction: sd.dir,
      markerText: formatPointMarker(i, markerType, count, false),
      layout: sd.layout,
      keywordTimes: kwTimes,
    };
  });

  return {
    posBox,
    schedule,
    fontFamily,
    fontSize: finalFont,
    titleText: rawTitle,
    titleDirection: measured.titleDir,
    titleLayout: measured.titleLayout,
    titleY: innerY,
    cx: measured.cx,
    cy: measured.cy,
    hubR: measured.hubR,
    orbitR: measured.orbitR,
    isNarrow,
    slots,
    allKeywordTimes,
    cameraActive,
  };
}

export function getPtsOrbitEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void timeline;
  const plan = buildOrbitPlan(ctx, content, custom, size);
  return {
    enterStart: plan.schedule.introDuration,
    itemTimes: plan.schedule.itemTimes,
    keywordTimes: plan.allKeywordTimes,
  };
}

export const renderPtsOrbit: PureStyleRenderer = (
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
  const { accentColor, keywordColor } = resolvePointsPackColors(custom, '#818CF8', '#38BDF8');
  const textColor = '#F8FAFC';

  const plan = buildOrbitPlan(ctx, content, custom, size);

  ctx.save();
  renderPointsPackBackdrop(
    ctx,
    'pts_orbit',
    W,
    H,
    bgMode,
    accentColor,
    custom.harmonizeBackground === true
  );

  const masterAlpha = computePointsMasterAlpha(t, plan.schedule);
  if (masterAlpha <= 0.005) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = masterAlpha;

  const camItems: PointsCameraItemBox[] = plan.slots.map((s) => ({
    x: Math.min(s.cardX, s.nodeX) - 10,
    y: s.cardY - 10,
    w: Math.max(s.cardX + s.cardW, s.nodeX) - Math.min(s.cardX, s.nodeX) + 20,
    h: s.cardH + 20,
    startTime: s.sched.startTime,
    revealEnd: s.sched.revealEnd,
  }));
  const orbitCamBox: PointsCameraBox = {
    x: plan.cx - plan.orbitR - 14,
    y: plan.cy - plan.orbitR - 14,
    w: (plan.orbitR + 14) * 2,
    h: (plan.orbitR + 14) * 2,
  };
  const cam = samplePointsCamera({
    items: camItems,
    fullBounds: computeUnionBox([orbitCamBox, ...camItems]),
    viewportBox: {
      x: plan.posBox.boxX,
      y: plan.posBox.boxY,
      w: plan.posBox.boxWidth,
      h: plan.posBox.boxHeight,
    },
    frameW: W,
    frameH: H,
    schedule: plan.schedule,
    zoom: resolvePointsCameraZoom(custom),
    t,
    active: plan.cameraActive,
    titleBox: orbitCamBox,
  });

  withPointsCameraLayer(ctx, cam, { frameW: W, frameH: H, pixelScale: size.scale, bgMode }, (lctx) => {
    drawPointsPackTitle({
      ctx: lctx,
      t,
      titleLayout: plan.titleLayout,
      titleText: plan.titleText,
      titleDirection: plan.titleDirection,
      boxX: plan.posBox.boxX,
      boxW: plan.posBox.boxWidth,
      titleY: plan.titleY,
      accentColor,
      textColor,
      keywordColor,
      isGreen,
    });

    const ringAppearP = easeOutCubic(progress(t, 0.06, 0.62));
    const secondaryCyan = mixHexColor(accentColor, '#38BDF8', 0.55);
    const orbitGlow = mixHexColor(accentColor, '#FFFFFF', 0.45);
    const rotAngle = isGreen ? 0 : t * 0.28;

    // 1. Smooth Continuous Circular Orbit System (Unified in both 16:9 and 9:16)
    lctx.save();
    lctx.globalAlpha = masterAlpha * ringAppearP;
    const ringScale = lerp(0.9, 1, ringAppearP);
    lctx.translate(plan.cx, plan.cy);
    lctx.scale(ringScale, ringScale);

    // Soft outer ambient halo circle (style/black only)
    if (!isGreen) {
      const orbitAura = lctx.createRadialGradient(0, 0, plan.hubR * 0.8, 0, 0, plan.orbitR * 1.24);
      orbitAura.addColorStop(0, hexToRgba(accentColor, 0.14));
      orbitAura.addColorStop(0.72, hexToRgba(secondaryCyan, 0.06));
      orbitAura.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = orbitAura;
      lctx.beginPath();
      lctx.arc(0, 0, plan.orbitR * 1.24, 0, Math.PI * 2);
      lctx.fill();

      lctx.strokeStyle = hexToRgba(secondaryCyan, 0.14);
      lctx.lineWidth = 1.1;
      lctx.beginPath();
      lctx.arc(0, 0, plan.orbitR * 1.11, 0, Math.PI * 2);
      lctx.stroke();
    }

    // Primary continuous circular orbital track
    if (isGreen) {
      lctx.strokeStyle = '#0E1838';
      lctx.lineWidth = 4;
      lctx.beginPath();
      lctx.arc(0, 0, plan.orbitR, 0, Math.PI * 2);
      lctx.stroke();
    }
    lctx.strokeStyle = isGreen ? accentColor : hexToRgba(accentColor, 0.42);
    lctx.lineWidth = isGreen ? 2.2 : 2.0;
    lctx.beginPath();
    lctx.arc(0, 0, plan.orbitR, 0, Math.PI * 2);
    lctx.stroke();

    // Smooth calm rotating specular sweep arcs on main circular orbit (style/black only)
    if (!isGreen) {
      for (const offsetAng of [0, Math.PI]) {
        const a0 = rotAngle + offsetAng;
        const a1 = a0 + 0.9;
        const xStart = Math.cos(a0) * plan.orbitR;
        const yStart = Math.sin(a0) * plan.orbitR;
        const xEnd = Math.cos(a1) * plan.orbitR;
        const yEnd = Math.sin(a1) * plan.orbitR;
        const arcGrad = lctx.createLinearGradient(xStart, yStart, xEnd, yEnd);
        arcGrad.addColorStop(0, 'rgba(255,255,255,0)');
        arcGrad.addColorStop(0.55, hexToRgba(secondaryCyan, 0.85));
        arcGrad.addColorStop(1, 'rgba(255,255,255,0.9)');
        lctx.strokeStyle = arcGrad;
        lctx.lineWidth = 2.6;
        lctx.lineCap = 'round';
        lctx.beginPath();
        lctx.arc(0, 0, plan.orbitR, a0, a1);
        lctx.stroke();
      }
    }

    // Inner continuous harmonic orbit ring
    const innerRingR = lerp(plan.hubR, plan.orbitR, 0.56);
    lctx.strokeStyle = isGreen ? hexToRgba(accentColor, 0.72) : hexToRgba(secondaryCyan, 0.28);
    lctx.lineWidth = isGreen ? 1.8 : 1.25;
    lctx.beginPath();
    lctx.arc(0, 0, innerRingR, 0, Math.PI * 2);
    lctx.stroke();

    // Calmly orbiting micro-pearls along primary and inner continuous rings (style/black only)
    if (!isGreen) {
      const innerRot = -t * 0.22;
      lctx.strokeStyle = hexToRgba('#FFFFFF', 0.26);
      lctx.lineWidth = 1.6;
      lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.arc(0, 0, innerRingR, innerRot, innerRot + 1.15);
      lctx.stroke();

      for (let b = 0; b < 3; b++) {
        const ang = rotAngle + (b * Math.PI * 2) / 3;
        const px = Math.cos(ang) * plan.orbitR;
        const py = Math.sin(ang) * plan.orbitR;
        lctx.fillStyle = b === 0 ? '#FFFFFF' : secondaryCyan;
        lctx.beginPath();
        lctx.arc(px, py, 2.8, 0, Math.PI * 2);
        lctx.fill();
      }
      for (let b = 0; b < 2; b++) {
        const ang = innerRot + b * Math.PI;
        const px = Math.cos(ang) * innerRingR;
        const py = Math.sin(ang) * innerRingR;
        lctx.fillStyle = hexToRgba(keywordColor, 0.85);
        lctx.beginPath();
        lctx.arc(px, py, 2.3, 0, Math.PI * 2);
        lctx.fill();
      }
    }
    lctx.restore();

    // Determine active item index for central focus medallion
    let activeIdx = 0;
    for (let i = 0; i < plan.slots.length; i++) {
      if (t >= plan.slots[i].sched.startTime) activeIdx = i;
    }

    // 2. Curved Bezier Edge-Docking Paths + Exterior Satellite Cards
    const highlightCurrent = custom.pointsHighlightCurrent ?? true;
    for (let i = 0; i < plan.slots.length; i++) {
      const slot = plan.slots[i];
      const sched = slot.sched;
      if (t < sched.startTime - 0.16) continue;

      const beamP = easeOutCubic(progress(t, sched.startTime - 0.16, sched.startTime + 0.14));
      const cardP = easeOutCubic(progress(t, sched.startTime, sched.startTime + 0.42));
      const itemAlpha = getPointHighlightAlpha(t, i, plan.schedule.items, highlightCurrent, 0.52);
      const isActive = i === activeIdx;

      // Smooth curved Bezier path from orbital node (nodeX, nodeY) to card edge dock (dockX, dockY)
      lctx.save();
      lctx.globalAlpha = masterAlpha * itemAlpha * beamP;

      if (!isGreen && isActive) {
        // Soft outer luminous sheath along active curved connector
        lctx.strokeStyle = hexToRgba(accentColor, 0.24);
        lctx.lineWidth = 6.5;
        lctx.lineCap = 'round';
        tracePartialCubicBezier(
          lctx,
          slot.nodeX,
          slot.nodeY,
          slot.cp1x,
          slot.cp1y,
          slot.cp2x,
          slot.cp2y,
          slot.dockX,
          slot.dockY,
          beamP
        );
        lctx.stroke();

        const beamGrad = lctx.createLinearGradient(slot.nodeX, slot.nodeY, slot.dockX, slot.dockY);
        beamGrad.addColorStop(0, hexToRgba(keywordColor, 0.95));
        beamGrad.addColorStop(0.5, hexToRgba(accentColor, 0.95));
        beamGrad.addColorStop(1, hexToRgba(secondaryCyan, 0.92));
        lctx.strokeStyle = beamGrad;
        lctx.lineWidth = 2.5;
      } else {
        lctx.strokeStyle = isActive ? accentColor : hexToRgba(accentColor, 0.38);
        lctx.lineWidth = isActive ? 2.2 : 1.35;
      }

      lctx.lineCap = 'round';
      const tip = tracePartialCubicBezier(
        lctx,
        slot.nodeX,
        slot.nodeY,
        slot.cp1x,
        slot.cp1y,
        slot.cp2x,
        slot.cp2y,
        slot.dockX,
        slot.dockY,
        beamP
      );
      lctx.stroke();

      // Anchor pearl sitting cleanly on the circular orbit ring
      if (!isGreen && isActive) {
        const nodeGlow = lctx.createRadialGradient(slot.nodeX, slot.nodeY, 1, slot.nodeX, slot.nodeY, 12);
        nodeGlow.addColorStop(0, hexToRgba(keywordColor, 0.72));
        nodeGlow.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = nodeGlow;
        lctx.beginPath();
        lctx.arc(slot.nodeX, slot.nodeY, 12, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.fillStyle = isActive ? keywordColor : accentColor;
      lctx.beginPath();
      lctx.arc(slot.nodeX, slot.nodeY, isActive ? 4.8 : 3.4, 0, Math.PI * 2);
      lctx.fill();
      if (isActive) {
        lctx.fillStyle = '#FFFFFF';
        lctx.beginPath();
        lctx.arc(slot.nodeX, slot.nodeY, 2.0, 0, Math.PI * 2);
        lctx.fill();
      }

      // Photon comet riding along the curved Bezier path on unlock + gentle stream while active
      if (beamP > 0.05 && beamP < 0.98) {
        if (!isGreen) {
          const cometGlow = lctx.createRadialGradient(tip.endX, tip.endY, 1, tip.endX, tip.endY, 13);
          cometGlow.addColorStop(0, hexToRgba(keywordColor, 0.72));
          cometGlow.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = cometGlow;
          lctx.beginPath();
          lctx.arc(tip.endX, tip.endY, 13, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.fillStyle = keywordColor;
        lctx.beginPath();
        lctx.arc(tip.endX, tip.endY, 4.4, 0, Math.PI * 2);
        lctx.fill();
      } else if (!isGreen && isActive && beamP >= 0.98) {
        const packetU = ((t - sched.startTime) * 0.62) % 1;
        const pt = evalCubicBezierPoint(
          slot.nodeX,
          slot.nodeY,
          slot.cp1x,
          slot.cp1y,
          slot.cp2x,
          slot.cp2y,
          slot.dockX,
          slot.dockY,
          packetU
        );
        const pg = lctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, 10);
        pg.addColorStop(0, 'rgba(255,255,255,0.92)');
        pg.addColorStop(0.45, hexToRgba(secondaryCyan, 0.55));
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = pg;
        lctx.beginPath();
        lctx.arc(pt.x, pt.y, 10, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.restore();

      if (t < sched.startTime) continue;

      const cardCenterX = slot.cardX + slot.cardW * 0.5;
      const cardCenterY = slot.cardY + slot.cardH * 0.5;
      const cardScale = isActive ? lerp(0.92, 1.022, cardP) : lerp(0.92, 1, cardP);
      const r = 14;

      lctx.save();
      lctx.globalAlpha = masterAlpha * itemAlpha * cardP;
      lctx.translate(cardCenterX, cardCenterY);
      lctx.scale(cardScale, cardScale);
      lctx.translate(-cardCenterX, -cardCenterY);

      // Soft ambient spotlight halo behind active exterior card (style/black only)
      if (!isGreen && isActive) {
        const cardAura = lctx.createRadialGradient(
          cardCenterX,
          cardCenterY,
          slot.cardH * 0.18,
          cardCenterX,
          cardCenterY,
          Math.max(slot.cardW, slot.cardH) * 0.68
        );
        cardAura.addColorStop(0, hexToRgba(accentColor, 0.25));
        cardAura.addColorStop(0.62, hexToRgba(secondaryCyan, 0.08));
        cardAura.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = cardAura;
        lctx.beginPath();
        lctx.roundRect(slot.cardX - 18, slot.cardY - 14, slot.cardW + 36, slot.cardH + 28, r + 8);
        lctx.fill();
      }

      if (isGreen) {
        lctx.fillStyle = '#040712';
        lctx.beginPath();
        lctx.roundRect(slot.cardX + 5, slot.cardY + 5, slot.cardW, slot.cardH, r);
        lctx.fill();
        lctx.fillStyle = isActive ? '#141E45' : '#0B1128';
      } else if (isBlack) {
        lctx.fillStyle = isActive ? 'rgba(20, 30, 64, 0.95)' : 'rgba(11, 16, 36, 0.84)';
      } else {
        const harmonizeBg = custom.harmonizeBackground === true;
        const orbCardPalette = deriveHarmonizedCardPalette(accentColor, {
          enabled: harmonizeBg,
          baseDarkHex: isActive ? '#152048' : '#0E1530',
          alpha: isActive ? 0.94 : 0.83,
        });
        const g = lctx.createLinearGradient(
          slot.cardX,
          slot.cardY,
          slot.cardX + slot.cardW,
          slot.cardY + slot.cardH
        );
        g.addColorStop(0, orbCardPalette.fillStart);
        g.addColorStop(0.55, orbCardPalette.fillMid);
        g.addColorStop(1, orbCardPalette.fillEnd);
        lctx.fillStyle = g;
      }
      lctx.beginPath();
      lctx.roundRect(slot.cardX, slot.cardY, slot.cardW, slot.cardH, r);
      lctx.fill();

      // Subtle diagonal glass sheen sweep across active card (style/black only)
      if (!isGreen && isActive) {
        const sheenT = ((t - sched.startTime) % 3.4) / 1.25;
        if (sheenT >= 0 && sheenT <= 1) {
          const sx = lerp(slot.cardX - slot.cardW * 0.2, slot.cardX + slot.cardW * 1.2, sheenT);
          lctx.save();
          lctx.beginPath();
          lctx.roundRect(slot.cardX, slot.cardY, slot.cardW, slot.cardH, r);
          lctx.clip();
          const sg = lctx.createLinearGradient(sx - 42, slot.cardY, sx + 42, slot.cardY + slot.cardH);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.11)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          lctx.fillStyle = sg;
          lctx.fillRect(slot.cardX, slot.cardY, slot.cardW, slot.cardH);
          lctx.restore();
        }
      }

      // Crisp border + fine top specular rim on active card
      lctx.strokeStyle = isActive
        ? isGreen
          ? orbitGlow
          : secondaryCyan
        : isGreen
          ? hexToRgba(accentColor, 0.72)
          : 'rgba(199, 210, 254, 0.22)';
      lctx.lineWidth = isActive ? 2.1 : 1.1;
      lctx.beginPath();
      lctx.roundRect(slot.cardX, slot.cardY, slot.cardW, slot.cardH, r);
      lctx.stroke();

      if (!isGreen && isActive) {
        lctx.strokeStyle = 'rgba(255,255,255,0.28)';
        lctx.lineWidth = 1;
        lctx.beginPath();
        lctx.moveTo(slot.cardX + r, slot.cardY + 1);
        lctx.lineTo(slot.cardX + slot.cardW - r, slot.cardY + 1);
        lctx.stroke();
      }

      // Clean edge dock terminal socket at (dockX, dockY)
      lctx.fillStyle = isActive ? secondaryCyan : accentColor;
      lctx.strokeStyle = isGreen ? '#0B1128' : '#08122E';
      lctx.lineWidth = 1.6;
      lctx.beginPath();
      lctx.arc(slot.dockX, slot.dockY, isActive ? 4.6 : 3.4, 0, Math.PI * 2);
      lctx.fill();
      lctx.stroke();

      // Integrated circular marker medallion inside the reading-start edge of the card
      if (slot.markerText && slot.markerR > 0) {
        lctx.fillStyle = isActive ? accentColor : 'rgba(30, 41, 59, 0.92)';
        lctx.strokeStyle = isActive ? '#FFFFFF' : hexToRgba(accentColor, 0.72);
        lctx.lineWidth = 1.4;
        lctx.beginPath();
        lctx.arc(slot.markerX, slot.markerY, slot.markerR, 0, Math.PI * 2);
        lctx.fill();
        lctx.stroke();

        applyStudioCanvasTextProps(
          lctx,
          plan.fontFamily,
          800,
          Math.round(slot.markerR * 1.05),
          slot.direction
        );
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillStyle = isActive ? '#060A18' : '#F8FAFC';
        lctx.fillText(slot.markerText, slot.markerX, slot.markerY + 1);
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

    // 3. Calm Living Central Core Medallion
    lctx.save();
    lctx.globalAlpha = masterAlpha * ringAppearP;
    const hubScale = easeOutBack(ringAppearP, 1.2);
    lctx.translate(plan.cx, plan.cy);
    lctx.scale(hubScale, hubScale);

    if (!isGreen) {
      // Gentle single slow radar pulse wave inside orbitR
      const waveP = (t * 0.48) % 1;
      const waveR = lerp(plan.hubR * 0.95, plan.orbitR * 0.96, easeOutCubic(waveP));
      lctx.strokeStyle = hexToRgba(secondaryCyan, (1 - waveP) * 0.28);
      lctx.lineWidth = 1.4;
      lctx.beginPath();
      lctx.arc(0, 0, waveR, 0, Math.PI * 2);
      lctx.stroke();

      const hubGlow = lctx.createRadialGradient(0, 0, plan.hubR * 0.35, 0, 0, plan.hubR * 1.7);
      hubGlow.addColorStop(0, hexToRgba(accentColor, 0.42));
      hubGlow.addColorStop(0.6, hexToRgba(secondaryCyan, 0.14));
      hubGlow.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = hubGlow;
      lctx.beginPath();
      lctx.arc(0, 0, plan.hubR * 1.7, 0, Math.PI * 2);
      lctx.fill();
    }

    lctx.fillStyle = isGreen ? '#0B1128' : '#101A3B';
    lctx.strokeStyle = accentColor;
    lctx.lineWidth = 2.4;
    lctx.beginPath();
    lctx.arc(0, 0, plan.hubR, 0, Math.PI * 2);
    lctx.fill();
    lctx.stroke();

    // Smooth continuous inner rotating specular arc (no choppy dashes)
    lctx.save();
    lctx.rotate(isGreen ? 0 : t * 0.35);
    lctx.strokeStyle = isGreen ? hexToRgba(secondaryCyan, 0.65) : hexToRgba('#FFFFFF', 0.28);
    lctx.lineWidth = 1.3;
    lctx.lineCap = 'round';
    lctx.beginPath();
    lctx.arc(0, 0, Math.max(8, plan.hubR - 10), 0, Math.PI * 1.45);
    lctx.stroke();
    lctx.restore();

    // Progress arc around central core with luminous comet tip
    const totalShown = plan.slots.filter((s) => t >= s.sched.startTime).length;
    const progressFrac = totalShown / Math.max(1, plan.slots.length);
    if (progressFrac > 0) {
      const startAng = -Math.PI * 0.5;
      const endAng = startAng + progressFrac * Math.PI * 2;
      const arcR = Math.max(10, plan.hubR - 5);
      lctx.strokeStyle = keywordColor;
      lctx.lineWidth = 3.2;
      lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.arc(0, 0, arcR, startAng, endAng);
      lctx.stroke();

      lctx.fillStyle = '#FFFFFF';
      lctx.beginPath();
      lctx.arc(Math.cos(endAng) * arcR, Math.sin(endAng) * arcR, 2.8, 0, Math.PI * 2);
      lctx.fill();
    }

    const hubLabel =
      plan.slots[activeIdx]?.markerText || String(Math.max(1, totalShown));
    const hubFont = Math.round(plan.hubR * 0.72);
    applyStudioCanvasTextProps(lctx, plan.fontFamily, 800, hubFont, 'rtl');
    lctx.textAlign = 'center';
    lctx.textBaseline = 'middle';
    lctx.fillStyle = '#F8FAFC';
    lctx.fillText(hubLabel, 0, 2);

    lctx.restore();
  });

  ctx.restore();
};

// ============================================================================
// STYLE 7: pts_steps — "منصة مسارات مضيئة" (Stepped Luminous Paths)
// ============================================================================

export const PTS_STEPS_LIGHT_PALETTE: StyleLightPalette = {
  textPrimary: '#F8FAFC',
  textSecondary: '#A7F3D0',
  accent: '#10B981',
  keyword: '#FDE047',
  surfaceBg: '#0C1A2A',
  border: '#10B981',
};

export const PTS_STEPS_CONFIG = {
  id: 'pts_steps' as const,
  mode: 'points' as const,
  nameAr: 'منصة مسارات مضيئة',
  nameEn: 'Stepped Luminous Paths',
  descriptionAr:
    'منصة متدرجة على شكل درجات معمارية متصلة بمسارات ضوئية متدفقة بين كل مستوى والآخر',
  defaultAccent: '#10B981',
  defaultKeywordColor: '#FDE047',
  defaultQuoteFont: 'Cairo' as ArabicFontFamily,
  defaultAuthorFont: 'Cairo' as ArabicFontFamily,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as EnglishFontFamily,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'style' as BackgroundMode,
  lightPalette: PTS_STEPS_LIGHT_PALETTE,
  allowedFonts: POINTS_PACK_ALLOWED_ARABIC_FONTS,
  allowedEnglishFonts: POINTS_PACK_ALLOWED_ENGLISH_FONTS,
  supportedMarkerTypes: POINTS_PACK_SUPPORTED_MARKERS,
  defaultMarkerType: 'arabic-indic' as PointsMarkerType,
};

interface StepTierSlot {
  sched: ScheduledPointItem;
  tierX: number;
  tierY: number;
  tierW: number;
  tierH: number;
  textX: number;
  textY: number;
  markerX: number;
  markerY: number;
  direction: ResolvedTextDirection;
  markerText: string;
  layout: ArabicQuoteLayout;
  keywordTimes: number[];
}

function buildStepsPlan(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
) {
  const { baseWidth: W, baseHeight: H } = size;
  const posBox = getPointsPositionBox(custom.position || 'center', custom.format, W, H);
  const rawTitle = (content.pointsTitle ?? custom.pointsTitle ?? DEFAULT_POINTS_TITLE).trim();
  const rawItems = content.pointsItems || custom.pointsItems || DEFAULT_POINTS_ITEMS;
  const timing = custom.pointsTiming || DEFAULT_POINTS_TIMING;
  const requestedCamMode = resolvePointsCameraMode(custom, 'pts_steps');
  let schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_steps', {
    cameraActive: requestedCamMode === 'follow',
  });
  const count = schedule.items.length;

  let markerType: PointsMarkerType = custom.pointsMarkerType || 'arabic-indic';
  if (!POINTS_PACK_SUPPORTED_MARKERS.includes(markerType)) markerType = 'arabic-indic';

  const combinedText = [rawTitle, ...schedule.items.map((it) => it.item.text)].join(' ');
  const baseDir: ResolvedTextDirection =
    custom.textDirection && custom.textDirection !== 'auto'
      ? custom.textDirection
      : detectTextDirection(combinedText, 'auto');
  const fontFamily = resolvePointsPackFont(custom, baseDir, 'Cairo', 'Plus Jakarta Sans');

  const padX = Math.round(posBox.boxWidth * 0.045);
  const padY = Math.round(posBox.boxHeight * 0.045);
  const innerX = posBox.boxX + padX;
  const innerY = posBox.boxY + padY;
  const innerW = Math.max(200, posBox.boxWidth - padX * 2);
  const innerH = Math.max(180, posBox.boxHeight - padY * 2);

  const measureSteps = (candidateSize: number) => {
    let titleLayout: ArabicQuoteLayout | null = null;
    let titleBlockH = 0;
    const titleDir =
      custom.textDirection && custom.textDirection !== 'auto'
        ? custom.textDirection
        : detectTextDirection(rawTitle || combinedText, 'auto');
    if (rawTitle) {
      const tSize = Math.round(candidateSize * 1.14);
      titleLayout = layoutArabicQuote(ctx, {
        text: rawTitle,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 800,
        minFontSize: tSize,
        maxFontSize: tSize,
        fontSizeMultiplier: 1,
        keywordScaleMultiplier: 1,
        lineHeightRatio: 1.4,
        boxX: 0,
        boxY: 0,
        boxWidth: innerW - 20,
        boxHeight: 1200,
        align: titleDir === 'ltr' ? 'left' : 'right',
        direction: titleDir,
        verticalAlign: 'top',
      });
      titleBlockH = Math.ceil(titleLayout.totalHeight) + Math.round(candidateSize * 0.62);
    }

    const areaTop = innerY + titleBlockH;
    const areaH = Math.max(120, innerH - titleBlockH);
    const tierW = clamp(innerW * (count > 5 ? 0.68 : 0.62), 200, innerW * 0.84);
    const maxOffset = Math.max(0, innerW - tierW);
    const markerW = markerType === 'none' ? 12 : Math.round(candidateSize * 2.0);
    const padCardX = Math.round(candidateSize * 0.55);
    const padCardY = Math.max(5, Math.round(candidateSize * 0.34));
    const textW = Math.max(90, tierW - markerW - padCardX * 2);
    const gapY = Math.max(8, Math.round(candidateSize * 0.38));

    const rows: { layout: ArabicQuoteLayout; dir: ResolvedTextDirection; h: number }[] = [];
    let allFit = titleLayout ? titleLayout.maxLineWidth <= innerW : true;
    let totalRowH = 0;

    for (let i = 0; i < count; i++) {
      const itemDir: ResolvedTextDirection =
        custom.textDirection && custom.textDirection !== 'auto'
          ? custom.textDirection
          : detectTextDirection(schedule.items[i].item.text, 'auto');
      const l = layoutArabicQuote(ctx, {
        text: schedule.items[i].item.text,
        quotationMarks: 'none',
        fontFamily,
        fontWeight: 700,
        minFontSize: candidateSize,
        maxFontSize: candidateSize,
        fontSizeMultiplier: 1,
        keywordScaleMultiplier: 1,
        lineHeightRatio: 1.45,
        boxX: 0,
        boxY: 0,
        boxWidth: textW,
        boxHeight: 2000,
        align: itemDir === 'ltr' ? 'left' : 'right',
        direction: itemDir,
        verticalAlign: 'top',
      });
      if (l.maxLineWidth > textW * 1.03) allFit = false;
      const h = Math.max(candidateSize * 1.65 + padCardY * 2, Math.ceil(l.totalHeight) + padCardY * 2);
      rows.push({ layout: l, dir: itemDir, h });
      totalRowH += h;
    }

    totalRowH += Math.max(0, count - 1) * gapY;
    if (totalRowH > areaH) allFit = false;

    return {
      titleLayout,
      titleDir,
      titleBlockH,
      areaTop,
      areaH,
      tierW,
      maxOffset,
      markerW,
      padCardX,
      textW,
      gapY,
      rows,
      totalRowH,
      fits: allFit,
    };
  };

  const minFont = 20;
  const absMin = 12;
  let lo = absMin;
  let hi = 40;
  let best = lo;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (measureSteps(mid).fits) {
      best = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  let finalFont = clamp(Math.round(best * clamp(custom.fontSizeMultiplier ?? 1, 0.7, 1.28)), absMin, 44);
  let measured = measureSteps(finalFont);
  while (finalFont > absMin && !measured.fits) {
    finalFont--;
    measured = measureSteps(finalFont);
  }

  const belowMinFont = finalFont < minFont;
  const autoTriggered = shouldTriggerAutoPointsCamera({
    belowMinFont,
    finalFontSize: finalFont,
    minFontSize: minFont,
    itemsCount: count,
    boxW: posBox.boxWidth,
    frameW: W,
  });
  const cameraActive = isPointsCameraActive(custom, 'pts_steps', autoTriggered);
  if (cameraActive && requestedCamMode === 'auto') {
    schedule = computePointsSchedule(rawTitle, rawItems, timing, 'pts_steps', { cameraActive: true });
  }

  const allKeywordTimes: number[] = [];
  if (measured.titleLayout && measured.titleLayout.keywordGroups.length > 0) {
    allKeywordTimes.push(0.32);
  }

  // Bottom-to-top ascending podium progression (item 0 starts near bottom, stepping gracefully up!)
  const startY = measured.areaTop + Math.max(0, Math.round((measured.areaH - measured.totalRowH) * 0.5));
  const tierBottoms: number[] = [];
  let accY = startY + measured.totalRowH;
  for (let i = 0; i < count; i++) {
    accY -= measured.rows[i].h;
    tierBottoms.push(accY);
    accY -= measured.gapY;
  }

  const slots: StepTierSlot[] = schedule.items.map((sched, i) => {
    const row = measured.rows[i];
    const frac = count > 1 ? i / (count - 1) : 0;
    const isLtr = baseDir === 'ltr';
    // Step horizontally across from start side toward opposite side as steps ascend
    const offset = isLtr ? frac * measured.maxOffset : (1 - frac) * measured.maxOffset;
    const tierX = innerX + Math.round(offset);
    const tierY = tierBottoms[i];
    const isItemLtr = row.dir === 'ltr';
    const markerX = isItemLtr
      ? tierX + measured.padCardX + measured.markerW * 0.42
      : tierX + measured.tierW - measured.padCardX - measured.markerW * 0.42;
    const markerY = tierY + row.h * 0.5;
    const textX = isItemLtr ? tierX + measured.padCardX + measured.markerW : tierX + measured.padCardX;
    const textY = tierY + Math.round((row.h - row.layout.totalHeight) * 0.5);

    const kwTimes: number[] = [];
    for (const rect of row.layout.keywordLineRects) {
      const rel = isItemLtr ? rect.leftX / Math.max(1, measured.textW) : (measured.textW - rect.rightX) / Math.max(1, measured.textW);
      const kwT = Number((sched.startTime + 0.08 + clamp(rel, 0, 1) * 0.24).toFixed(3));
      kwTimes.push(kwT);
      allKeywordTimes.push(kwT);
    }

    return {
      sched,
      tierX,
      tierY,
      tierW: measured.tierW,
      tierH: row.h,
      textX,
      textY,
      markerX,
      markerY,
      direction: row.dir,
      markerText: formatPointMarker(i, markerType, count, false),
      layout: row.layout,
      keywordTimes: kwTimes,
    };
  });

  return {
    posBox,
    schedule,
    fontFamily,
    fontSize: finalFont,
    titleText: rawTitle,
    titleDirection: measured.titleDir,
    titleLayout: measured.titleLayout,
    titleY: innerY,
    slots,
    allKeywordTimes,
    cameraActive,
  };
}

export function getPtsStepsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  void timeline;
  const plan = buildStepsPlan(ctx, content, custom, size);
  return {
    enterStart: plan.schedule.introDuration,
    itemTimes: plan.schedule.itemTimes,
    keywordTimes: plan.allKeywordTimes,
  };
}

export const renderPtsSteps: PureStyleRenderer = (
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
  const { accentColor, keywordColor } = resolvePointsPackColors(custom, '#10B981', '#FDE047');
  const textColor = '#F8FAFC';

  const plan = buildStepsPlan(ctx, content, custom, size);

  ctx.save();
  renderPointsPackBackdrop(
    ctx,
    'pts_steps',
    W,
    H,
    bgMode,
    accentColor,
    custom.harmonizeBackground === true
  );

  const masterAlpha = computePointsMasterAlpha(t, plan.schedule);
  if (masterAlpha <= 0.005) {
    ctx.restore();
    return;
  }
  ctx.globalAlpha = masterAlpha;

  const camItems: PointsCameraItemBox[] = plan.slots.map((s) => ({
    x: s.tierX - 8,
    y: s.tierY - 8,
    w: s.tierW + 16,
    h: s.tierH + 16,
    startTime: s.sched.startTime,
    revealEnd: s.sched.revealEnd,
  }));
  const titleCamBox =
    plan.titleLayout && plan.titleText
      ? {
          x:
            plan.titleDirection === 'ltr'
              ? plan.posBox.boxX + Math.round(plan.posBox.boxWidth * 0.045)
              : plan.posBox.boxX +
                plan.posBox.boxWidth -
                Math.round(plan.posBox.boxWidth * 0.045) -
                plan.titleLayout.boxWidth,
          y: plan.titleY,
          w: plan.titleLayout.boxWidth,
          h: plan.titleLayout.totalHeight + 16,
        }
      : null;

  const cam = samplePointsCamera({
    items: camItems,
    fullBounds: computeUnionBox(titleCamBox ? [titleCamBox, ...camItems] : camItems),
    viewportBox: {
      x: plan.posBox.boxX,
      y: plan.posBox.boxY,
      w: plan.posBox.boxWidth,
      h: plan.posBox.boxHeight,
    },
    frameW: W,
    frameH: H,
    schedule: plan.schedule,
    zoom: resolvePointsCameraZoom(custom),
    t,
    active: plan.cameraActive,
    titleBox: titleCamBox,
  });

  withPointsCameraLayer(ctx, cam, { frameW: W, frameH: H, pixelScale: size.scale, bgMode }, (lctx) => {
    drawPointsPackTitle({
      ctx: lctx,
      t,
      titleLayout: plan.titleLayout,
      titleText: plan.titleText,
      titleDirection: plan.titleDirection,
      boxX: plan.posBox.boxX,
      boxW: plan.posBox.boxWidth,
      titleY: plan.titleY,
      accentColor,
      textColor,
      keywordColor,
      isGreen,
      padRatio: 0.045,
    });

    const highlightCurrent = custom.pointsHighlightCurrent ?? true;
    const secondaryGlow = mixHexColor(accentColor, '#38BDF8', 0.5);
    const riserHighlight = mixHexColor(accentColor, '#FFFFFF', 0.42);

    // 1. Connecting Luminous Energy Conduits between ascending steps
    for (let i = 1; i < plan.slots.length; i++) {
      const prev = plan.slots[i - 1];
      const cur = plan.slots[i];
      if (t < cur.sched.startTime - 0.18) continue;

      const drawP = easeOutCubic(progress(t, cur.sched.startTime - 0.18, cur.sched.startTime + 0.1));
      const isCurActive =
        !plan.schedule.items[i + 1] || t < plan.schedule.items[i + 1].startTime + 0.15;
      const x1 = prev.tierX + prev.tierW * 0.5;
      const y1 = prev.tierY;
      const x2 = cur.tierX + cur.tierW * 0.5;
      const y2 = cur.tierY + cur.tierH;
      const midY = (y1 + y2) * 0.5;
      const endX = lerp(x1, x2, drawP);
      const endY = lerp(y1, y2, drawP);

      lctx.save();
      lctx.globalAlpha = masterAlpha * drawP;

      // Soft outer energy sheath along completed conduit (style/black only)
      if (!isGreen) {
        lctx.strokeStyle = hexToRgba(accentColor, isCurActive ? 0.24 : 0.14);
        lctx.lineWidth = 7;
        lctx.lineCap = 'round';
        lctx.beginPath();
        lctx.moveTo(x1, y1);
        lctx.bezierCurveTo(x1, midY, x2, midY, endX, endY);
        lctx.stroke();
      }

      // Main crisp glowing conduit
      lctx.strokeStyle = isGreen ? accentColor : hexToRgba(isCurActive ? secondaryGlow : accentColor, 0.82);
      lctx.lineWidth = 2.6;
      lctx.lineCap = 'round';
      lctx.beginPath();
      lctx.moveTo(x1, y1);
      lctx.bezierCurveTo(x1, midY, x2, midY, endX, endY);
      lctx.stroke();

      // Continuous flowing upward energy pulse stream along established conduit (style/black only)
      if (!isGreen && drawP >= 0.95) {
        lctx.strokeStyle = hexToRgba('#FFFFFF', isCurActive ? 0.65 : 0.25);
        lctx.lineWidth = 1.6;
        lctx.setLineDash([10, 16]);
        lctx.lineDashOffset = -t * 38;
        lctx.beginPath();
        lctx.moveTo(x1, y1);
        lctx.bezierCurveTo(x1, midY, x2, midY, x2, y2);
        lctx.stroke();
        lctx.setLineDash([]);
      }

      // Illuminated circuit terminal socket nodes
      lctx.fillStyle = isGreen ? accentColor : secondaryGlow;
      lctx.beginPath();
      lctx.arc(x1, y1, 3.8, 0, Math.PI * 2);
      lctx.fill();
      if (drawP >= 0.95) {
        lctx.beginPath();
        lctx.arc(x2, y2, 3.8, 0, Math.PI * 2);
        lctx.fill();
      }

      // Photon pulse particle flowing up conduit on reveal (or periodic active orb)
      if ((drawP > 0.05 && drawP < 0.98) || (!isGreen && isCurActive && drawP >= 0.98)) {
        const u = drawP < 0.98 ? drawP : ((t - cur.sched.startTime) * 0.85) % 1;
        const omt = 1 - u;
        const px = omt * omt * omt * x1 + 3 * omt * omt * u * x1 + 3 * omt * u * u * x2 + u * u * u * x2;
        const py = omt * omt * omt * y1 + 3 * omt * omt * u * midY + 3 * omt * u * u * midY + u * u * u * y2;
        if (!isGreen) {
          const pg = lctx.createRadialGradient(px, py, 1, px, py, 13);
          pg.addColorStop(0, 'rgba(255,255,255,0.92)');
          pg.addColorStop(0.45, hexToRgba(keywordColor, 0.62));
          pg.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = pg;
          lctx.beginPath();
          lctx.arc(px, py, 13, 0, Math.PI * 2);
          lctx.fill();
        }
        lctx.fillStyle = keywordColor;
        lctx.beginPath();
        lctx.arc(px, py, 4.8, 0, Math.PI * 2);
        lctx.fill();
      }
      lctx.restore();
    }

    // 2. True 3D Extruded Architectural Podium Tiers
    for (let i = 0; i < plan.slots.length; i++) {
      const slot = plan.slots[i];
      const sched = slot.sched;
      if (t < sched.startTime) continue;

      const enterP = easeOutCubic(progress(t, sched.startTime, sched.startTime + 0.4));
      const itemAlpha = getPointHighlightAlpha(t, i, plan.schedule.items, highlightCurrent, 0.48);
      const isActive =
        !plan.schedule.items[i + 1] || t < plan.schedule.items[i + 1].startTime + 0.15;
      const riseY = lerp(22, 0, enterP);
      const activeFloat = isActive ? Math.sin((t - sched.startTime) * 2.1) * 2.6 * enterP : 0;
      const tierR = Math.min(16, Math.max(10, slot.tierH * 0.18));
      const riserDepth = Math.min(10, Math.max(6, Math.round(slot.tierH * 0.14)));

      lctx.save();
      lctx.globalAlpha = masterAlpha * itemAlpha * enterP;
      lctx.translate(0, riseY + activeFloat);

      // Ambient step floor glow (style/black only)
      if (!isGreen && isActive) {
        const floorG = lctx.createRadialGradient(
          slot.tierX + slot.tierW * 0.5,
          slot.tierY + slot.tierH * 0.65,
          slot.tierH * 0.2,
          slot.tierX + slot.tierW * 0.5,
          slot.tierY + slot.tierH * 0.65,
          slot.tierW * 0.58
        );
        floorG.addColorStop(0, hexToRgba(accentColor, 0.24));
        floorG.addColorStop(0.6, hexToRgba(secondaryGlow, 0.08));
        floorG.addColorStop(1, 'rgba(0,0,0,0)');
        lctx.fillStyle = floorG;
        lctx.beginPath();
        lctx.roundRect(slot.tierX - 16, slot.tierY - 10, slot.tierW + 32, slot.tierH + riserDepth + 24, tierR + 8);
        lctx.fill();
      }

      // 3D Extruded front podium riser slab
      if (isGreen) {
        lctx.fillStyle = '#040912';
        lctx.beginPath();
        lctx.roundRect(slot.tierX + 5, slot.tierY + riserDepth + 2, slot.tierW, slot.tierH, tierR);
        lctx.fill();
      } else {
        const riserGrad = lctx.createLinearGradient(slot.tierX, slot.tierY, slot.tierX + slot.tierW, slot.tierY + slot.tierH + riserDepth);
        riserGrad.addColorStop(0, mixHexColor('#0A1828', accentColor, isActive ? 0.34 : 0.16));
        riserGrad.addColorStop(1, mixHexColor('#06101B', secondaryGlow, isActive ? 0.28 : 0.12));
        lctx.fillStyle = riserGrad;
        lctx.beginPath();
        lctx.roundRect(slot.tierX, slot.tierY + riserDepth, slot.tierW, slot.tierH, tierR);
        lctx.fill();
        lctx.strokeStyle = hexToRgba(accentColor, isActive ? 0.55 : 0.22);
        lctx.lineWidth = 1.1;
        lctx.stroke();

        // Glowing front bevel strip centered along bottom edge of extruded riser
        if (isActive) {
          const stripW = slot.tierW * 0.52;
          const stripX = slot.tierX + (slot.tierW - stripW) * 0.5;
          const stripY = slot.tierY + slot.tierH + riserDepth - 2.2;
          const lg = lctx.createLinearGradient(stripX, stripY, stripX + stripW, stripY);
          lg.addColorStop(0, 'rgba(0,0,0,0)');
          lg.addColorStop(0.5, riserHighlight);
          lg.addColorStop(1, 'rgba(0,0,0,0)');
          lctx.fillStyle = lg;
          lctx.fillRect(stripX, stripY, stripW, 2.2);
        }
      }

      // Main stepped tier surface
      if (isGreen) {
        lctx.fillStyle = isActive ? '#10273D' : '#0B1828';
      } else if (isBlack) {
        lctx.fillStyle = isActive ? 'rgba(18, 36, 54, 0.96)' : 'rgba(10, 20, 32, 0.86)';
      } else {
        const harmonizeBg = custom.harmonizeBackground === true;
        const tierPalette = deriveHarmonizedCardPalette(accentColor, {
          enabled: harmonizeBg,
          baseDarkHex: isActive ? '#11253B' : '#0B1728',
          alpha: isActive ? 0.94 : 0.82,
        });
        const tg = lctx.createLinearGradient(slot.tierX, slot.tierY, slot.tierX + slot.tierW, slot.tierY + slot.tierH);
        tg.addColorStop(0, tierPalette.fillStart);
        tg.addColorStop(0.55, tierPalette.fillMid);
        tg.addColorStop(1, tierPalette.fillEnd);
        lctx.fillStyle = tg;
      }
      lctx.beginPath();
      lctx.roundRect(slot.tierX, slot.tierY, slot.tierW, slot.tierH, tierR);
      lctx.fill();

      // Animated diagonal satin sheen across active step surface (style/black only)
      if (!isGreen && isActive) {
        const sheenT = ((t - sched.startTime) % 3.1) / 1.1;
        if (sheenT >= 0 && sheenT <= 1) {
          const sx = lerp(slot.tierX - slot.tierW * 0.2, slot.tierX + slot.tierW * 1.2, sheenT);
          lctx.save();
          lctx.beginPath();
          lctx.roundRect(slot.tierX, slot.tierY, slot.tierW, slot.tierH, tierR);
          lctx.clip();
          const sg = lctx.createLinearGradient(sx - 45, slot.tierY, sx + 45, slot.tierY + slot.tierH);
          sg.addColorStop(0, 'rgba(255,255,255,0)');
          sg.addColorStop(0.5, 'rgba(255,255,255,0.11)');
          sg.addColorStop(1, 'rgba(255,255,255,0)');
          lctx.fillStyle = sg;
          lctx.fillRect(slot.tierX, slot.tierY, slot.tierW, slot.tierH);
          lctx.restore();
        }
      }

      // Luminous top catchlight & rim stroke
      lctx.strokeStyle = isGreen
        ? isActive
          ? riserHighlight
          : accentColor
        : (() => {
            const rimG = lctx.createLinearGradient(slot.tierX, slot.tierY, slot.tierX + slot.tierW, slot.tierY + slot.tierH);
            rimG.addColorStop(0, hexToRgba('#FFFFFF', isActive ? 0.55 : 0.18));
            rimG.addColorStop(0.5, hexToRgba(secondaryGlow, isActive ? 0.92 : 0.35));
            rimG.addColorStop(1, hexToRgba(accentColor, isActive ? 0.85 : 0.28));
            return rimG;
          })();
      lctx.lineWidth = isActive ? 2.1 : 1.15;
      lctx.beginPath();
      lctx.roundRect(slot.tierX, slot.tierY, slot.tierW, slot.tierH, tierR);
      lctx.stroke();

      // Marker circle on step with expanding reveal beacon ripple
      if (slot.markerText) {
        const mr = Math.max(14, Math.round(plan.fontSize * 0.74));
        if (!isGreen) {
          const age = t - sched.startTime;
          if (age >= 0 && age < 0.8) {
            const rp = easeOutCubic(age / 0.8);
            lctx.strokeStyle = hexToRgba(keywordColor, (1 - rp) * 0.75);
            lctx.lineWidth = 2;
            lctx.beginPath();
            lctx.arc(slot.markerX, slot.markerY, lerp(mr, mr * 1.95, rp), 0, Math.PI * 2);
            lctx.stroke();
          }
        }
        lctx.fillStyle = isActive ? accentColor : hexToRgba(accentColor, 0.25);
        lctx.strokeStyle = isActive ? '#FFFFFF' : hexToRgba(accentColor, 0.55);
        lctx.lineWidth = isActive ? 1.6 : 1;
        lctx.beginPath();
        lctx.arc(slot.markerX, slot.markerY, mr, 0, Math.PI * 2);
        lctx.fill();
        lctx.stroke();
        applyStudioCanvasTextProps(lctx, plan.fontFamily, 800, Math.round(plan.fontSize * 0.84), slot.direction);
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillStyle = isActive ? '#06121C' : '#F8FAFC';
        lctx.fillText(slot.markerText, slot.markerX, slot.markerY + 1);
      }

      const wipeP = easeOutCubic(progress(t, sched.startTime + 0.05, sched.startTime + 0.4));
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


