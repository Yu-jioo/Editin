import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedLtTickerStrip } from '../utils/assetCache';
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

export const LT_NEWS_CONFIG: StyleMetadata = {
  id: 'lt_news',
  mode: 'lowerthird',
  nameAr: 'نشرة أخبار',
  nameEn: 'News Broadcast',
  descriptionAr: 'منصة بث إخباري زجاجية حديثة بشريط أخبار انسيابي الحواف وشارة مباشرة هادئة',
  defaultAccent: '#DC2626',
  defaultKeywordColor: '#FACC15',
  defaultQuoteFont: 'Noto Kufi Arabic',
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: 'Oswald',
  defaultEnglishAuthorFont: 'Plus Jakarta Sans',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#EF4444',
    keyword: '#FDE047',
    surfaceBg: '#101B33',
    border: '#EF4444',
  },
};

const FONT_SPEC: LowerThirdFontSpec = {
  mainMin: 22,
  mainMax: 40,
  secMin: 15,
  secMax: 24,
  openingMainMax: 58,
  defaultFontWeight: 800,
};

export const renderLtNews: PureStyleRenderer = (ctx, t, content, timeline, custom, size) => {
  const scene = resolveLowerThirdScene(ctx, t, content, timeline, custom, size, LT_NEWS_CONFIG, FONT_SPEC, {
    preferTickerOnInfo: true,
    slotShapeOverride: 'rounded',
    barPaddingScale: 0.96,
  });
  const { W, H, bgMode, isGreen, isBlack, ltType, anchorSide, geo, prog, colors } = scene;

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'broadcast', custom.harmonizeBackground === true);

  if (prog.shape <= 0.01) return;

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  const { barX, barY, barW, barH } = geo;
  const barP = easeOutCubic(clamp(prog.shape, 0, 1));
  const curW = Math.max(16, barW * barP);
  const curX =
    anchorSide === 'center'
      ? barX + (barW - curW) * 0.5
      : anchorSide === 'left'
        ? barX
        : barX + barW - curW;
  const deckR = 7;

  // Hard shadow backing on green
  if (isGreen) {
    ctx.fillStyle = '#060B16';
    ctx.beginPath();
    ctx.roundRect(curX - 4, barY + 5, curW, barH, deckR);
    ctx.fill();
  }

  const upperRatio = geo.secLayout ? 0.62 : 1.0;
  const upperH = Math.round(barH * upperRatio);
  const lowerH = barH - upperH;

  const upperFillFallback = isGreen
    ? mixHexColor(colors.panelBg, '#0D172B', 0.25)
    : isBlack
      ? colors.panelBg
      : '#0E1C36';
  const lowerDeckFill = isGreen
    ? mixHexColor('#081020', colors.panelBg, 0.35)
    : isBlack
      ? '#141D30'
      : '#081020';

  // Upper glass broadcast deck
  drawLtGlassPlate(
    ctx,
    () => {
      ctx.beginPath();
      ctx.roundRect(curX, barY, curW, barH, deckR);
    },
    {
      x: curX,
      y: barY,
      w: curW,
      h: barH,
      bgMode,
      accent: colors.accent,
      panelBg: upperFillFallback,
      anchorSide,
      harmonizeBackground: custom.harmonizeBackground === true,
      borderColor: isBlack ? colors.border : isGreen ? colors.accent : undefined,
      borderWidth: isGreen || isBlack ? 2 : 1.4,
      tintAlpha: 0.18,
      sheenStrength: 0.14,
    }
  );

  // Lower ticker sub-deck & calibrated accent dividers inside deck clip
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(curX, barY, curW, barH, deckR);
  ctx.clip();

  if (lowerH > 4) {
    ctx.fillStyle = isGreen || isBlack ? lowerDeckFill : 'rgba(6, 11, 22, 0.72)';
    ctx.fillRect(curX, barY + upperH, curW, lowerH);
  }

  // Luminous top accent bar + mid separator rule
  if (isGreen) {
    ctx.fillStyle = colors.accent;
  } else {
    const topBarGrad = ctx.createLinearGradient(curX, barY, curX + curW, barY);
    topBarGrad.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.22));
    topBarGrad.addColorStop(0.5, colors.accent);
    topBarGrad.addColorStop(1, mixHexColor(colors.accent, '#FFFFFF', 0.22));
    ctx.fillStyle = topBarGrad;
  }
  ctx.fillRect(curX, barY, curW, 3.5);

  if (lowerH > 4) {
    ctx.fillStyle = isGreen ? colors.accent : hexToRgba(colors.accent, 0.6);
    ctx.fillRect(curX, barY + upperH - 1, curW, 1.8);
  }
  ctx.restore();

  // Optional Avatar OR Broadcast Glass Chapter Block
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));
    if (isGreen) {
      ctx.fillStyle = colors.accent;
    } else {
      const chG = ctx.createLinearGradient(slotX, slotY, slotX, slotY + slotSize);
      chG.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.2));
      chG.addColorStop(1, mixHexColor(colors.accent, '#000000', 0.22));
      ctx.fillStyle = chG;
    }
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotSize, slotSize, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const numSize = clamp(Math.round(slotSize * 0.5), 20, 56);
    applyStudioCanvasTextProps(ctx, scene.fontFamily, 800, numSize, 'rtl');
    ctx.fillStyle = '#FFFFFF';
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

  // Tag Block ("عاجل" / custom tag) with calm concentric broadcast indicator
  if (geo.tagChip.visible && prog.tag > 0.02) {
    const tc = geo.tagChip;
    const tw = Math.max(10, tc.w * clamp(prog.tag, 0, 1));
    const tx =
      anchorSide === 'center'
        ? tc.x + (tc.w - tw) * 0.5
        : anchorSide === 'left'
          ? tc.x
          : tc.x + tc.w - tw;

    ctx.save();
    ctx.beginPath();
    ctx.roundRect(tx, tc.y, tw, tc.h, 5);
    if (isGreen) {
      ctx.fillStyle = colors.accent;
    } else {
      const tagG = ctx.createLinearGradient(tx, tc.y, tx, tc.y + tc.h);
      tagG.addColorStop(0, mixHexColor(colors.accent, '#FFFFFF', 0.22));
      tagG.addColorStop(1, mixHexColor(colors.accent, '#000000', 0.16));
      ctx.fillStyle = tagG;
    }
    ctx.fill();
    ctx.clip();

    // Calm slow ring pulse (non-strobing)
    const pulseAlpha = 0.65 + 0.3 * Math.sin(t * 2.4);
    const dotR = Math.max(2.8, tc.h * 0.13);
    const dotX = anchorSide === 'left' ? tc.x + dotR + 7 : tc.x + tc.w - dotR - 7;
    const dotY = tc.y + tc.h * 0.5;
    ctx.fillStyle = `rgba(255, 255, 255, ${pulseAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
    ctx.fill();
    if (!isGreen) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${(pulseAlpha * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(dotX, dotY, dotR * 1.85, 0, Math.PI * 2);
      ctx.stroke();
    }

    applyStudioCanvasTextProps(ctx, scene.secFontFamily, 800, tc.fontSize, scene.direction);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(tc.text, tc.x + tc.w * 0.5 + (anchorSide === 'left' ? 4 : -4), tc.y + tc.h * 0.52);
    ctx.restore();
  }

  // Main headline lines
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

  // Secondary text: seamless cached RTL scrolling ticker with soft horizontal edge masks
  if (ltType === 'info' && scene.secondaryText.length > 0 && lowerH > 6) {
    const tickerP = clamp(prog.secLines[0] ?? prog.overall, 0, 1);
    if (tickerP > 0.02) {
      const tickerFontSize = clamp(Math.round(lowerH * 0.54), 14, 28);
      const { canvas: stripCanvas, stripWidth, stripHeight } = getCachedLtTickerStrip({
        text: scene.secondaryText,
        fontFamily: scene.secFontFamily,
        fontWeight: 600,
        fontSize: tickerFontSize,
        textColor: colors.textSecondary,
        keywordColor: colors.keyword,
        separatorColor: colors.accent,
        direction: scene.direction,
      });

      const winX = geo.textColX;
      const winW = geo.textColW;
      const winY = barY + upperH;
      const drawY = winY + (lowerH - stripHeight) * 0.5;

      const speedPx = 135;
      const rawOffset = Math.max(0, t - scene.schedule.secondaryTextStart) * speedPx;
      const loopOffset = rawOffset % stripWidth;

      ctx.save();
      ctx.globalAlpha *= clamp(tickerP * 1.3, 0, 1);
      ctx.beginPath();
      ctx.rect(winX, winY + 1, winW, lowerH - 2);
      ctx.clip();

      const firstX = winX - loopOffset;
      for (let x = firstX; x < winX + winW + stripWidth; x += stripWidth) {
        ctx.drawImage(stripCanvas, x, drawY);
      }

      // Soft horizontal edge fade curtains matching the opaque/dark sub-deck fill
      const fadeW = Math.min(24, winW * 0.14);
      const fadeCol = isGreen ? lowerDeckFill : '#070E1D';
      const leftFade = ctx.createLinearGradient(winX, 0, winX + fadeW, 0);
      leftFade.addColorStop(0, fadeCol);
      leftFade.addColorStop(1, hexToRgba(fadeCol, 0));
      ctx.fillStyle = leftFade;
      ctx.fillRect(winX, winY + 1, fadeW, lowerH - 2);

      const rightFade = ctx.createLinearGradient(winX + winW - fadeW, 0, winX + winW, 0);
      rightFade.addColorStop(0, hexToRgba(fadeCol, 0));
      rightFade.addColorStop(1, fadeCol);
      ctx.fillStyle = rightFade;
      ctx.fillRect(winX + winW - fadeW, winY + 1, fadeW, lowerH - 2);

      ctx.restore();
    }
  } else if (geo.secLayout) {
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

export function getLtNewsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getLowerThirdEventTimes(ctx, content, timeline, custom, size, LT_NEWS_CONFIG);
}
