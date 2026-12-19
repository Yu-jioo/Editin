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
  formatStatsValueParts,
  getStatsEventTimes,
  prepareStatsFrame,
  resolveStatRowColor,
} from './statsCore';

export const NUM_LINE_CONFIG: StyleMetadata = {
  id: 'num_line',
  mode: 'stats',
  nameAr: 'خط بياني',
  nameEn: 'Smooth Line Chart',
  descriptionAr: 'منحنى بياني سلس مع نقطة متابعة متوهجة واتجاه عربي من اليمين لليسار',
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

interface ChartPoint {
  x: number;
  y: number;
  value: number;
  label: string;
  delta?: string;
}

/**
 * Fritsch–Carlson monotone cubic Hermite interpolation sampled smoothly into polyline vertices
 * with cumulative arc length so we can trim accurately to any fraction [0..1].
 */
function buildMonotoneSplineSamples(pts: ChartPoint[], samplesPerSeg: number = 22): {
  samples: { x: number; y: number; value: number; cumLen: number }[];
  totalLen: number;
} {
  if (pts.length === 0) return { samples: [], totalLen: 0 };
  if (pts.length === 1) {
    return {
      samples: [{ x: pts[0].x, y: pts[0].y, value: pts[0].value, cumLen: 0 }],
      totalLen: 0,
    };
  }

  const n = pts.length;
  const dx: number[] = [];
  const dy: number[] = [];
  const secant: number[] = [];

  for (let i = 0; i < n - 1; i++) {
    const h = pts[i + 1].x - pts[i].x;
    dx.push(h);
    dy.push(pts[i + 1].y - pts[i].y);
    secant.push(Math.abs(h) > 1e-6 ? (pts[i + 1].y - pts[i].y) / h : 0);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = secant[0];
  m[n - 1] = secant[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (secant[i - 1] * secant[i] <= 0) {
      m[i] = 0;
    } else {
      const w1 = 2 * Math.abs(dx[i]) + Math.abs(dx[i - 1]);
      const w2 = Math.abs(dx[i]) + 2 * Math.abs(dx[i - 1]);
      m[i] = (w1 + w2) / (w1 / secant[i - 1] + w2 / secant[i]);
    }
  }

  // Clamp tangents to preserve monotonicity
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(secant[i]) < 1e-6) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / secant[i];
      const b = m[i + 1] / secant[i];
      const sq = a * a + b * b;
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq);
        m[i] = tau * a * secant[i];
        m[i + 1] = tau * b * secant[i];
      }
    }
  }

  const samples: { x: number; y: number; value: number; cumLen: number }[] = [];
  let cumLen = 0;

  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const h = p1.x - p0.x;
    const steps = i === n - 2 ? samplesPerSeg : samplesPerSeg;
    for (let s = 0; s < (i === n - 2 ? steps + 1 : steps); s++) {
      const u = s / steps;
      const u2 = u * u;
      const u3 = u2 * u;
      const h00 = 2 * u3 - 3 * u2 + 1;
      const h10 = u3 - 2 * u2 + u;
      const h01 = -2 * u3 + 3 * u2;
      const h11 = u3 - u2;

      const sx = lerp(p0.x, p1.x, u);
      const sy = h00 * p0.y + h10 * h * m[i] + h01 * p1.y + h11 * h * m[i + 1];
      const sval = lerp(p0.value, p1.value, u);

      if (samples.length > 0) {
        const prev = samples[samples.length - 1];
        cumLen += Math.hypot(sx - prev.x, sy - prev.y);
      }
      samples.push({ x: sx, y: sy, value: sval, cumLen });
    }
  }

  return { samples, totalLen: cumLen };
}

function drawLineStageBackground(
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

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, harmonizeBackdropHex('#091124', accent, 0.3, harmonizeBg));
  bg.addColorStop(1, harmonizeBackdropHex('#131E3A', accent, 0.36, harmonizeBg));
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accent, {
      intensity: 0.7,
      centerA: [0.5, 0.45],
      centerB: [0.78, 0.76],
    });
  } else {
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.45, 0, W * 0.5, H * 0.45, Math.max(W, H) * 0.48);
    glow.addColorStop(0, hexToRgba(accent, 0.12));
    glow.addColorStop(1, 'rgba(9, 17, 36, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
  }
}

