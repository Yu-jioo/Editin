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
  descriptionAr: 'خط رفيع ممتد وتلاشي أنيق من الضبابية إلى الوضوح بدون لوحة خلفية',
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
  // Map p [0 -> 1] smoothly down to index [5 -> 0]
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
    ctx.globalAlpha = ctx.globalAlpha / Math.max(0.001, 1 - frac) * frac;
    ctx.drawImage(entry.canvases[highIdx], destX, destY);
  }
  ctx.restore();
}

export const renderLtMinimal: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_MINIMAL_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'circle',
  });
  const { W, H, bgMode, isGreen, ltType, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'minimal');

  if (prog.shape <= 0.01 && prog.overall <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const lineP = easeOutCubic(clamp(prog.shape, 0, 1));
  const isCenteredOpening = ltType === 'opening' || anchorSide === 'center';

  // NO panel! Pure typography + delicate hairline rules
  // Line sits cleanly between main text & secondary text (or beneath main text / framing letterbox on opening)
  if (isCenteredOpening) {
    // Letterbox aesthetic for Opening Title: thin refined upper and lower framing rules
    const spanW = barW * lineP;
    const startX = barX + (barW - spanW) * 0.5;
    ctx.strokeStyle = isGreen ? colors.accent : hexToRgba(colors.accent, 0.72);
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(startX, barY + 4);
    ctx.lineTo(startX + spanW, barY + 4);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(startX, barY + barH - 4);
    ctx.lineTo(startX + spanW, barY + barH - 4);
    ctx.stroke();
  } else {
    // Single thin line drawing smoothly from anchor edge across the bar
    const lineY =
      geo.secLayout && geo.mainLayout.lines.length > 0
        ? geo.mainLayout.lines[geo.mainLayout.lines.length - 1].bottomY +
          Math.max(2, Math.round(geo.mainLayout.fontSize * 0.08))
        : barY + barH - 8;
    const fullW = Math.max(120, geo.textColW);
    const drawW = fullW * lineP;
    const lx = anchorSide === 'left' ? geo.textColX : geo.textColX + geo.textColW - drawW;
    ctx.strokeStyle = isGreen ? colors.accent : hexToRgba(colors.accent, 0.85);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(lx, lineY);
    ctx.lineTo(lx + drawW, lineY);
    ctx.stroke();
  }

  // Optional Avatar or elegant Chapter numeral
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    ctx.save();
    ctx.globalAlpha = clamp(prog.avatar, 0, 1);
    const numSize = clamp(Math.round(slotSize * 0.66), 24, 72);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 700, numSize, 'rtl');
    ctx.fillStyle = colors.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, slotX + slotSize * 0.5, slotY + slotSize * 0.52);

    // Subtle vertical hair divider beside chapter numeral
    const divX = anchorSide === 'left' ? slotX + slotSize + 8 : slotX - 8;
    ctx.strokeStyle = hexToRgba(colors.accent, 0.45);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(divX, slotY + 8);
    ctx.lineTo(divX, slotY + slotSize - 8);
    ctx.stroke();
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: isGreen ? colors.accent : 'rgba(255,255,255,0.55)',
      borderWidth: 1.8,
    });
  }

  // Small elegant tag label above line (minimal outline/text style, no chunky slab)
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
