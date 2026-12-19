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
  easeOutCubic,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
} from '../utils/math';
import { harmonizeBackdropHex, paintHarmonizedCanvasGlow } from '../utils/themeHarmony';
import {
  drawOdometerValue,
  drawStatsDeltaChip,
  drawStatsExitTransformStart,
  drawStatsTitleAndSource,
  getStatsEventTimes,
  prepareStatsFrame,
  resolveStatRowColor,
} from './statsCore';

export const NUM_BARS_CONFIG: StyleMetadata = {
  id: 'num_bars',
  mode: 'stats',
  nameAr: 'أعمدة أفقية',
  nameEn: 'Horizontal RTL Bars',
  descriptionAr: 'أعمدة أفقية تنمو من اليمين لليسار مع عدّاد على الطرف ووسام للأعلى',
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

function drawBarsStageBackground(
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

  // Clean light-navy background harmonized with accent + subtle glow + faint grid
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, harmonizeBackdropHex('#0E172A', accent, 0.3, harmonizeBg));
  bg.addColorStop(1, harmonizeBackdropHex('#15223E', accent, 0.36, harmonizeBg));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.68,
      centerA: [0.5, 0.45],
      centerB: [0.2, 0.78],
    });
  }

  ctx.save();
  ctx.strokeStyle = hexToRgba(accent, 0.06);
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(W, H) / 14);
  for (let x = step; x < W; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = step; y < H; y += step) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
  ctx.restore();
}

