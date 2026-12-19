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
import { harmonizeBackdropHex, paintHarmonizedCanvasGlow } from '../utils/themeHarmony';
import {
  computeCardRowGrid,
  drawOdometerValue,
  drawStatsDeltaChip,
  drawStatsExitTransformStart,
  drawStatsTitleAndSource,
  getStatsEventTimes,
  prepareStatsFrame,
  resolveStatRowColor,
} from './statsCore';

export const NUM_RINGS_CONFIG: StyleMetadata = {
  id: 'num_rings',
  mode: 'stats',
  nameAr: 'حلقات النسبة',
  nameEn: 'Progress Rings',
  descriptionAr: 'حلقات دائرية متدرجة مع عدّاد مركزي ووضع متداخل اختياري',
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

function drawRingsStageBackground(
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

  // Dark slate background harmonized with accent and radial glow
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, harmonizeBackdropHex('#0B1120', accent, 0.3, harmonizeBg));
  bgGrad.addColorStop(1, harmonizeBackdropHex('#111827', accent, 0.36, harmonizeBg));
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.78,
      centerA: [0.5, 0.5],
      centerB: [0.8, 0.24],
    });
  } else {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.48);
    glow.addColorStop(0, hexToRgba(accent, 0.16));
    glow.addColorStop(0.55, hexToRgba('#1E293B', 0.2));
    glow.addColorStop(1, 'rgba(11, 17, 32, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
}

