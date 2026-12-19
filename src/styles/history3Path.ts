import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedHistoryContourCanvas } from '../utils/assetCache';
import { clamp, easeOutBack, hexToRgba, lerp, progress } from '../utils/math';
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

export const HIST_PATH_CONFIG: HistoryStyleThemeConfig = {
  id: 'hist_path',
  defaultAccent: '#E11D48',
  defaultKeywordColor: '#D97706',
  defaultFont: 'Readex Pro',
  defaultEnglishFont: 'Outfit',
  minDateFont: 19,
  maxDateFont: 28,
  minTitleFont: 15,
  maxTitleFont: 21,
  minDescFont: 12,
  maxDescFont: 15,
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#FB7185',
    keyword: '#FBBF24',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  hideDirectionSelector: true,
};

export const HIST_PATH_METADATA: StyleMetadata = {
  id: 'hist_path',
  mode: 'history',
  nameAr: 'طريق الرحلة',
  nameEn: 'Journey Path',
  descriptionAr: 'مسار متعرج بدبابيس مواقع وعلامة بوصلة تتبع الرحلة عبر العصور',
  defaultAccent: HIST_PATH_CONFIG.defaultAccent,
  defaultKeywordColor: HIST_PATH_CONFIG.defaultKeywordColor,
  defaultQuoteFont: HIST_PATH_CONFIG.defaultFont,
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: HIST_PATH_CONFIG.defaultEnglishFont,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans',
  supportedBackgrounds: HIST_PATH_CONFIG.supportedBackgrounds,
  recommendedBackground: HIST_PATH_CONFIG.recommendedBackground,
  lightPalette: HIST_PATH_CONFIG.lightPalette,
  allowedFonts: HISTORY_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
  hideHistoryDirectionSelector: true,
};

