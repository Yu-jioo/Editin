import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import {
  clamp,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
} from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import { harmonizeBackdropHex, paintHarmonizedCanvasGlow } from '../utils/themeHarmony';
import {
  computeCardRowGrid,
  drawOdometerValue,
  drawStatsDeltaChip,
  drawStatsExitTransformStart,
  drawStatsSolidCard,
  drawStatsTitleAndSource,
  getStatsEventTimes,
  prepareStatsFrame,
  resolveStatRowColor,
} from './statsCore';

export const NUM_KPI_CONFIG: StyleMetadata = {
  id: 'num_kpi',
  mode: 'stats',
  nameAr: 'لوحة مؤشرات',
  nameEn: 'KPI Sparkline Cards',
  descriptionAr: 'بطاقات مؤشرات زجاجية مع عدّاد، شارة تغيّر، ورسم نبضي مصغر لكل مؤشر',
  defaultAccent: '#38BDF8',
  defaultKeywordColor: '#FDE047',
  defaultQuoteFont: 'Cairo',
  defaultAuthorFont: 'Tajawal',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'style',
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    accent: '#38BDF8',
    keyword: '#FDE047',
    surfaceBg: '#0F172A',
    border: '#38BDF8',
  },
};

function drawKpiStageBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  bgMode: 'style' | 'green' | 'black',
  accent: string,
  harmonizeBg: boolean = false
) {
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
    ctx.shadowBlur = 0;
    return;
  }
  if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, harmonizeBackdropHex('#0A1022', accent, 0.3, harmonizeBg));
  bg.addColorStop(1, harmonizeBackdropHex('#141C34', accent, 0.36, harmonizeBg));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.72,
      centerA: [0.5, 0.45],
      centerB: [0.8, 0.24],
    });
  } else {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.5);
    glow.addColorStop(0, hexToRgba(accent, 0.14));
    glow.addColorStop(1, 'rgba(10, 16, 34, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
}

function buildSparklinePoints(
  seed: number,
  rowIdx: number,
  isNegativeTrend: boolean,
  count: number = 10
): number[] {
  const rng = mulberry32(combineSeed(seed, 6200 + rowIdx * 97));
  const pts: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / Math.max(1, count - 1);
    const base = isNegativeTrend ? lerp(0.82, 0.26, u) : lerp(0.22, 0.88, u);
    const jitter = (rng() - 0.5) * 0.26;
    pts.push(clamp(base + jitter, 0.1, 0.96));
  }
  return pts;
}

