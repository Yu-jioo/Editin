import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StatsDigitMode,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import {
  clamp,
  easeInOutCubic,
  formatHistoryDigits,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
} from '../utils/math';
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
  sampleHistorySpineAtU,
  withHistoryCameraLayer,
} from './historyCore';

export const HIST_YEARS_CONFIG: HistoryStyleThemeConfig = {
  id: 'hist_years',
  defaultAccent: '#6366F1',
  defaultKeywordColor: '#F59E0B',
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
    accent: '#818CF8',
    keyword: '#FBBF24',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const HIST_YEARS_METADATA: StyleMetadata = {
  id: 'hist_years',
  mode: 'history',
  nameAr: 'عدّاد السنين',
  nameEn: 'Year Odometer',
  descriptionAr: 'عدّاد سنين ضخم يتدحرج رقمياً في الخلفية مع تحول لون الحقبة وشريط تقدم سفلي',
  defaultAccent: HIST_YEARS_CONFIG.defaultAccent,
  defaultKeywordColor: HIST_YEARS_CONFIG.defaultKeywordColor,
  defaultQuoteFont: HIST_YEARS_CONFIG.defaultFont,
  defaultAuthorFont: 'IBM Plex Sans Arabic',
  defaultEnglishQuoteFont: HIST_YEARS_CONFIG.defaultEnglishFont,
  defaultEnglishAuthorFont: 'Outfit',
  supportedBackgrounds: HIST_YEARS_CONFIG.supportedBackgrounds,
  recommendedBackground: HIST_YEARS_CONFIG.recommendedBackground,
  lightPalette: HIST_YEARS_CONFIG.lightPalette,
  allowedFonts: HISTORY_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: HISTORY_COMMON_ALLOWED_ENGLISH_FONTS,
};

/**
 * Draws a vertical odometer digit reel (DIGITS ONLY) rolling smoothly between
 * two integer year values `val0` and `val1` at eased fraction `u`.
 */
function drawHeroYearOdometerDigits(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  cx: number,
  cy: number,
  fontSize: number,
  fontFamily: string,
  val0: number,
  val1: number,
  u: number,
  digitsMode: StatsDigitMode,
  color: string
): void {
  const curFloat = lerp(val0, val1, u);
  const isNeg = Math.round(curFloat) < 0;
  const absFloat = Math.abs(curFloat);
  const floorInt = Math.floor(absFloat);
  const maxAbs = Math.max(Math.abs(Math.round(val0)), Math.abs(Math.round(val1)), 1);
  const digitCount = Math.max(1, String(maxAbs).length);
  const padded = String(floorInt).padStart(digitCount, '0');
  const nextInt = floorInt + 1;
  const nextPadded = String(nextInt).padStart(digitCount, '0');
  const frac = absFloat - floorInt;

  const digitW = fontSize * 0.62;
  const lineH = fontSize * 1.08;
  const totalCols = padded.length + (isNeg ? 1 : 0);
  const totalW = totalCols * digitW;
  const startX = cx - totalW * 0.5;

  ctx.save();
  ctx.font = `900 ${fontSize}px "${fontFamily}", "Cairo", monospace`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Clip vertical reel window cleanly to 1 line height
  ctx.beginPath();
  ctx.rect(startX - digitW * 0.4, cy - lineH * 0.56, totalW + digitW * 0.8, lineH * 1.12);
  ctx.clip();

  let colIdx = 0;
  if (isNeg) {
    ctx.fillText('-', startX + digitW * 0.5, cy);
    colIdx++;
  }

  for (let d = 0; d < padded.length; d++) {
    const chCur = padded[d];
    const chNext = nextPadded[d] ?? chCur;
    const colX = startX + (colIdx + 0.5) * digitW;
    // Mechanical carry: higher place rolls only when changing across 9->0 (or when next digit differs)
    const rolls = chCur !== chNext;
    const rollOffset = rolls ? easeInOutCubic(frac) * lineH : 0;

    const dispCur = formatHistoryDigits(chCur, digitsMode);
    ctx.fillText(dispCur, colX, cy - rollOffset);
    if (rolls && rollOffset > 0.5) {
      const dispNext = formatHistoryDigits(chNext, digitsMode);
      ctx.fillText(dispNext, colX, cy + lineH - rollOffset);
    }
    colIdx++;
  }

  ctx.restore();
}

export const renderHistoryYears: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const { bgMode } = resolveEffectiveHistoryBackground(
    custom,
    HIST_YEARS_CONFIG.supportedBackgrounds
  );
  const { accent, keyword, textPrimary, textSecondary } = resolveHistoryColors(
    custom,
    HIST_YEARS_CONFIG,
    bgMode
  );
  const W = size.baseWidth;
  const H = size.baseHeight;

  const plan = computeHistoryLayoutPlan(ctx, content, custom, size, HIST_YEARS_CONFIG);
  const state = evaluateHistorySceneAtTime(t, plan, custom);

  // Determine current active year & era tint
  const activeIdx = clamp(
    state.activeEventIndex >= 0 ? state.activeEventIndex : 0,
    0,
    Math.max(0, plan.nodes.length - 1)
  );
  const activeNode = plan.nodes[activeIdx];
  const prevIdx = Math.max(0, activeIdx - 1);
  const prevNode = plan.nodes[prevIdx];
  const activeSched = state.schedule.events[activeIdx];

  // Find active era tint if current node falls inside any era
  let eraTint = accent;
  if (activeNode && plan.eraBands.length > 0) {
    const matchingBand = plan.eraBands.find(
      (b) => activeNode.u >= b.u0 - 0.02 && activeNode.u <= b.u1 + 0.02
    );
    if (matchingBand) {
      eraTint = matchingBand.color;
    }
  }

  // 1. Stationary Backdrop
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    const harmonizeBg = custom.harmonizeBackground === true;
    const topCol = harmonizeBackdropHex('#0B1020', eraTint, 0.3, harmonizeBg);
    const botCol = harmonizeBackdropHex('#05070F', eraTint, 0.2, harmonizeBg);
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.44, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
    bgGrad.addColorStop(0, topCol);
    bgGrad.addColorStop(1, botCol);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);
    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, W, H, eraTint, {
        intensity: 0.7,
        centerA: [0.5, 0.44],
        centerB: [0.8, 0.75],
      });
    }
  }

  if (state.sceneAlpha <= 0.004) return;

  // Compute odometer interpolation between prevNode and activeNode during cameraGlideStart -> cameraArrival
  const rollU =
    activeSched && activeIdx > 0
      ? easeInOutCubic(
          progress(t, activeSched.cameraGlideStart, activeSched.cameraArrival)
        )
      : 1;

  const k0 = prevNode?.event.sortKey;
  const k1 = activeNode?.event.sortKey;
  const hasNumericKeys =
    typeof k0 === 'number' &&
    Number.isFinite(k0) &&
    typeof k1 === 'number' &&
    Number.isFinite(k1);

  // Stationary backdrop Giant Hero Year Odometer behind timeline (style & black modes; green mode displays crisp opaque top counter capsule instead of translucent backdrop text)
  ctx.save();
  ctx.globalAlpha = state.sceneAlpha;

  if (bgMode !== 'green' && activeNode) {
    const heroFontSize = clamp(Math.round(Math.min(W, H) * 0.34), 120, 360);
    const heroCy = H * 0.5;
    if (hasNumericKeys) {
      drawHeroYearOdometerDigits(
        ctx,
        W * 0.5,
        heroCy,
        heroFontSize,
        plan.fontFamily,
        k0 as number,
        k1 as number,
        rollU,
        plan.digits,
        hexToRgba(eraTint, bgMode === 'black' ? 0.22 : 0.18)
      );
    } else {
      // Crossfade dateText when numeric sort keys are missing
      ctx.save();
      ctx.font = `900 ${Math.round(heroFontSize * 0.55)}px "${plan.fontFamily}", "Cairo", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.direction = 'rtl';
      if (prevNode && prevIdx !== activeIdx && rollU < 0.99) {
        ctx.fillStyle = hexToRgba(eraTint, 0.18 * (1 - rollU));
        ctx.fillText(prevNode.formattedDate, W * 0.5, heroCy - rollU * 26, W * 0.85);
      }
      ctx.fillStyle = hexToRgba(eraTint, 0.18 * rollU);
      ctx.fillText(activeNode.formattedDate, W * 0.5, heroCy + (1 - rollU) * 26, W * 0.85);
      ctx.restore();
    }
  }

  withHistoryCameraLayer(ctx, state, plan, bgMode, size.scale, (lctx) => {
    drawHistoryEraBands(lctx, plan, bgMode, textPrimary, 0.9);

    if (plan.titleBannerLayout && plan.titleBannerBox && state.titleReveal > 0.01) {
      drawHistoryLayoutWithWipe(
        lctx,
        plan.titleBannerLayout,
        state.titleReveal,
        textPrimary,
        keyword
      );
    }

    // Track spine
    lctx.save();
    lctx.strokeStyle =
      bgMode === 'green' ? '#1E293B' : 'rgba(148, 163, 184, 0.25)';
    lctx.lineWidth = 3;
    drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, 1);
    lctx.stroke();

    if (state.lineProgress > 0.005) {
      lctx.lineCap = 'round';
      lctx.strokeStyle = eraTint;
      lctx.lineWidth = 5;
      drawHistoryTrimmedSpine(lctx, plan.spineSamples, 0, state.lineProgress);
      lctx.stroke();
    }
    lctx.restore();

    // Events
    const mediaMap = content.historyMedia || {};
    for (let i = 0; i < plan.nodes.length; i++) {
      const node = plan.nodes[i];
      const evState = state.events[i];
      if (!evState.visible || evState.nodePop <= 0.01) continue;

      lctx.save();
      lctx.globalAlpha *= evState.focusBrightness;

      const stemP = clamp(progress(evState.nodePop, 0.15, 0.9), 0, 1);
      if (stemP > 0.01) {
        const sx = lerp(node.nodeX, node.anchorX, stemP);
        const sy = lerp(node.nodeY, node.anchorY, stemP);
        lctx.strokeStyle = node.event.importance === 'major' ? keyword : eraTint;
        lctx.lineWidth = 2.2;
        lctx.beginPath();
        lctx.moveTo(node.nodeX, node.nodeY);
        lctx.lineTo(sx, sy);
        lctx.stroke();
      }

      const r = node.nodeRadius * clamp(evState.nodePop, 0, 1.2);
      lctx.fillStyle = '#0F172A';
      lctx.strokeStyle = node.event.importance === 'major' ? keyword : eraTint;
      lctx.lineWidth = 3.2;
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r, 0, Math.PI * 2);
      lctx.fill();
      lctx.stroke();

      lctx.fillStyle = '#FFFFFF';
      lctx.beginPath();
      lctx.arc(node.nodeX, node.nodeY, r * 0.36, 0, Math.PI * 2);
      lctx.fill();

      // Floating Milestone Card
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
          lctx.fillStyle = '#020617';
          lctx.beginPath();
          lctx.roundRect(card.x + 5, card.y + 5, card.w, card.h, 14);
          lctx.fill();
          lctx.fillStyle = '#0F172A';
        } else {
          const harmonizeBg = custom.harmonizeBackground === true;
          const yearsCard = deriveHarmonizedCardPalette(eraTint, {
            enabled: harmonizeBg,
            baseDarkHex: '#0F172A',
            alpha: evState.isCurrentFocus ? 0.91 : 0.8,
          });
          const cg = lctx.createLinearGradient(card.x, card.y, card.x + card.w, card.y + card.h);
          cg.addColorStop(0, yearsCard.fillStart);
          cg.addColorStop(0.55, yearsCard.fillMid);
          cg.addColorStop(1, yearsCard.fillEnd);
          lctx.fillStyle = cg;
        }
        lctx.beginPath();
        lctx.roundRect(card.x, card.y, card.w, card.h, 14);
        lctx.fill();

        const harmonizeBorder = bgMode !== 'green' && custom.harmonizeBackground === true;
        lctx.strokeStyle =
          node.event.importance === 'major'
            ? keyword
            : evState.isCurrentFocus
            ? eraTint
            : harmonizeBorder
              ? hexToRgba(eraTint, 0.42)
              : 'rgba(148, 163, 184, 0.36)';
        lctx.lineWidth = evState.isCurrentFocus ? 2.4 : 1.5;
        lctx.stroke();

        // Top accent bar on major events
        if (node.event.importance === 'major') {
          lctx.fillStyle = keyword;
          lctx.beginPath();
          lctx.roundRect(card.x + 16, card.y + 3, card.w - 32, 3, 2);
          lctx.fill();
        }

        drawHistoryLayoutWithWipe(
          lctx,
          node.dateLayout,
          evState.dateReveal,
          node.event.importance === 'major' ? keyword : eraTint,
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
              eraTint,
              { alpha: evState.descReveal }
            );
          }
          if (node.imageBox) {
            drawHistoryEventMedia(
              lctx,
              mediaMap[node.event.id],
              node.imageBox,
              node.imageShape,
              eraTint,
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

  // Mini progress timeline bar + opaque odometer badge at bottom edge of region (fixed HUD)
  const barW = Math.min(plan.region.w * 0.62, 540);
  const barX = plan.region.x + (plan.region.w - barW) * 0.5;
  const barY = Math.min(H - 22, plan.region.y + plan.region.h - 10);

  ctx.save();
  // Opaque pill odometer indicator in Green mode (so giant digits never bleed #00FF00)
  if (bgMode === 'green' && activeNode) {
    const pillW = 148;
    const pillH = 38;
    const pillX = barX + (barW - pillW) * 0.5;
    const pillY = Math.max(12, barY - pillH - 12);
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 10);
    ctx.fill();
    ctx.strokeStyle = eraTint;
    ctx.lineWidth = 2;
    ctx.stroke();

    if (hasNumericKeys) {
      drawHeroYearOdometerDigits(
        ctx,
        pillX + pillW * 0.5,
        pillY + pillH * 0.5,
        24,
        plan.fontFamily,
        k0 as number,
        k1 as number,
        rollU,
        plan.digits,
        '#FFFFFF'
      );
    } else {
      ctx.font = `800 20px "${plan.fontFamily}", "Cairo", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(activeNode.formattedDate, pillX + pillW * 0.5, pillY + pillH * 0.5, pillW - 16);
    }
  }

  // Mini progress track (right-to-left progress!)
  ctx.fillStyle = bgMode === 'green' ? '#0F172A' : 'rgba(148, 163, 184, 0.25)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, 5, 3);
  ctx.fill();

  const progW = barW * clamp(state.lineProgress, 0, 1);
  if (progW > 2) {
    ctx.fillStyle = eraTint;
    ctx.beginPath();
    ctx.roundRect(barX + barW - progW, barY, progW, 5, 3);
    ctx.fill();
  }

  for (let i = 0; i < plan.nodes.length; i++) {
    const n = plan.nodes[i];
    const dotX = lerp(barX + barW, barX, n.u);
    const dotY = barY + 2.5;
    const reached = state.lineProgress >= n.u - 0.01;
    ctx.beginPath();
    ctx.arc(dotX, dotY, i === activeIdx ? 5.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = reached ? eraTint : '#475569';
    ctx.fill();
  }
  ctx.restore();

  ctx.restore();
};

export function getHistoryYearsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getHistoryEventTimes(ctx, content, timeline, custom, size, HIST_YEARS_CONFIG);
}
