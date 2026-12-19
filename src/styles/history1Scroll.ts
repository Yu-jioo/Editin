import {
  BackgroundMode,
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedHistoryParchmentCanvas } from '../utils/assetCache';
import { clamp, hexToRgba, lerp, mixHexColor, progress } from '../utils/math';
import { paintHarmonizedCanvasGlow } from '../utils/themeHarmony';
import {
  computeHistoryLayoutPlan,
  drawHistoryEraBands,
  drawHistoryEventMedia,
  drawHistoryLayoutWithWipe,
  drawHistoryTrimmedSpine,
  evaluateHistorySceneAtTime,
  getHistoryEventTimes,
  HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
  HISTORY_COMMON_ALLOWED_FONTS,
  HistoryStyleThemeConfig,
  resolveEffectiveHistoryBackground,
  resolveHistoryColors,
  sampleHistorySpineAtU,
  withHistoryCameraLayer,
} from './historyCore';

export const HIST_SCROLL_CONFIG: HistoryStyleThemeConfig = {
  id: 'hist_scroll',
  defaultAccent: '#7C2D12',
  defaultKeywordColor: '#B45309',
  defaultFont: 'Aref Ruqaa',
  defaultEnglishFont: 'Cormorant Garamond',
  minDateFont: 20,
  maxDateFont: 30,
  minTitleFont: 16,
  maxTitleFont: 23,
  minDescFont: 12,
  maxDescFont: 16,
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#E2D5BE',
    accent: '#F59E0B',
    keyword: '#FDE68A',
  },
  supportedBackgrounds: ['style', 'green'],
  recommendedBackground: 'green',
};

export const HIST_SCROLL_METADATA: StyleMetadata = {
  id: 'hist_scroll',
  mode: 'history',
  nameAr: 'مخطوطة وبردي',
  nameEn: 'Manuscript Scroll',
  descriptionAr: 'رقعة بردي عتيقة بخط حبر مزدوج ونجوم هندسية وختم شمعي للتواريخ',
  defaultAccent: HIST_SCROLL_CONFIG.defaultAccent,
  defaultKeywordColor: HIST_SCROLL_CONFIG.defaultKeywordColor,
  defaultQuoteFont: HIST_SCROLL_CONFIG.defaultFont,
  defaultAuthorFont: 'Amiri',
  defaultEnglishQuoteFont: HIST_SCROLL_CONFIG.defaultEnglishFont,
  defaultEnglishAuthorFont: 'Lora',
  supportedBackgrounds: HIST_SCROLL_CONFIG.supportedBackgrounds,
  recommendedBackground: HIST_SCROLL_CONFIG.recommendedBackground,
  lightPalette: HIST_SCROLL_CONFIG.lightPalette,
  allowedFonts: HISTORY_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
};

function drawIslamicEightStar(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke: string
): void {
  const inner = r * 0.56;
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const rad = i % 2 === 0 ? r : inner;
    const ang = (i * Math.PI) / 8 - Math.PI / 2;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Inner seal dot
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.25, 0, Math.PI * 2);
  ctx.fillStyle = '#FBF1DA';
  ctx.fill();
  ctx.restore();
}

