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
  getLowerThirdEventTimes,
  LowerThirdFontSpec,
  resolveLowerThirdScene,
} from './lowerThirdCore';

export const LT_NEWS_CONFIG: StyleMetadata = {
  id: 'lt_news',
  mode: 'lowerthird',
  nameAr: 'نشرة أخبار',
  nameEn: 'News Broadcast',
  descriptionAr: 'تصميم إخباري عام واضح بشارة جانبية وشريط متحرك عند نمط المعلومة',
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

  drawLowerThirdBackdrop(ctx, W, H, bgMode, colors.accent, 'broadcast');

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

  // Hard shadow backing on green
  if (isGreen) {
    ctx.fillStyle = '#070C17';
    ctx.fillRect(curX - 4, barY + 5, curW, barH);
  }

  // Main upper bar (navy/slate gradient) & lower sub-bar
  const upperRatio = geo.secLayout ? 0.62 : 1.0;
  const upperH = Math.round(barH * upperRatio);
  const lowerH = barH - upperH;

  ctx.save();
  ctx.beginPath();
  ctx.rect(curX, barY, curW, barH);
  ctx.clip();

  // Upper headline band
  if (isGreen || isBlack) {
    ctx.fillStyle = isBlack ? colors.panelBg : mixHexColor(colors.panelBg, '#0D172B', 0.25);
  } else {
    const g = ctx.createLinearGradient(barX, barY, barX + barW, barY + upperH);
    g.addColorStop(0, '#0E1C36');
    g.addColorStop(1, '#192E54');
    ctx.fillStyle = g;
  }
  ctx.fillRect(curX, barY, curW, upperH);

  // Lower secondary/ticker band
  if (lowerH > 4) {
    ctx.fillStyle = isGreen
      ? mixHexColor('#081020', colors.panelBg, 0.35)
      : isBlack
        ? '#1B253B'
        : '#081020';
    ctx.fillRect(curX, barY + upperH, curW, lowerH);
  }

  // Crisp top & mid accent rules
  ctx.fillStyle = colors.accent;
  ctx.fillRect(curX, barY, curW, 4);
  if (lowerH > 4) {
    ctx.fillStyle = hexToRgba(colors.accent, 0.65);
    ctx.fillRect(curX, barY + upperH - 1.5, curW, 2);
  }
  ctx.restore();

  // Outer broadcast border
  ctx.strokeStyle = isBlack ? colors.border : isGreen ? colors.accent : 'rgba(255,255,255,0.22)';
  ctx.lineWidth = isGreen || isBlack ? 2 : 1.2;
  ctx.strokeRect(curX, barY, curW, barH);

  // Optional Avatar OR boxed Broadcast Chapter Block
  if (geo.slotType === 'chapter' && prog.avatar > 0.02) {
    const { slotX, slotY, slotSize } = geo;
    const s = clamp(prog.avatar, 0, 1);
    ctx.save();
    ctx.translate(slotX + slotSize * 0.5, slotY + slotSize * 0.5);
    ctx.scale(s, s);
    ctx.translate(-(slotX + slotSize * 0.5), -(slotY + slotSize * 0.5));
    ctx.fillStyle = colors.accent;
    ctx.fillRect(slotX, slotY, slotSize, slotSize);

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
    });
  }

  // Tag Block ("عاجل" / custom tag) with solid broadcast pulse dot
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
    ctx.rect(tx, tc.y, tw, tc.h);
    ctx.fillStyle = colors.accent;
    ctx.fill();
    ctx.clip();

    const pulseAlpha = 0.55 + 0.45 * Math.sin(t * 5.2);
    const dotR = Math.max(3, tc.h * 0.14);
    const dotX = anchorSide === 'left' ? tc.x + dotR + 6 : tc.x + tc.w - dotR - 6;
    ctx.fillStyle = `rgba(255, 255, 255, ${pulseAlpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(dotX, tc.y + tc.h * 0.5, dotR, 0, Math.PI * 2);
    ctx.fill();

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

  // Secondary text: seamless cached RTL scrolling ticker for "شريط معلومة" (`info`),
  // otherwise standard crisp secondary line wipe!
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

      // Deterministic scroll velocity (~135 px/s) RTL (right-to-left => strips advance leftward;
      // actually for RTL reading order, news ticker scrolls left-to-right OR right-to-left?
      // Prompt says: "a seamless scrolling ticker line moving right-to-left (cached text sprite)".
      // Moving right-to-left means scrollX decreases or offset shifts right->left cleanly:
      const speedPx = 135;
      const rawOffset = Math.max(0, t - scene.schedule.secondaryTextStart) * speedPx;
      const loopOffset = rawOffset % stripWidth;

      ctx.save();
      ctx.globalAlpha *= clamp(tickerP * 1.3, 0, 1);
      ctx.beginPath();
      ctx.rect(winX, winY + 1, winW, lowerH - 2);
      ctx.clip();

      // Draw tiled copies moving smoothly right-to-left (x decreases as t increases)
      const firstX = winX - loopOffset;
      for (let x = firstX; x < winX + winW + stripWidth; x += stripWidth) {
        ctx.drawImage(stripCanvas, x, drawY);
      }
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
