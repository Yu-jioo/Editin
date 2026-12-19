import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedLtBlurredLineSprites } from '../utils/assetCache';
import { clamp, easeOutCubic, hexToRgba } from '../utils/math';
import { applyStudioCanvasTextProps, ArabicQuoteLayout, PositionedLine } from '../utils/textLayout';
import {
  drawLowerThirdAvatar,
  drawLowerThirdBackdrop,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_MINIMAL_CONFIG: StyleMetadata = {
  id: 'lt_minimal',
  mode: 'lowerthird',
  nameAr: 'سينمائي هادئ',
  nameEn: 'Quiet Cinematic',
  descriptionAr: 'خط تحريري متدرج بنقاط ارتكاز مضيئة وتلاشي ناعم من الضبابية إلى الوضوح',
  defaultAccent: '#E2E8F0',
  defaultKeywordColor: '#FDE68A',
  defaultQuoteFont: 'Amiri',
  defaultAuthorFont: 'Tajawal',
  defaultEnglishQuoteFont: 'Cormorant Garamond',
  defaultEnglishAuthorFont: 'Manrope',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#F1F5F9',
    keyword: '#FDE68A',
    surfaceBg: '#0F172A',
    border: '#E2E8F0',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 24,
  mainMax: 48,
  secMin: 16,
  secMax: 25,
  openingMainMax: 72,
  defaultFontWeight: 700,
};

/**
 * Draws a single text line using ~6 cached discrete blur-level offscreen sprites (never per-frame `ctx.filter`).
 * Crossfades smoothly between sharp level 0 and blurred levels [1..5] as `p` moves in [0..1].
 */
function drawCachedBlurRevealLine(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  line: PositionedLine,
  layout: ArabicQuoteLayout,
  textColor: string,
  keywordColor: string,
  p: number
) {
  const cleanP = clamp(p, 0, 1);
  if (cleanP <= 0.01) return;

  const entry = getCachedLtBlurredLineSprites({
    text: line.text,
    words: line.words.map((w) => ({
      text: w.text,
      isKeyword: w.isKeyword,
      x: w.x,
      width: w.width,
      fontSize: w.fontSize,
    })),
    lineRightX: line.rightX,
    lineLeftX: line.leftX,
    lineWidth: line.width,
    fontFamily: layout.fontFamily,
    fontWeight: layout.fontWeight,
    fontSize: layout.fontSize,
    textColor,
    keywordColor,
    direction: layout.direction,
  });

  const destX = line.leftX - entry.padX;
  const destY = line.y - entry.baselineOffsetY;

  const levelsCount = entry.canvases.length; // 6 levels: 0 sharp .. 5 softest
  const exactIndex = (1 - easeOutCubic(cleanP)) * (levelsCount - 1);
  const lowIdx = Math.floor(exactIndex);
  const highIdx = Math.min(levelsCount - 1, lowIdx + 1);
  const frac = exactIndex - lowIdx;

  const alphaMaster = clamp(cleanP * 1.4, 0, 1);

  ctx.save();
  if (lowIdx === highIdx || frac < 0.04) {
    ctx.globalAlpha *= alphaMaster;
    ctx.drawImage(entry.canvases[lowIdx], destX, destY);
  } else {
    ctx.globalAlpha *= alphaMaster * (1 - frac);
    ctx.drawImage(entry.canvases[lowIdx], destX, destY);
    ctx.globalAlpha = (ctx.globalAlpha / Math.max(0.001, 1 - frac)) * frac;
    ctx.drawImage(entry.canvases[highIdx], destX, destY);
  }
  ctx.restore();
}

export const renderLtMinimal: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_MINIMAL_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'circle',
  });
  const { W, H, bgMode, isGreen, ltType, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'minimal', custom.harmonizeBackground === true);

  if (prog.shape <= 0.01 && prog.overall <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const lineP = easeOutCubic(clamp(prog.shape, 0, 1));
  const isCenteredOpening = ltType === 'opening' || anchorSide === 'center';

  // Soft localized studio scrim in 'style' mode only (never a boxy card, skipped in green/black)
  if (bgMode === 'style') {
    const cx = barX + barW * 0.5;
    const cy = barY + barH * 0.5;
    const rad = Math.max(barW * 0.65, barH * 1.4);
    ctx.save();
    ctx.globalAlpha = clamp(prog.overall, 0, 1) * 0.55;
    const scrim = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
    scrim.addColorStop(0, 'rgba(4, 7, 14, 0.72)');
    scrim.addColorStop(0.55, 'rgba(4, 7, 14, 0.25)');
    scrim.addColorStop(1, 'rgba(4, 7, 14, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    ctx.restore();
  }

  // Precision gradient hairline rules with luminous anchor end-dots
  if (isCenteredOpening) {
    const spanW = barW * lineP;
    const startX = barX + (barW - spanW) * 0.5;
    const ruleGrad = ctx.createLinearGradient(startX, 0, startX + spanW, 0);
    if (isGreen) {
      ctx.strokeStyle = colors.accent;
    } else {
      ruleGrad.addColorStop(0, hexToRgba(colors.accent, 0.08));
      ruleGrad.addColorStop(0.5, hexToRgba(colors.accent, 0.88));
      ruleGrad.addColorStop(1, hexToRgba(colors.accent, 0.08));
      ctx.strokeStyle = ruleGrad;
    }
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(startX, barY + 4);
    ctx.lineTo(startX + spanW, barY + 4);
    ctx.moveTo(startX, barY + barH - 4);
    ctx.lineTo(startX + spanW, barY + barH - 4);
    ctx.stroke();

    if (lineP > 0.25) {
      ctx.fillStyle = colors.accent;
      for (const py of [barY + 4, barY + barH - 4]) {
        ctx.beginPath();
        ctx.arc(startX + spanW * 0.5, py, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const lineY =
      geo.secLayout && geo.mainLayout.lines.length > 0
        ? geo.mainLayout.lines[geo.mainLayout.lines.length - 1].bottomY +
          Math.max(3, Math.round(geo.mainLayout.fontSize * 0.09))
        : barY + barH - 8;
    const fullW = Math.max(120, geo.textColW);
    const drawW = fullW * lineP;
    const lx = anchorSide === 'left' ? geo.textColX : geo.textColX + geo.textColW - drawW;

    const ruleGrad = ctx.createLinearGradient(lx, lineY, lx + drawW, lineY);
    if (isGreen) {
      ctx.strokeStyle = colors.accent;
    } else if (anchorSide === 'left') {
      ruleGrad.addColorStop(0, colors.accent);
      ruleGrad.addColorStop(0.7, hexToRgba(colors.accent, 0.55));
      ruleGrad.addColorStop(1, hexToRgba(colors.accent, 0.04));
      ctx.strokeStyle = ruleGrad;
    } else {
      ruleGrad.addColorStop(0, hexToRgba(colors.accent, 0.04));
      ruleGrad.addColorStop(0.3, hexToRgba(colors.accent, 0.55));
      ruleGrad.addColorStop(1, colors.accent);
      ctx.strokeStyle = ruleGrad;
    }
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, lineY);
    ctx.lineTo(lx + drawW, lineY);
    ctx.stroke();

    // Precision secondary hairline echo & luminous anchor bead
    if (!isGreen && lineP > 0.3) {
      ctx.strokeStyle = hexToRgba(colors.accent, 0.22);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, lineY + 3.5);
      ctx.lineTo(lx + drawW * 0.72, lineY + 3.5);
      ctx.stroke();
    }
    if (lineP > 0.15) {
      const dotX = anchorSide === 'left' ? lx : lx + drawW;
      ctx.fillStyle = colors.accent;
      ctx.beginPath();
      ctx.arc(dotX, lineY, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Optional Avatar or editorial ringed Chapter numeral
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const cx = slotX + slotSize * 0.5;
    const cy = slotY + slotSize * 0.5;
    ctx.save();
    ctx.globalAlpha = clamp(prog.avatar, 0, 1);

    if (!isGreen) {
      ctx.strokeStyle = hexToRgba(colors.accent, 0.32);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, slotSize * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }

    const numSize = clamp(Math.round(slotSize * 0.62), 24, 70);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 700, numSize, 'rtl');
    ctx.fillStyle = colors.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, cx, cy + 2);

    const divX = anchorSide === 'left' ? slotX + slotSize + 8 : slotX - 8;
    ctx.strokeStyle = isGreen ? colors.accent : hexToRgba(colors.accent, 0.48);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(divX, slotY + 8);
    ctx.lineTo(divX, slotY + slotSize - 8);
    ctx.stroke();
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: isGreen ? colors.accent : 'rgba(255,255,255,0.62)',
      borderWidth: 2,
      haloRing: !isGreen,
    });
  }

  // Airy editorial tag label with small accent dot
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    ctx.save();
    ctx.globalAlpha = clamp(prog.tag, 0, 1);
    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 600, tc.fontSize, scene.direction);
    ctx.fillStyle = colors.accent;
    ctx.textAlign = anchorSide === 'center' ? 'center' : anchorSide === 'left' ? 'left' : 'right';
    ctx.textBaseline = 'middle';
    const textX =
      anchorSide === 'center' ? tc.x + tc.w * 0.5 : anchorSide === 'left' ? tc.x : tc.x + tc.w;
    ctx.fillText(tc.text, textX, tc.y + tc.h * 0.52);

    if (anchorSide !== 'center') {
      const dotX = anchorSide === 'left' ? tc.x - 10 : tc.x + tc.w + 10;
      ctx.fillStyle = colors.accent;
      ctx.beginPath();
      ctx.arc(dotX, tc.y + tc.h * 0.52, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Main & secondary lines revealed with cached 6-level discrete blur-to-sharp sprites
  geo.mainLayout.lines.forEach((line, i) => {
    drawCachedBlurRevealLine(
      ctx,
      line,
      geo.mainLayout,
      colors.textPrimary,
      colors.keyword,
      prog.mainLines[i] ?? 0
    );
  });

  if (geo.secLayout) {
    geo.secLayout.lines.forEach((line, i) => {
      drawCachedBlurRevealLine(
        ctx,
        line,
        geo.secLayout!,
        colors.textSecondary,
        colors.keyword,
        prog.secLines[i] ?? 0
      );
    });
  }

  ctx.restore();
};

export function getLtMinimalEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_MINIMAL_CONFIG);
}
