import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { clamp, easeOutCubic, hexToRgba, mixHexColor } from '../utils/math';
import { applyStudioCanvasTextProps } from '../utils/textLayout';
import {
  drawLineMaskSlideUp,
  drawLowerThirdAvatar,
  drawLowerThirdBackdrop,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_BLOCKS_CONFIG: StyleMetadata = {
  id: 'lt_blocks',
  mode: 'lowerthird',
  nameAr: 'كتل لونية',
  nameEn: 'Color Blocks',
  descriptionAr: 'كتلتان لونيتان متداخلتان بقطع مائل جريء مع ظهور السطور من أقنعة علوية',
  defaultAccent: '#F97316',
  defaultKeywordColor: '#FDE047',
  defaultQuoteFont: 'Lalezar',
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: 'Bebas Neue',
  defaultEnglishAuthorFont: 'Plus Jakarta Sans',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#FB923C',
    keyword: '#FDE047',
    surfaceBg: '#171C2D',
    border: '#FB923C',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 24,
  mainMax: 48,
  secMin: 16,
  secMax: 25,
  openingMainMax: 68,
  defaultFontWeight: 800,
};

function drawSlantedQuad(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  slantLeft: number,
  slantRight: number
) {
  ctx.beginPath();
  ctx.moveTo(x + Math.max(0, slantLeft), y);
  ctx.lineTo(x + w + Math.max(0, slantRight), y);
  ctx.lineTo(x + w + Math.min(0, slantRight), y + h);
  ctx.lineTo(x + Math.min(0, slantLeft), y + h);
  ctx.closePath();
}

export const renderLtBlocks: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_BLOCKS_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'rounded',
    barPaddingScale: 1.08,
  });
  const { W, H, bgMode, isGreen, isBlack, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'dark');

  if (prog.shape <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const slant = anchorSide === 'left' ? 18 : -18;
  const pBack = easeOutCubic(clamp(prog.shape * 1.25, 0, 1));
  const pFront = easeOutCubic(clamp((prog.shape - 0.14) / 0.86, 0, 1));

  // Offset Layer 1: Accent Color Block
  const offsetDist = anchorSide === 'left' ? -10 : 10;
  const backW = Math.max(12, barW * pBack);
  const backX =
    anchorSide === 'center'
      ? barX + (barW - backW) * 0.5
      : anchorSide === 'left'
        ? barX
        : barX + barW - backW;

  ctx.save();
  drawSlantedQuad(ctx, backX + offsetDist * 0.5, barY + 7, backW, barH, slant, slant);
  ctx.fillStyle = colors.accent;
  ctx.fill();
  ctx.restore();

  // Offset Layer 2: Foreground Dark/Surface Block with crisp diagonal overlap
  if (pFront > 0.02) {
    const frontW = Math.max(12, barW * pFront);
    const frontX =
      anchorSide === 'center'
        ? barX + (barW - frontW) * 0.5
        : anchorSide === 'left'
          ? barX
          : barX + barW - frontW;

    ctx.save();
    drawSlantedQuad(ctx, frontX - offsetDist * 0.35, barY, frontW, barH, slant, slant);
    ctx.fillStyle = isBlack
      ? colors.panelBg
      : isGreen
        ? mixHexColor(colors.panelBg, '#0D1322', 0.2)
        : '#111827';
    ctx.fill();

    if (isBlack || isGreen) {
      ctx.strokeStyle = isBlack ? colors.border : hexToRgba(colors.accent, 0.85);
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Diagonal decorative stripe cut on anchor edge
    ctx.save();
    ctx.clip();
    const stripeW = Math.max(16, Math.round(barH * 0.18));
    const stripeX =
      anchorSide === 'left'
        ? frontX
        : anchorSide === 'center'
          ? frontX
          : frontX + frontW - stripeW;
    ctx.fillStyle = colors.accent;
    drawSlantedQuad(ctx, stripeX, barY, stripeW, barH, slant, slant);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  }

  // Chapter type: Giant bold numeral cut by the diagonal accent slash
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));

    drawSlantedQuad(ctx, slotX, slotY, slotSize, slotSize, slant * 0.75, slant * 0.75);
    ctx.fillStyle = colors.accent;
    ctx.fill();

    ctx.save();
    ctx.clip();
    // Diagonal split accent tint inside chapter block
    ctx.fillStyle = mixHexColor(colors.accent, '#FFFFFF', 0.22);
    ctx.beginPath();
    ctx.moveTo(slotX, slotY);
    ctx.lineTo(slotX + slotSize * 0.65, slotY);
    ctx.lineTo(slotX + slotSize * 0.25, slotY + slotSize);
    ctx.lineTo(slotX, slotY + slotSize);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const numSize = clamp(Math.round(slotSize * 0.62), 24, 72);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 800, numSize, 'rtl');
    ctx.fillStyle = '#090D16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, slotX + slotSize * 0.5, slotY + slotSize * 0.54);
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: colors.accent,
      borderWidth: 3,
    });
  }

  // Tag chip
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const s = clamp(prog.tag, 0, 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(tc.x - 8, tc.y - 4, tc.w + 16, tc.h + 8);
    ctx.clip();
    const yShift = (1 - s) * tc.h;
    drawSlantedQuad(ctx, tc.x, tc.y + yShift, tc.w, tc.h, slant * 0.45, slant * 0.45);
    ctx.fillStyle = colors.accent;
    ctx.fill();

    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 800, tc.fontSize, scene.direction);
    ctx.fillStyle = '#090D16';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tc.text, tc.x + tc.w * 0.5, tc.y + yShift + tc.h * 0.52);
    ctx.restore();
  }

  // Text lines slide cleanly up from line masks
  geo.mainLayout.lines.forEach((line, i) => {
    drawLineMaskSlideUp(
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
      drawLineMaskSlideUp(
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

export function getLtBlocksEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_BLOCKS_CONFIG);
}
