import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { clamp, easeOutCubic, hexToRgba, lerp, progress } from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import {
  deriveHarmonizedCardPalette,
  harmonizeBackdropHex,
  paintHarmonizedCanvasGlow,
} from '../utils/themeHarmony';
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
  withHistoryCameraLayer,
} from './historyCore';

export const HIST_NEON_CONFIG: HistoryStyleThemeConfig = {
  id: 'hist_neon',
  defaultAccent: '#38BDF8',
  defaultKeywordColor: '#F472B6',
  defaultFont: 'Cairo',
  defaultEnglishFont: 'Plus Jakarta Sans',
  minDateFont: 20,
  maxDateFont: 30,
  minTitleFont: 15,
  maxTitleFont: 22,
  minDescFont: 12,
  maxDescFont: 15,
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    keyword: '#F472B6',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const HIST_NEON_METADATA: StyleMetadata = {
  id: 'hist_neon',
  mode: 'history',
  nameAr: 'خط ضوئي',
  nameEn: 'Glowing Beam',
  descriptionAr: 'خط نيون متوهج بتدرج أزرق وبنفسجي مع شارات تواريخ زجاجية وموجات وصول',
  defaultAccent: HIST_NEON_CONFIG.defaultAccent,
  defaultKeywordColor: HIST_NEON_CONFIG.defaultKeywordColor,
  defaultQuoteFont: HIST_NEON_CONFIG.defaultFont,
  defaultAuthorFont: 'Readex Pro',
  defaultEnglishQuoteFont: HIST_NEON_CONFIG.defaultEnglishFont,
  defaultEnglishAuthorFont: 'Outfit',
  supportedBackgrounds: HIST_NEON_CONFIG.supportedBackgrounds,
  recommendedBackground: HIST_NEON_CONFIG.recommendedBackground,
  lightPalette: HIST_NEON_CONFIG.lightPalette,
  allowedFonts: HISTORY_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
};

export const renderHistoryNeon: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const { bgMode } = resolveEffectiveHistoryBackground(
    custom,
    HIST_NEON_CONFIG.supportedBackgrounds
  );
  const { accent, keyword, textPrimary, textSecondary } = resolveHistoryColors(
    custom,
    HIST_NEON_CONFIG,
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
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
    bgGrad.addColorStop(0, harmonizeBackdropHex('#101B36', accent, 0.34, harmonizeBg));
    bgGrad.addColorStop(0.55, harmonizeBackdropHex('#070B14', accent, 0.28, harmonizeBg));
    bgGrad.addColorStop(1, harmonizeBackdropHex('#04060C', accent, 0.22, harmonizeBg));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, W, H, accent, {
        intensity: 0.76,
        centerA: [0.5, 0.42],
        centerB: [0.8, 0.75],
      });
    }

    // Subtle seeded starfield particles (style mode only)
    const rng = mulberry32(combineSeed(custom.seed || 1042, 701));
    ctx.save();
    for (let i = 0; i < 48; i++) {
      const bx = rng() * W;
      const by = rng() * H;
      const r = 1 + rng() * 1.8;
      const phase = rng() * Math.PI * 2;
      const driftX = Math.sin(t * 0.4 + phase) * 8;
      const driftY = Math.cos(t * 0.32 + phase) * 6;
      const pulse = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 1.4 + phase));
      ctx.fillStyle = i % 3 === 0 ? hexToRgba(accent, pulse) : `rgba(226, 232, 240, ${(pulse * 0.55).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc((bx + driftX + W) % W, (by + driftY + H) % H, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const plan = computeHistoryLayoutPlan(ctx, content, custom, size, HIST_NEON_CONFIG);
  const state = evaluateHistorySceneAtTime(t, plan, custom);
  if (state.sceneAlpha <= 0.004) return;

  const gradMid = '#8B5CF6';
  const gradEnd = keyword;

  ctx.save();
  ctx.globalAlpha = state.sceneAlpha;

  withHistoryCameraLayer(ctx, state, plan, bgMode, size.scale, (lctx) => {
    // Era mist bands
    drawHistoryEraBands(lctx, plan, bgMode, textPrimary, 0.9);

    // Optional Timeline Title
    if (plan.titleBannerLayout && plan.titleBannerBox && state.titleReveal > 0.01) {
      drawHistoryLayoutWithWipe(
        lctx,
        plan.titleBannerLayout,
        state.titleReveal,
        textPrimary,
        keyword
      );
    }

    // Subtle track guide
    lctx.save();
    lctx.strokeStyle =
      bgMode === 'green'
        ? '#0F172A'
        : 'rgba(148, 163, 184, 0.2)';
    lctx.lineWidth = bgMode === 'green' ? 4 : 2.5;
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();
    lctx.restore();

    // Glowing gradient timeline beam (cyan -> violet -> pink)
    if (state.lineProgress > 0.005) {
      const spineGrad = lctx.createLinearGradient(
        plan.spineStart.x,
        plan.spineStart.y,
        plan.spineEnd.x,
        plan.spineEnd.y
      );
      spineGrad.addColorStop(0, accent);
      spineGrad.addColorStop(0.5, gradMid);
      spineGrad.addColorStop(1, gradEnd);

      lctx.save();
      lctx.lineCap = 'round';
      lctx.lineJoin = 'round';
      if (bgMode !== 'green') {
        lctx.shadowColor = accent;
        lctx.shadowBlur = 16;
      } else {
        lctx.shadowBlur = 0;
      }
      lctx.strokeStyle = spineGrad;
      lctx.lineWidth = 5;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();

      // Inner bright core highlight
      lctx.shadowBlur = 0;
      lctx.strokeStyle = '#FFFFFF';
      lctx.lineWidth = 1.6;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();
      lctx.restore();
    }

    // Events
    const mediaMap = content.historyMedia || {};
    for (let i = 0; i < plan.nodes.length; i++) {
      const node = plan.nodes[i];
      const evState = state.events[i];
      if (!evState.visible || evState.nodePop <= 0.01) continue;

      const schedEv = state.schedule.events[i];
      const tSincePop = Math.max(0, t - schedEv.popTime);
      const rippleP = clamp(tSincePop / 0.85, 0, 1);

      lctx.save();
      lctx.globalAlpha *= evState.focusBrightness;

      // Arrival ripple ring (style & black modes; hard crisp ring in green mode? Keep clean only in non-green to avoid soft fade halo on chroma green)
      if (bgMode !== 'green' && rippleP > 0 && rippleP < 1) {
        const ripR = node.nodeRadius + lerp(4, 34, easeOutCubic(rippleP));
        lctx.strokeStyle = hexToRgba(accent, (1 - rippleP) * 0.72);
        lctx.lineWidth = 2.4;
        lctx.beginPath();
        lctx.arc(node.nodeX, node.nodeY, ripR, 0, Math.PI * 2);
        lctx.stroke();
      }

      // Stem beam
      const stemP = clamp(progress(evState.nodePop, 0.15, 0.9), 0, 1);
      if (stemP > 0.01) {
        const sx = lerp(node.nodeX, node.anchorX, stemP);
        const sy = lerp(node.nodeY, node.anchorY, stemP);
        lctx.strokeStyle =
          node.event.importance === 'major'
            ? keyword
            : accent;
        lctx.lineWidth = 2.2;
        lctx.beginPath();
        lctx.moveTo(node.nodeX, node.nodeY);
        lctx.lineTo(sx, sy);
        lctx.stroke();
      }

      // Glowing milestone node
      const r = node.nodeRadius * clamp(evState.nodePop, 0, 1.25);
      lctx.save();
      if (bgMode !== 'green') {
        lctx.shadowColor = node.event.importance === 'major' ? keyword : accent;
        lctx.shadowBlur = evState.isCurrentFocus ? 18 : 10;
      } else {
        lctx.shadowBlur = 0;
      }
      lctx.fillStyle = '#070B14';
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r, 0, Math.PI * 2);
      lctx.fill();
      lctx.lineWidth = 3.2;
      lctx.strokeStyle = node.event.importance === 'major' ? keyword : accent;
      lctx.stroke();

      lctx.shadowBlur = 0;
      lctx.fillStyle = '#FFFFFF';
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r * 0.38, 0, Math.PI * 2);
      lctx.fill();
      lctx.restore();

      // Glass / solid dark event card
      if (evState.dateReveal > 0.02) {
        const card = node.cardBox;
        const cardScale = lerp(0.93, 1.0, evState.dateReveal);
        const cx = card.x + card.w * 0.5;
        const cy = card.y + card.h * 0.5;

        lctx.save();
        lctx.translate(cx, cy);
        lctx.scale(cardScale, cardScale);
        lctx.translate(-cx, -cy);

        if (bgMode === 'green') {
          // Hard offset drop shadow & opaque obsidian glass base
          lctx.fillStyle = '#04060C';
          lctx.beginPath();
          lctx.roundRect(card.x + 5, card.y + 5, card.w, card.h, 14);
          lctx.fill();
          lctx.fillStyle = '#0F172A';
        } else {
          const harmonizeBg = custom.harmonizeBackground === true;
          const neonCard = deriveHarmonizedCardPalette(accent, {
            enabled: harmonizeBg,
            baseDarkHex: '#0F172A',
            alpha: evState.isCurrentFocus ? 0.9 : 0.78,
          });
          const cg = lctx.createLinearGradient(card.x, card.y, card.x + card.w, card.y + card.h);
          cg.addColorStop(0, neonCard.fillStart);
          cg.addColorStop(0.55, neonCard.fillMid);
          cg.addColorStop(1, neonCard.fillEnd);
          lctx.fillStyle = cg;
        }
        lctx.beginPath();
        lctx.roundRect(card.x, card.y, card.w, card.h, 14);
        lctx.fill();

        const harmonizeBgBorder = bgMode !== 'green' && custom.harmonizeBackground === true;
        lctx.strokeStyle =
          node.event.importance === 'major'
            ? keyword
            : evState.isCurrentFocus
            ? accent
            : harmonizeBgBorder
              ? hexToRgba(accent, 0.4)
              : 'rgba(148, 163, 184, 0.35)';
        lctx.lineWidth = evState.isCurrentFocus ? 2.4 : 1.5;
        lctx.stroke();

        // Date Pill Chip behind dateLayout
        const chipPadX = 12;
        const chipPadY = 4;
        const dateW = Math.min(
          node.dateBox.w,
          Math.max(54, node.dateLayout.maxLineWidth + chipPadX * 2)
        );
        const chipX =
          node.dateLayout.align === 'center'
            ? node.dateBox.x + (node.dateBox.w - dateW) * 0.5
            : node.dateLayout.align === 'right'
            ? node.dateBox.x + node.dateBox.w - dateW
            : node.dateBox.x;
        const chipH = Math.ceil(node.dateLayout.totalHeight) + chipPadY * 2;
        const chipColor = node.event.importance === 'major' ? keyword : accent;

        lctx.save();
        lctx.globalAlpha *= evState.dateReveal;
        lctx.fillStyle = bgMode === 'green' ? '#1E293B' : hexToRgba(chipColor, 0.18);
        lctx.beginPath();
        lctx.roundRect(chipX, node.dateBox.y - 2, dateW, chipH, chipH * 0.5);
        lctx.fill();
        lctx.strokeStyle = chipColor;
        lctx.lineWidth = 1.4;
        lctx.stroke();
        lctx.restore();

        drawHistoryLayoutWithWipe(
          lctx,
          node.dateLayout,
          evState.dateReveal,
          chipColor,
          '#FFFFFF'
        );

        if (evState.titleWipe > 0.01) {
          drawHistoryLayoutWithWipe(
            lctx,
            node.titleLayout,
            evState.titleWipe,
            textPrimary,
            keyword
          );
        }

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

export function getHistoryNeonEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getHistoryEventTimes(ctx, content, timeline, custom, size, HIST_NEON_CONFIG);
}
