import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedLtInkBrushCanvas } from '../utils/assetCache';
import { clamp, easeOutCubic } from '../utils/math';
import { applyStudioCanvasTextProps } from '../utils/textLayout';
import {
  drawLineWipeReveal,
  drawLowerThirdAvatar,
  drawLowerThirdBackdrop,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_INK_CONFIG: StyleMetadata = {
  id: 'lt_ink',
  mode: 'lowerthird',
  nameAr: 'فرشاة حبر',
  nameEn: 'Ink Brush',
  descriptionAr: 'مسحة فرشاة حبر دافئة بحواف عضوية وقطرات حبر مع نص داكن وختم قرمزي',
  defaultAccent: '#C83E2B',
  defaultKeywordColor: '#9A2B1D',
  defaultQuoteFont: 'Aref Ruqaa Ink',
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: 'Playfair Display',
  defaultEnglishAuthorFont: 'Lora',
  supportedBackgrounds: ['style', 'green'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#1A1412',
    textSecondary: '#4A3B34',
    accent: '#C83E2B',
    keyword: '#9A2B1D',
    surfaceBg: '#FAF3E4',
    border: '#C83E2B',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 24,
  mainMax: 46,
  secMin: 16,
  secMax: 25,
  openingMainMax: 66,
  defaultFontWeight: 700,
};

export const renderLtInk: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_INK_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'rounded',
    barPaddingScale: 1.12,
  });
  const { W, H, bgMode, isGreen, anchorSide, geo, prog, colors, seed } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'ink', custom.harmonizeBackground === true);

  if (prog.shape <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const bleedPadX = Math.round(barW * 0.04) + 12;
  const bleedPadY = Math.round(barH * 0.1) + 8;
  const spriteW = barW + bleedPadX * 2;
  const spriteH = barH + bleedPadY * 2;
  const paperColor = '#F4ECDC';
  const inkDark = '#1C1714';
  const inkSub = '#463C34';

  const brushCanvas = getCachedLtInkBrushCanvas({
    width: spriteW,
    height: spriteH,
    paperColor,
    accentColor: colors.accent,
    inkHighlight: inkDark,
    seed,
    mirror: scene.mirror,
    isGreen,
  });

  // Reveal brush stroke with organic directional wipe mask from anchor side
  const brushP = easeOutCubic(clamp(prog.shape, 0, 1));
  const revealW = spriteW * brushP;
  const clipX =
    anchorSide === 'center'
      ? barX - bleedPadX + (spriteW - revealW) * 0.5
      : anchorSide === 'left'
        ? barX - bleedPadX
        : barX - bleedPadX + spriteW - revealW;

  ctx.save();
  ctx.beginPath();
  ctx.rect(clipX, barY - bleedPadY, revealW, spriteH);
  ctx.clip();
  ctx.drawImage(brushCanvas, barX - bleedPadX, barY - bleedPadY);
  ctx.restore();

  // Optional Avatar OR Imperial Double-Framed Vermilion Seal for Chapter Numeral
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));

    if (!isGreen) {
      ctx.fillStyle = 'rgba(200, 62, 43, 0.07)';
      ctx.beginPath();
      ctx.roundRect(slotX + 2, slotY + 2, slotSize - 4, slotSize - 4, 12);
      ctx.fill();
    }

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(slotX + 2, slotY + 2, slotSize - 4, slotSize - 4, 12);
    ctx.stroke();

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(slotX + 6, slotY + 6, slotSize - 12, slotSize - 12, 8);
    ctx.stroke();

    const numSize = clamp(Math.round(slotSize * 0.54), 24, 64);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 700, numSize, 'rtl');
    ctx.fillStyle = colors.accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, slotX + slotSize * 0.5, slotY + slotSize * 0.54);
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: colors.accent,
      borderWidth: 2.5,
      haloRing: false,
    });
  }

  // Vermilion double-rimmed wax seal tag
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const s = clamp(prog.tag, 0, 1);
    ctx.save();
    ctx.translate(tc.x + tc.w * 0.5, tc.y + tc.h * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(tc.x + tc.w * 0.5), -(tc.y + tc.h * 0.5));

    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.roundRect(tc.x, tc.y, tc.w, tc.h, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 248, 240, 0.52)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(tc.x + 2.5, tc.y + 2.5, Math.max(2, tc.w - 5), Math.max(2, tc.h - 5), 3);
    ctx.stroke();

    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 700, tc.fontSize, scene.direction);
    ctx.fillStyle = '#FDF8F0';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tc.text, tc.x + tc.w * 0.5, tc.y + tc.h * 0.52);
    ctx.restore();
  }

  // Dark calligraphic ink text revealed cleanly over paper stroke
  geo.mainLayout.lines.forEach((line, i) => {
    drawLineWipeReveal(
      ctx,
      line,
      geo.mainLayout,
      inkDark,
      colors.keyword,
      prog.mainLines[i] ?? 0,
      anchorSide
    );
  });

  if (geo.secLayout) {
    geo.secLayout.lines.forEach((line, i) => {
      drawLineWipeReveal(
        ctx,
        line,
        geo.secLayout!,
        inkSub,
        colors.keyword,
        prog.secLines[i] ?? 0,
        anchorSide
      );
    });
  }

  ctx.restore();
};

export function getLtInkEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_INK_CONFIG);
}
