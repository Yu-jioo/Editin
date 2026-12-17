import { PointsCameraMode, PointsStyleId, StyleCustomization } from '../types';
import { clamp, lerp, PointsSceneSchedule } from '../utils/math';

export const DEFAULT_POINTS_CAMERA: PointsCameraMode = 'off';
export const DEFAULT_POINTS_CAMERA_ZOOM = 1.3;
export const POINTS_CAMERA_MIN_ZOOM = 1.1;
export const POINTS_CAMERA_MAX_ZOOM = 2.2;
export const POINTS_CAMERA_ANTICIPATION_SEC = 0.22;
export const POINTS_CAMERA_GLIDE_SEC = 0.72;
export const POINTS_CAMERA_END_HOLD_BEFORE_PULLBACK_SEC = 0.6;
export const POINTS_CAMERA_PULLBACK_SEC = 1.0;
export const POINTS_CAMERA_MIN_FULL_VIEW_SEC = 1.5;

export interface PointsCameraBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PointsCameraItemBox extends PointsCameraBox {
  startTime: number;
  revealEnd: number;
}

export interface PointsCameraTransform {
  active: boolean;
  scale: number;
  focusX: number;
  focusY: number;
  viewportCenterX: number;
  viewportCenterY: number;
  pullBackStart: number;
  pullBackEnd: number;
}

export interface FramedCameraTarget {
  focusX: number;
  focusY: number;
  scale: number;
  maxSafeScale: number;
  targetRect: PointsCameraBox;
  padPx: number;
}

/**
 * C2-continuous quintic ease (zero jerk at start and stop) for silky camera pans & zooms.
 */
