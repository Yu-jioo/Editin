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
  easeOutExpo,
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

export const NUM_COUNTER_CONFIG: StyleMetadata = {
  id: 'num_counter',
  mode: 'stats',
  nameAr: 'عدّاد ضخم',
  nameEn: 'Giant Counter',
  descriptionAr: 'رقم عملاق ببكرة عدّاد ميكانيكية وشريط تقدم أنيق (تتابع أو شبكة)',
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
    surfaceBg: 'rgba(15, 23, 42, 0.88)',
    border: '#38BDF8',
  },
};

function drawCounterStageBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  bgMode: 'style' | 'green' | 'black',
  accent: string,
  t: number,
  seed: number,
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
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.48, 0, W * 0.5, H * 0.48, Math.max(W, H) * 0.44);
    bloom.addColorStop(0, hexToRgba(accent, 0.14));
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // Deep gradient harmonized with accent + soft bloom + faint particles
  const grad = ctx.createLinearGradient(0, 0, W * 0.85, H);
  grad.addColorStop(0, harmonizeBackdropHex('#0B1030', accent, 0.3, harmonizeBg));
  grad.addColorStop(0.55, harmonizeBackdropHex('#13163D', accent, 0.34, harmonizeBg));
  grad.addColorStop(1, harmonizeBackdropHex('#1E1B4B', accent, 0.38, harmonizeBg));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.85,
      centerA: [0.5, 0.44],
      centerB: [0.22, 0.78],
    });
  } else {
    const bloom = ctx.createRadialGradient(W * 0.5, H * 0.46, 0, W * 0.5, H * 0.46, Math.max(W, H) * 0.5);
    bloom.addColorStop(0, hexToRgba(accent, 0.2));
    bloom.addColorStop(0.5, hexToRgba('#6366F1', 0.1));
    bloom.addColorStop(1, 'rgba(11, 16, 48, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle seeded bokeh particles
  const rng = mulberry32(combineSeed(seed, 5101));
  const count = 20;
  for (let i = 0; i < count; i++) {
    const px = ((rng() + t * (0.008 + rng() * 0.012)) % 1.06 - 0.03) * W;
    const py = ((rng() - t * (0.01 + rng() * 0.014) + 2) % 1.06 - 0.03) * H;
    const rad = (2.2 + rng() * 4.5) * (Math.min(W, H) / 1080);
    const alpha = 0.08 + rng() * 0.16;
    ctx.fillStyle = hexToRgba(i % 2 === 0 ? accent : '#C7D2FE', alpha);
    ctx.beginPath();
    ctx.arc(px, py, rad, 0, Math.PI * 2);
    ctx.fill();
  }
}

export const renderNumCounter: PureStyleRenderer = (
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
    'num_counter',
    NUM_COUNTER_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, accent, rows, format, schedule, fontFamily, fontScale } = frame;

  drawCounterStageBackground(ctx, W, H, bgMode, accent, t, custom.seed, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_COUNTER_CONFIG.lightPalette!);

  const layoutMode = custom.statsCounterLayout === 'grid' && rows.length > 1 ? 'grid' : 'sequence';
  const maxValAnchor = Math.max(
    format.maxValue || 0,
    ...rows.map((r) => Math.abs(r.value)),
    1
  );

  drawStatsExitTransformStart(ctx, frame);

  if (layoutMode === 'sequence' || rows.length === 1) {
    // Determine which item(s) are crossfading cleanly at time t
    const fadeWindow = 0.34;
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const startT = schedule.rowTimes[i] ?? schedule.introDuration;
      const endT = schedule.countEnd[i] ?? startT + schedule.countDuration;
      const nextStartT = i < rows.length - 1 ? schedule.rowTimes[i + 1] : Infinity;

      let itemAlpha = 1;
      let slideY = 0;
      if (rows.length > 1) {
        if (i > 0) {
          const inP = progress(t, startT - fadeWindow, startT);
          if (inP <= 0) continue;
          itemAlpha *= easeInOutCubic(inP);
          slideY += (1 - easeOutCubic(inP)) * 18;
        }
        if (i < rows.length - 1) {
          const outStart = Math.max(endT + 0.12, nextStartT - fadeWindow);
          const outP = progress(t, outStart, nextStartT);
          if (outP >= 1) continue;
          itemAlpha *= 1 - easeInOutCubic(outP);
          slideY -= easeInOutCubic(outP) * 14;
        }
      }
      if (itemAlpha <= 0.01) continue;

      const rowColor = resolveStatRowColor(row, i, custom, bgMode, NUM_COUNTER_CONFIG.lightPalette);
      const countP = clamp(progress(t, startT, endT), 0, 1);
      const barRatio = clamp(Math.abs(row.value) / Math.max(1e-6, maxValAnchor), 0.08, 1);
      const barFillP = easeOutExpo(countP) * barRatio;

      const cx = chartArea.x + chartArea.w * 0.5;
      const cy = chartArea.y + chartArea.h * 0.52 + frame.riseOffsetY + slideY;
      const isCompact = chartArea.h < 280;

      ctx.save();
      ctx.globalAlpha *= itemAlpha;

      // Label above counter
      const labelSize = clamp(
        Math.round((isCompact ? 22 : 34) * clamp(chartArea.h / 460, 0.7, 1.25) * fontScale),
        16,
        46
      );
      const labelY = cy - (isCompact ? chartArea.h * 0.28 : Math.min(chartArea.h * 0.25, 130));

      ctx.font = `700 ${labelSize}px '${fontFamily}', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (bgMode === 'green') {
        ctx.shadowBlur = 0;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, labelSize * 0.12);
        ctx.strokeStyle = '#071018';
        ctx.strokeText(row.label, cx, labelY);
        ctx.fillStyle = '#FFFFFF';
      } else {
        ctx.fillStyle = bgMode === 'black' ? '#E2E8F0' : '#CBD5E1';
      }
      ctx.fillText(row.label, cx, labelY);

      // Giant odometer readout
      const numSize = clamp(
        Math.round((isCompact ? 68 : 138) * clamp(Math.min(chartArea.w / 820, chartArea.h / 480), 0.65, 1.3) * fontScale),
        34,
        178
      );
      const numColor = '#FFFFFF';
      drawOdometerValue(ctx, row.value, countP, format, {
        x: cx,
        y: cy,
        fontSize: numSize,
        fontFamily,
        fontWeight: 900,
        color: numColor,
        unitColor: rowColor,
        bgMode,
        align: 'center',
        maxWidth: chartArea.w * 0.88,
        seed: custom.seed,
        rowIdx: i,
      });

      // Delta chip + Thin Progress Bar underneath
      const belowY = cy + numSize * 0.62;
      if (row.delta && row.delta.trim()) {
        const deltaAlpha = easeOutCubic(progress(t, startT + schedule.countDuration * 0.45, endT));
        drawStatsDeltaChip(
          ctx,
          row.delta,
          cx,
          belowY,
          clamp(Math.round(labelSize * 0.56), 12, 24),
          fontFamily,
          deltaAlpha,
          bgMode,
          'center'
        );
      }

      // Thin progress bar underneath
      const barW = Math.min(chartArea.w * 0.62, 540);
      const barH = 8;
      const barX = cx - barW * 0.5;
      const barY = belowY + (row.delta && row.delta.trim() ? labelSize * 0.92 : 6);
      const radius = barH * 0.5;

      if (bgMode === 'green') {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#071018';
        ctx.beginPath();
        ctx.roundRect(barX + 2, barY + 2, barW, barH, radius);
        ctx.fill();
        ctx.fillStyle = '#1E293B';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, radius);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, barH, radius);
        ctx.fill();
      }

      const filledW = Math.max(barH, barW * barFillP);
      if (filledW > 1) {
        if (bgMode === 'green') {
          ctx.fillStyle = rowColor;
        } else {
          const bGrad = ctx.createLinearGradient(barX + barW, barY, barX + barW - filledW, barY);
          bGrad.addColorStop(0, rowColor);
          bGrad.addColorStop(1, mixHexColor(rowColor, '#FFFFFF', 0.35));
          ctx.fillStyle = bGrad;
        }
        ctx.beginPath();
        // Fill RTL from right to left
        ctx.roundRect(barX + barW - filledW, barY, filledW, barH, radius);
        ctx.fill();
      }

      // Sequence indicator dots when > 1 row
      if (rows.length > 1) {
        const dotsY = barY + barH + 18;
        const dotGap = 14;
        const startDotsX = cx + ((rows.length - 1) * dotGap) * 0.5;
        for (let d = 0; d < rows.length; d++) {
          const dx = startDotsX - d * dotGap; // RTL index order
          const isAct = d === i;
          ctx.fillStyle = isAct ? rowColor : bgMode === 'green' ? '#1E293B' : 'rgba(255,255,255,0.28)';
          ctx.beginPath();
          ctx.arc(dx, dotsY, isAct ? 4.5 : 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();
    }
  } else {
    // Grid of up to 4 giant mini-counters
    const gridRows = rows.slice(0, 4);
    const grid = computeCardRowGrid(gridRows.length, chartArea, 4);

    gridRows.forEach((row, idx) => {
      const colIdx = idx % grid.cols;
      const rowIdx = Math.floor(idx / grid.cols);
      // RTL grid placement (right-to-left)
      const visualCol = grid.cols - 1 - colIdx;
      const cardX = chartArea.x + visualCol * (grid.cellW + grid.gap);
      const cardY = chartArea.y + rowIdx * (grid.cellH + grid.gap) + frame.riseOffsetY;

      const startT = schedule.rowTimes[idx] ?? schedule.introDuration;
      const endT = schedule.countEnd[idx] ?? startT + schedule.countDuration;
      const cardIn = easeOutBack(progress(t, Math.max(0.05, startT - 0.15), startT + 0.3));
      const countP = clamp(progress(t, startT, endT), 0, 1);
      const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_COUNTER_CONFIG.lightPalette);

      ctx.save();
      ctx.globalAlpha *= clamp(cardIn, 0, 1);
      const cx = cardX + grid.cellW * 0.5;
      const cy = cardY + grid.cellH * 0.5;
      const s = lerp(0.88, 1.0, cardIn);
      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.translate(-cx, -cy);

      const radius = Math.min(20, Math.min(grid.cellW, grid.cellH) * 0.1);
      drawStatsSolidCard(ctx, cardX, cardY, grid.cellW, grid.cellH, radius, bgMode, rowColor, {
        harmonizeBackground: custom.harmonizeBackground === true,
      });

      const pad = Math.min(grid.cellW, grid.cellH) * 0.09;
      const lblSize = clamp(Math.round(Math.min(grid.cellH * 0.16, 28) * fontScale), 13, 32);
      ctx.font = `700 ${lblSize}px '${fontFamily}', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bgMode === 'green' ? '#FFFFFF' : '#CBD5E1';
      ctx.fillText(row.label, cx, cardY + pad + lblSize * 0.7, grid.cellW - pad * 2);

      const numSize = clamp(
        Math.round(Math.min(grid.cellH * 0.34, grid.cellW * 0.24) * fontScale),
        24,
        96
      );
      drawOdometerValue(ctx, row.value, countP, format, {
        x: cx,
        y: cardY + grid.cellH * 0.52,
        fontSize: numSize,
        fontFamily,
        fontWeight: 900,
        color: '#FFFFFF',
        unitColor: rowColor,
        bgMode,
        align: 'center',
        maxWidth: grid.cellW - pad * 2,
        seed: custom.seed,
        rowIdx: idx,
      });

      if (row.delta && row.delta.trim()) {
        const dAlpha = easeOutCubic(progress(t, startT + schedule.countDuration * 0.45, endT));
        drawStatsDeltaChip(
          ctx,
          row.delta,
          cx,
          cardY + grid.cellH - pad - 20,
          clamp(Math.round(lblSize * 0.65), 11, 20),
          fontFamily,
          dAlpha,
          bgMode,
          'center'
        );
      }

      // Bottom thin progress track inside card
      const barW = grid.cellW - pad * 2;
      const barH = 5;
      const barX = cardX + pad;
      const barY = cardY + grid.cellH - pad * 0.75;
      const barRatio = clamp(Math.abs(row.value) / Math.max(1e-6, maxValAnchor), 0.08, 1);
      const fillW = Math.max(barH, barW * easeOutExpo(countP) * barRatio);
      ctx.fillStyle = bgMode === 'green' ? '#1E293B' : 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, barH, barH * 0.5);
      ctx.fill();
      ctx.fillStyle = rowColor;
      ctx.beginPath();
      ctx.roundRect(barX + barW - fillW, barY, fillW, barH, barH * 0.5);
      ctx.fill();

      ctx.restore();
    });
  }

  ctx.restore();
};

export function getNumCounterEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_counter');
}
