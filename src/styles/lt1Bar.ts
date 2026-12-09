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
  drawLineWipeReveal,
  drawLowerThirdAvatar,
  drawLowerThirdBackdrop,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_BAR_CONFIG: StyleMetadata = {
  id: 'lt_bar',
  mode: 'lowerthird',
  nameAr: 'شريط نظيف',
  nameEn: 'Clean Bar',
  descriptionAr: 'شريط عربي نظيف بعمود تمييز جانبي ولوحة منزلقة وشارة أنيقة',
  defaultAccent: '#38BDF8',
  defaultKeywordColor: '#FBBF24',
  defaultQuoteFont: 'Cairo',
  defaultAuthorFont: 'Tajawal',
  defaultEnglishQuoteFont: 'Plus Jakarta Sans',
  defaultEnglishAuthorFont: 'Manrope',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    keyword: '#FCD34D',
    surfaceBg: '#131C2E',
    border: '#38BDF8',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 24,
  mainMax: 46,
  secMin: 16,
  secMax: 26,
  openingMainMax: 66,
  defaultFontWeight: 700,
};

export const renderLtBar: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_BAR_CONFIG, FONT_SPEC, {
    slotShapeOverride: 'rounded',
  });
  const { W, H, bgMode, isGreen, isBlack, ltType, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'dark');

  if (prog.shape <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const barW = geo.barW;
  const barH = geo.barH;
  const barX = geo.barX;
  const barY = geo.barY;

  const isFromLeft = anchorSide === 'left';
  const wipeP = easeOutCubic(clamp(prog.shape * 1.15, 0, 1));
  const panelP = easeOutCubic(clamp((prog.shape - 0.14) / 0.86, 0, 1));
  const cornerR = 10;

  // Hard crisp shadow on green, soft drop shadow off green
  if (panelP > 0.05) {
    ctx.save();
    ctx.globalAlpha = panelP * (isGreen ? 1 : 0.42);
    ctx.fillStyle = isGreen ? '#070B12' : '#020617';
    const curW = Math.max(12, barW * panelP);
    const sx = isFromLeft ? barX : anchorSide === 'center' ? barX + (barW - curW) * 0.5 : barX + barW - curW;
    ctx.beginPath();
    ctx.roundRect(sx + (isGreen ? -6 : 0), barY + (isGreen ? 6 : 8), curW, barH, cornerR);
    ctx.fill();
    ctx.restore();
  }

  // Sliding solid background panel
  const panelCurW = Math.max(12, barW * panelP);
  const panelCurX = isFromLeft
    ? barX
    : anchorSide === 'center'
      ? barX + (barW - panelCurW) * 0.5
      : barX + barW - panelCurW;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(panelCurX, barY, panelCurW, barH, cornerR);
  ctx.clip();

  const panelFill = isGreen
    ? mixHexColor(colors.panelBg, '#0F172A', 0.2)
    : isBlack
      ? colors.panelBg
      : mixHexColor(colors.panelBg, '#0B1220', 0.25);
  ctx.fillStyle = panelFill;
  ctx.fillRect(panelCurX, barY, panelCurW, barH);

  // Subtle top highlight edge
  ctx.fillStyle = isBlack ? hexToRgba(colors.accent, 0.28) : 'rgba(255,255,255,0.08)';
  ctx.fillRect(panelCurX, barY, panelCurW, 2);

  // Crisp divider line between main and secondary text when both present
  if (geo.secLayout && panelP > 0.4 && geo.mainLayout.lines.length > 0) {
    const divY =
      geo.mainLayout.lines[geo.mainLayout.lines.length - 1].bottomY +
      Math.max(2, Math.round(geo.mainLayout.fontSize * 0.08));
    const divW = Math.min(geo.textColW * 0.85, Math.max(geo.mainLayout.maxLineWidth, 120)) * clamp((panelP - 0.35) / 0.65, 0, 1);
    const divX =
      anchorSide === 'center'
        ? geo.textColX + (geo.textColW - divW) * 0.5
        : isFromLeft
          ? geo.textColX
          : geo.textColX + geo.textColW - divW;
    ctx.fillStyle = hexToRgba(colors.accent, 0.55);
    ctx.fillRect(divX, divY, divW, 2);
  }
  ctx.restore();

  // Outer subtle border on black/style/green
  if (panelP > 0.15) {
    ctx.save();
    ctx.strokeStyle = isBlack ? colors.border : isGreen ? colors.accent : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = isBlack ? 2 : 1.5;
    ctx.beginPath();
    ctx.roundRect(panelCurX, barY, panelCurW, barH, cornerR);
    ctx.stroke();
    ctx.restore();
  }

  // Solid accent wipe bar on anchor edge (or centered bottom strip for opening)
  const accentStripW = ltType === 'chapter' ? Math.max(12, Math.round(geo.slotSize * 0.22)) : 10;
  if (anchorSide === 'center') {
    const stripW = barW * wipeP;
    const stripX = barX + (barW - stripW) * 0.5;
    ctx.fillStyle = colors.accent;
    ctx.fillRect(stripX, barY + barH - 6, stripW, 6);
  } else {
    const stripX = isFromLeft ? barX : barX + barW - accentStripW;
    const stripH = barH * wipeP;
    const stripY = barY + (barH - stripH) * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(stripX, stripY, accentStripW, stripH, 4);
    ctx.fillStyle = colors.accent;
    ctx.fill();
    ctx.restore();
  }

  // Slot: Avatar OR Big Chapter Numeral inside solid accent block
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotSize, slotSize, 8);
    ctx.fill();

    const numSize = clamp(Math.round(slotSize * 0.54), 22, 64);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 800, numSize, 'rtl');
    ctx.fillStyle = '#07101F';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(scene.chapterNumber, slotX + slotSize * 0.5, slotY + slotSize * 0.52);
    ctx.restore();
  } else if (geo.slotType === 'avatar') {
    drawLowerThirdAvatar(ctx, scene, {
      borderColor: colors.accent,
      borderWidth: 2.5,
    });
  }

  // Tag chip block
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const tw = tc.w * clamp(prog.tag, 0, 1);
    const tx =
      anchorSide === 'center'
        ? tc.x + (tc.w - tw) * 0.5
        : isFromLeft
          ? tc.x
          : tc.x + tc.w - tw;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tx, tc.y, Math.max(4, tw), tc.h, 5);
    ctx.fillStyle = colors.accent;
    ctx.fill();
    if (prog.tag > 0.35) {
      ctx.clip();
      ctx.globalAlpha = clamp((prog.tag - 0.35) / 0.65, 0, 1);
      applyStudioCanvasTextProps(ctx, scene.secFontFamily, 700, tc.fontSize, scene.direction);
      ctx.fillStyle = colors.tagText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tc.text, tc.x + tc.w * 0.5, tc.y + tc.h * 0.52);
    }
    ctx.restore();
  }

  // Main & secondary lines revealed with crisp line-level RTL wipes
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
};

export function getLtBarEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_BAR_CONFIG);
}