export function smootherstep(u: number): number {
  const t = clamp(u, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Resolves Points camera mode; always disabled ('off') in pts_ranking (single item on stage).
 */
export function resolvePointsCameraMode(
  custom?: Partial<StyleCustomization> | null,
  styleId?: PointsStyleId
): PointsCameraMode {
  const effectiveStyle = styleId ?? custom?.pointsStyleId ?? (custom?.styleId as PointsStyleId | undefined);
  if (effectiveStyle === 'pts_ranking') {
    return 'off';
  }
  const raw = custom?.pointsCamera;
  if (raw === 'follow' || raw === 'auto' || raw === 'off') {
    return raw;
  }
  return DEFAULT_POINTS_CAMERA;
}

/**
 * Resolves Points camera zoom multiplier (1.1 - 2.2x, default 1.3).
 */
export function resolvePointsCameraZoom(
  custom?: Partial<StyleCustomization> | null
): number {
  const raw = custom?.pointsCameraZoom;
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return clamp(raw, POINTS_CAMERA_MIN_ZOOM, POINTS_CAMERA_MAX_ZOOM);
  }
  return DEFAULT_POINTS_CAMERA_ZOOM;
}

/**
 * Unified smart heuristic for Auto camera activation across Multi-Points layouts:
 * Triggers when font dips below minimum, hits tight readability margin, or layout has high item density.
 */
export function shouldTriggerAutoPointsCamera(params: {
  belowMinFont: boolean;
  finalFontSize?: number;
  minFontSize?: number;
  itemsCount?: number;
  boxW?: number;
  frameW?: number;
  hasTightFit?: boolean;
}): boolean {
  if (params.belowMinFont || params.hasTightFit) return true;
  if (
    typeof params.finalFontSize === 'number' &&
    typeof params.minFontSize === 'number' &&
    params.finalFontSize <= params.minFontSize + 2
  ) {
    return true;
  }
  if (typeof params.itemsCount === 'number') {
    if (params.itemsCount >= 6) return true;
    if (
      params.itemsCount >= 5 &&
      typeof params.boxW === 'number' &&
      typeof params.frameW === 'number' &&
      params.boxW < params.frameW * 0.8
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Determines whether the deterministic Points camera should activate for the current layout.
 * - 'follow': always active (except pts_ranking).
 * - 'auto': activates when layout compression/density triggers `autoCondition`.
 * - 'off': never active.
 */
export function isPointsCameraActive(
  custom: Partial<StyleCustomization> | undefined,
  styleId: PointsStyleId,
  autoCondition: boolean
): boolean {
  const mode = resolvePointsCameraMode(custom, styleId);
  if (mode === 'follow') return true;
  if (mode === 'auto') return Boolean(autoCondition);
  return false;
}

/**
 * Returns the 6% safe-area box for a canvas of size (frameW x frameH).
 */
export function computeSafeFrameBox(frameW: number, frameH: number): PointsCameraBox {
  const mx = Math.round(frameW * 0.06);
  const my = Math.round(frameH * 0.06);
  return {
    x: mx,
    y: my,
    w: Math.max(120, frameW - mx * 2),
    h: Math.max(120, frameH - my * 2),
  };
}

/**
 * Computes the intersection of two boxes (falling back to the primary box if disjoint).
 */
export function intersectCameraBoxes(
  a: PointsCameraBox,
  b: PointsCameraBox
): PointsCameraBox {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  if (x2 - x1 >= 80 && y2 - y1 >= 80) {
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  return a;
}

/**
 * Computes the union bounding box of a non-empty array of boxes.
 */
export function computeUnionBox(boxes: PointsCameraBox[]): PointsCameraBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.w <= 0 || b.h <= 0) continue;
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  if (!Number.isFinite(minX)) {
    return { x: 0, y: 0, w: 100, h: 100 };
  }
  return {
    x: minX,
    y: minY,
    w: Math.max(1, maxX - minX),
    h: Math.max(1, maxY - minY),
  };
}

/**
 * Computes a clean, centered camera framing for `targetRect` inside `effBox` (respecting 6% safe margin).
 * Uses generous overscan around `fullBounds` so edge cards truly center in frame instead of stalling
 * near list center, while strictly preventing `targetRect + padPx` from ever clipping out of `effBox`.
 */
export function frameCameraTarget(params: {
  targetRect: PointsCameraBox;
  maxScale: number;
  padPx: number;
  effBox: PointsCameraBox;
  fullBounds?: PointsCameraBox;
  clampToFull?: boolean;
  minScale?: number;
}): FramedCameraTarget {
  const { targetRect, maxScale, padPx, effBox, fullBounds, clampToFull, minScale = 0.42 } = params;
  // Adaptive padding: when a wide strip/card already spans > 78% of effBox, use tighter outer pad so fitScale still zooms cleanly
  const effPadX = targetRect.w > effBox.w * 0.78 ? Math.min(padPx, Math.max(8, Math.round(effBox.w * 0.014))) : padPx;
  const effPadY = targetRect.h > effBox.h * 0.78 ? Math.min(padPx, Math.max(8, Math.round(effBox.h * 0.014))) : padPx;
  const reqW = Math.max(60, targetRect.w + effPadX * 2);
  const reqH = Math.max(40, targetRect.h + effPadY * 2);
  const fitScale = Math.min(effBox.w / reqW, effBox.h / reqH);
  const scale = clamp(Math.min(maxScale, fitScale), minScale, maxScale);
  const maxSafeScale = Math.max(scale, Math.min(maxScale * 1.035, fitScale * 0.996));

  const halfVisW = (effBox.w * 0.5) / scale;
  const halfVisH = (effBox.h * 0.5) / scale;

  let focusX = targetRect.x + targetRect.w * 0.5;
  let focusY = targetRect.y + targetRect.h * 0.5;

  if (clampToFull && fullBounds) {
    // Allow generous cinematic overscan so edge items center naturally rather than stalling in the middle
    const overscanX = Math.max(halfVisW * 0.42, 90);
    const overscanY = Math.max(halfVisH * 0.42, 72);
    const softLeft = fullBounds.x - overscanX;
    const softRight = fullBounds.x + fullBounds.w + overscanX;
    const softTop = fullBounds.y - overscanY;
    const softBottom = fullBounds.y + fullBounds.h + overscanY;

    if (softRight - softLeft > halfVisW * 2) {
      focusX = clamp(focusX, softLeft + halfVisW, softRight - halfVisW);
    }
    if (softBottom - softTop > halfVisH * 2) {
      focusY = clamp(focusY, softTop + halfVisH, softBottom - halfVisH);
    }

    // Hard guarantee: targetRect + effPad is NEVER clipped out of effBox at any scale <= maxSafeScale
    const safeHalfW = (effBox.w * 0.5) / maxSafeScale;
    const safeHalfH = (effBox.h * 0.5) / maxSafeScale;
    const reqMinFx = targetRect.x + targetRect.w + effPadX - safeHalfW;
    const reqMaxFx = targetRect.x - effPadX + safeHalfW;
    if (reqMinFx <= reqMaxFx) {
      focusX = clamp(focusX, reqMinFx, reqMaxFx);
    } else {
      focusX = targetRect.x + targetRect.w * 0.5;
    }

    const reqMinFy = targetRect.y + targetRect.h + effPadY - safeHalfH;
    const reqMaxFy = targetRect.y - effPadY + safeHalfH;
    if (reqMinFy <= reqMaxFy) {
      focusY = clamp(focusY, reqMinFy, reqMaxFy);
    } else {
      focusY = targetRect.y + targetRect.h * 0.5;
    }
  }

  return {
    focusX,
    focusY,
    scale,
    maxSafeScale,
    targetRect,
    padPx: Math.min(effPadX, effPadY),
  };
}

function clampFocusForSafety(
  focusX: number,
  focusY: number,
  scale: number,
  target: FramedCameraTarget,
  effBox: PointsCameraBox
): { focusX: number; focusY: number } {
  const halfW = (effBox.w * 0.5) / Math.max(0.2, scale);
  const halfH = (effBox.h * 0.5) / Math.max(0.2, scale);
  const { targetRect, padPx } = target;
  const reqMinFx = targetRect.x + targetRect.w + padPx - halfW;
  const reqMaxFx = targetRect.x - padPx + halfW;
  const reqMinFy = targetRect.y + targetRect.h + padPx - halfH;
  const reqMaxFy = targetRect.y - padPx + halfH;
  return {
    focusX: reqMinFx <= reqMaxFx ? clamp(focusX, reqMinFx, reqMaxFx) : targetRect.x + targetRect.w * 0.5,
    focusY: reqMinFy <= reqMaxFy ? clamp(focusY, reqMinFy, reqMaxFy) : targetRect.y + targetRect.h * 0.5,
  };
}

/**
 * Analytical 2nd-order critically-damped step response:
 * h(0) = 0, h'(0) = 0 (zero initial jerk), strictly monotone -> 1 with silky asymptotic settling
 * and zero overshoot/ringing.
 */
function criticallyDampedStep(dt: number, omega: number): number {
  if (dt <= 0) return 0;
  const x = omega * dt;
  if (x > 18) return 1;
  return 1 - (1 + x) * Math.exp(-x);
}

export interface CameraStageTiming {
  startTime: number;
  view: FramedCameraTarget;
  moveStartOverride?: number;
  maxGlideSec?: number;
}

/**
 * Shared deterministic cinematic camera evaluator for Points, Branching, and History timelines.
 * - Uses analytical 2nd-order critically-damped gimbal superposition (C1 continuous everywhere,
 *   zero abrupt stops, zero overshoot, flowing curved corners across waypoints)
 * - Anticipatory lead-in before item reveal so lens glides calmly in sync with content
 * - Gentle monotonic macro-creep during active sequence (no back-and-forth dwell zoom pumping)
 * - Pulls back smoothly after last item settles and holds steady full view until exit
 */
export function evaluateCinematicCameraTrajectory(params: {
  introView: FramedCameraTarget;
  stages: CameraStageTiming[];
  fullView: FramedCameraTarget;
  pullBackStart: number;
  pullBackEnd: number;
  effBox: PointsCameraBox;
  t: number;
}): {
  scale: number;
  focusX: number;
  focusY: number;
  pullBackStart: number;
  pullBackEnd: number;
} {
  const { introView, stages, fullView, pullBackStart, pullBackEnd, effBox, t } = params;
  void effBox;

  if (stages.length === 0) {
    return {
      scale: fullView.scale,
      focusX: fullView.focusX,
      focusY: fullView.focusY,
      pullBackStart,
      pullBackEnd,
    };
  }

  interface GimbalImpulse {
    triggerT: number;
    omega: number;
    dfx: number;
    dfy: number;
    ds: number;
  }

  const impulses: GimbalImpulse[] = [];
  let prevTrigger = 0.04;
  let prevFx = introView.focusX;
  let prevFy = introView.focusY;
  let prevScale = introView.scale;

  for (let i = 0; i < stages.length; i++) {
    const st = stages[i];
    const desiredLead =
      i === 0
        ? 0.24
        : Math.min(0.28, Math.max(0.08, (st.startTime - prevTrigger) * 0.34));
    const rawTrigger =
      st.moveStartOverride !== undefined
        ? st.moveStartOverride
        : Math.max(0.05, st.startTime - desiredLead);
    const triggerT = Math.max(prevTrigger + 0.05, rawTrigger);
    prevTrigger = triggerT;

    const nextSt = i + 1 < stages.length ? stages[i + 1] : null;
    const nextTriggerApprox = nextSt
      ? nextSt.moveStartOverride !== undefined
        ? nextSt.moveStartOverride
        : Math.max(triggerT + 0.35, nextSt.startTime - 0.24)
      : pullBackStart;
    const availSpan = Math.max(0.45, nextTriggerApprox - triggerT);

    // Calm, fluid critically-damped omega: ~5.2 rad/s on comfortable spans (serene ~1.0s settle),
    // gently firmer on rapid intervals so items always arrive comfortably inside the 6% safe area
    const maxGlideHint = st.maxGlideSec ?? 0.92;
    const calmSpan = Math.min(availSpan, maxGlideHint * 1.15);
    const omega = clamp(5.8 / Math.max(0.55, calmSpan), 5.0, 9.2);

    impulses.push({
      triggerT,
      omega,
      dfx: st.view.focusX - prevFx,
      dfy: st.view.focusY - prevFy,
      ds: st.view.scale - prevScale,
    });

    prevFx = st.view.focusX;
    prevFy = st.view.focusY;
    prevScale = st.view.scale;
  }

  const lastTrigger = impulses[impulses.length - 1].triggerT;
  const effectivePullStart = Math.max(lastTrigger + 0.65, pullBackStart);
  const effectivePullEnd = Math.max(effectivePullStart + 0.4, pullBackEnd);

  const sampleGimbalAt = (time: number): { focusX: number; focusY: number; scale: number } => {
    let fx = introView.focusX;
    let fy = introView.focusY;
    let sc = introView.scale;
    const safeTime = Math.max(0, time);
    for (let i = 0; i < impulses.length; i++) {
      const imp = impulses[i];
      if (safeTime <= imp.triggerT) break;
      const h = criticallyDampedStep(safeTime - imp.triggerT, imp.omega);
      fx += imp.dfx * h;
      fy += imp.dfy * h;
      sc += imp.ds * h;
    }
    // Gentle, strictly monotonic macro-breath (+1.8% smoothly over entire sequence — zero pumping!)
    const macroP = smootherstep(clamp(safeTime / Math.max(0.5, effectivePullStart), 0, 1));
    sc *= 0.985 + 0.018 * macroP;
    return { focusX: fx, focusY: fy, scale: sc };
  };

  if (t <= 0) {
    return {
      scale: introView.scale * 0.985,
      focusX: introView.focusX,
      focusY: introView.focusY,
      pullBackStart: effectivePullStart,
      pullBackEnd: effectivePullEnd,
    };
  }

  if (t < effectivePullStart) {
    const g = sampleGimbalAt(t);
    return {
      scale: g.scale,
      focusX: g.focusX,
      focusY: g.focusY,
      pullBackStart: effectivePullStart,
      pullBackEnd: effectivePullEnd,
    };
  }

  // Smooth quintic pull-back to full list after final item finishes & holds
  if (t < effectivePullEnd) {
    const startPose = sampleGimbalAt(effectivePullStart);
    const u = smootherstep(
      clamp((t - effectivePullStart) / Math.max(0.001, effectivePullEnd - effectivePullStart), 0, 1)
    );
    return {
      scale: lerp(startPose.scale, fullView.scale, u),
      focusX: lerp(startPose.focusX, fullView.focusX, u),
      focusY: lerp(startPose.focusY, fullView.focusY, u),
      pullBackStart: effectivePullStart,
      pullBackEnd: effectivePullEnd,
    };
  }

  // Steady full-view hold until exit
  return {
    scale: fullView.scale,
    focusX: fullView.focusX,
    focusY: fullView.focusY,
    pullBackStart: effectivePullStart,
    pullBackEnd: effectivePullEnd,
  };
}

/**
 * Deterministic pan/zoom camera for Multi Points ("نقاط") mode.
 * - Direct focus on each active item (with its marker/node) without diluting zoom via previous-item slices.
 * - Anticipatory quintic glide (~0.20s lead-in) with continuous subtle push-in during dwells.
 * - Pulls back to full list ONLY after the last item settles (~0.6s hold -> ~1.0s smooth ease-out -> >= 1.5s hold).
 * - Clamps scale & focus so no framed item is ever cut off and the 6% safe margin is respected.
 */
export function samplePointsCamera(params: {
  items: PointsCameraItemBox[];
  fullBounds: PointsCameraBox;
  viewportBox: PointsCameraBox;
  frameW: number;
  frameH: number;
  schedule: PointsSceneSchedule;
  zoom: number;
  t: number;
  active: boolean;
  titleBox?: PointsCameraBox | null;
}): PointsCameraTransform {
  const {
    items,
    fullBounds,
    viewportBox,
    frameW,
    frameH,
    schedule,
    zoom,
    t,
    active,
    titleBox,
  } = params;

  const safeBox = computeSafeFrameBox(frameW, frameH);
  const effBox = intersectCameraBoxes(viewportBox, safeBox);
  const vpCx = effBox.x + effBox.w * 0.5;
  const vpCy = effBox.y + effBox.h * 0.5;

  const pullBackStart =
    schedule.pullBackStart ??
    Number((schedule.lastItemRevealEnd + POINTS_CAMERA_END_HOLD_BEFORE_PULLBACK_SEC).toFixed(3));
  const pullBackEnd =
    schedule.pullBackEnd ??
    Number((pullBackStart + POINTS_CAMERA_PULLBACK_SEC).toFixed(3));

  if (!active || items.length === 0) {
    return {
      active: false,
      scale: 1,
      focusX: vpCx,
      focusY: vpCy,
      viewportCenterX: vpCx,
      viewportCenterY: vpCy,
      pullBackStart,
      pullBackEnd,
    };
  }

  const targetZoom = clamp(zoom, POINTS_CAMERA_MIN_ZOOM, POINTS_CAMERA_MAX_ZOOM);

  // Wide full-list view (end hold after pullback)
  const fullView = frameCameraTarget({
    targetRect: fullBounds,
    maxScale: 1.0,
    padPx: 10,
    effBox,
    clampToFull: false,
    minScale: 0.42,
  });

  // Direct active-item framing (no previous-item peek slice so zoom reaches requested targetZoom cleanly)
  const itemViews = items.map((item) =>
    frameCameraTarget({
      targetRect: { x: item.x, y: item.y, w: item.w, h: item.h },
      maxScale: targetZoom,
      padPx: 20,
      effBox,
      fullBounds,
      clampToFull: true,
      minScale: 0.55,
    })
  );

  // Initial intro view before item 0 starts appearing
  const introView: FramedCameraTarget =
    titleBox && titleBox.w > 0 && titleBox.h > 0
      ? frameCameraTarget({
          targetRect: titleBox,
          maxScale: Math.min(targetZoom, 1.38),
          padPx: 22,
          effBox,
          fullBounds,
          clampToFull: true,
          minScale: 0.55,
        })
      : {
          focusX: lerp(fullView.focusX, itemViews[0].focusX, 0.65),
          focusY: lerp(fullView.focusY, itemViews[0].focusY, 0.65),
          scale: lerp(fullView.scale, itemViews[0].scale, 0.65),
          maxSafeScale: itemViews[0].maxSafeScale,
          targetRect: itemViews[0].targetRect,
          padPx: 20,
        };

  const traj = evaluateCinematicCameraTrajectory({
    introView,
    stages: items.map((item, idx) => ({
      startTime: item.startTime,
      view: itemViews[idx],
    })),
    fullView,
    pullBackStart,
    pullBackEnd,
    effBox,
    t,
  });

  return {
    active: true,
    scale: traj.scale,
    focusX: traj.focusX,
    focusY: traj.focusY,
    viewportCenterX: vpCx,
    viewportCenterY: vpCy,
    pullBackStart: traj.pullBackStart,
    pullBackEnd: traj.pullBackEnd,
  };
}

export const DEFAULT_CAMERA_EDGE_FEATHER_RATIO = 0.048;

let cachedFeatherCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
let cachedFeatherCtx:
  | CanvasRenderingContext2D
  | OffscreenCanvasRenderingContext2D
  | null = null;
let cachedMaskCanvas: HTMLCanvasElement | OffscreenCanvas | null = null;
let cachedMaskKey = '';
let featherLayerInUse = false;

function getOrBuildCachedEdgeMask(
  pixelW: number,
  pixelH: number,
  frameW: number,
  frameH: number,
  featherRatio: number
): HTMLCanvasElement | OffscreenCanvas | null {
  const w = clamp(Math.round(pixelW), 1, 4096);
  const h = clamp(Math.round(pixelH), 1, 4096);
  const key = `${w}x${h}:${frameW}x${frameH}:${featherRatio.toFixed(4)}`;
  if (cachedMaskCanvas && cachedMaskKey === key) {
    return cachedMaskCanvas;
  }
  try {
    let canvas: HTMLCanvasElement | OffscreenCanvas | null = cachedMaskCanvas;
    let mctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
    if (!canvas) {
      if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        canvas = c;
      } else if (typeof OffscreenCanvas !== 'undefined') {
        canvas = new OffscreenCanvas(w, h);
      }
    } else if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    if (!canvas) return null;
    mctx = canvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null;
    if (!mctx) return null;

    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.globalCompositeOperation = 'source-over';
    mctx.globalAlpha = 1;
    mctx.fillStyle = '#FFFFFF';
    mctx.fillRect(0, 0, w, h);
    mctx.save();
    mctx.scale(w / Math.max(1, frameW), h / Math.max(1, frameH));
    applyScreenEdgeFeatherMask(mctx, frameW, frameH, featherRatio);
    mctx.restore();

    cachedMaskCanvas = canvas;
    cachedMaskKey = key;
    return canvas;
  } catch {
    return null;
  }
}

function acquireCachedFeatherLayer(
  pixelW: number,
  pixelH: number
): {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
} | null {
  if (featherLayerInUse) return null;
  const w = clamp(Math.round(pixelW), 1, 4096);
  const h = clamp(Math.round(pixelH), 1, 4096);

  if (cachedFeatherCanvas && cachedFeatherCtx) {
    if (cachedFeatherCanvas.width !== w || cachedFeatherCanvas.height !== h) {
      cachedFeatherCanvas.width = w;
      cachedFeatherCanvas.height = h;
    }
    return { canvas: cachedFeatherCanvas, ctx: cachedFeatherCtx };
  }

  try {
    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cctx = c.getContext('2d');
      if (cctx) {
        cachedFeatherCanvas = c;
        cachedFeatherCtx = cctx;
        return { canvas: c, ctx: cctx };
      }
    }
    if (typeof OffscreenCanvas !== 'undefined') {
      const oc = new OffscreenCanvas(w, h);
      const octx = oc.getContext('2d');
      if (octx) {
        cachedFeatherCanvas = oc;
        cachedFeatherCtx = octx;
        return { canvas: oc, ctx: octx };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function resolveEffectiveCanvasScale(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  fallbackScale?: number
): { sx: number; sy: number } {
  if (typeof ctx.getTransform === 'function') {
    try {
      const m = ctx.getTransform();
      const sx = Math.hypot(m.a, m.b);
      const sy = Math.hypot(m.c, m.d);
      if (Number.isFinite(sx) && sx > 0.05 && Number.isFinite(sy) && sy > 0.05) {
        return { sx, sy };
      }
    } catch {
      // Fallback below
    }
  }
  const s = fallbackScale && fallbackScale > 0.05 ? fallbackScale : 1;
  return { sx: s, sy: s };
}

/**
 * Applies a silky 4-edge alpha fade along the outer `featherRatio` of the full screen (0..frameW, 0..frameH)
 * using destination-in compositing so content dissolves smoothly into any backdrop near the screen edges.
 * Stays strictly outside the 6% safe margin (4.8% < 6%) so framed active items remain 100% opaque.
 */
export function applyScreenEdgeFeatherMask(
  layerCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  frameW: number,
  frameH: number,
  featherRatio: number = DEFAULT_CAMERA_EDGE_FEATHER_RATIO
): void {
  const featherPx = Math.max(12, Math.round(Math.min(frameW, frameH) * clamp(featherRatio, 0.01, 0.12)));
  const rx = clamp(featherPx / Math.max(1, frameW), 0.005, 0.25);
  const ry = clamp(featherPx / Math.max(1, frameH), 0.005, 0.25);

  layerCtx.save();
  layerCtx.globalCompositeOperation = 'destination-in';
  layerCtx.globalAlpha = 1;
  layerCtx.shadowBlur = 0;

  // Horizontal smooth S-curve fade (left & right screen edges)
  const hGrad = layerCtx.createLinearGradient(0, 0, frameW, 0);
  hGrad.addColorStop(0, 'rgba(0,0,0,0)');
  hGrad.addColorStop(rx * 0.25, 'rgba(0,0,0,0.18)');
  hGrad.addColorStop(rx * 0.6, 'rgba(0,0,0,0.68)');
  hGrad.addColorStop(rx, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1 - rx, 'rgba(0,0,0,1)');
  hGrad.addColorStop(1 - rx * 0.6, 'rgba(0,0,0,0.68)');
  hGrad.addColorStop(1 - rx * 0.25, 'rgba(0,0,0,0.18)');
  hGrad.addColorStop(1, 'rgba(0,0,0,0)');
  layerCtx.fillStyle = hGrad;
  layerCtx.fillRect(0, 0, frameW, frameH);

  // Vertical smooth S-curve fade (top & bottom screen edges)
  const vGrad = layerCtx.createLinearGradient(0, 0, 0, frameH);
  vGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vGrad.addColorStop(ry * 0.25, 'rgba(0,0,0,0.18)');
  vGrad.addColorStop(ry * 0.6, 'rgba(0,0,0,0.68)');
  vGrad.addColorStop(ry, 'rgba(0,0,0,1)');
  vGrad.addColorStop(1 - ry, 'rgba(0,0,0,1)');
  vGrad.addColorStop(1 - ry * 0.6, 'rgba(0,0,0,0.68)');
  vGrad.addColorStop(1 - ry * 0.25, 'rgba(0,0,0,0.18)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0)');
  layerCtx.fillStyle = vGrad;
  layerCtx.fillRect(0, 0, frameW, frameH);

  layerCtx.restore();
}

export interface CameraLayerRenderOptions {
  active: boolean;
  scale: number;
  focusX: number;
  focusY: number;
  viewportCenterX: number;
  viewportCenterY: number;
  frameW: number;
  frameH: number;
  pixelScale?: number;
  /** When true (closed containers like notebook sheet / terminal body), clip strictly to clipBox */
  clipToBox?: boolean;
  clipBox?: PointsCameraBox;
  /** Soft alpha fade near the actual screen edges (skipped automatically when bgMode === 'green') */
  featherScreenEdges?: boolean;
  bgMode?: 'style' | 'green' | 'black';
  featherRatio?: number;
}

/**
 * Executes a camera-transformed content layer render pass:
 * - Inactive camera: draws directly on mainCtx with zero overhead.
 * - Closed container (`clipToBox: true`): clips strictly inside `clipBox` (notebook sheet / terminal window).
 * - Open frame + Green Screen: NO inner clip and NO soft alpha feather (pure #00FF00 chroma isolation to frame edge).
 * - Open frame + Style/Black: NO inner clip; renders on cached offscreen layer and applies soft 4-edge screen feather
 *   before compositing over the static background.
 */
export function withCameraLayer(
  mainCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  opts: CameraLayerRenderOptions,
  drawFn: (drawCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void
): void {
  if (!opts.active) {
    drawFn(mainCtx);
    return;
  }

  // Closed-container styles keep their physical inner clip (notebook sheet / terminal window)
  if (opts.clipToBox && opts.clipBox) {
    mainCtx.save();
    mainCtx.beginPath();
    mainCtx.rect(opts.clipBox.x, opts.clipBox.y, opts.clipBox.w, opts.clipBox.h);
    mainCtx.clip();
    mainCtx.translate(opts.viewportCenterX, opts.viewportCenterY);
    mainCtx.scale(opts.scale, opts.scale);
    mainCtx.translate(-opts.focusX, -opts.focusY);
    try {
      drawFn(mainCtx);
    } finally {
      mainCtx.restore();
    }
    return;
  }

  const wantsFeather =
    Boolean(opts.featherScreenEdges) && opts.bgMode !== 'green';

  if (wantsFeather) {
    const { sx, sy } = resolveEffectiveCanvasScale(mainCtx, opts.pixelScale);
    const pixelW = Math.round(opts.frameW * sx);
    const pixelH = Math.round(opts.frameH * sy);
    const layer = acquireCachedFeatherLayer(pixelW, pixelH);

    if (layer) {
      featherLayerInUse = true;
      try {
        const lctx = layer.ctx;
        const actualW = layer.canvas.width;
        const actualH = layer.canvas.height;
        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.globalCompositeOperation = 'source-over';
        lctx.globalAlpha = 1;
        lctx.shadowBlur = 0;
        lctx.shadowColor = 'transparent';
        lctx.clearRect(0, 0, actualW, actualH);

        lctx.save();
        lctx.scale(actualW / Math.max(1, opts.frameW), actualH / Math.max(1, opts.frameH));

        // Camera transform in full frame space (NO premature inner box clip!)
        lctx.save();
        lctx.translate(opts.viewportCenterX, opts.viewportCenterY);
        lctx.scale(opts.scale, opts.scale);
        lctx.translate(-opts.focusX, -opts.focusY);
        try {
          drawFn(lctx);
        } finally {
          lctx.restore();
        }

        // Fast cached 4-edge alpha mask (single drawImage blit instead of per-frame gradients & 2 full fills)
        const featherRatio = opts.featherRatio ?? DEFAULT_CAMERA_EDGE_FEATHER_RATIO;
        const bakedMask = getOrBuildCachedEdgeMask(actualW, actualH, opts.frameW, opts.frameH, featherRatio);
        if (bakedMask) {
          lctx.save();
          lctx.globalCompositeOperation = 'destination-in';
          lctx.globalAlpha = 1;
          lctx.shadowBlur = 0;
          lctx.drawImage(bakedMask, 0, 0, opts.frameW, opts.frameH);
          lctx.restore();
        } else {
          applyScreenEdgeFeatherMask(
            lctx,
            opts.frameW,
            opts.frameH,
            featherRatio
          );
        }
        lctx.restore();

        // Composite onto main canvas (preserves mainCtx.globalAlpha and mainCtx transform)
        mainCtx.save();
        mainCtx.shadowBlur = 0;
        mainCtx.shadowColor = 'transparent';
        mainCtx.drawImage(layer.canvas, 0, 0, opts.frameW, opts.frameH);
        mainCtx.restore();
      } finally {
        featherLayerInUse = false;
      }
      return;
    }
  }

  // Open-frame direct pass (Green Screen mode, feather disabled, or headless test fallback):
  // NO premature inner box clip — elements extend naturally to the true frame edge.
  mainCtx.save();
  mainCtx.translate(opts.viewportCenterX, opts.viewportCenterY);
  mainCtx.scale(opts.scale, opts.scale);
  mainCtx.translate(-opts.focusX, -opts.focusY);
  try {
    drawFn(mainCtx);
  } finally {
    mainCtx.restore();
  }
}

export interface PointsCameraLayerOptions {
  frameW: number;
  frameH: number;
  pixelScale?: number;
  bgMode: 'style' | 'green' | 'black';
  /** True only for closed-container styles (notebook sheet / terminal body) */
  clipToBox?: boolean;
  clipBox?: PointsCameraBox;
  featherRatio?: number;
}

/**
 * Convenience wrapper for Multi-Points renderers:
 * Open-frame styles automatically get full-screen extension + soft edge feather (non-green),
 * while closed-container styles (`clipToBox: true`) keep strict container clipping.
 */
export function withPointsCameraLayer(
  mainCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  cam: PointsCameraTransform,
  opts: PointsCameraLayerOptions,
  drawFn: (drawCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D) => void
): void {
  withCameraLayer(
    mainCtx,
    {
      active: cam.active,
      scale: cam.scale,
      focusX: cam.focusX,
      focusY: cam.focusY,
      viewportCenterX: cam.viewportCenterX,
      viewportCenterY: cam.viewportCenterY,
      frameW: opts.frameW,
      frameH: opts.frameH,
      pixelScale: opts.pixelScale,
      clipToBox: Boolean(opts.clipToBox),
      clipBox: opts.clipBox,
      featherScreenEdges: !opts.clipToBox,
      bgMode: opts.bgMode,
      featherRatio: opts.featherRatio,
    },
    drawFn
  );
}

/**
 * Applies a PointsCameraTransform directly to the canvas context.
 * Closed-container styles (`clipToBox = true`, e.g. notebook sheet & terminal body) clip strictly to `clipBox`.
 */
export function beginPointsCameraTransform(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  cam: PointsCameraTransform,
  clipBox?: PointsCameraBox,
  clipToBox: boolean = true
): void {
  ctx.save();
  if (cam.active) {
    if (clipToBox && clipBox) {
      ctx.beginPath();
      ctx.rect(clipBox.x, clipBox.y, clipBox.w, clipBox.h);
      ctx.clip();
    }
    ctx.translate(cam.viewportCenterX, cam.viewportCenterY);
    ctx.scale(cam.scale, cam.scale);
    ctx.translate(-cam.focusX, -cam.focusY);
  }
}