function drawWaxSealNode(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sealColor: string,
  inkBorder: string
): void {
  ctx.save();
  ctx.beginPath();
  const lobes = 12;
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const wobble = 1 + 0.09 * Math.sin(a * lobes);
    const px = cx + Math.cos(a) * r * 1.12 * wobble;
    const py = cy + Math.sin(a) * r * 1.12 * wobble;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = sealColor;
  ctx.fill();
  ctx.strokeStyle = inkBorder;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.62, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(251, 241, 218, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawOrnamentalBorder(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  inkColor: string,
  goldColor: string
): void {
  ctx.save();
  ctx.strokeStyle = hexToRgba(inkColor, 0.55);
  ctx.lineWidth = 2.5;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = hexToRgba(goldColor, 0.72);
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x + 9, y + 9, w - 18, h - 18);

  // Corner brass flourishes
  const corners = [
    [x + 9, y + 9, 1, 1],
    [x + w - 9, y + 9, -1, 1],
    [x + 9, y + h - 9, 1, -1],
    [x + w - 9, y + h - 9, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + sy * 22);
    ctx.lineTo(cx + sx * 22, cy);
    ctx.strokeStyle = hexToRgba(inkColor, 0.72);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + sx * 10, cy + sy * 10, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = goldColor;
    ctx.fill();
  }
  ctx.restore();
}

export const renderHistoryScroll: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const { bgMode } = resolveEffectiveHistoryBackground(
    custom,
    HIST_SCROLL_CONFIG.supportedBackgrounds
  );
  const { accent, keyword } = resolveHistoryColors(custom, HIST_SCROLL_CONFIG, bgMode);
  const W = size.baseWidth;
  const H = size.baseHeight;

  // 1. Stationary backdrop
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else {
    const parchment = getCachedHistoryParchmentCanvas(W, H, custom.seed || 1042, false);
    ctx.drawImage(parchment, 0, 0, W, H);
    if (custom.harmonizeBackground === true) {
      paintHarmonizedCanvasGlow(ctx, W, H, accent, {
        isLight: true,
        intensity: 0.48,
      });
    }
    drawOrnamentalBorder(ctx, 22, 22, W - 44, H - 44, accent, keyword);
  }

  const plan = computeHistoryLayoutPlan(ctx, content, custom, size, HIST_SCROLL_CONFIG);
  const state = evaluateHistorySceneAtTime(t, plan, custom);
  if (state.sceneAlpha <= 0.004) return;

  const inkPrimary = '#291709';
  const inkSecondary = '#5C3A1E';
  const inkDate = mixHexColor(accent, '#7C2D12', 0.45);
  const inkKeyword = mixHexColor(keyword, '#92400E', 0.28);

  ctx.save();
  ctx.globalAlpha = state.sceneAlpha;

  withHistoryCameraLayer(ctx, state, plan, bgMode, size.scale, (lctx) => {
    // In Chroma Green mode, paint an opaque aged parchment scroll sheet behind the timeline so green never bleeds into the manuscript text
    if (bgMode === 'green') {
      const sheetPad = 18;
      const sx = Math.max(12, plan.region.x - sheetPad);
      const sy = Math.max(12, plan.region.y - sheetPad);
      const sw = Math.min(W - sx - 12, plan.region.w + sheetPad * 2);
      const sh = Math.min(H - sy - 12, plan.region.h + sheetPad * 2);

      // Hard offset shadow (zero shadowBlur!)
      lctx.fillStyle = '#3E2209';
      lctx.beginPath();
      lctx.roundRect(sx + 6, sy + 6, sw, sh, 12);
      lctx.fill();

      const sheetCanvas = getCachedHistoryParchmentCanvas(
        Math.round(sw),
        Math.round(sh),
        custom.seed || 1042,
        true
      );
      lctx.save();
      lctx.beginPath();
      lctx.roundRect(sx, sy, sw, sh, 12);
      lctx.clip();
      lctx.drawImage(sheetCanvas, sx, sy, sw, sh);
      lctx.restore();

      drawOrnamentalBorder(lctx, sx + 6, sy + 6, sw - 12, sh - 12, inkDate, '#B45309');
    }

    // Era bands behind spine
    drawHistoryEraBands(lctx, plan, bgMode, inkPrimary, 0.92);

    // Optional Timeline Title
    if (plan.titleBannerLayout && plan.titleBannerBox && state.titleReveal > 0.01) {
      drawHistoryLayoutWithWipe(
        lctx,
        plan.titleBannerLayout,
        state.titleReveal,
        inkPrimary,
        inkDate
      );
      // Ornamental ink rule under title
      const ruleW = Math.min(340, plan.titleBannerBox.w * 0.45) * state.titleReveal;
      const ruleY = plan.titleBannerBox.y + plan.titleBannerBox.h - 2;
      const ruleCx = plan.titleBannerBox.x + plan.titleBannerBox.w * 0.5;
      lctx.strokeStyle = hexToRgba(inkDate, 0.65);
      lctx.lineWidth = 2;
      lctx.beginPath();
      lctx.moveTo(ruleCx - ruleW * 0.5, ruleY);
      lctx.lineTo(ruleCx + ruleW * 0.5, ruleY);
      lctx.stroke();
    }

    // Subtle unrevealed guide ink line
    lctx.save();
    lctx.strokeStyle = hexToRgba(inkSecondary, 0.2);
    lctx.lineWidth = 2;
    lctx.setLineDash([7, 6]);
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();
    lctx.setLineDash([]);
    lctx.restore();

    // Double-pass wobbly ink timeline spine
    if (state.lineProgress > 0.005) {
      lctx.save();
      lctx.lineCap = 'round';
      lctx.lineJoin = 'round';

      // Primary ink stroke
      lctx.strokeStyle = inkDate;
      lctx.lineWidth = 4.2;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();

      // Secondary offset fountain-pen edge pass
      const passPts = plan.spineSamples.map((pt, idx) => ({
        ...pt,
        x: pt.x + Math.sin(idx * 0.45 + 1.1) * 1.4,
        y: pt.y + Math.cos(idx * 0.37 + 0.7) * 1.4,
      }));
      lctx.strokeStyle = hexToRgba('#451A03', 0.55);
      lctx.lineWidth = 1.6;
      drawHistoryTrimmedSpine(lctx, passPts, 0, state.lineProgress);
      lctx.stroke();
      lctx.restore();
    }

    // Events
    const mediaMap = content.historyMedia || {};
    for (let i = 0; i < plan.nodes.length; i++) {
      const node = plan.nodes[i];
      const evState = state.events[i];
      if (!evState.visible || evState.nodePop <= 0.01) continue;

      lctx.save();
      lctx.globalAlpha *= evState.focusBrightness;

      // Stem line from spine node to parchment plaque
      const stemP = clamp(progress(evState.nodePop, 0.15, 0.9), 0, 1);
      if (stemP > 0.01) {
        const sx = lerp(node.nodeX, node.anchorX, stemP);
        const sy = lerp(node.nodeY, node.anchorY, stemP);
        lctx.strokeStyle = hexToRgba(inkDate, 0.78);
        lctx.lineWidth = 2;
        lctx.beginPath();
        lctx.moveTo(node.nodeX, node.nodeY);
        lctx.lineTo(sx, sy);
        lctx.stroke();
      }

      // Node ornament (Wax seal for major, 8-point Islamic star for normal)
      const r = node.nodeRadius * clamp(evState.nodePop, 0, 1.25);
      if (node.event.importance === 'major') {
        drawWaxSealNode(lctx, node.nodeX, node.nodeY, r * 1.08, inkDate, '#451A03');
      } else {
        drawIslamicEightStar(lctx, node.nodeX, node.nodeY, r * 1.12, '#B45309', inkPrimary);
      }

      // Scroll event plaque
      if (evState.dateReveal > 0.02) {
        const card = node.cardBox;
        const cardScale = lerp(0.95, 1.0, evState.dateReveal);
        const cx = card.x + card.w * 0.5;
        const cy = card.y + card.h * 0.5;
        lctx.save();
        lctx.translate(cx, cy);
        lctx.scale(cardScale, cardScale);
        lctx.translate(-cx, -cy);

        lctx.fillStyle = bgMode === 'green' ? '#FDF5E2' : 'rgba(253, 245, 226, 0.86)';
        lctx.beginPath();
        lctx.roundRect(card.x, card.y, card.w, card.h, 10);
        lctx.fill();

        lctx.strokeStyle =
          node.event.importance === 'major'
            ? inkDate
            : hexToRgba(inkSecondary, 0.58);
        lctx.lineWidth = node.event.importance === 'major' ? 2.4 : 1.5;
        lctx.stroke();

        // Inner hairline rule inside major parchment plaque
        if (node.event.importance === 'major') {
          lctx.strokeStyle = hexToRgba('#B45309', 0.45);
          lctx.lineWidth = 1;
          lctx.strokeRect(card.x + 5, card.y + 5, card.w - 10, card.h - 10);
        }

        // Date (Hero!)
        drawHistoryLayoutWithWipe(
          lctx,
          node.dateLayout,
          evState.dateReveal,
          inkDate,
          inkDate,
          { yOffset: (1 - evState.dateReveal) * 8 }
        );

        // Title (RTL line-level wipe)
        if (evState.titleWipe > 0.01) {
          drawHistoryLayoutWithWipe(
            lctx,
            node.titleLayout,
            evState.titleWipe,
            inkPrimary,
            inkKeyword
          );
        }

        // Description + Medallion image
        if (evState.descReveal > 0.01) {
          if (node.descLayout) {
            drawHistoryLayoutWithWipe(
              lctx,
              node.descLayout,
              evState.descReveal,
              inkSecondary,
              inkDate,
              { alpha: evState.descReveal }
            );
          }
          if (node.imageBox) {
            // Double medallion vintage border
            drawHistoryEventMedia(
              lctx,
              mediaMap[node.event.id],
              node.imageBox,
              node.imageShape,
              inkDate,
              evState.descReveal,
              bgMode
            );
          }
        }

        lctx.restore();
      }

      lctx.restore();
    }
  });

  ctx.restore();
};

export function getHistoryScrollEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getHistoryEventTimes(ctx, content, timeline, custom, size, HIST_SCROLL_CONFIG);
}