function drawMapPinMarker(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  tipX: number,
  tipY: number,
  pinRadius: number,
  fillColor: string,
  borderColor: string,
  isMajor: boolean
): void {
  ctx.save();
  const headCy = tipY - pinRadius * 1.55;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.bezierCurveTo(
    tipX - pinRadius * 0.95,
    headCy + pinRadius * 0.55,
    tipX - pinRadius,
    headCy - pinRadius * 0.2,
    tipX,
    headCy - pinRadius
  );
  ctx.bezierCurveTo(
    tipX + pinRadius,
    headCy - pinRadius * 0.2,
    tipX + pinRadius * 0.95,
    headCy + pinRadius * 0.55,
    tipX,
    tipY
  );
  ctx.closePath();

  ctx.fillStyle = fillColor;
  ctx.fill();
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = isMajor ? 2.6 : 2;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(tipX, headCy, pinRadius * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();
}

function drawCompassTravelMarker(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  tx: number,
  ty: number,
  accentColor: string
): void {
  const angle = Math.atan2(ty, tx);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Outer compass disk
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fillStyle = '#0F172A';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Directional arrowhead needle
  ctx.beginPath();
  ctx.moveTo(10, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fillStyle = accentColor;
  ctx.fill();
  ctx.restore();
}

export const renderHistoryPath: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const { bgMode } = resolveEffectiveHistoryBackground(
    custom,
    HIST_PATH_CONFIG.supportedBackgrounds
  );
  const { accent, keyword } = resolveHistoryColors(custom, HIST_PATH_CONFIG, bgMode);
  const W = size.baseWidth;
  const H = size.baseHeight;

  // 1. Stationary Backdrop
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    const contourBg = getCachedHistoryContourCanvas(
      W,
      H,
      custom.seed || 1042,
      false,
      accent,
      custom.harmonizeBackground === true
    );
    ctx.drawImage(contourBg, 0, 0, W, H);
  }

  const plan = computeHistoryLayoutPlan(ctx, content, custom, size, HIST_PATH_CONFIG);
  const state = evaluateHistorySceneAtTime(t, plan, custom);
  if (state.sceneAlpha <= 0.004) return;

  const isStyle = bgMode === 'style';
  const cardBg = isStyle ? '#FFFFFF' : '#0F172A';
  const cardTextPrimary = isStyle ? '#1E293B' : '#F8FAFC';
  const cardTextSecondary = isStyle ? '#475569' : '#CBD5E1';
  const roadBase = isStyle ? '#CBD5E1' : '#334155';
  const roadShoulder = isStyle ? '#94A3B8' : '#1E293B';

  ctx.save();
  ctx.globalAlpha = state.sceneAlpha;

  withHistoryCameraLayer(ctx, state, plan, bgMode, size.scale, (lctx) => {
    drawHistoryEraBands(lctx, plan, bgMode, cardTextPrimary, 0.9);

    if (plan.titleBannerLayout && plan.titleBannerBox && state.titleReveal > 0.01) {
      drawHistoryLayoutWithWipe(
        lctx,
        plan.titleBannerLayout,
        state.titleReveal,
        isStyle ? '#0F172A' : '#F8FAFC',
        accent
      );
    }

    // 1) Full upcoming winding road surface (outer shoulder + road deck + dashed guide)
    lctx.save();
    lctx.lineCap = 'round';
    lctx.lineJoin = 'round';

    lctx.strokeStyle = roadShoulder;
    lctx.lineWidth = 28;
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();

    lctx.strokeStyle = roadBase;
    lctx.lineWidth = 20;
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();

    lctx.strokeStyle = isStyle ? 'rgba(255,255,255,0.72)' : 'rgba(226,232,240,0.45)';
    lctx.lineWidth = 2;
    lctx.setLineDash([12, 10]);
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();
    lctx.setLineDash([]);
    lctx.restore();

    // 2) Completed glowing journey portion
    if (state.lineProgress > 0.005) {
      lctx.save();
      lctx.lineCap = 'round';
      lctx.lineJoin = 'round';
      lctx.strokeStyle = accent;
      lctx.lineWidth = 14;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();

      lctx.strokeStyle = '#FFFFFF';
      lctx.lineWidth = 2.4;
      lctx.setLineDash([10, 9]);
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();
      lctx.setLineDash([]);
      lctx.restore();
    }

    // 3) Milestone Map Pins & Travel Cards
    const mediaMap = content.historyMedia || {};
    for (let i = 0; i < plan.nodes.length; i++) {
      const node = plan.nodes[i];
      const evState = state.events[i];
      if (!evState.visible || evState.nodePop <= 0.01) continue;

      lctx.save();
      lctx.globalAlpha *= evState.focusBrightness;

      // Connector dot + hairline to card
      const stemP = clamp(progress(evState.nodePop, 0.15, 0.9), 0, 1);
      if (stemP > 0.01) {
        const sx = lerp(node.nodeX, node.anchorX, stemP);
        const sy = lerp(node.nodeY, node.anchorY, stemP);
        lctx.strokeStyle = accent;
        lctx.lineWidth = 2;
        lctx.beginPath();
        lctx.moveTo(node.nodeX, node.nodeY);
        lctx.lineTo(sx, sy);
        lctx.stroke();
      }

      // Bouncing map-pin marker
      const pinScale = easeOutBack(clamp(evState.nodePop, 0, 1), 1.7);
      const pinR = (node.event.importance === 'major' ? 14 : 11) * pinScale;
      drawMapPinMarker(
        lctx,
        node.nodeX,
        node.nodeY,
        pinR,
        node.event.importance === 'major' ? accent : keyword,
        '#FFFFFF',
        node.event.importance === 'major'
      );

      // Travel Milestone Card
      if (evState.dateReveal > 0.02) {
        const card = node.cardBox;
        const cardScale = lerp(0.94, 1.0, evState.dateReveal);
        const cx = card.x + card.w * 0.5;
        const cy = card.y + card.h * 0.5;

        lctx.save();
        lctx.translate(cx, cy);
        lctx.scale(cardScale, cardScale);
        lctx.translate(-cx, -cy);

        if (bgMode === 'green') {
          lctx.fillStyle = '#0F172A';
          lctx.beginPath();
          lctx.roundRect(card.x + 4, card.y + 4, card.w, card.h, 14);
          lctx.fill();
        } else if (isStyle) {
          lctx.fillStyle = 'rgba(15, 23, 42, 0.09)';
          lctx.beginPath();
          lctx.roundRect(card.x + 2, card.y + 4, card.w, card.h, 14);
          lctx.fill();
        }

        lctx.fillStyle = cardBg;
        lctx.beginPath();
        lctx.roundRect(card.x, card.y, card.w, card.h, 14);
        lctx.fill();

        lctx.strokeStyle =
          node.event.importance === 'major'
            ? accent
            : isStyle
            ? 'rgba(100, 116, 139, 0.35)'
            : 'rgba(148, 163, 184, 0.45)';
        lctx.lineWidth = node.event.importance === 'major' ? 2.5 : 1.5;
        lctx.stroke();

        // Date (Hero!)
        drawHistoryLayoutWithWipe(
          lctx,
          node.dateLayout,
          evState.dateReveal,
          accent,
          keyword
        );

        if (evState.titleWipe > 0.01) {
          drawHistoryLayoutWithWipe(
            lctx,
            node.titleLayout,
            evState.titleWipe,
            cardTextPrimary,
            keyword
          );
        }

        if (evState.descReveal > 0.01) {
          if (node.descLayout) {
            drawHistoryLayoutWithWipe(
              lctx,
              node.descLayout,
              evState.descReveal,
              cardTextSecondary,
              accent,
              { alpha: evState.descReveal }
            );
          }
          if (node.imageBox) {
            drawHistoryEventMedia(
              lctx,
              mediaMap[node.event.id],
              node.imageBox,
              node.imageShape,
              accent,
              evState.descReveal,
              bgMode
            );
          }
        }

        lctx.restore();
      }

      lctx.restore();
    }

    // 4) Traveling compass-arrow marker gliding at the current progress tip
    if (state.lineProgress > 0.01 && state.lineProgress < 0.995) {
      const tip = sampleHistorySpineAtU(plan.spineSamples, state.lineProgress);
      drawCompassTravelMarker(lctx, tip.x, tip.y, tip.tx, tip.ty, accent);
    }
  });

  ctx.restore();
};

export function getHistoryPathEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getHistoryEventTimes(ctx, content, timeline, custom, size, HIST_PATH_CONFIG);
}
