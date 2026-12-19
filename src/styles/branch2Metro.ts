import {
  BackgroundMode,
  BranchLayoutMode,
  BranchMetroPalette,
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  TimelineConfig,
} from '../types';
import {
  clamp,
  easeInCubic,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  hexToRgba,
  lerp,
  progress,
  resolveBackgroundMode,
  toArabicIndicDigits,
} from '../utils/math';
import {
  buildBranchTreeLayout,
  BranchNodeGeometry,
  BranchTreeLayoutPlan,
  computePolylineLengths,
  drawBranchNodeText,
  getBranchHighlightAlpha,
  getStandardBranchEventTimes,
  Point2D,
  sampleBranchCamera,
  samplePolylineAtFraction,
  traceTrimmedPolyline,
  withBranchCameraLayer,
} from './branchCore';
import { FLYER_ENGLISH_FONTS, NON_MONO_ARABIC_FONTS } from './flyer_core';
import {
  deriveHarmonizedCardPalette,
  harmonizeBackdropHex,
  paintHarmonizedCanvasGlow,
} from '../utils/themeHarmony';

export const BR_METRO_CONFIG = {
  id: 'br_metro' as const,
  mode: 'branch' as const,
  nameAr: 'خطوط المترو',
  nameEn: 'Illuminated Metro Network',
  descriptionAr:
    'شبكة مترو مضيئة بمسارات 45 درجة متصلة وشارات محطات مدمجة ونبضات قطار متحركة على المسار',
  defaultAccent: '#22D3EE',
  defaultKeywordColor: '#FBBF24',
  defaultQuoteFont: 'Cairo' as const,
  defaultAuthorFont: 'Cairo' as const,
  defaultEnglishQuoteFont: 'Plus Jakarta Sans' as const,
  defaultEnglishAuthorFont: 'Plus Jakarta Sans' as const,
  supportedBackgrounds: ['style', 'green', 'black'] as BackgroundMode[],
  recommendedBackground: 'green' as BackgroundMode,
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#22D3EE',
    keyword: '#FDE047',
    surfaceBg: 'rgba(11, 18, 34, 0.88)',
    border: '#67E8F9',
  },
  allowedFonts: NON_MONO_ARABIC_FONTS,
  allowedEnglishFonts: FLYER_ENGLISH_FONTS,
  supportedBranchLayouts: ['auto', 'radial', 'horizontal', 'vertical'] as BranchLayoutMode[],
};

export const METRO_NEON_PALETTE = [
  '#22D3EE',
  '#A78BFA',
  '#F472B6',
  '#FBBF24',
  '#FB923C',
  '#5EEAD4',
] as const;

export const METRO_PASTEL_PALETTE = [
  '#7DD3FC',
  '#C4B5FD',
  '#F9A8D4',
  '#FDE68A',
  '#FDBA74',
  '#99F6E4',
] as const;

// Non-green flat equivalents used in GREEN chroma-key mode so lines never key out
const METRO_GREEN_SAFE_PALETTE = [
  '#38BDF8',
  '#A78BFA',
  '#F472B6',
  '#FBBF24',
  '#FB923C',
  '#60A5FA',
] as const;

export function resolveBranchMetroPalette(
  custom?: Partial<StyleCustomization> | BranchMetroPalette | null
): BranchMetroPalette {
  const raw =
    typeof custom === 'string'
      ? custom
      : custom?.branchMetroPalette;
  if (raw === 'pastel' || raw === 'duotone' || raw === 'neon') {
    return raw;
  }
  return 'neon';
}

