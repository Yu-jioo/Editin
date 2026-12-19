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
  drawOdometerValue,
  drawStatsDeltaChip,
  drawStatsExitTransformStart,
  drawStatsSolidCard,
  drawStatsTitleAndSource,
  getStatsEventTimes,
  prepareStatsFrame,
  resolveStatRowColor,
  toDigitAlphabet,
} from './statsCore';

export const NUM_DONUT_CONFIG: StyleMetadata = {
  id: 'num_donut',
  mode: 'stats',
  nameAr: 'دونات ولوحة',
  nameEn: 'Donut & Legend',
  descriptionAr: 'قطاعات دائرية تتعاقب مع إبراز القطاع النشط وإجمالي مركزي ووسيلة إيضاح',
  defaultAccent: '#818CF8',
  defaultKeywordColor: '#FDE047',
  defaultQuoteFont: 'Cairo',
  defaultAuthorFont: 'Tajawal',
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'style',
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    accent: '#818CF8',
    keyword: '#FDE047',
    surfaceBg: '#0F172A',
    border: '#818CF8',
  },
};

function drawDonutStageBackground(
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
  bg.addColorStop(0, harmonizeBackdropHex('#0B1126', accent, 0.3, harmonizeBg));
  bg.addColorStop(1, harmonizeBackdropHex('#171B3A', accent, 0.36, harmonizeBg));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.78,
      centerA: [0.5, 0.5],
      centerB: [0.22, 0.24],
    });
  } else {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.48);
    glow.addColorStop(0, hexToRgba(accent, 0.16));
    glow.addColorStop(1, 'rgba(11, 17, 38, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
}