export const renderNumRings: PureStyleRenderer = (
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
    'num_rings',
    NUM_RINGS_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, accent, rows, format, schedule, fontFamily, fontScale } = frame;

  drawRingsStageBackground(ctx, W, H, bgMode, accent, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_RINGS_CONFIG.lightPalette!);

  const visibleRows = rows.slice(0, 4);
  const autoMax = Math.max(
    100,
    ...visibleRows.map((r) => Math.abs(r.value)),
    1
  );
  const maxVal = format.maxValue && format.maxValue > 0 ? format.maxValue : autoMax;
  const concentric = Boolean(custom.statsRingsConcentric) && visibleRows.length > 1;
  const isGreen = bgMode === 'green';

  drawStatsExitTransformStart(ctx, frame);

  if (concentric) {
    // Nested concentric rings + crisp RTL legend beside (or below if narrow/tall)
    const horizontalSplit = chartArea.w > chartArea.h * 1.25;
    const ringsBox = horizontalSplit
      ? {
          cx: chartArea.x + chartArea.w * 0.31,
          cy: chartArea.y + chartArea.h * 0.5 + frame.riseOffsetY,
          rMax: Math.min(chartArea.w * 0.28, chartArea.h * 0.45),
        }
      : {
          cx: chartArea.x + chartArea.w * 0.5,
          cy: chartArea.y + chartArea.h * 0.36 + frame.riseOffsetY,
          rMax: Math.min(chartArea.w * 0.36, chartArea.h * 0.32),
        };

    const ringCount = visibleRows.length;
    const ringBand = Math.max(10, (ringsBox.rMax * 0.64) / ringCount);
    const strokeW = clamp(ringBand * 0.68, 8, 34);
    const startAngle = -Math.PI * 0.5;

    for (let i = 0; i < ringCount; i++) {
      const row = visibleRows[i];
      const radius = ringsBox.rMax - i * ringBand - strokeW * 0.5;
      if (radius <= 10) continue;

      const startT = schedule.rowTimes[i] ?? schedule.introDuration;
      const endT = schedule.countEnd[i] ?? startT + schedule.countDuration;
      const countP = clamp(progress(t, startT, endT), 0, 1);
      const sweepRatio = clamp(Math.abs(row.value) / maxVal, 0.03, 1);
      const sweepAngle = Math.PI * 2 * sweepRatio * easeInOutCubic(countP);
      const rowColor = resolveStatRowColor(row, i, custom, bgMode, NUM_RINGS_CONFIG.lightPalette);

      ctx.save();
      ctx.lineWidth = strokeW;
      ctx.lineCap = 'round';

      if (isGreen) {
        ctx.shadowBlur = 0;
        // Hard offset shadow ring
        ctx.strokeStyle = '#071018';
        ctx.beginPath();
        ctx.arc(ringsBox.cx + 4, ringsBox.cy + 4, radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(ringsBox.cx, ringsBox.cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (sweepAngle > 0.01) {
          ctx.strokeStyle = rowColor;
          ctx.beginPath();
          ctx.arc(ringsBox.cx, ringsBox.cy, radius, startAngle, startAngle + sweepAngle);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = bgMode === 'black' ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.16)';
        ctx.beginPath();
        ctx.arc(ringsBox.cx, ringsBox.cy, radius, 0, Math.PI * 2);
        ctx.stroke();

        if (sweepAngle > 0.01) {
          const g = ctx.createLinearGradient(
            ringsBox.cx - radius,
            ringsBox.cy - radius,
            ringsBox.cx + radius,
            ringsBox.cy + radius
          );
          g.addColorStop(0, rowColor);
          g.addColorStop(1, mixHexColor(rowColor, '#FFFFFF', 0.36));
          ctx.strokeStyle = g;
          ctx.beginPath();
          ctx.arc(ringsBox.cx, ringsBox.cy, radius, startAngle, startAngle + sweepAngle);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // Center readout in innermost circle = lead (first) row
    const innerR = Math.max(24, ringsBox.rMax - ringCount * ringBand);
    const leadP = clamp(progress(t, schedule.rowTimes[0] ?? 0.6, schedule.countEnd[0] ?? 2.4), 0, 1);
    drawOdometerValue(ctx, visibleRows[0].value, leadP, format, {
      x: ringsBox.cx,
      y: ringsBox.cy,
      fontSize: clamp(Math.round(innerR * 0.56 * fontScale), 16, 46),
      fontFamily,
      fontWeight: 900,
      color: '#FFFFFF',
      unitColor: resolveStatRowColor(visibleRows[0], 0, custom, bgMode, NUM_RINGS_CONFIG.lightPalette),
      bgMode,
      align: 'center',
      maxWidth: innerR * 1.7,
      seed: custom.seed,
      rowIdx: 0,
    });

    // Legend list on the right (horizontalSplit) or below
    const legendArea = horizontalSplit
      ? {
          x: chartArea.x + chartArea.w * 0.58,
          y: chartArea.y + chartArea.h * 0.14 + frame.riseOffsetY,
          w: chartArea.w * 0.4,
          h: chartArea.h * 0.72,
        }
      : {
          x: chartArea.x + chartArea.w * 0.06,
          y: chartArea.y + chartArea.h * 0.72 + frame.riseOffsetY,
          w: chartArea.w * 0.88,
          h: chartArea.h * 0.25,
        };

    const legRowH = legendArea.h / ringCount;
    visibleRows.forEach((row, idx) => {
      const startT = schedule.rowTimes[idx] ?? schedule.introDuration;
      const endT = schedule.countEnd[idx] ?? startT + schedule.countDuration;
      const countP = clamp(progress(t, startT, endT), 0, 1);
      const inA = easeOutCubic(progress(t, Math.max(0.05, startT - 0.15), startT + 0.25));
      const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_RINGS_CONFIG.lightPalette);
      const ry = legendArea.y + (idx + 0.5) * legRowH;
      const lblPx = clamp(Math.round(Math.min(legRowH * 0.36, 28) * fontScale), 13, 30);

      ctx.save();
      ctx.globalAlpha *= inA;

      if (isGreen) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = '#071018';
        ctx.beginPath();
        ctx.roundRect(legendArea.x + 3, ry - legRowH * 0.38 + 3, legendArea.w, legRowH * 0.76, 10);
        ctx.fill();
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(legendArea.x, ry - legRowH * 0.38, legendArea.w, legRowH * 0.76, 10);
        ctx.fill();
        ctx.strokeStyle = rowColor;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.66)';
        ctx.beginPath();
        ctx.roundRect(legendArea.x, ry - legRowH * 0.38, legendArea.w, legRowH * 0.76, 10);
        ctx.fill();
        ctx.strokeStyle = hexToRgba(rowColor, 0.36);
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      // Color dot on the right (RTL)
      const dotX = legendArea.x + legendArea.w - lblPx * 0.9;
      ctx.fillStyle = rowColor;
      ctx.beginPath();
      ctx.arc(dotX, ry, Math.max(5, lblPx * 0.24), 0, Math.PI * 2);
      ctx.fill();

      // Label aligned right
      ctx.font = `700 ${lblPx}px '${fontFamily}', sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillText(row.label, dotX - lblPx * 0.65, ry, legendArea.w * 0.48);

      // Value aligned left
      drawOdometerValue(ctx, row.value, countP, format, {
        x: legendArea.x + lblPx * 0.55,
        y: ry,
        fontSize: Math.round(lblPx * 1.1),
        fontFamily,
        fontWeight: 800,
        color: '#FFFFFF',
        unitColor: rowColor,
        bgMode,
        align: 'left',
        maxWidth: legendArea.w * 0.34,
        seed: custom.seed,
        rowIdx: idx,
      });

      ctx.restore();
    });
  } else {
    // 1-4 individual donut rings laid out cleanly in grid
    const grid = computeCardRowGrid(visibleRows.length, chartArea, 4);

    visibleRows.forEach((row, idx) => {
      const colIdx = idx % grid.cols;
      const rowIdx = Math.floor(idx / grid.cols);
      const visualCol = grid.cols - 1 - colIdx; // RTL order
      const cellX = chartArea.x + visualCol * (grid.cellW + grid.gap);
      const cellY = chartArea.y + rowIdx * (grid.cellH + grid.gap) + frame.riseOffsetY;

      const startT = schedule.rowTimes[idx] ?? schedule.introDuration;
      const endT = schedule.countEnd[idx] ?? startT + schedule.countDuration;
      const cardIn = easeOutBack(progress(t, Math.max(0.05, startT - 0.16), startT + 0.3));
      const countP = clamp(progress(t, startT, endT), 0, 1);
      const sweepRatio = clamp(Math.abs(row.value) / maxVal, 0.03, 1);
      const sweepAngle = Math.PI * 2 * sweepRatio * easeInOutCubic(countP);
      const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_RINGS_CONFIG.lightPalette);

      ctx.save();
      ctx.globalAlpha *= clamp(cardIn, 0, 1);
      const hasDelta = Boolean(row.delta && row.delta.trim());
      const footerH = Math.min(grid.cellH * (hasDelta ? 0.3 : 0.22), 78);
      const ringRadius = Math.max(
        22,
        Math.min(grid.cellW * 0.42, (grid.cellH - footerH) * 0.46)
      );
      const strokeW = clamp(ringRadius * 0.2, 7, 26);
      const cx = cellX + grid.cellW * 0.5;
      const cy = cellY + (grid.cellH - footerH) * 0.52;
      const s = lerp(0.86, 1.0, cardIn);

      ctx.translate(cx, cy);
      ctx.scale(s, s);
      ctx.translate(-cx, -cy);

      const startAngle = -Math.PI * 0.5;
      ctx.lineWidth = strokeW;
      ctx.lineCap = 'round';

      if (isGreen) {
        ctx.shadowBlur = 0;
        // Hard offset shadow + dark solid ring track + flat inner backing disc for readable digits
        ctx.fillStyle = 'rgba(7, 16, 24, 0.88)';
        ctx.beginPath();
        ctx.arc(cx + 5, cy + 5, ringRadius + strokeW * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius + strokeW * 0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#1E293B';
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (sweepAngle > 0.01) {
          ctx.strokeStyle = rowColor;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, startAngle, startAngle + sweepAngle);
          ctx.stroke();
        }
      } else {
        ctx.strokeStyle = bgMode === 'black' ? 'rgba(255,255,255,0.12)' : 'rgba(148,163,184,0.18)';
        ctx.beginPath();
        ctx.arc(cx, cy, ringRadius, 0, Math.PI * 2);
        ctx.stroke();

        if (sweepAngle > 0.01) {
          const g = ctx.createLinearGradient(
            cx - ringRadius,
            cy - ringRadius,
            cx + ringRadius,
            cy + ringRadius
          );
          g.addColorStop(0, rowColor);
          g.addColorStop(1, mixHexColor(rowColor, '#FFFFFF', 0.36));
          ctx.strokeStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, ringRadius, startAngle, startAngle + sweepAngle);
          ctx.stroke();
        }
      }

      // Center odometer number inside ring
      const numSize = clamp(Math.round(ringRadius * 0.54 * fontScale), 16, 74);
      drawOdometerValue(ctx, row.value, countP, format, {
        x: cx,
        y: cy,
        fontSize: numSize,
        fontFamily,
        fontWeight: 900,
        color: '#FFFFFF',
        unitColor: rowColor,
        bgMode,
        align: 'center',
        maxWidth: ringRadius * 1.56,
        seed: custom.seed,
        rowIdx: idx,
      });

      // Label below ring
      const lblSize = clamp(Math.round(Math.min(grid.cellH * 0.12, 26) * fontScale), 13, 28);
      const lblY = cy + ringRadius + strokeW * 0.65 + lblSize * 0.72;
      ctx.font = `700 ${lblSize}px '${fontFamily}', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      if (isGreen) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, lblSize * 0.14);
        ctx.strokeStyle = '#071018';
        ctx.strokeText(row.label, cx, lblY, grid.cellW * 0.92);
      }
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(row.label, cx, lblY, grid.cellW * 0.92);

      if (hasDelta) {
        const dAlpha = easeOutCubic(progress(t, startT + schedule.countDuration * 0.45, endT));
        drawStatsDeltaChip(
          ctx,
          row.delta,
          cx,
          lblY + lblSize * 1.15,
          clamp(Math.round(lblSize * 0.58), 10, 18),
          fontFamily,
          dAlpha,
          bgMode,
          'center'
        );
      }

      ctx.restore();
    });
  }

  ctx.restore();
};

export function getNumRingsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_rings');
}