export const renderNumLine: PureStyleRenderer = (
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
    'num_line',
    NUM_LINE_CONFIG.lightPalette!,
    'Cairo'
  );
  const { W, H, chartArea, bgMode, accent, rows, format, schedule, fontFamily, fontScale } = frame;

  drawLineStageBackground(ctx, W, H, bgMode, accent, custom.harmonizeBackground === true);
  drawStatsTitleAndSource(ctx, t, content, custom, frame, NUM_LINE_CONFIG.lightPalette!);

  const visibleRows = rows.slice(0, 12);
  const isGreen = bgMode === 'green';
  const lineColor = resolveStatRowColor(visibleRows[0], 0, custom, bgMode, NUM_LINE_CONFIG.lightPalette);
  const flipAxis = Boolean(custom.statsLineFlipAxis);

  drawStatsExitTransformStart(ctx, frame);

  const isCompact = chartArea.h < 250;
  const labelFontSize = clamp(Math.round((isCompact ? 13 : 19) * fontScale * clamp(chartArea.w / 900, 0.72, 1.15)), 11, 24);
  const yAxisW = clamp(chartArea.w * 0.1, 60, 118);
  const xAxisH = Math.round(labelFontSize * 2.1);
  const topCalloutPad = Math.round(labelFontSize * 2.5);

  const plotX = flipAxis ? chartArea.x + yAxisW : chartArea.x + 18;
  const plotW = Math.max(80, chartArea.w - yAxisW - 24);
  const plotY = chartArea.y + topCalloutPad + frame.riseOffsetY;
  const plotH = Math.max(50, chartArea.h - topCalloutPad - xAxisH);

  // Value bounds
  const vals = visibleRows.map((r) => r.value);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const yMin = rawMin >= 0 ? 0 : rawMin * 1.12;
  const yMaxCandidate = format.maxValue && format.maxValue > 0 ? Math.max(format.maxValue, rawMax) : rawMax;
  const yMax = Math.abs(yMaxCandidate - yMin) < 1e-6 ? yMin + 10 : yMin + (yMaxCandidate - yMin) * 1.12;

  // In green mode, draw a subtle solid chart backing frame so white grid & area stay crisp over chroma key
  if (isGreen) {
    ctx.save();
    ctx.shadowBlur = 0;
    const cardPad = 14;
    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.roundRect(
      chartArea.x - cardPad * 0.3 + 5,
      chartArea.y + frame.riseOffsetY + 5,
      chartArea.w + cardPad * 0.6,
      chartArea.h,
      16
    );
    ctx.fill();
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.roundRect(
      chartArea.x - cardPad * 0.3,
      chartArea.y + frame.riseOffsetY,
      chartArea.w + cardPad * 0.6,
      chartArea.h,
      16
    );
    ctx.fill();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.restore();
  }

  // Faint horizontal grid lines + Y-axis labels
  const gridSteps = isCompact ? 3 : 4;
  ctx.save();
  ctx.font = `600 ${Math.max(10, Math.round(labelFontSize * 0.85))}px '${fontFamily}', sans-serif`;
  ctx.textBaseline = 'middle';
  for (let g = 0; g <= gridSteps; g++) {
    const ratio = g / gridSteps;
    const gy = plotY + plotH * (1 - ratio);
    const tickVal = lerp(yMin, yMax, ratio);
    ctx.strokeStyle = isGreen ? 'rgba(148, 163, 184, 0.25)' : 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();

    const tickStr = formatStatsValueParts(tickVal, { ...format, unit: '', decimals: format.decimals }, yMax).fullText;
    ctx.fillStyle = '#94A3B8';
    ctx.textAlign = flipAxis ? 'right' : 'left';
    const labelX = flipAxis ? plotX - 10 : plotX + plotW + 10;
    ctx.fillText(tickStr, labelX, gy, yAxisW - 14);
  }
  ctx.restore();

  // Build points: default RTL (oldest at right -> newest at left), unless flipAxis is true
  const n = visibleRows.length;
  const pts: ChartPoint[] = visibleRows.map((row, idx) => {
    const fracX = n === 1 ? 0.5 : idx / (n - 1);
    const px = flipAxis
      ? plotX + fracX * plotW
      : plotX + (1 - fracX) * plotW;
    const fracY = clamp((row.value - yMin) / Math.max(1e-6, yMax - yMin), 0, 1);
    const py = plotY + plotH * (1 - fracY);
    return { x: px, y: py, value: row.value, label: row.label, delta: row.delta };
  });

  // Sort ascending by X internally for Fritsch-Carlson spline, then reorder samples along time progression
  const timeToXAsc = pts[0].x <= pts[pts.length - 1].x;
  const xAscPts = timeToXAsc ? pts : [...pts].reverse();
  const { samples: rawAscSamples, totalLen } = buildMonotoneSplineSamples(xAscPts, 24);
  const timeSamples = timeToXAsc
    ? rawAscSamples
    : [...rawAscSamples].reverse().map((s, idx, arr) => ({
        x: s.x,
        y: s.y,
        value: s.value,
        cumLen: idx === 0 ? 0 : totalLen - arr[idx].cumLen,
      }));

  // Draw progress spans from schedule.rowTimes[0] to schedule.lastCountEnd
  const drawStart = schedule.introDuration;
  const drawEnd = Math.max(drawStart + 0.8, schedule.lastCountEnd);
  const lineRatio = easeInOutCubic(progress(t, drawStart, drawEnd));
  const targetLen = totalLen * lineRatio;

  // Collect visible trimmed samples along time direction
  const trimmed: { x: number; y: number; value: number }[] = [];
  if (timeSamples.length > 0) {
    trimmed.push({ x: timeSamples[0].x, y: timeSamples[0].y, value: timeSamples[0].value });
    for (let i = 1; i < timeSamples.length; i++) {
      const prev = timeSamples[i - 1];
      const curr = timeSamples[i];
      if (curr.cumLen <= targetLen) {
        trimmed.push({ x: curr.x, y: curr.y, value: curr.value });
      } else {
        const segLen = Math.max(1e-6, curr.cumLen - prev.cumLen);
        const segP = clamp((targetLen - prev.cumLen) / segLen, 0, 1);
        trimmed.push({
          x: lerp(prev.x, curr.x, segP),
          y: lerp(prev.y, curr.y, segP),
          value: lerp(prev.value, curr.value, segP),
        });
        break;
      }
    }
  }

  // Area fill underneath trimmed spline
  if (trimmed.length >= 2) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(trimmed[0].x, plotY + plotH);
    for (const p of trimmed) {
      ctx.lineTo(p.x, p.y);
    }
    ctx.lineTo(trimmed[trimmed.length - 1].x, plotY + plotH);
    ctx.closePath();
    if (isGreen) {
      ctx.fillStyle = hexToRgba(lineColor, 0.22);
    } else {
      const areaGrad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
      areaGrad.addColorStop(0, hexToRgba(lineColor, 0.36));
      areaGrad.addColorStop(1, hexToRgba(lineColor, 0.01));
      ctx.fillStyle = areaGrad;
    }
    ctx.fill();

    // Crisp smooth stroke
    ctx.beginPath();
    ctx.moveTo(trimmed[0].x, trimmed[0].y);
    for (let i = 1; i < trimmed.length; i++) {
      ctx.lineTo(trimmed[i].x, trimmed[i].y);
    }
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (!isGreen) {
      ctx.shadowColor = hexToRgba(lineColor, 0.45);
      ctx.shadowBlur = 10;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.stroke();
    ctx.restore();
  }

  // Draw point nodes revealed as the line reaches each X
  const labelStride = n > 8 ? 2 : 1;
  pts.forEach((pt, idx) => {
    const ptProgressThreshold = n <= 1 ? 0 : idx / (n - 1);
    const revealed = lineRatio >= ptProgressThreshold - 0.02;
    const nodePop = easeOutCubic(progress(lineRatio, ptProgressThreshold - 0.04, ptProgressThreshold + 0.05));
    const isLast = idx === pts.length - 1;

    if (revealed && nodePop > 0.01) {
      ctx.save();
      const r = clamp(5.5 * nodePop, 3.5, 9);
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lineColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
      ctx.fill();

      // Last-point pulse after draw completes
      if (isLast && lineRatio >= 0.99) {
        const pulseAge = Math.max(0, t - drawEnd);
        const pulsePhase = (pulseAge * 1.1) % 1;
        const pulseR = lerp(r + 3, r + 24, pulsePhase);
        const pulseAlpha = (1 - pulsePhase) * 0.65;
        ctx.strokeStyle = hexToRgba(lineColor, pulseAlpha);
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pulseR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // X-axis label below plot
    if (idx % labelStride === 0 || isLast) {
      const lblAlpha = easeOutCubic(progress(t, 0.1 + idx * 0.06, 0.45 + idx * 0.06));
      ctx.save();
      ctx.globalAlpha *= lblAlpha;
      ctx.font = `600 ${Math.max(10, Math.round(labelFontSize * 0.86))}px '${fontFamily}', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = isLast ? '#FFFFFF' : '#CBD5E1';
      ctx.fillText(pt.label, pt.x, plotY + plotH + 10, (plotW / Math.max(2, n)) * 1.45);
      ctx.restore();
    }
  });

  // Traveling dot + live callout value badge
  if (trimmed.length > 0) {
    const tip = trimmed[trimmed.length - 1];
    ctx.save();
    if (!isGreen) {
      ctx.shadowColor = hexToRgba('#FFFFFF', 0.65);
      ctx.shadowBlur = 12;
    } else {
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Live value callout card cleanly positioned above tip (clamped inside plot bounds)
    const calloutW = 128;
    const calloutH = 36;
    const cx = clamp(tip.x, plotX + calloutW * 0.5, plotX + plotW - calloutW * 0.5);
    const cy = Math.max(plotY - calloutH * 0.6, tip.y - calloutH * 0.92);

    ctx.save();
    if (isGreen) {
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#071018';
      ctx.beginPath();
      ctx.roundRect(cx - calloutW * 0.5 + 3, cy - calloutH * 0.5 + 3, calloutW, calloutH, 8);
      ctx.fill();
      ctx.fillStyle = mixHexColor(lineColor, '#0F172A', 0.25);
    } else {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    }
    ctx.beginPath();
    ctx.roundRect(cx - calloutW * 0.5, cy - calloutH * 0.5, calloutW, calloutH, 8);
    ctx.fill();
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    drawOdometerValue(ctx, tip.value, 1, format, {
      x: cx,
      y: cy,
      fontSize: clamp(Math.round(labelFontSize * 0.98), 12, 24),
      fontFamily,
      fontWeight: 800,
      color: '#FFFFFF',
      unitColor: mixHexColor(lineColor, '#FFFFFF', 0.35),
      bgMode: bgMode === 'green' ? 'style' : bgMode, // callout sits inside dark badge already
      align: 'center',
      maxWidth: calloutW - 14,
      seed: custom.seed,
    });

    // Optional delta chip on last point once line finishes
    const lastPt = pts[pts.length - 1];
    if (lineRatio >= 0.98 && lastPt.delta && lastPt.delta.trim()) {
      const dAlpha = easeOutCubic(progress(t, drawEnd, drawEnd + 0.3));
      drawStatsDeltaChip(
        ctx,
        lastPt.delta,
        cx,
        cy - calloutH * 0.85,
        clamp(Math.round(labelFontSize * 0.58), 10, 15),
        fontFamily,
        dAlpha,
        bgMode,
        'center'
      );
    }
    ctx.restore();
  }

  ctx.restore();
};

export function getNumLineEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStatsEventTimes(ctx, content, custom, size, 'num_line');
}
