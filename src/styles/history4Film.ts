import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedFilmGrainTile } from '../utils/assetCache';
import { clamp, formatHistoryDigits, hexToRgba, lerp, progress } from '../utils/math';
import { harmonizeBackdropHex, paintHarmonizedCanvasGlow } from '../utils/themeHarmony';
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

export const HIST_FILM_CONFIG: HistoryStyleThemeConfig = {
  id: 'hist_film',
  defaultAccent: '#F59E0B',
  defaultKeywordColor: '#38BDF8',
  defaultFont: 'Cairo',
  defaultEnglishFont: 'Oswald',
  minDateFont: 20,
  maxDateFont: 30,
  minTitleFont: 15,
  maxTitleFont: 22,
  minDescFont: 12,
  maxDescFont: 15,
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#FBBF24',
    keyword: '#38BDF8',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const HIST_FILM_METADATA: StyleMetadata = {
  id: 'hist_film',
  mode: 'history',
  nameAr: 'شريط فيلم',
  nameEn: 'Cinema Film Strip',
  descriptionAr: 'بكرة فيلم سينمائية بثقوب متتابعة وإطارات أحداث وبطاقة لوح المخرج للتواريخ',
  defaultAccent: HIST_FILM_CONFIG.defaultAccent,
  defaultKeywordColor: HIST_FILM_CONFIG.defaultKeywordColor,
  defaultQuoteFont: HIST_FILM_CONFIG.defaultFont,
  defaultAuthorFont: 'Tajawal',
  defaultEnglishQuoteFont: HIST_FILM_CONFIG.defaultEnglishFont,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans',
  supportedBackgrounds: HIST_FILM_CONFIG.supportedBackgrounds,
  recommendedBackground: HIST_FILM_CONFIG.recommendedBackground,
  lightPalette: HIST_FILM_CONFIG.lightPalette,
  allowedFonts: HISTORY_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
};

function drawFilmSprocketRail(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  samples: { u: number; x: number; y: number; tx: number; ty: number; nx: number; ny: number }[],
  toU: number,
  railColor: string,
  holeColor: string
): void {
  if (toU <= 0.01 || samples.length < 2) return;
  ctx.save();
  const stepU = 0.032;
  for (let u = 0.01; u <= toU; u += stepU) {
    const pt = sampleHistorySpineAtU(samples, u);
    for (const sign of [-1, 1]) {
      const hx = pt.x + pt.nx * sign * 8;
      const hy = pt.y + pt.ny * sign * 8;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(Math.atan2(pt.ty, pt.tx));
      ctx.fillStyle = holeColor;
      ctx.strokeStyle = railColor;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(-4.5, -2.5, 9, 5, 1.5);
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

export const renderHistoryFilm: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const { bgMode } = resolveEffectiveHistoryBackground(
    custom,
    HIST_FILM_CONFIG.supportedBackgrounds
  );
  const { accent, keyword, textPrimary, textSecondary } = resolveHistoryColors(
    custom,
    HIST_FILM_CONFIG,
    bgMode
  );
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
    const harmonizeBg = custom.harmonizeBackground === true;
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.45, 50, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    bgGrad.addColorStop(0, harmonizeBackdropHex('#1E1B18', accent, 0.28, harmonizeBg));
    bgGrad.addColorStop(0.6, harmonizeBackdropHex('#111012', accent, 0.24, harmonizeBg));
    bgGrad.addColorStop(1, harmonizeBackdropHex('#08080A', accent, 0.2, harmonizeBg));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, W, H, accent, {
        intensity: 0.62,
        centerA: [0.5, 0.45],
        centerB: [0.22, 0.25],
      });
    }

    // Subtle celluloid grain tile (style mode only, deterministic by frame time)
    const grainIdx = Math.floor(t * 24) % 6;
    const grain = getCachedFilmGrainTile(grainIdx, custom.seed || 1042);
    ctx.save();
    ctx.globalAlpha = 0.25;
    for (let gx = 0; gx < W; gx += 320) {
      for (let gy = 0; gy < H; gy += 180) {
        ctx.drawImage(grain, gx, gy, 320, 180);
      }
    }
    ctx.restore();

    // Cinema lens vignette
    const vig = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  const plan = computeHistoryLayoutPlan(ctx, content, custom, size, HIST_FILM_CONFIG);
  const state = evaluateHistorySceneAtTime(t, plan, custom);
  if (state.sceneAlpha <= 0.004) return;

  ctx.save();
  ctx.globalAlpha = state.sceneAlpha;

  withHistoryCameraLayer(ctx, state, plan, bgMode, size.scale, (lctx) => {
    drawHistoryEraBands(lctx, plan, bgMode, textPrimary, 0.88);

    if (plan.titleBannerLayout && plan.titleBannerBox && state.titleReveal > 0.01) {
      drawHistoryLayoutWithWipe(
        lctx,
        plan.titleBannerLayout,
        state.titleReveal,
        textPrimary,
        accent
      );
    }

    // Continuous dark film rail strip along spine
    lctx.save();
    lctx.lineCap = 'butt';
    lctx.lineJoin = 'round';
    lctx.strokeStyle = '#18181B';
    lctx.lineWidth = 26;
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();

    // Progressive amber exposure trace down the center of the celluloid track
    if (state.lineProgress > 0.005) {
      lctx.strokeStyle = accent;
      lctx.lineWidth = 4;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();
    }

    // Sprocket perforation holes along revealed film rail
    drawFilmSprocketRail(
      lctx,
      plan.spineSamples,
      Math.max(0.08, state.lineProgress),
      '#27272A',
      bgMode === 'green' ? '#09090B' : '#050507'
    );
    lctx.restore();

    // Film Frame Cards
    const mediaMap = content.historyMedia || {};
    for (let i = 0; i < plan.nodes.length; i++) {
      const node = plan.nodes[i];
      const evState = state.events[i];
      if (!evState.visible || evState.nodePop <= 0.01) continue;

      lctx.save();
      lctx.globalAlpha *= evState.focusBrightness;

      // Stem line from film rail to frame card
      const stemP = clamp(progress(evState.nodePop, 0.15, 0.9), 0, 1);
      if (stemP > 0.01) {
        const sx = lerp(node.nodeX, node.anchorX, stemP);
        const sy = lerp(node.nodeY, node.anchorY, stemP);
        lctx.strokeStyle = accent;
        lctx.lineWidth = 2.4;
        lctx.beginPath();
        lctx.moveTo(node.nodeX, node.nodeY);
        lctx.lineTo(sx, sy);
        lctx.stroke();
      }

      // Film gate marker diamond/circle on spine
      const r = node.nodeRadius * clamp(evState.nodePop, 0, 1.2);
      lctx.fillStyle = '#09090B';
      lctx.strokeStyle = accent;
      lctx.lineWidth = 3;
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r, 0, Math.PI * 2);
      lctx.fill();
      lctx.stroke();

      lctx.fillStyle = node.event.importance === 'major' ? accent : '#FFFFFF';
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r * 0.42, 0, Math.PI * 2);
      lctx.fill();

      // Cinema Film Frame Card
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
          lctx.fillStyle = '#050507';
          lctx.beginPath();
          lctx.roundRect(card.x + 5, card.y + 5, card.w, card.h, 8);
          lctx.fill();
        }

        // Outer celluloid frame body
        lctx.fillStyle = '#141418';
        lctx.beginPath();
        lctx.roundRect(card.x, card.y, card.w, card.h, 8);
        lctx.fill();

        lctx.strokeStyle =
          evState.isCurrentFocus || node.event.importance === 'major'
            ? accent
            : '#3F3F46';
        lctx.lineWidth = evState.isCurrentFocus ? 2.5 : 1.5;
        lctx.stroke();

        // Top & bottom miniature film sprocket holes inside each card header/footer
        const holeW = 8;
        const holeH = 4;
        const holeCount = Math.max(3, Math.floor((card.w - 20) / 18));
        const holeStep = (card.w - 20) / Math.max(1, holeCount);
        lctx.fillStyle = '#09090B';
        for (let hIdx = 0; hIdx < holeCount; hIdx++) {
          const hx = card.x + 10 + hIdx * holeStep;
          lctx.fillRect(hx, card.y + 3, holeW, holeH);
        }

        // Frame number slate badge in corner (top-left)
        const frameNum = formatHistoryDigits(
          String(i + 1).padStart(2, '0'),
          plan.digits
        );
        lctx.save();
        lctx.fillStyle = hexToRgba(accent, 0.2);
        lctx.beginPath();
        lctx.roundRect(card.x + 8, card.y + 9, 28, 16, 4);
        lctx.fill();
        lctx.font = `700 10px "Share Tech Mono", "Cairo", sans-serif`;
        lctx.fillStyle = accent;
        lctx.textAlign = 'center';
        lctx.textBaseline = 'middle';
        lctx.fillText(frameNum, card.x + 22, card.y + 17);
        lctx.restore();

        // Hero Date
        drawHistoryLayoutWithWipe(
          lctx,
          node.dateLayout,
          evState.dateReveal,
          accent,
          keyword
        );

        // Title slate
        if (evState.titleWipe > 0.01) {
          drawHistoryLayoutWithWipe(
            lctx,
            node.titleLayout,
            evState.titleWipe,
            textPrimary,
            keyword
          );
        }

        // Description + Photo still
        if (evState.descReveal > 0.01) {
          if (node.descLayout) {
            drawHistoryLayoutWithWipe(
              lctx,
              node.descLayout,
              evState.descReveal,
              textSecondary,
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
  });

  ctx.restore();
};

export function getHistoryFilmEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getHistoryEventTimes(ctx, content, timeline, custom, size, HIST_FILM_CONFIG);
}
