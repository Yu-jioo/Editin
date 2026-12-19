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
  drawLtGlassPlate,
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_BAR_CONFIG: StyleMetadata = {
  id: 'lt_bar',
  mode: 'lowerthird',
  nameAr: 'شريط نظيف',
  nameEn: 'Clean Bar',
  descriptionAr: 'لوح زجاجي أردوازي فاخر بعمود إضاءة جانبي متدرج ولمعة حافة علوية دقيقة',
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

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'dark', custom.harmonizeBackground === true);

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
  const panelP = easeOutCubic(clamp((prog.shape - 0.12) / 0.88, 0, 1));
  const cornerR = 12;

  const panelCurW = Math.max(14, barW * panelP);
  const panelCurX = isFromLeft
    ? barX
    : anchorSide === 'center'
      ? barX + (barW - panelCurW) * 0.5
      : barX + barW - panelCurW;

  // Hard opaque drop shadow in green mode, crisp dark base silhouette in style mode
  if (panelP > 0.05) {
    ctx.save();
    ctx.globalAlpha = panelP * (isGreen ? 1 : 0.36);
    ctx.fillStyle = isGreen ? '#060A12' : '#020617';
    ctx.beginPath();
    ctx.roundRect(panelCurX + (isGreen ? -5 : 0), barY + (isGreen ? 5 : 8), panelCurW, barH, cornerR);
    ctx.fill();
    ctx.restore();
  }

  // Luminous glass slate plate
  drawLtGlassPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(panelCurX, barY, panelCurW, barH, cornerR);
    },
    {
      x: panelCurX,
      y: barY,
      w: panelCurW,
      h: barH,
      bgMode,
      accent: colors.accent,
      panelBg: colors.panelBg,
      anchorSide,
      harmonizeBackground: custom.harmonizeBackground === true,
      borderColor: isBlack ? colors.border : isGreen ? colors.accent : undefined,
      borderWidth: isBlack || isGreen ? 2 : 1.5,
      tintAlpha: 0.22,
      sheenStrength: 0.15,
    }
  );

  // Subtle horizontal gradient divider between main and secondary text
  if (geo.secLayout && panelP > 0.42 && geo.mainLayout.lines.length > 0) {
    const divY =
      geo.mainLayout.lines[geo.mainLayout.lines.length - 1].bottomY +
      Math.max(3, Math.round(geo.mainLayout.fontSize * 0.1));
    const divP = clamp((panelP - 0.42) / 0.58, 0, 1);
    const divW = Math.min(geo.textColW * 0.88, Math.max(geo.mainLayout.maxLineWidth, 128)) * divP;
    const divX =
      anchorSide === 'center'
        ? geo.textColX + (geo.textColW - divW) * 0.5
        : isFromLeft
          ? geo.textColX
          : geo.textColX + geo.textColW - divW;
    const divGrad = ctx.createLinearGradient(divX, divY, divX + divW, divY);
    if (anchorSide === 'center') {
      divGrad.addColorStop(0, hexToRgba(colors.accent, 0));
      divGrad.addColorStop(0.5, hexToRgba(colors.accent, 0.78));
      divGrad.addColorStop(1, hexToRgba(colors.accent, 0));
    } else if (isFromLeft) {
      divGrad.addColorStop(0, hexToRgba(colors.accent, 0.82));
      divGrad.addColorStop(0.7, 'rgba(255,255,255,0.28)');
      divGrad.addColorStop(1, 'rgba(255,255,255,0)');
    } else {
      divGrad.addColorStop(0, 'rgba(255,255,255,0)');
      divGrad.addColorStop(0.3, 'rgba(255,255,255,0.28)');
      divGrad.addColorStop(1, hexToRgba(colors.accent, 0.82));
    }
    ctx.fillStyle = divGrad;
    ctx.fillRect(divX, divY, divW, 1.8);
  }

  // Luminous gradient accent spine on anchor edge (or centered bottom underline for opening)
  const accentStripW = ltType === 'chapter' ? Math.max(11, Math.round(geo.slotSize * 0.2)) : 9;
  if (anchorSide === 'center') {
    const stripW = barW * 0.72 * wipeP;
    const stripX = barX + (barW - stripW) * 0.5;
    const ruleGrad = ctx.createLinearGradient(stripX, 0, stripX + stripW, 0);
    ruleGrad.addColorStop(0, hexToRgba(colors.accent, isGreen ? 1 : 0.1));
    ruleGrad.addColorStop(0.5, mixHexColor(colors.accent, '#FFFFFF', 0.28));
    ruleGrad.addColorStop(1, hexToRgba(colors.accent, isGreen ? 1 : 0.1));
    ctx.fillStyle = isGreen ? colors.accent : ruleGrad;
    ctx.beginPath();
    ctx.roundRect(stripX, barY + barH - 5, stripW, 5, 2.5);
    ctx.fill();
  } else {
    const stripX = isFromLeft ? barX : barX + barW - accentStripW;
    const stripH = (barH - 12) * wipeP;
    const stripY = barY + (barH - stripH) * 0.5;
    const spineGrad = ctx.createLinearGradient(stripX, stripY, stripX, stripY + stripH);
    spineGrad.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.35));
    spineGrad.addColorStop(0.5, colors.accent);
    spineGrad.addColorStop(1, mixHexColor(colors.accent, '#08101E', 0.25));
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(stripX, stripY, accentStripW, stripH, 4.5);
    ctx.fillStyle = isGreen ? colors.accent : spineGrad;
    ctx.fill();
    // Crisp specular edge hairline along spine
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // Slot: Avatar OR Glass Jewel Chapter Block
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));

    const chGrad = ctx.createLinearGradient(slotX, slotY, slotX + slotSize, slotY + slotSize);
    chGrad.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.24));
    chGrad.addColorStop(0.55, colors.accent);
    chGrad.addColorStop(1, mixHexColor(colors.accent, '#091122', 0.3));
    ctx.fillStyle = isGreen ? colors.accent : chGrad;
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotSize, slotSize, 10);
    ctx.fill();

    if (!isGreen) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(slotX, slotY, slotSize, slotSize * 0.45);
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotSize, slotSize, 10);
    ctx.stroke();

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
      haloRing: !isGreen,
    });
  }

  // Tag chip with refined frosted tint & inner highlight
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
    ctx.roundRect(tx, tc.y, Math.max(4, tw), tc.h, 6);
    if (isGreen) {
      ctx.fillStyle = colors.accent;
      ctx.fill();
    } else {
      const chipG = ctx.createLinearGradient(tx, tc.y, tx + tc.w, tc.y + tc.h);
      chipG.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.22));
      chipG.addColorStop(1, colors.accent);
      ctx.fillStyle = chipG;
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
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