export const renderNumKpi: PureStyleRenderer = (
  ctx,
  t,
  content,
  _timeline,
  custom,
  size
) => {
  const frame = prepareStatsFrame(
    ctx,
    t,
    content,
    custom,
    size,
    'num_kpi',
    NUM_KPI_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, rows, format, schedule, fontFamily, fontScale } = frame;

  drawKpiStageBackground(ctx, W, H, bgMode, frame.accent, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_KPI_CONFIG.lightPalette!);

  const visibleRows = rows.slice(0, 4);
  const isGreen = bgMode === 'green';

  drawStatsExitTransformStart(ctx, frame);

  const grid = computeCardRowGrid(visibleRows.length, chartArea, 4);

  visibleRows.forEach((row, idx) => {
    const colIdx = idx % grid.cols;
    const rowIdx = Math.floor(idx / grid.cols);
    const visualCol = grid.cols - 1 - colIdx; // RTL card grid order
    const cardX = chartArea.x + visualCol * (grid.cellW + grid.gap);
    const cardY = chartArea.y + rowIdx * (grid.cellH + grid.gap);

    const startT = schedule.rowTimes[idx] ?? schedule.introDuration;
    const endT = schedule.countEnd[idx] ?? startT + schedule.countDuration;
    const riseP = easeOutBack(progress(t, Math.max(0.05, startT - 0.18), startT + 0.34));
    const countP = clamp(progress(t, startT, endT), 0, 1);
    const sparkDrawP = easeInOutCubic(progress(t, startT, endT));
    const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_KPI_CONFIG.lightPalette);

    const cardRiseOffset = (1 - riseP) * 34;
    const cy = cardY + cardRiseOffset + frame.riseOffsetY;

    ctx.save();
    ctx.globalAlpha *= clamp(riseP, 0, 1);

    const radius = Math.min(20, Math.min(grid.cellW, grid.cellH) * 0.1);
    drawStatsSolidCard(ctx, cardX, cy, grid.cellW, grid.cellH, radius, bgMode, rowColor, {
      harmonizeBackground: custom.harmonizeBackground === true,
    });

    const padX = Math.max(14, grid.cellW * 0.08);
    const padY = Math.max(12, grid.cellH * 0.08);
    const innerW = Math.max(40, grid.cellW - padX * 2);

    // Top header inside KPI card: label on right (RTL), delta chip on left
    const lblSize = clamp(
      Math.round(Math.min(grid.cellH * 0.13, grid.cellW * 0.09, 26) * fontScale),
      12,
      28
    );
    const headerY = cy + padY + lblSize * 0.65;
    const hasDelta = Boolean(row.delta && row.delta.trim());

    if (hasDelta) {
      const dAlpha = easeOutCubic(progress(t, startT + schedule.countDuration * 0.35, endT));
      drawStatsDeltaChip(
        ctx,
        row.delta,
        cardX + padX,
        headerY,
        clamp(Math.round(lblSize * 0.62), 10, 17),
        fontFamily,
        dAlpha,
        bgMode,
        'left'
      );
    }

    ctx.font = `700 ${lblSize}px '${fontFamily}', sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#CBD5E1';
    ctx.fillText(
      row.label,
      cardX + grid.cellW - padX,
      headerY,
      hasDelta ? innerW * 0.62 : innerW
    );

    // Middle giant metric readout
    const numSize = clamp(
      Math.round(Math.min(grid.cellH * 0.3, grid.cellW * 0.22) * fontScale),
      22,
      82
    );
    const metricY = cy + grid.cellH * 0.45;
    drawOdometerValue(ctx, row.value, countP, format, {
      x: cardX + grid.cellW * 0.5,
      y: metricY,
      fontSize: numSize,
      fontFamily,
      fontWeight: 900,
      color: '#FFFFFF',
      unitColor: rowColor,
      bgMode: isGreen ? 'style' : bgMode, // inside dark solid card
      align: 'center',
      maxWidth: innerW,
      seed: custom.seed,
      rowIdx: idx,
    });

    // Bottom mini sparkline drawing smoothly from right to left (RTL) or LTR cleanly
    const sparkX = cardX + padX;
    const sparkW = innerW;
    const sparkH = Math.max(18, grid.cellH * 0.24);
    const sparkY = cy + grid.cellH - padY - sparkH;
    const isNeg = Boolean(row.delta && (row.delta.trim().startsWith('-') || row.delta.trim().startsWith('−')));
    const sparkVals = buildSparklinePoints(custom.seed, idx, isNeg, 10);

    const visibleSpan = (sparkVals.length - 1) * sparkDrawP;
    const wholeIdx = Math.floor(visibleSpan);
    const fracIdx = visibleSpan - wholeIdx;

    const getSparkXY = (i: number) => ({
      x: sparkX + sparkW - (i / (sparkVals.length - 1)) * sparkW, // RTL progression right -> left
      y: sparkY + sparkH * (1 - sparkVals[i]),
    });

    const ptsToDraw: { x: number; y: number }[] = [];
    for (let i = 0; i <= Math.min(wholeIdx, sparkVals.length - 1); i++) {
      ptsToDraw.push(getSparkXY(i));
    }
    if (wholeIdx < sparkVals.length - 1 && fracIdx > 0.005) {
      const pA = getSparkXY(wholeIdx);
      const pB = getSparkXY(wholeIdx + 1);
      ptsToDraw.push({
        x: lerp(pA.x, pB.x, fracIdx),
        y: lerp(pA.y, pB.y, fracIdx),
      });
    }

    if (ptsToDraw.length >= 2) {
      // Soft fill below sparkline
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ptsToDraw[0].x, sparkY + sparkH);
      for (const p of ptsToDraw) ctx.lineTo(p.x, p.y);
      ctx.lineTo(ptsToDraw[ptsToDraw.length - 1].x, sparkY + sparkH);
      ctx.closePath();
      if (isGreen) {
        ctx.fillStyle = hexToRgba(rowColor, 0.2);
      } else {
        const sGrad = ctx.createLinearGradient(0, sparkY, 0, sparkY + sparkH);
        sGrad.addColorStop(0, hexToRgba(rowColor, 0.34));
        sGrad.addColorStop(1, hexToRgba(rowColor, 0.0));
        ctx.fillStyle = sGrad;
      }
      ctx.fill();

      // Sparkline stroke
      ctx.beginPath();
      ctx.moveTo(ptsToDraw[0].x, ptsToDraw[0].y);
      for (let i = 1; i < ptsToDraw.length; i++) {
        ctx.lineTo(ptsToDraw[i].x, ptsToDraw[i].y);
      }
      ctx.strokeStyle = rowColor;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Endpoint dot
      const endPt = ptsToDraw[ptsToDraw.length - 1];
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(endPt.x, endPt.y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = rowColor;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  });

  ctx.restore();
};

export function getNumKpiEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_kpi');
}