export function resolveBranchMetroTrainPulse(
  custom?: Partial<StyleCustomization> | null
): boolean {
  return custom?.branchMetroTrainPulse !== false;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = (hex || '#22D3EE').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [34, 211, 238];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const ch = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${ch(r)}${ch(g)}${ch(b)}`;
}

function mixHex(hexA: string, hexB: string, ratio: number): string {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  return rgbToHex(lerp(r1, r2, ratio), lerp(g1, g2, ratio), lerp(b1, b2, ratio));
}

function isGreenishHex(hex: string): boolean {
  const [r, g, b] = parseHexRgb(hex);
  return g > 145 && g > r * 1.18 && g >= b * 0.95;
}

export function getMetroLineColors(
  paletteMode: BranchMetroPalette,
  accentColor: string,
  isGreen: boolean,
  isBlack: boolean
): string[] {
  let base: string[];
  if (paletteMode === 'pastel') {
    base = [...METRO_PASTEL_PALETTE];
  } else if (paletteMode === 'duotone') {
    const safeAccent = isGreen && isGreenishHex(accentColor) ? '#38BDF8' : accentColor || '#22D3EE';
    const lightTint = mixHex(safeAccent, '#FFFFFF', 0.42);
    const coolTint = mixHex(safeAccent, '#C4B5FD', 0.45);
    const warmTint = mixHex(safeAccent, '#FDE68A', 0.36);
    const softTint = mixHex(safeAccent, '#E0F2FE', 0.56);
    const deepTint = mixHex(safeAccent, '#60A5FA', 0.38);
    base = [safeAccent, lightTint, coolTint, softTint, deepTint, warmTint];
  } else {
    base = [...METRO_NEON_PALETTE];
  }

  if (isGreen) {
    return base.map((c, idx) =>
      isGreenishHex(c) ? METRO_GREEN_SAFE_PALETTE[idx % METRO_GREEN_SAFE_PALETTE.length] : c
    );
  }
  if (isBlack) {
    return base.map((c) => mixHex(c, '#FFFFFF', 0.18));
  }
  return base;
}

const BR_METRO_LAYOUT_OPTS = {
  styleId: 'br_metro' as const,
  allowedArabicFonts: NON_MONO_ARABIC_FONTS,
  defaultArabicFont: 'Cairo' as const,
  defaultEnglishFont: 'Plus Jakarta Sans' as const,
  fontWeight: 700,
  lineHeightRatio: 1.42,
  minRootFont: 26,
  maxRootFont: 44,
  minBranchFont: 20,
  maxBranchFont: 31,
  minSubFont: 15,
  maxSubFont: 23,
  supportedLayouts: ['radial', 'horizontal', 'vertical'] as ('radial' | 'horizontal' | 'vertical')[],
  nodePadXFactor: 0.78,
  nodePadYFactor: 0.42,
  minNodeGap: 18,
  keywordOffsetSec: 0.18,
};

// Cached illuminated transit control-grid backdrop (#050812 -> #0B1224 + hairline coordinate grid + crosshairs)
let metroBackdropCacheKey = '';
let metroBackdropCache: HTMLCanvasElement | OffscreenCanvas | null = null;

function drawMetroBackdropContent(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  accentColor: string,
  harmonizeBg: boolean
): void {
  const grad = ctx.createLinearGradient(0, 0, W * 0.65, H);
  grad.addColorStop(0, harmonizeBackdropHex('#050812', accentColor, 0.28, harmonizeBg));
  grad.addColorStop(0.52, harmonizeBackdropHex('#091022', accentColor, 0.34, harmonizeBg));
  grad.addColorStop(1, harmonizeBackdropHex('#0C142B', accentColor, 0.34, harmonizeBg));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  if (harmonizeBg) {
    paintHarmonizedCanvasGlow(ctx, W, H, accentColor, { intensity: 0.72 });
  }

  // Ambient center glow behind the central transit hub
  const hubGlow = ctx.createRadialGradient(
    W * 0.5,
    H * 0.48,
    18,
    W * 0.5,
    H * 0.48,
    Math.max(W, H) * 0.46
  );
  hubGlow.addColorStop(0, hexToRgba(accentColor, harmonizeBg ? 0.16 : 0.11));
  hubGlow.addColorStop(0.55, 'rgba(30, 41, 82, 0.08)');
  hubGlow.addColorStop(1, 'rgba(5, 8, 18, 0)');
  ctx.fillStyle = hubGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle metro coordinate grid lines
  const majorStep = 120;
  const minorStep = 40;
  ctx.strokeStyle = harmonizeBg ? hexToRgba(accentColor, 0.045) : 'rgba(148, 163, 184, 0.038)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = minorStep; x < W; x += minorStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = minorStep; y < H; y += minorStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  // Crisp major grid hairlines + small crosshair ticks at intersections
  ctx.strokeStyle = harmonizeBg ? hexToRgba(accentColor, 0.095) : 'rgba(148, 163, 184, 0.085)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = majorStep; x < W; x += majorStep) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  for (let y = majorStep; y < H; y += majorStep) {
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();

  ctx.strokeStyle = harmonizeBg ? hexToRgba(accentColor, 0.2) : 'rgba(203, 213, 225, 0.16)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let y = majorStep; y < H; y += majorStep) {
    for (let x = majorStep; x < W; x += majorStep) {
      ctx.moveTo(x - 4, y);
      ctx.lineTo(x + 4, y);
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x, y + 4);
    }
  }
  ctx.stroke();

  // Gentle framing vignette
  const vig = ctx.createRadialGradient(
    W * 0.5,
    H * 0.5,
    Math.min(W, H) * 0.3,
    W * 0.5,
    H * 0.5,
    Math.max(W, H) * 0.78
  );
  vig.addColorStop(0, 'rgba(5, 8, 18, 0)');
  vig.addColorStop(1, 'rgba(2, 4, 10, 0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function drawMetroBackground(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  accentColor: string,
  harmonizeBg: boolean = false
): void {
  const key = `metro_v4_${W}x${H}_${accentColor}_${harmonizeBg ? 1 : 0}`;
  if (metroBackdropCache && metroBackdropCacheKey === key) {
    ctx.drawImage(metroBackdropCache as CanvasImageSource, 0, 0, W, H);
    return;
  }
  try {
    let canvas: HTMLCanvasElement | OffscreenCanvas | null = null;
    if (typeof OffscreenCanvas !== 'undefined') {
      canvas = new OffscreenCanvas(W, H);
    } else if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      canvas = c;
    }
    if (canvas) {
      const cctx = canvas.getContext('2d') as
        | CanvasRenderingContext2D
        | OffscreenCanvasRenderingContext2D
        | null;
      if (cctx) {
        drawMetroBackdropContent(cctx, W, H, accentColor, harmonizeBg);
        metroBackdropCache = canvas;
        metroBackdropCacheKey = key;
        ctx.drawImage(canvas as CanvasImageSource, 0, 0, W, H);
        return;
      }
    }
  } catch {
    // Headless mock fallback
  }
  drawMetroBackdropContent(ctx, W, H, accentColor, harmonizeBg);
}

/**
 * Generates raw 45-degree chamfered transit polyline vertices between two socket ports.
 */
export function buildMetroRoutePoints(from: Point2D, to: Point2D): Point2D[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < 6 || ay < 6) {
    return [from, to];
  }
  const diag = Math.min(ax, ay);
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  if (ax >= ay) {
    const straight = (ax - diag) * 0.5;
    const p1 = { x: from.x + sx * straight, y: from.y };
    const p2 = { x: p1.x + sx * diag, y: to.y };
    return [from, p1, p2, to];
  } else {
    const straight = (ay - diag) * 0.5;
    const p1 = { x: from.x, y: from.y + sy * straight };
    const p2 = { x: to.x, y: p1.y + sy * diag };
    return [from, p1, p2, to];
  }
}

/**
 * Converts a sharp 45-degree chamfered polyline into a dense, arc-smoothed polyline
 * so BOTH rail rendering and moving train pulses glide smoothly around every elbow.
 */
export function buildRoundedMetroPolyline(
  pts: Point2D[],
  maxCornerRadius: number = 18
): Point2D[] {
  if (pts.length <= 2) return pts.slice();
  const out: Point2D[] = [pts[0]];
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];
    const d1 = Math.hypot(curr.x - prev.x, curr.y - prev.y);
    const d2 = Math.hypot(next.x - curr.x, next.y - curr.y);
    const r = Math.min(maxCornerRadius, d1 * 0.38, d2 * 0.38);
    if (r <= 2) {
      out.push(curr);
      continue;
    }
    const u1x = (curr.x - prev.x) / d1;
    const u1y = (curr.y - prev.y) / d1;
    const u2x = (next.x - curr.x) / d2;
    const u2y = (next.y - curr.y) / d2;
    const a = { x: curr.x - u1x * r, y: curr.y - u1y * r };
    const b = { x: curr.x + u2x * r, y: curr.y + u2y * r };
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const inv = 1 - f;
      out.push({
        x: inv * inv * a.x + 2 * inv * f * curr.x + f * f * b.x,
        y: inv * inv * a.y + 2 * inv * f * curr.y + f * f * b.y,
      });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/**
 * Computes exact border socket coordinates linking parent -> child cards cleanly
 * so lines terminate directly into each station's integrated medallion.
 */
function getMetroConnectionEndpoints(
  fromNode: BranchNodeGeometry | undefined,
  toNode: BranchNodeGeometry | undefined,
  plan: BranchTreeLayoutPlan,
  fallbackFrom: Point2D,
  fallbackTo: Point2D
): { fromPt: Point2D; toPt: Point2D; childSocketEdge: 'top' | 'bottom' | 'left' | 'right' } {
  if (!fromNode || !toNode) {
    return { fromPt: fallbackFrom, toPt: fallbackTo, childSocketEdge: 'top' };
  }

  const isLtr = toNode.layout.direction === 'ltr';

  if (plan.effectiveLayout === 'horizontal') {
    const dx = toNode.cx - fromNode.cx;
    if (dx >= 0) {
      return {
        fromPt: { x: fromNode.cx + fromNode.w * 0.5, y: fromNode.cy },
        toPt: { x: toNode.cx - toNode.w * 0.5, y: toNode.cy },
        childSocketEdge: 'left',
      };
    }
    return {
      fromPt: { x: fromNode.cx - fromNode.w * 0.5, y: fromNode.cy },
      toPt: { x: toNode.cx + toNode.w * 0.5, y: toNode.cy },
      childSocketEdge: 'right',
    };
  }

  if (plan.effectiveLayout === 'vertical') {
    if (fromNode.level === 'root') {
      return {
        fromPt: { x: fromNode.cx, y: fromNode.cy + fromNode.h * 0.5 },
        toPt: { x: toNode.cx, y: toNode.cy - toNode.h * 0.5 },
        childSocketEdge: 'top',
      };
    }
    const horizontalSep = Math.abs(toNode.cx - fromNode.cx);
    const verticalSep = Math.abs(toNode.cy - fromNode.cy);
    if (horizontalSep > verticalSep * 0.85) {
      return isLtr || toNode.cx > fromNode.cx
        ? {
            fromPt: { x: fromNode.cx + fromNode.w * 0.5, y: fromNode.cy },
            toPt: { x: toNode.cx - toNode.w * 0.5, y: toNode.cy },
            childSocketEdge: 'left',
          }
        : {
            fromPt: { x: fromNode.cx - fromNode.w * 0.5, y: fromNode.cy },
            toPt: { x: toNode.cx + toNode.w * 0.5, y: toNode.cy },
            childSocketEdge: 'right',
          };
    }
    return {
      fromPt: { x: fromNode.cx, y: fromNode.cy + fromNode.h * 0.5 },
      toPt: { x: toNode.cx, y: toNode.cy - toNode.h * 0.5 },
      childSocketEdge: 'top',
    };
  }

  // Radial layout: pick cleanest border intersection pointing along vector between centers
  const vx = toNode.cx - fromNode.cx;
  const vy = toNode.cy - fromNode.cy;
  const pickRectEdgePoint = (
    node: BranchNodeGeometry,
    dirX: number,
    dirY: number
  ): { pt: Point2D; edge: 'top' | 'bottom' | 'left' | 'right' } => {
    const hw = Math.max(8, node.w * 0.5);
    const hh = Math.max(8, node.h * 0.5);
    if (Math.abs(dirX) < 1e-3 && Math.abs(dirY) < 1e-3) {
      return { pt: { x: node.cx, y: node.cy }, edge: 'top' };
    }
    const tx = Math.abs(dirX) > 1e-3 ? hw / Math.abs(dirX) : Infinity;
    const ty = Math.abs(dirY) > 1e-3 ? hh / Math.abs(dirY) : Infinity;
    if (tx <= ty) {
      const sx = dirX >= 0 ? 1 : -1;
      return {
        pt: { x: node.cx + sx * hw, y: node.cy + clamp(dirY * tx, -hh * 0.65, hh * 0.65) },
        edge: sx > 0 ? 'right' : 'left',
      };
    }
    const sy = dirY >= 0 ? 1 : -1;
    return {
      pt: { x: node.cx + clamp(dirX * ty, -hw * 0.65, hw * 0.65), y: node.cy + sy * hh },
      edge: sy > 0 ? 'bottom' : 'top',
    };
  };

  // Root originates from its center behind the root card so radial lines fan symmetrically
  const fromPt =
    fromNode.level === 'root'
      ? { x: fromNode.cx, y: fromNode.cy }
      : pickRectEdgePoint(fromNode, vx, vy).pt;
  const childHit = pickRectEdgePoint(toNode, -vx, -vy);
  return { fromPt, toPt: childHit.pt, childSocketEdge: childHit.edge };
}

/**
 * Pure deterministic sampler for the express train light pulse moving along a route.
 * Returns normalized position u in [0, 1] when active, or null during brief station dwell gap.
 */
export function sampleMetroTrainPulsePhase(
  t: number,
  routeEndTime: number,
  branchIndex: number,
  subIndex: number,
  level: 'branch' | 'sub'
): number | null {
  if (t < routeEndTime) return null;
  const cyclePeriod = level === 'branch' ? 1.85 : 1.55;
  const transitFrac = 0.74; // 74% gliding travel, 26% clean rhythmic pause
  const stagger = branchIndex * 0.31 + Math.max(0, subIndex) * 0.19;
  const elapsed = Math.max(0, t - routeEndTime) + stagger;
  const phase = (elapsed % cyclePeriod) / cyclePeriod;
  if (phase > transitFrac) return null;
  return phase / transitFrac;
}

export function getBrMetroEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes {
  return getStandardBranchEventTimes(
    ctx,
    content,
    timeline,
    custom,
    size,
    BR_METRO_LAYOUT_OPTS
  );
}

export const renderBrMetro: PureStyleRenderer = (
  ctx,
  t,
  _content,
  _timeline,
  custom,
  size
) => {
  const { baseWidth: W, baseHeight: H } = size;
  const bgMode = resolveBackgroundMode(custom);
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';

  const paletteMode = resolveBranchMetroPalette(custom);
  const lineColors = getMetroLineColors(
    paletteMode,
    custom.accentColor || BR_METRO_CONFIG.defaultAccent,
    isGreen,
    isBlack
  );
  const trainPulseEnabled = resolveBranchMetroTrainPulse(custom);

  if (isGreen) {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
  } else if (isBlack) {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
  } else {
    drawMetroBackground(
      ctx,
      W,
      H,
      custom.accentColor || lineColors[0],
      custom.harmonizeBackground === true
    );
  }

  // Subtle futuristic command-center tactical frame brackets on screen perimeter (non-green)
  if (!isGreen) {
    const enterHudP = easeOutCubic(progress(t, 0.04, 0.36));
    if (enterHudP > 0.02) {
      const marginX = Math.round(W * 0.032);
      const marginY = Math.round(H * 0.036);
      const arm = Math.round(Math.min(W, H) * 0.024);
      ctx.save();
      ctx.globalAlpha = enterHudP * (isBlack ? 0.34 : 0.26);
      ctx.strokeStyle = lineColors[0];
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(marginX, marginY + arm);
      ctx.lineTo(marginX, marginY);
      ctx.lineTo(marginX + arm, marginY);
      // Top-right
      ctx.moveTo(W - marginX - arm, marginY);
      ctx.lineTo(W - marginX, marginY);
      ctx.lineTo(W - marginX, marginY + arm);
      // Bottom-left
      ctx.moveTo(marginX, H - marginY - arm);
      ctx.lineTo(marginX, H - marginY);
      ctx.lineTo(marginX + arm, H - marginY);
      // Bottom-right
      ctx.moveTo(W - marginX - arm, H - marginY);
      ctx.lineTo(W - marginX, H - marginY);
      ctx.lineTo(W - marginX, H - marginY - arm);
      ctx.stroke();
      ctx.restore();
    }
  }

  const plan = buildBranchTreeLayout({
    ctx,
    custom,
    size,
    ...BR_METRO_LAYOUT_OPTS,
  });

  const { schedule } = plan;
  const exitP = progress(t, schedule.exitStart, schedule.totalDuration);
  const masterAlpha = 1 - easeInCubic(exitP);
  if (masterAlpha <= 0.005) return;

  const cam = sampleBranchCamera(plan, t);
  const highlightCurrent = custom.branchHighlightCurrent !== false;
  const rawKw = custom.keywordColor || BR_METRO_CONFIG.defaultKeywordColor;
  const keywordColor = isGreen && isGreenishHex(rawKw) ? '#FBBF24' : rawKw;

  const nodeById = new Map<string, BranchNodeGeometry>();
  for (let i = 0; i < plan.allNodes.length; i++) {
    nodeById.set(plan.allNodes[i].id, plan.allNodes[i]);
  }

  // Track exact incoming socket coordinates for every child station medallion
  const stationSocketMap = new Map<string, Point2D>();
  const connectionRoutes: {
    fromPt: Point2D;
    toPt: Point2D;
    polyline: Point2D[];
    conn: (typeof plan.connectors)[number];
  }[] = [];

  for (let i = 0; i < plan.connectors.length; i++) {
    const conn = plan.connectors[i];
    const fromNode = nodeById.get(conn.fromNodeId);
    const toNode = nodeById.get(conn.toNodeId);
    const { fromPt, toPt } = getMetroConnectionEndpoints(
      fromNode,
      toNode,
      plan,
      conn.p0,
      conn.p3
    );
    stationSocketMap.set(conn.toNodeId, toPt);
    const rawRoute = buildMetroRoutePoints(fromPt, toPt);
    const smoothPolyline = buildRoundedMetroPolyline(rawRoute, 18);
    connectionRoutes.push({
      fromPt,
      toPt,
      polyline: smoothPolyline,
      conn,
    });
  }

  withBranchCameraLayer(ctx, plan, cam, bgMode, (ctx) => {
    // 0. Futuristic Command-Center Concentric Range Rings + Rotating Radar Sweep (non-green)
    if (!isGreen) {
      const radarHub = plan.root
        ? { x: plan.root.cx, y: plan.root.cy }
        : { x: W * 0.5, y: H * 0.5 };
      const maxRadarR = Math.max(W, H) * 0.68;
      const ringRadii = [
        Math.round(maxRadarR * 0.19),
        Math.round(maxRadarR * 0.36),
        Math.round(maxRadarR * 0.55),
        Math.round(maxRadarR * 0.76),
      ];
      const radarAlphaScale = masterAlpha * easeOutCubic(progress(t, 0.05, 0.45));

      if (radarAlphaScale > 0.01) {
        ctx.save();
        ctx.translate(radarHub.x, radarHub.y);
        ctx.globalAlpha = radarAlphaScale;

        // Concentric precision range rings
        for (let ri = 0; ri < ringRadii.length; ri++) {
          const rad = ringRadii[ri];
          ctx.strokeStyle = hexToRgba(lineColors[0], ri % 2 === 0 ? 0.1 : 0.06);
          ctx.lineWidth = ri === 1 ? 1.2 : 0.9;
          ctx.setLineDash(ri % 2 === 1 ? [5, 8] : []);
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Cross-axis precision radar hairlines & compass degree ticks
        ctx.strokeStyle = hexToRgba(lineColors[0], 0.07);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-ringRadii[3], 0);
        ctx.lineTo(ringRadii[3], 0);
        ctx.moveTo(0, -ringRadii[3]);
        ctx.lineTo(0, ringRadii[3]);
        ctx.stroke();

        const compassR = ringRadii[2];
        ctx.strokeStyle = hexToRgba(lineColors[1 % lineColors.length], 0.16);
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        for (let deg = 0; deg < 360; deg += 15) {
          const rad = (deg * Math.PI) / 180;
          const tickLen = deg % 45 === 0 ? 10 : 4.5;
          ctx.moveTo(Math.cos(rad) * (compassR - tickLen), Math.sin(rad) * (compassR - tickLen));
          ctx.lineTo(Math.cos(rad) * compassR, Math.sin(rad) * compassR);
        }
        ctx.stroke();

        // Smooth rotating radar sweep fan (~7.4s period) with crisp leading ray
        const sweepAngle = t * 0.85;
        const sectorArc = 0.78; // ~45 deg fan
        const sectorSlices = 7;
        for (let s = 0; s < sectorSlices; s++) {
          const a0 = sweepAngle - sectorArc * (1 - s / sectorSlices);
          const a1 = sweepAngle - sectorArc * (1 - (s + 1) / sectorSlices);
          const frac = (s + 1) / sectorSlices;
          ctx.fillStyle = hexToRgba(lineColors[0], (isBlack ? 0.055 : 0.075) * frac * frac);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, ringRadii[3], a0, a1);
          ctx.closePath();
          ctx.fill();
        }

        // Crisp radar leading edge ray
        ctx.strokeStyle = hexToRgba(mixHex(lineColors[0], '#FFFFFF', 0.45), isBlack ? 0.24 : 0.28);
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(sweepAngle) * ringRadii[3], Math.sin(sweepAngle) * ringRadii[3]);
        ctx.stroke();

        ctx.restore();
      }
    }

    // 1. Illuminated Double-Layer 45° Metro Rails + Signal Ticks + Moving Express Train Pulses
    for (let i = 0; i < connectionRoutes.length; i++) {
      const { fromPt, toPt, polyline, conn } = connectionRoutes[i];
      const drawP = easeInOutCubic(progress(t, conn.startTime, conn.endTime));
      if (drawP <= 0.005) continue;

      const lineColor = lineColors[conn.branchIndex % lineColors.length];
      const lighterTint = mixHex(lineColor, '#FFFFFF', 0.45);
      const focusAlpha = getBranchHighlightAlpha(t, conn.branchIndex, schedule, highlightCurrent);
      const innerWidth = conn.level === 'branch' ? 8.2 : 5.6;
      const casingWidth = innerWidth + 4.4;

      ctx.save();
      ctx.globalAlpha = isGreen
        ? masterAlpha > 0.2
          ? 1
          : 0
        : clamp(focusAlpha * masterAlpha, 0, 1);

      if (ctx.globalAlpha > 0) {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Pass 1: Dark transit track casing for razor-crisp separation
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';
        ctx.strokeStyle = isGreen ? '#050811' : isBlack ? '#070A12' : '#050811';
        ctx.lineWidth = casingWidth;
        traceTrimmedPolyline(ctx, polyline, drawP);
        ctx.stroke();

        // Pass 2: Main luminous track core
        if (isGreen) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = lineColor;
        } else {
          const lineGrad = ctx.createLinearGradient(fromPt.x, fromPt.y, toPt.x, toPt.y);
          lineGrad.addColorStop(0, lineColor);
          lineGrad.addColorStop(1, lighterTint);
          ctx.strokeStyle = lineGrad;
          if (focusAlpha > 0.72) {
            ctx.shadowColor = hexToRgba(lineColor, isBlack ? 0.65 : 0.44);
            ctx.shadowBlur = isBlack ? 17 : 12;
          }
        }
        ctx.lineWidth = innerWidth;
        traceTrimmedPolyline(ctx, polyline, drawP);
        ctx.stroke();

        // Pass 3: Slender luminous specular filament + animated precision signal dashes (style/black)
        if (!isGreen) {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
          ctx.lineWidth = Math.max(1.6, innerWidth * 0.26);
          traceTrimmedPolyline(ctx, polyline, drawP);
          ctx.stroke();

          // Precision telemetry signal dashes gliding along active route
          if (drawP >= 0.85) {
            ctx.save();
            ctx.strokeStyle = hexToRgba('#FFFFFF', 0.3);
            ctx.lineWidth = 1.4;
            ctx.setLineDash([4, 24]);
            ctx.lineDashOffset = -t * 34;
            traceTrimmedPolyline(ctx, polyline, drawP);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Pass 4: Moving Express Train Light Pulse along completed track
        if (trainPulseEnabled && drawP >= 0.92) {
          const pulseU = sampleMetroTrainPulsePhase(
            t,
            conn.endTime,
            conn.branchIndex,
            conn.subIndex,
            conn.level
          );
          if (pulseU !== null) {
            const { totalLen } = computePolylineLengths(polyline);
            if (totalLen > 14) {
              const tailLenFrac = clamp(44 / totalLen, 0.08, 0.24);
              const steps = isGreen ? 4 : 8;
              const headPt = samplePolylineAtFraction(polyline, pulseU);

              if (!isGreen) {
                // Smooth tapered comet tail
                for (let s = 0; s < steps; s++) {
                  const f0 = clamp(pulseU - tailLenFrac * (1 - s / steps), 0, 1);
                  const f1 = clamp(pulseU - tailLenFrac * (1 - (s + 1) / steps), 0, 1);
                  if (f1 <= f0) continue;
                  const pA = samplePolylineAtFraction(polyline, f0);
                  const pB = samplePolylineAtFraction(polyline, f1);
                  const ratio = (s + 1) / steps;
                  ctx.save();
                  ctx.shadowColor = hexToRgba(lighterTint, 0.65 * ratio);
                  ctx.shadowBlur = 10 * ratio;
                  ctx.strokeStyle = hexToRgba('#FFFFFF', 0.16 + 0.72 * ratio);
                  ctx.lineWidth = innerWidth * (0.34 + 0.56 * ratio);
                  ctx.beginPath();
                  ctx.moveTo(pA.x, pA.y);
                  ctx.lineTo(pB.x, pB.y);
                  ctx.stroke();
                  ctx.restore();
                }

                // Bright luminous express train head beacon
                ctx.save();
                ctx.shadowColor = '#FFFFFF';
                ctx.shadowBlur = isBlack ? 16 : 12;
                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(headPt.x, headPt.y, innerWidth * 0.6, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              } else {
                // Green mode: crisp zero-blur solid white shuttle capsule + dark outline
                const tailStart = clamp(pulseU - tailLenFrac * 0.55, 0, 1);
                const tailPt = samplePolylineAtFraction(polyline, tailStart);
                ctx.save();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = '#050811';
                ctx.lineWidth = innerWidth * 0.88;
                ctx.beginPath();
                ctx.moveTo(tailPt.x, tailPt.y);
                ctx.lineTo(headPt.x, headPt.y);
                ctx.stroke();

                ctx.strokeStyle = '#FFFFFF';
                ctx.lineWidth = innerWidth * 0.56;
                ctx.beginPath();
                ctx.moveTo(tailPt.x, tailPt.y);
                ctx.lineTo(headPt.x, headPt.y);
                ctx.stroke();

                ctx.fillStyle = '#FFFFFF';
                ctx.beginPath();
                ctx.arc(headPt.x, headPt.y, innerWidth * 0.45, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            }
          }
        }
      }
      ctx.restore();
    }

    // 2. Transit Station Cards + Integrated Numbered Medallions (zero thick left-edge stripes)
    for (let i = 0; i < plan.allNodes.length; i++) {
      const node = plan.allNodes[i];
      const popP = progress(t, node.popTime, node.popTime + 0.32);
      if (popP <= 0.005) continue;

      const focusAlpha = getBranchHighlightAlpha(t, node.branchIndex, schedule, highlightCurrent);
      const isDimGreen = isGreen && highlightCurrent && focusAlpha < 0.7;
      const lineColor =
        node.level === 'root'
          ? lineColors[0]
          : lineColors[node.branchIndex % lineColors.length];
      const lighterLineColor = mixHex(lineColor, '#FFFFFF', 0.38);

      const labelP = easeOutCubic(progress(t, node.popTime + 0.04, node.popTime + 0.34));
      const popScale = lerp(0.92, 1.0, easeOutCubic(popP));
      const nx = node.cx - node.w * 0.5;
      const ny = node.cy - node.h * 0.5;
      const r = node.level === 'root' ? 16 : node.level === 'branch' ? 12 : 10;

      ctx.save();
      ctx.globalAlpha = isGreen
        ? popP >= 0.18 && masterAlpha > 0.2
          ? 1
          : 0
        : clamp(easeOutCubic(popP) * focusAlpha * masterAlpha, 0, 1);

      if (ctx.globalAlpha > 0) {
        ctx.translate(node.cx, node.cy);
        ctx.scale(popScale, popScale);
        ctx.translate(-node.cx, -node.cy);

        // 2a. Station Plate Surface
        if (isGreen) {
          ctx.shadowBlur = 0;
          // Crisp hard offset drop shadow
          ctx.fillStyle = '#050810';
          ctx.beginPath();
          ctx.roundRect(nx + 4, ny + 4, node.w, node.h, r);
          ctx.fill();

          // Opaque dark transit plate
          ctx.fillStyle = isDimGreen ? '#162033' : '#0B1220';
          ctx.beginPath();
          ctx.roundRect(nx, ny, node.w, node.h, r);
          ctx.fill();

          // Crisp all-around border (solid color, zero left stripe)
          ctx.strokeStyle = isDimGreen ? '#64748B' : lineColor;
          ctx.lineWidth = node.level === 'root' ? 2.6 : 1.9;
          ctx.stroke();

          // Subtle inner hairline frame for Root interchange plate
          if (node.level === 'root') {
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(nx + 5, ny + 5, node.w - 10, node.h - 10, Math.max(6, r - 4));
            ctx.stroke();
          }
        } else if (isBlack) {
          ctx.save();
          if (focusAlpha > 0.72) {
            ctx.shadowColor = hexToRgba(lineColor, 0.48);
            ctx.shadowBlur = node.level === 'root' ? 16 : 10;
          }
          ctx.strokeStyle =
            node.level === 'root' ? lighterLineColor : hexToRgba(lineColor, 0.88);
          ctx.lineWidth = node.level === 'root' ? 2.4 : 1.6;
          ctx.beginPath();
          ctx.roundRect(nx, ny, node.w, node.h, r);
          ctx.stroke();
          ctx.restore();

          // Subtle inner hairline ring for root on black
          if (node.level === 'root') {
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(nx + 5, ny + 5, node.w - 10, node.h - 10, Math.max(6, r - 4));
            ctx.stroke();
          }
        } else {
          // Style Mode: Deep luminous glass transit plate + ambient glow + crisp inner rim
          const metroCard = deriveHarmonizedCardPalette(lineColor, {
            enabled: custom.harmonizeBackground === true,
            baseDarkHex: '#0A1124',
            alpha: node.level === 'root' ? 0.92 : 0.84,
          });
          ctx.save();
          if (focusAlpha > 0.72) {
            ctx.shadowColor = hexToRgba(lineColor, node.level === 'root' ? 0.36 : 0.22);
            ctx.shadowBlur = node.level === 'root' ? 20 : 12;
          }
          const plateGrad = ctx.createLinearGradient(nx, ny, nx + node.w, ny + node.h);
          plateGrad.addColorStop(0, metroCard.fillStart);
          plateGrad.addColorStop(0.55, metroCard.fillMid);
          plateGrad.addColorStop(1, metroCard.fillEnd);
          ctx.fillStyle = plateGrad;
          ctx.beginPath();
          ctx.roundRect(nx, ny, node.w, node.h, r);
          ctx.fill();
          ctx.restore();

          // Colored luminous border all around
          ctx.strokeStyle =
            node.level === 'root'
              ? hexToRgba(lighterLineColor, 0.86)
              : hexToRgba(lineColor, focusAlpha > 0.72 ? 0.62 : 0.32);
          ctx.lineWidth = node.level === 'root' ? 2.1 : 1.4;
          ctx.beginPath();
          ctx.roundRect(nx, ny, node.w, node.h, r);
          ctx.stroke();

          // Subtle top inner glass specular highlight
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(nx + r, ny + 1.5);
          ctx.lineTo(nx + node.w - r, ny + 1.5);
          ctx.stroke();

          // Tactical glass sheen sweep gliding smoothly across station card upon activation
          const sheenP = progress(t, node.popTime + 0.08, node.popTime + 0.62);
          if (sheenP > 0.01 && sheenP < 0.99) {
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(nx, ny, node.w, node.h, r);
            ctx.clip();
            const sheenX = lerp(nx - node.w * 0.35, nx + node.w * 1.15, easeInOutCubic(sheenP));
            const sheenW = Math.max(26, node.w * 0.28);
            const sheenGrad = ctx.createLinearGradient(
              sheenX - sheenW,
              ny,
              sheenX + sheenW,
              ny + node.h
            );
            sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
            sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
            sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = sheenGrad;
            ctx.fillRect(nx, ny, node.w, node.h);
            ctx.restore();
          }

          // Command-center corner target ticks on Root Interchange card
          if (node.level === 'root') {
            const cLen = 10;
            const pad = 4;
            ctx.strokeStyle = lighterLineColor;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(nx - pad, ny - pad + cLen);
            ctx.lineTo(nx - pad, ny - pad);
            ctx.lineTo(nx - pad + cLen, ny - pad);
            ctx.moveTo(nx + node.w + pad - cLen, ny - pad);
            ctx.lineTo(nx + node.w + pad, ny - pad);
            ctx.lineTo(nx + node.w + pad, ny - pad + cLen);
            ctx.moveTo(nx - pad, ny + node.h + pad - cLen);
            ctx.lineTo(nx - pad, ny + node.h + pad);
            ctx.lineTo(nx - pad + cLen, ny + node.h + pad);
            ctx.moveTo(nx + node.w + pad - cLen, ny + node.h + pad);
            ctx.lineTo(nx + node.w + pad, ny + node.h + pad);
            ctx.lineTo(nx + node.w + pad, ny + node.h + pad - cLen);
            ctx.stroke();
          }
        }

        // 2b. Node Bidi Typography + Keyword Highlights
        if (labelP > 0.01) {
          drawBranchNodeText(ctx, node, {
            t,
            revealProgress: labelP,
            textColor: isDimGreen ? '#CBD5E1' : '#FFFFFF',
            keywordColor: isDimGreen ? '#FDE68A' : keywordColor,
            underlineKeywords: true,
          });
        }

        // 2c. Integrated Station Medallion on top/socket edge
        const dotScale = easeOutBack(popP, 1.5);
        if (node.level === 'root') {
          // Crown central interchange emblem perched directly on top border of root card
          const hubPt = { x: node.cx, y: ny };
          const hubR = 13.5;

          ctx.save();
          ctx.translate(hubPt.x, hubPt.y);
          ctx.scale(dotScale, dotScale);

          if (!isGreen) {
            // Subtle slowly revolving orbital transit tick ring
            ctx.save();
            ctx.rotate(t * 0.45);
            ctx.strokeStyle = hexToRgba(lineColors[1 % lineColors.length], 0.58);
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, hubR + 5.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();

            // Station activation sonar shockwave ripple
            const hubWaveP = progress(t, node.popTime, node.popTime + 0.65);
            if (hubWaveP > 0.01 && hubWaveP < 0.99) {
              ctx.save();
              ctx.strokeStyle = hexToRgba(lineColor, (1 - hubWaveP) * 0.58);
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.arc(0, 0, hubR + 4 + easeOutCubic(hubWaveP) * 34, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }

            ctx.shadowColor = hexToRgba(lineColor, isBlack ? 0.72 : 0.55);
            ctx.shadowBlur = 14;
          } else {
            ctx.shadowBlur = 0;
          }

          // Concentric dual-ring transit interchange disc
          ctx.fillStyle = '#070B14';
          ctx.beginPath();
          ctx.arc(0, 0, hubR + 2, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.arc(0, 0, hubR - 1, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowBlur = 0;
          ctx.strokeStyle = isGreen ? '#070B14' : lineColor;
          ctx.lineWidth = 3.8;
          ctx.beginPath();
          ctx.arc(0, 0, hubR - 1, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = isGreen
            ? lineColors[0]
            : lineColors[1 % lineColors.length];
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(0, 0, hubR - 5.2, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = isGreen ? '#070B14' : lineColor;
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          // Branch or Sub station medallion anchored seamlessly at its incoming line socket
          const socket = stationSocketMap.get(node.id) || { x: node.cx, y: ny };
          const medR = node.level === 'branch' ? 11.5 : 7.5;

          ctx.save();
          ctx.translate(socket.x, socket.y);
          ctx.scale(dotScale, dotScale);

          // Expanding sonar ripple when station locks in (non-green)
          if (!isGreen) {
            const stWaveP = progress(t, node.popTime, node.popTime + 0.62);
            if (stWaveP > 0.01 && stWaveP < 0.99) {
              ctx.save();
              ctx.strokeStyle = hexToRgba(lineColor, (1 - stWaveP) * 0.55);
              ctx.lineWidth = node.level === 'branch' ? 1.8 : 1.3;
              ctx.beginPath();
              ctx.arc(
                0,
                0,
                medR + 2 + easeOutCubic(stWaveP) * (node.level === 'branch' ? 28 : 20),
                0,
                Math.PI * 2
              );
              ctx.stroke();
              ctx.restore();
            }
          }

          if (!isGreen && focusAlpha > 0.72) {
            ctx.shadowColor = hexToRgba(lineColor, isBlack ? 0.65 : 0.45);
            ctx.shadowBlur = node.level === 'branch' ? 12 : 8;
          } else {
            ctx.shadowBlur = 0;
          }

          if (node.level === 'branch') {
            // Numbered Line Station Badge (dark disc + glowing line ring + crisp station index)
            ctx.fillStyle = isDimGreen ? '#1E293B' : '#080E1C';
            ctx.beginPath();
            ctx.arc(0, 0, medR, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = isDimGreen ? '#64748B' : lineColor;
            ctx.lineWidth = 3.2;
            ctx.stroke();

            ctx.shadowBlur = 0;
            const branchNumLabel =
              node.direction === 'rtl'
                ? toArabicIndicDigits(node.branchIndex + 1)
                : String(node.branchIndex + 1);
            ctx.font = `800 11px "${node.layout.fontFamily}", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = isDimGreen ? '#CBD5E1' : '#FFFFFF';
            ctx.fillText(branchNumLabel, 0, 0.5);
          } else {
            // Terminal Sub-Station Disc (white disc + colored transit ring + inner jewel dot)
            ctx.fillStyle = '#FFFFFF';
            ctx.beginPath();
            ctx.arc(0, 0, medR, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = isDimGreen ? '#64748B' : lineColor;
            ctx.lineWidth = 2.8;
            ctx.stroke();

            ctx.shadowBlur = 0;
            ctx.fillStyle = isDimGreen ? '#475569' : lineColor;
            ctx.beginPath();
            ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }, size.scale);
};
