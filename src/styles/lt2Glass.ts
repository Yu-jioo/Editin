import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { clamp, easeOutCubic, hexToRgba, lerp, mixHexColor } from '../utils/math';
import { applyStudioCanvasTextProps } from '../utils/textLayout';
import {
  drawLineWipeReveal,
  drawLowerThirdAvatar,
  drawLowerThirdBackdrop,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_GLASS_CONFIG: StyleMetadata = {
  id: 'lt_glass',
  mode: 'lowerthird',
  nameAr: 'كبسولة زجاجية',
  nameEn: 'Glass Capsule',
  descriptionAr: 'كبسولة زجاجية ناعمة تتمدد من الصورة بحدود ضوئية رقيقة وشارة مدمجة',
  defaultAccent: '#60A5FA',
  defaultKeywordColor: '#A5F3FC',
  defaultQuoteFont: 'Cairo',
  defaultAuthorFont: 'Tajawal',
  defaultEnglishQuoteFont: 'Plus Jakarta Sans',
  defaultEnglishAuthorFont: 'Manrope',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#E2E8F0',
    accent: '#60A5FA',
    keyword: '#7DD3FC',
    surfaceBg: '#162033',
    border: '#93C5FD',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 22,
  mainMax: 44,
  secMin: 15,
  secMax: 24,
  openingMainMax: 62,
  defaultFontWeight: 700,
};

export const renderLtGlass: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_GLASS_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'circle',
    barPaddingScale: 1.05,
  });
  const { W, H, bgMode, isGreen, isBlack, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'glass');

  if (prog.shape <= 0.01 && prog.avatar <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const pillRadius = Math.min(barH * 0.5, 48);

  // Capsule expands outward from avatar/anchor circle (or center for opening)
  const expandP = easeOutCubic(clamp(prog.shape, 0, 1));
  const seedSlotW = geo.hasSlot ? Math.min(barW, geo.slotSize + geo.padX * 2) : Math.min(barW, barH);
  const curW = lerp(seedSlotW, barW, expandP);

  let curX = barX;
  if (anchorSide === 'right') {
    curX = barX + barW - curW;
  } else if (anchorSide === 'center') {
    curX = barX + (barW - curW) * 0.5;
  } else {
    curX = barX;
  }

  // Capsule fill: opaque high-contrast slate in green mode (zero alpha chroma bleed);
  // translucent frosted look in style & black modes.
  ctx.save();
  if (isGreen) {
    // Hard offset backing shadow for green separation
    ctx.fillStyle = '#090F1B';
    ctx.beginPath();
    ctx.roundRect(curX - 4, barY + 5, curW, barH, pillRadius);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.roundRect(curX, barY, curW, barH, pillRadius);
  ctx.clip();

  if (isGreen) {
    ctx.fillStyle = mixHexColor(colors.panelBg, '#0F172A', 0.25);
    ctx.fillRect(curX, barY, curW, barH);
  } else if (isBlack) {
    const g = ctx.createLinearGradient(curX, barY, curX + curW, barY + barH);
    g.addColorStop(0, mixHexColor(colors.panelBg, '#1E293B', 0.3));
    g.addColorStop(1, mixHexColor(colors.panelBg, '#0F172A', 0.55));
    ctx.fillStyle = g;
    ctx.fillRect(curX, barY, curW, barH);
  } else {
    const frost = ctx.createLinearGradient(curX, barY, curX + curW, barY + barH);
    frost.addColorStop(0, hexToRgba(mixHexColor(colors.accent, '#FFFFFF', 0.4), 0.22));
    frost.addColorStop(0.5, 'rgba(22, 34, 58, 0.72)');
    frost.addColorStop(1, hexToRgba(colors.panelBg, 0.84));
    ctx.fillStyle = frost;
    ctx.fillRect(curX, barY, curW, barH);

    // Soft glass specular top sheen
    const sheen = ctx.createLinearGradient(curX, barY, curX, barY + barH * 0.55);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.18)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(curX, barY, curW, barH * 0.55);
  }
  ctx.restore();

  // Crisp thin capsule border
  ctx.save();
  ctx.strokeStyle = isGreen
    ? colors.accent
    : isBlack
      ? hexToRgba(colors.accent, 0.8)
      : 'rgba(255, 255, 255, 0.34)';
  ctx.lineWidth = isGreen || isBlack ? 2 : 1.5;
  ctx.beginPath();
  ctx.roundRect(curX, barY, curW, barH, pillRadius);
  ctx.stroke();
  ctx.restore();

  // Slot: Circle Avatar OR Chapter numeral inside circular slot
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const cx = slotX + slotSize * 0.5;
    const cy = slotY + slotSize * 0.5;
    const s = clamp(prog.avatar, 0, 1);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);

    ctx.fillStyle = isGreen ? colors.accent : hexToRgba(colors.accent, 0.24);
    ctx.beginPath();
    ctx.arc(cx, cy, slotSize * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(cx, cy, slotSize * 0.48, 0, Math.PI * 2);
    ctx.stroke();

    const numSize = clamp(Math.round(slotSize * 0.48), 20, 56);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 800, numSize, 'rtl');
    ctx.fillStyle = isGreen ? '#07101F' : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, cx, cy + 2);
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: isGreen ? colors.accent : 'rgba(255,255,255,0.65)',
      borderWidth: 2.5,
    });
  }

  // Tag pill chip inside capsule
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const scaleP = clamp(prog.tag, 0, 1);
    const chipBg = isGreen ? colors.accent : hexToRgba(colors.accent, 0.25);
    const chipBorder = colors.accent;
    const chipTextCol = isGreen ? '#07101F' : '#F8FAFC';

    ctx.save();
    ctx.globalAlpha = scaleP;
    ctx.fillStyle = chipBg;
    ctx.strokeStyle = chipBorder;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(tc.x, tc.y, tc.w, tc.h, tc.h * 0.5);
    ctx.fill();
    ctx.stroke();

    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 700, tc.fontSize, scene.direction);
    ctx.fillStyle = chipTextCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tc.text, tc.x + tc.w * 0.5, tc.y + tc.h * 0.52);
    ctx.restore();
  }

  // Text lines wipe smoothly within the expanded capsule
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(curX + 4, barY, Math.max(10, curW - 8), barH, pillRadius);
  ctx.clip();

  geo.mainLayout.lines.forEach((line, i) => {
    drawLineWipeReveal(
      ctx,
      line,
      geo.mainLayout,
      colors.textPrimary,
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
        colors.textSecondary,
        colors.keyword,
        prog.secLines[i] ?? 0,
        anchorSide
      );
    });
  }
  ctx.restore();

  ctx.restore();
};

export function getLtGlassEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_GLASS_CONFIG);
}