export const renderNumBars: PureStyleRenderer = (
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
    'num_bars',
    NUM_BARS_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, accent, rows, format, schedule, fontFamily, fontScale } = frame;

  drawBarsStageBackground(ctx, W, H, bgMode, accent, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_BARS_CONFIG.lightPalette!);

  const visibleRowsRaw = rows.slice(0, 8).map((r, idx) => ({ row: r, origIdx: idx }));
  const orderedRows = custom.statsBarsSortDesc
    ? [...visibleRowsRaw].sort((a, b) => b.row.value - a.row.value)
    : visibleRowsRaw;

  const maxRowValue = Math.max(...orderedRows.map((e) => Math.abs(e.row.value)), 1);
  const scaleMax =
    format.maxValue && format.maxValue > 0 ? Math.max(format.maxValue, maxRowValue) : maxRowValue * 1.12;
  const topValue = Math.max(...orderedRows.map((e) => e.row.value));
  const isGreen = bgMode === 'green';

  drawStatsExitTransformStart(ctx, frame);

  const count = orderedRows.length;
  const rowSlotH = chartArea.h / Math.max(1, count);
  const barThickness = clamp(rowSlotH * 0.44, 14, 46);
  const labelFontSize = clamp(Math.round(Math.min(rowSlotH * 0.34, 28) * fontScale), 13, 30);
  const valueFontSize = clamp(Math.round(labelFontSize * 1.05), 14, 32);

  // Measure label column width on the RIGHT (RTL)
  ctx.font = `700 ${labelFontSize}px '${fontFamily}', sans-serif`;
  let maxLabelW = 0;
  for (const entry of orderedRows) {
    maxLabelW = Math.max(maxLabelW, ctx.measureText(entry.row.label).width);
  }
  const hasAnyDelta = orderedRows.some((e) => Boolean(e.row.delta && e.row.delta.trim()));
  const labelColW = clamp(
    maxLabelW + (hasAnyDelta ? 86 : 24),
    chartArea.w * 0.22,
    chartArea.w * 0.38
  );
  const tipReserveW = clamp(chartArea.w * 0.16, 95, 185);
  const trackRightX = chartArea.x + chartArea.w - labelColW - 14;
  const trackLeftX = chartArea.x + tipReserveW;
  const trackW = Math.max(60, trackRightX - trackLeftX);

  // Subtle vertical baseline guide on the right (origin of RTL bars)
  ctx.save();
  ctx.strokeStyle = isGreen ? '#071018' : 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = isGreen ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(trackRightX, chartArea.y + frame.riseOffsetY);
  ctx.lineTo(trackRightX, chartArea.y + chartArea.h + frame.riseOffsetY);
  ctx.stroke();
  ctx.restore();

  orderedRows.forEach((entry, visualIdx) => {
    const { row, origIdx } = entry;
    const isTop = row.value === topValue && orderedRows.length > 1;
    const startT = schedule.rowTimes[visualIdx] ?? schedule.introDuration;
    const endT = schedule.countEnd[visualIdx] ?? startT + schedule.countDuration;

    const rowIn = easeOutCubic(progress(t, Math.max(0.05, startT - 0.15), startT + 0.25));
    const countP = clamp(progress(t, startT, endT), 0, 1);
    const barEased = easeInOutCubic(countP);
    const ratio = clamp(Math.abs(row.value) / Math.max(1e-6, scaleMax), 0.02, 1);
    const currentLen = Math.max(barThickness * 0.75, trackW * ratio * barEased);
    const barColor = resolveStatRowColor(row, origIdx, custom, bgMode, NUM_BARS_CONFIG.lightPalette);

    const cy = chartArea.y + (visualIdx + 0.5) * rowSlotH + frame.riseOffsetY + (1 - rowIn) * 14;
    const barY = cy - barThickness * 0.5;
    const barX = trackRightX - currentLen;
    const radius = barThickness * 0.45;

    ctx.save();
    ctx.globalAlpha *= rowIn;

    // Background track
    if (isGreen) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#071018';
      ctx.beginPath();
      ctx.roundRect(trackLeftX + 3, barY + 3, trackW, barThickness, radius);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(trackLeftX, barY, trackW, barThickness, radius);
      ctx.fill();
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else {
      ctx.fillStyle = bgMode === 'black' ? 'rgba(255,255,255,0.08)' : 'rgba(148,163,184,0.12)';
      ctx.beginPath();
      ctx.roundRect(trackLeftX, barY, trackW, barThickness, radius);
      ctx.fill();
    }

    // Active bar growing from right to left (RTL)
    if (currentLen > 1) {
      if (isGreen) {
        ctx.fillStyle = barColor;
      } else {
        const barGrad = ctx.createLinearGradient(trackRightX, barY, barX, barY);
        barGrad.addColorStop(0, mixHexColor(barColor, '#0F172A', 0.16));
        barGrad.addColorStop(1, isTop ? mixHexColor(barColor, '#FFFFFF', 0.35) : barColor);
        ctx.fillStyle = barGrad;
      }
      ctx.beginPath();
      ctx.roundRect(barX, barY, currentLen, barThickness, [radius, 4, 4, radius]);
      ctx.fill();

      if (isTop) {
        ctx.strokeStyle = isGreen ? '#FFFFFF' : hexToRgba('#FFFFFF', 0.55);
        ctx.lineWidth = isGreen ? 2 : 1.5;
        ctx.stroke();
      }
    }

    // Top bar badge ("الأعلى") inside or above top bar end
    if (isTop && countP > 0.45) {
      const badgeAlpha = easeOutCubic(progress(countP, 0.45, 0.85));
      const badgeSize = clamp(Math.round(labelFontSize * 0.56), 10, 16);
      ctx.save();
      ctx.globalAlpha *= badgeAlpha;
      ctx.font = `800 ${badgeSize}px '${fontFamily}', sans-serif`;
      const badgeLabel = '★ الأعلى';
      const bw = ctx.measureText(badgeLabel).width + 16;
      const bh = badgeSize * 1.55;
      const bx = trackRightX - bw - 8;
      const by = cy - bh * 0.5;
      if (currentLen > bw + 18) {
        ctx.fillStyle = isGreen ? '#071018' : 'rgba(15, 23, 42, 0.72)';
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 6);
        ctx.fill();
        ctx.fillStyle = '#FDE047';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeLabel, bx + bw * 0.5, cy + 0.5);
      }
      ctx.restore();
    }

    // Label on the right side
    const labelAnchorX = chartArea.x + chartArea.w;
    ctx.font = `700 ${labelFontSize}px '${fontFamily}', sans-serif`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    const labelMaxW = labelColW - (row.delta && row.delta.trim() ? 66 : 8);
    if (isGreen) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, labelFontSize * 0.14);
      ctx.strokeStyle = '#071018';
      ctx.strokeText(row.label, labelAnchorX, cy, labelMaxW);
    }
    ctx.fillStyle = isTop ? '#FFFFFF' : '#E2E8F0';
    ctx.fillText(row.label, labelAnchorX, cy, labelMaxW);

    if (row.delta && row.delta.trim()) {
      const dAlpha = easeOutCubic(progress(t, startT + schedule.countDuration * 0.45, endT));
      drawStatsDeltaChip(
        ctx,
        row.delta,
        trackRightX + 14,
        cy,
        clamp(Math.round(labelFontSize * 0.56), 10, 16),
        fontFamily,
        dAlpha,
        bgMode,
        'left'
      );
    }

    // Value counting cleanly at the left tip of the growing bar
    const tipX = Math.max(chartArea.x + 4, barX - 12);
    drawOdometerValue(ctx, row.value, countP, format, {
      x: tipX,
      y: cy,
      fontSize: valueFontSize,
      fontFamily,
      fontWeight: 800,
      color: '#FFFFFF',
      unitColor: barColor,
      bgMode,
      align: 'right',
      maxWidth: tipReserveW - 14,
      seed: custom.seed,
      rowIdx: origIdx,
    });

    ctx.restore();
  });

  ctx.restore();
};

export function getNumBarsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_bars');
}
