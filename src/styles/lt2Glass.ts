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
  drawLtGlassPlate,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_GLASS_CONFIG: StyleMetadata = {
  id: 'lt_glass',
  mode: 'lowerthird',
  nameAr: 'كبسولة زجاجية',
  nameEn: 'Glass Capsule',
  descriptionAr: 'كبسولة كريستالية مضيئة بانعكاسات زجاجية وقوس علوي لامع وشارة مصقولة',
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

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'glass', custom.harmonizeBackground === true);

  if (prog.shape <= 0.01 && prog.avatar <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const pillRadius = Math.min(barH * 0.5, 50);

  // Capsule expands smoothly outward from avatar/anchor circle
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

  // Hard offset backing shadow in green mode; subtle ambient dark contour in style mode
  if (isGreen) {
    ctx.fillStyle = '#080E1B';
    ctx.beginPath();
    ctx.roundRect(curX - 4, barY + 5, curW, barH, pillRadius);
    ctx.fill();
  } else if (!isBlack) {
    ctx.save();
    ctx.globalAlpha = 0.28 * expandP;
    ctx.fillStyle = '#020612';
    ctx.beginPath();
    ctx.roundRect(curX, barY + 8, curW, barH, pillRadius);
    ctx.fill();
    ctx.restore();
  }

  // Multi-layer frosted crystal capsule
  drawLtGlassPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(curX, barY, curW, barH, pillRadius);
    },
    {
      x: curX,
      y: barY,
      w: curW,
      h: barH,
      bgMode,
      accent: colors.accent,
      panelBg: colors.panelBg,
      anchorSide,
      harmonizeBackground: custom.harmonizeBackground === true,
      borderColor: isGreen ? colors.accent : isBlack ? hexToRgba(colors.accent, 0.85) : undefined,
      borderWidth: isGreen || isBlack ? 2 : 1.6,
      tintAlpha: 0.26,
      sheenStrength: 0.2,
    }
  );

  // Delicate luminous top specular crown highlight along capsule (style & black modes)
  if (!isGreen && curW > pillRadius * 2) {
    ctx.save();
    const specG = ctx.createLinearGradient(curX + pillRadius * 0.4, barY, curX + curW - pillRadius * 0.4, barY);
    specG.addColorStop(0, 'rgba(255,255,255,0)');
    specG.addColorStop(0.28, 'rgba(255,255,255,0.52)');
    specG.addColorStop(0.55, hexToRgba(colors.accent, 0.65));
    specG.addColorStop(0.82, 'rgba(255,255,255,0.32)');
    specG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = specG;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(curX + pillRadius * 0.65, barY + 1.5);
    ctx.lineTo(curX + curW - pillRadius * 0.65, barY + 1.5);
    ctx.stroke();
    ctx.restore();
  }

  // Slot: Circle Avatar OR Luminous Dual-Ring Chapter Orb
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const cx = slotX + slotSize * 0.5;
    const cy = slotY + slotSize * 0.5;
    const s = clamp(prog.avatar, 0, 1);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.translate(-cx, -cy);

    if (!isGreen) {
      ctx.strokeStyle = hexToRgba(colors.accent, 0.38);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, slotSize * 0.53, 0, Math.PI * 2);
      ctx.stroke();
    }

    const orbGrad = ctx.createRadialGradient(cx - slotSize * 0.14, cy - slotSize * 0.16, 2, cx, cy, slotSize * 0.48);
    if (isGreen) {
      orbGrad.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.15));
      orbGrad.addColorStop(1, colors.accent);
    } else {
      orbGrad.addColorStop(0, hexToRgba(mixHexColor(colors.accent, '#FFFFFF', 0.35), 0.36));
      orbGrad.addColorStop(1, hexToRgba(colors.accent, 0.18));
    }
    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, slotSize * 0.46, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isGreen ? '#FFFFFF' : colors.accent;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    const numSize = clamp(Math.round(slotSize * 0.46), 20, 54);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 800, numSize, 'rtl');
    ctx.fillStyle = isGreen ? '#07101F' : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, cx, cy + 2);
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: isGreen ? colors.accent : 'rgba(255,255,255,0.72)',
      borderWidth: 2.5,
      haloRing: !isGreen,
    });
  }

  // Luminous glass tag pill chip inside capsule
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const scaleP = clamp(prog.tag, 0, 1);

    ctx.save();
    ctx.globalAlpha = scaleP;
    if (isGreen) {
      ctx.fillStyle = colors.accent;
    } else {
      const chipG = ctx.createLinearGradient(tc.x, tc.y, tc.x + tc.w, tc.y + tc.h);
      chipG.addColorStop(0, hexToRgba(mixHexColor(colors.accent, '#FFFFFF', 0.25), 0.34));
      chipG.addColorStop(1, hexToRgba(colors.accent, 0.2));
      ctx.fillStyle = chipG;
    }
    ctx.strokeStyle = isGreen ? '#FFFFFF' : hexToRgba(colors.accent, 0.85);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(tc.x, tc.y, tc.w, tc.h, tc.h * 0.5);
    ctx.fill();
    ctx.stroke();

    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 700, tc.fontSize, scene.direction);
    ctx.fillStyle = isGreen ? '#07101F' : '#F8FAFC';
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