export const renderNumDonut: PureStyleRenderer = (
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
    'num_donut',
    NUM_DONUT_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, accent, rows, format, schedule, fontFamily, fontScale } = frame;

  drawDonutStageBackground(ctx, W, H, bgMode, accent, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_DONUT_CONFIG.lightPalette!);

  const visibleRows = rows.slice(0, 8);
  const mags = visibleRows.map((r) => Math.max(0.001, Math.abs(r.value)));
  const totalSum = mags.reduce((acc, v) => acc + v, 0);
  const rawTotalSum = visibleRows.reduce((acc, r) => acc + r.value, 0);
  const isGreen = bgMode === 'green';

  drawStatsExitTransformStart(ctx, frame);

  // Side legend in 16:9 / wide regions; below in 9:16 or vertical columns
  const sideLegend = custom.format === '16:9' && chartArea.w > chartArea.h * 1.18;

  const donutCenter = sideLegend
    ? {
        cx: chartArea.x + chartArea.w * 0.28,
        cy: chartArea.y + chartArea.h * 0.5 + frame.riseOffsetY,
        outerR: Math.min(chartArea.w * 0.24, chartArea.h * 0.44),
      }
    : {
        cx: chartArea.x + chartArea.w * 0.5,
        cy: chartArea.y + chartArea.h * 0.34 + frame.riseOffsetY,
        outerR: Math.min(chartArea.w * 0.36, chartArea.h * 0.3),
      };

  const innerR = donutCenter.outerR * 0.56;
  const donutEnter = easeOutBack(progress(t, 0.05, schedule.introDuration));
  const animatedOuterR = donutCenter.outerR * lerp(0.84, 1.0, donutEnter);
  const animatedInnerR = innerR * lerp(0.84, 1.0, donutEnter);

  // Base donut background backing disc
  ctx.save();
  if (isGreen) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.arc(donutCenter.cx + 5, donutCenter.cy + 5, animatedOuterR + 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.arc(donutCenter.cx, donutCenter.cy, animatedOuterR + 4, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.beginPath();
    ctx.arc(donutCenter.cx, donutCenter.cy, animatedOuterR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sequential segment sweep from intro -> lastCountEnd
  const sweepTotalSpan = Math.max(0.8, schedule.lastCountEnd - schedule.introDuration);
  const segSpan = sweepTotalSpan / Math.max(1, visibleRows.length);
  let cursorAngle = -Math.PI * 0.5;
  const fullCircle = Math.PI * 2;
  const gapAngle = visibleRows.length > 1 ? 0.025 : 0;

  let activeSegIdx = -1;
  visibleRows.forEach((_, idx) => {
    const sStart = schedule.introDuration + idx * segSpan;
    const sEnd = sStart + segSpan;
    if (t >= sStart && t <= sEnd + 0.15) activeSegIdx = idx;
  });

  visibleRows.forEach((row, idx) => {
    const frac = mags[idx] / Math.max(1e-6, totalSum);
    const fullSweep = Math.max(0.02, frac * fullCircle - gapAngle);
    const sStart = schedule.introDuration + idx * segSpan;
    const sEnd = sStart + segSpan;
    const segP = easeInOutCubic(progress(t, sStart, sEnd));
    const curSweep = fullSweep * segP;

    const midAngle = cursorAngle + fullSweep * 0.5;
    const popWeight =
      activeSegIdx === idx
        ? Math.sin(clamp(progress(t, sStart, sEnd + 0.18), 0, 1) * Math.PI)
        : 0;
    const radialOffset = popWeight * Math.min(12, animatedOuterR * 0.08);
    const segCx = donutCenter.cx + Math.cos(midAngle) * radialOffset;
    const segCy = donutCenter.cy + Math.sin(midAngle) * radialOffset;
    const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_DONUT_CONFIG.lightPalette);

    if (curSweep > 0.005) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(segCx, segCy, animatedOuterR, cursorAngle, cursorAngle + curSweep);
      ctx.arc(segCx, segCy, animatedInnerR, cursorAngle + curSweep, cursorAngle, true);
      ctx.closePath();

      if (isGreen) {
        ctx.shadowBlur = 0;
        ctx.fillStyle = rowColor;
      } else {
        const g = ctx.createRadialGradient(segCx, segCy, animatedInnerR, segCx, segCy, animatedOuterR);
        g.addColorStop(0, mixHexColor(rowColor, '#0F172A', 0.18));
        g.addColorStop(1, mixHexColor(rowColor, '#FFFFFF', 0.15));
        ctx.fillStyle = g;
      }
      ctx.fill();

      ctx.strokeStyle = isGreen ? '#071018' : 'rgba(15, 23, 42, 0.65)';
      ctx.lineWidth = isGreen ? 2.2 : 1.5;
      ctx.stroke();
      ctx.restore();
    }

    cursorAngle += frac * fullCircle;
  });

  // Inner center total counter
  const totalP = clamp(progress(t, schedule.introDuration, schedule.lastCountEnd), 0, 1);
  const centerLblSize = clamp(Math.round(animatedInnerR * 0.24 * fontScale), 11, 22);
  ctx.save();
  ctx.font = `700 ${centerLblSize}px '${fontFamily}', sans-serif`;
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('الإجمالي', donutCenter.cx, donutCenter.cy - animatedInnerR * 0.28);

  drawOdometerValue(ctx, rawTotalSum, totalP, format, {
    x: donutCenter.cx,
    y: donutCenter.cy + animatedInnerR * 0.12,
    fontSize: clamp(Math.round(animatedInnerR * 0.56 * fontScale), 18, 56),
    fontFamily,
    fontWeight: 900,
    color: '#FFFFFF',
    unitColor: accent,
    bgMode: isGreen ? 'style' : bgMode, // inside dark backing disc already
    align: 'center',
    maxWidth: animatedInnerR * 1.65,
    seed: custom.seed,
    rowIdx: 99,
  });
  ctx.restore();

  // Legend chips (side in 16:9, below in 9:16 or vertical bands)
  const legendBox = sideLegend
    ? {
        x: chartArea.x + chartArea.w * 0.54,
        y: chartArea.y + chartArea.h * 0.08 + frame.riseOffsetY,
        w: chartArea.w * 0.45,
        h: chartArea.h * 0.84,
      }
    : {
        x: chartArea.x + chartArea.w * 0.02,
        y: chartArea.y + chartArea.h * 0.67 + frame.riseOffsetY,
        w: chartArea.w * 0.96,
        h: chartArea.h * 0.31,
      };

  const cols = sideLegend ? (visibleRows.length > 5 ? 2 : 1) : visibleRows.length <= 2 ? visibleRows.length : 2;
  const rowsGrid = Math.ceil(visibleRows.length / cols);
  const gap = Math.round(Math.min(legendBox.w, legendBox.h) * 0.04);
  const chipW = (legendBox.w - gap * (cols - 1)) / cols;
  const chipH = clamp((legendBox.h - gap * (rowsGrid - 1)) / rowsGrid, 28, 74);

  visibleRows.forEach((row, idx) => {
    const col = idx % cols;
    const rIdx = Math.floor(idx / cols);
    const visCol = cols - 1 - col; // RTL grid order
    const x = legendBox.x + visCol * (chipW + gap);
    const y = legendBox.y + rIdx * (chipH + gap);

    const startT = schedule.rowTimes[idx] ?? schedule.introDuration;
    const endT = schedule.countEnd[idx] ?? startT + schedule.countDuration;
    const inA = easeOutCubic(progress(t, Math.max(0.05, startT - 0.14), startT + 0.25));
    const countP = clamp(progress(t, startT, endT), 0, 1);
    const rowColor = resolveStatRowColor(row, idx, custom, bgMode, NUM_DONUT_CONFIG.lightPalette);
    const pct = Math.round((mags[idx] / Math.max(1e-6, totalSum)) * 100);
    const pctText = `${toDigitAlphabet(String(pct), format.digits)}%`;

    ctx.save();
    ctx.globalAlpha *= inA;
    drawStatsSolidCard(ctx, x, y, chipW, chipH, Math.min(12, chipH * 0.28), bgMode, rowColor, {
      highlighted: activeSegIdx === idx,
      harmonizeBackground: custom.harmonizeBackground === true,
    });

    const cy = y + chipH * 0.5;
    const textPx = clamp(Math.round(Math.min(chipH * 0.42, 22) * fontScale), 11, 24);

    // Color swatch on right edge (RTL)
    const dotX = x + chipW - textPx * 0.85;
    ctx.fillStyle = rowColor;
    ctx.beginPath();
    ctx.arc(dotX, cy, Math.max(4, textPx * 0.26), 0, Math.PI * 2);
    ctx.fill();

    // Percentage chip + Label on right, value on left
    ctx.font = `700 ${textPx}px '${fontFamily}', sans-serif`;
    ctx.fillStyle = '#F8FAFC';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(row.label, dotX - textPx * 0.55, cy, chipW * 0.45);

    ctx.font = `800 ${Math.round(textPx * 0.92)}px '${fontFamily}', sans-serif`;
    ctx.fillStyle = mixHexColor(rowColor, '#FFFFFF', 0.28);
    ctx.textAlign = 'left';
    ctx.fillText(pctText, x + textPx * 0.55, cy);

    const pctW = ctx.measureText(pctText).width + textPx * 0.8;
    drawOdometerValue(ctx, row.value, countP, format, {
      x: x + textPx * 0.55 + pctW,
      y: cy,
      fontSize: Math.round(textPx * 0.95),
      fontFamily,
      fontWeight: 700,
      color: '#CBD5E1',
      unitColor: rowColor,
      bgMode: isGreen ? 'style' : bgMode,
      align: 'left',
      maxWidth: chipW * 0.3,
      seed: custom.seed,
      rowIdx: idx,
    });

    if (row.delta && row.delta.trim() && chipW > 220) {
      drawStatsDeltaChip(
        ctx,
        row.delta,
        x + chipW * 0.5,
        y + chipH * 0.16,
        Math.max(9, Math.round(textPx * 0.55)),
        fontFamily,
        countP,
        bgMode,
        'center'
      );
    }

    ctx.restore();
  });

  ctx.restore();
};

export function getNumDonutEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_donut');
}
