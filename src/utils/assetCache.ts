import { CropState, ImageFitMode, QuizStyleId, ResolvedTextDirection, TimelineStyleTheme } from '../types';
import { clamp, hexToRgba, isRgbPixelGreenHue, lerp, mixHexColor } from './math';
import { combineSeed, mulberry32 } from './random';
import { applyStudioCanvasTextProps, drawBidiWord, parseKeywordMarkup } from './textLayout';
import { harmonizeBackdropHex, paintHarmonizedCanvasGlow } from './themeHarmony';

/**
 * Creates a standard HTMLCanvasElement for offscreen caching so it works seamlessly
 * with both CanvasRenderingContext2D and OffscreenCanvasRenderingContext2D drawImage().
 */
export function createBufferCanvas(width: number, height: number): HTMLCanvasElement {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (typeof document === 'undefined') {
    const noop = () => {};
    const grad = { addColorStop: noop };
    const fallbackCtx = {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      shadowColor: 'transparent',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      font: '16px sans-serif',
      direction: 'rtl',
      textAlign: 'right',
      textBaseline: 'middle',
      save: noop,
      restore: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      bezierCurveTo: noop,
      arc: noop,
      rect: noop,
      roundRect: noop,
      clip: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      fillText: noop,
      strokeText: noop,
      drawImage: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      setLineDash: noop,
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createImageData: (iw: number, ih: number) => ({
        data: new Uint8ClampedArray(iw * ih * 4),
        width: iw,
        height: ih,
      }),
      getImageData: (_x: number, _y: number, iw: number, ih: number) => ({
        data: new Uint8ClampedArray(iw * ih * 4),
        width: iw,
        height: ih,
      }),
      putImageData: noop,
      measureText: (s: string) => ({ width: s.length * 10 }),
    };
    return {
      width: w,
      height: h,
      getContext: () => fallbackCtx,
    } as unknown as HTMLCanvasElement;
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

const cacheStore = new Map<string, HTMLCanvasElement>();

export function getOrGenerateCachedCanvas(
  key: string,
  width: number,
  height: number,
  generator: (ctx: CanvasRenderingContext2D, w: number, h: number) => void
): HTMLCanvasElement {
  const existing = cacheStore.get(key);
  if (existing && existing.width === width && existing.height === height) {
    return existing;
  }
  const canvas = createBufferCanvas(width, height);
  const ctx = canvas.getContext('2d');
  if (ctx) {
    generator(ctx, canvas.width, canvas.height);
  }
  if (cacheStore.size > 90) {
    const oldest = cacheStore.keys().next().value;
    if (oldest) cacheStore.delete(oldest);
  }
  cacheStore.set(key, canvas);
  return canvas;
}

/**
 * Generates a refined, artistic default portrait silhouette on canvas so the studio
 * looks rich and complete out of the box with zero external URL dependencies.
 */
export function getDefaultPortraitCanvas(): HTMLCanvasElement {
  return getOrGenerateCachedCanvas('default-portrait-v2', 800, 800, (ctx, w, h) => {
    // 1. Rich warm-cool chiaroscuro studio backdrop
    const bgGrad = ctx.createRadialGradient(w * 0.42, h * 0.32, w * 0.04, w * 0.5, h * 0.5, w * 0.78);
    bgGrad.addColorStop(0, '#36495e');
    bgGrad.addColorStop(0.5, '#1b2636');
    bgGrad.addColorStop(1, '#0a0f18');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle classical archway shadow in background
    ctx.fillStyle = 'rgba(8, 12, 20, 0.45)';
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.42, w * 0.38, Math.PI, 0, false);
    ctx.lineTo(w * 0.88, h);
    ctx.lineTo(w * 0.12, h);
    ctx.closePath();
    ctx.fill();

    // Warm golden Rembrandt rim light glow behind subject's right shoulder & temple
    const rimGrad = ctx.createRadialGradient(w * 0.35, h * 0.34, 10, w * 0.38, h * 0.38, w * 0.44);
    rimGrad.addColorStop(0, 'rgba(242, 204, 143, 0.38)');
    rimGrad.addColorStop(0.5, 'rgba(140, 175, 220, 0.12)');
    rimGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Classical scholar / philosopher bust with sculpted drapery and warm key light
    ctx.save();
    // Outer cloak & shoulders
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h);
    ctx.quadraticCurveTo(w * 0.14, h * 0.7, w * 0.35, h * 0.64);
    ctx.lineTo(w * 0.65, h * 0.64);
    ctx.quadraticCurveTo(w * 0.86, h * 0.7, w * 0.92, h);
    ctx.closePath();
    const cloakGrad = ctx.createLinearGradient(w * 0.15, h * 0.62, w * 0.82, h);
    cloakGrad.addColorStop(0, '#4a5d73');
    cloakGrad.addColorStop(0.35, '#283648');
    cloakGrad.addColorStop(1, '#0e1520');
    ctx.fillStyle = cloakGrad;
    ctx.fill();

    // Warm collar / inner robe lapel folds
    ctx.strokeStyle = 'rgba(242, 210, 165, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w * 0.37, h * 0.64);
    ctx.quadraticCurveTo(w * 0.46, h * 0.82, w * 0.5, h * 0.96);
    ctx.moveTo(w * 0.63, h * 0.64);
    ctx.quadraticCurveTo(w * 0.54, h * 0.82, w * 0.5, h * 0.96);
    ctx.stroke();

    // Neck column with key-light shading
    const neckGrad = ctx.createLinearGradient(w * 0.42, h * 0.52, w * 0.58, h * 0.66);
    neckGrad.addColorStop(0, '#5a6e85');
    neckGrad.addColorStop(1, '#1e2a3a');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.roundRect(w * 0.42, h * 0.51, w * 0.16, h * 0.17, 24);
    ctx.fill();

    // Sculpted head & classic beard silhouette
    const headGrad = ctx.createRadialGradient(w * 0.41, h * 0.33, w * 0.02, w * 0.5, h * 0.38, w * 0.23);
    headGrad.addColorStop(0, '#6c829c');
    headGrad.addColorStop(0.45, '#37495e');
    headGrad.addColorStop(1, '#151f2c');
    ctx.fillStyle = headGrad;

    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.36, w * 0.142, h * 0.185, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle brow & nose bridge chiaroscuro planes
    ctx.fillStyle = 'rgba(245, 222, 188, 0.14)';
    ctx.beginPath();
    ctx.ellipse(w * 0.45, h * 0.33, w * 0.055, h * 0.022, -0.15, 0, Math.PI * 2);
    ctx.fill();

    // Golden rim highlight along left temple, cheekbone, and shoulder
    ctx.strokeStyle = 'rgba(248, 224, 182, 0.35)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.36, w * 0.141, h * 0.183, 0, Math.PI * 0.72, Math.PI * 1.44);
    ctx.stroke();
    ctx.restore();
  });
}

/**
 * Draws a source image/canvas into a target rectangle using cover logic + user crop (zoom, offsetX, offsetY).
 * Never stretches or distorts the source aspect ratio.
 */
export function drawCroppedImage(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement | null,
  crop: CropState,
  destX: number,
  destY: number,
  destW: number,
  destH: number
): void {
  const img = source || getDefaultPortraitCanvas();
  const srcW = 'naturalWidth' in img && img.naturalWidth > 0 ? img.naturalWidth : img.width;
  const srcH = 'naturalHeight' in img && img.naturalHeight > 0 ? img.naturalHeight : img.height;
  if (srcW <= 0 || srcH <= 0 || destW <= 0 || destH <= 0) return;

  const zoom = clamp(crop.zoom || 1, 1, 3);
  const destAspect = destW / destH;
  const srcAspect = srcW / srcH;

  let baseCropW = srcW;
  let baseCropH = srcH;

  if (srcAspect > destAspect) {
    baseCropW = srcH * destAspect;
  } else {
    baseCropH = srcW / destAspect;
  }

  const finalCropW = baseCropW / zoom;
  const finalCropH = baseCropH / zoom;

  const maxPanX = (srcW - finalCropW) / 2;
  const maxPanY = (srcH - finalCropH) / 2;

  const centerX = srcW / 2 - clamp(crop.offsetX || 0, -1, 1) * maxPanX;
  const centerY = srcH / 2 - clamp(crop.offsetY || 0, -1, 1) * maxPanY;

  const sx = clamp(centerX - finalCropW / 2, 0, srcW - finalCropW);
  const sy = clamp(centerY - finalCropH / 2, 0, srcH - finalCropH);

  ctx.drawImage(img, sx, sy, finalCropW, finalCropH, destX, destY, destW, destH);
}

/**
 * Returns a pre-cropped offscreen canvas of the portrait at (width, height),
 * optionally with a visual grade ('normal' | 'sepia' | 'bw' | 'teal-orange').
 * Cached by photoId + crop parameters + grade + dimensions.
 */
export function getCachedGradedPortrait(
  source: HTMLImageElement | HTMLCanvasElement | null,
  photoId: string,
  crop: CropState,
  width: number,
  height: number,
  grade: 'normal' | 'sepia' | 'bw' | 'teal-orange'
): HTMLCanvasElement {
  const w = Math.max(16, Math.round(width));
  const h = Math.max(16, Math.round(height));
  const key = `portrait|${photoId}|${crop.zoom.toFixed(2)}|${crop.offsetX.toFixed(2)}|${crop.offsetY.toFixed(2)}|${w}x${h}|${grade}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    drawCroppedImage(ctx, source, crop, 0, 0, w, h);

    if (grade === 'normal') return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    if (grade === 'sepia') {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        data[i] = clamp(lum * 1.08 + 28, 0, 255);
        data[i + 1] = clamp(lum * 0.92 + 12, 0, 255);
        data[i + 2] = clamp(lum * 0.72 - 6, 0, 255);
      }
    } else if (grade === 'bw') {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const norm = lum / 255;
        const curved = clamp((norm - 0.5) * 1.28 + 0.5, 0, 1) * 255;
        data[i] = curved;
        data[i + 1] = curved;
        data[i + 2] = curved;
      }
    } else if (grade === 'teal-orange') {
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const desatR = lerp(r, lum * 255, 0.35);
        const desatG = lerp(g, lum * 255, 0.35);
        const desatB = lerp(b, lum * 255, 0.35);

        const shadowWeight = Math.pow(1 - lum, 1.5);
        const highlightWeight = Math.pow(lum, 1.4);

        const finalR = desatR - shadowWeight * 24 + highlightWeight * 34;
        const finalG = desatG + shadowWeight * 8 + highlightWeight * 10;
        const finalB = desatB + shadowWeight * 32 - highlightWeight * 26;

        data[i] = clamp(finalR, 0, 255);
        data[i + 1] = clamp(finalG, 0, 255);
        data[i + 2] = clamp(finalB, 0, 255);
      }
    }

    ctx.putImageData(imgData, 0, 0);
  });
}

/**
 * Generates and caches a deeply blurred, darkened copy of the photo for Style 4 (Glassmorphism).
 */
export function getCachedBlurredBackdrop(
  source: HTMLImageElement | HTMLCanvasElement | null,
  photoId: string,
  crop: CropState,
  baseWidth: number,
  baseHeight: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.25);
  const h = Math.round(baseHeight * 0.25);
  const key = `blur-bg|${photoId}|${crop.zoom.toFixed(2)}|${crop.offsetX.toFixed(2)}|${crop.offsetY.toFixed(2)}|${w}x${h}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const temp = createBufferCanvas(w, h);
    const tCtx = temp.getContext('2d')!;
    drawCroppedImage(tCtx, source, crop, 0, 0, w, h);

    ctx.save();
    if ('filter' in ctx) {
      ctx.filter = 'blur(12px) saturate(135%) brightness(65%)';
    }
    ctx.drawImage(temp, -20, -20, w + 40, h + 40);
    ctx.restore();

    ctx.fillStyle = 'rgba(6, 10, 22, 0.42)';
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Generates and caches a cinematic blurred copy of the photo for Style 6 (Cinematic).
 */
export function getCachedCinematicBlurredPhoto(
  source: HTMLImageElement | HTMLCanvasElement | null,
  photoId: string,
  crop: CropState,
  baseWidth: number,
  baseHeight: number,
  blurPx: number = 6
): HTMLCanvasElement {
  const roundedBlur = Math.max(0, Math.round(blurPx));
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `cinematic-blur-photo|${photoId}|${crop.zoom.toFixed(2)}|${crop.offsetX.toFixed(2)}|${crop.offsetY.toFixed(2)}|${w}x${h}|blur=${roundedBlur}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    if (roundedBlur <= 0) {
      drawCroppedImage(ctx, source, crop, 0, 0, w, h);
      return;
    }

    const temp = createBufferCanvas(w, h);
    const tCtx = temp.getContext('2d')!;
    drawCroppedImage(tCtx, source, crop, 0, 0, w, h);

    ctx.save();
    if ('filter' in ctx) {
      const scaledFilterBlur = Math.max(1, Math.round(roundedBlur * 0.7));
      ctx.filter = `blur(${scaledFilterBlur}px) contrast(101%) brightness(98%)`;
    }
    const padding = Math.max(10, Math.round(roundedBlur * 2));
    ctx.drawImage(temp, -padding, -padding, w + padding * 2, h + padding * 2);
    ctx.restore();
  });
}

/**
 * Generates and caches the procedural Aged Parchment texture with warm candlelight chiaroscuro vignette for Style 2 (Manuscript).
 */
export function getCachedParchmentCanvas(
  baseWidth: number,
  baseHeight: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `parchment-v2|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const isHoriz = w >= h;
    const lightX = isHoriz ? w * 0.56 : w * 0.5;
    const lightY = isHoriz ? h * 0.46 : h * 0.48;

    const rad = ctx.createRadialGradient(
      lightX,
      lightY,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.76
    );
    rad.addColorStop(0, '#f7ebd2');
    rad.addColorStop(0.45, '#e8d2a4');
    rad.addColorStop(0.78, '#c59e65');
    rad.addColorStop(1, '#6e4920');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const rng = mulberry32(combineSeed(seed, 202));

    for (let i = 0; i < data.length; i += 4) {
      const n = (rng() - 0.5) * 19;
      data[i] = clamp(data[i] + n, 0, 255);
      data[i + 1] = clamp(data[i + 1] + n * 0.88, 0, 255);
      data[i + 2] = clamp(data[i + 2] + n * 0.68, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle organic parchment fibers & water stains
    for (let i = 0; i < 22; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const sr = (0.06 + rng() * 0.19) * Math.min(w, h);
      const stain = ctx.createRadialGradient(sx, sy, sr * 0.08, sx, sy, sr);
      const isDark = rng() > 0.35;
      stain.addColorStop(0, isDark ? 'rgba(95, 58, 22, 0.09)' : 'rgba(255, 246, 225, 0.09)');
      stain.addColorStop(1, 'rgba(95, 58, 22, 0)');
      ctx.fillStyle = stain;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine horizontal and vertical woven linen threads
    ctx.save();
    ctx.strokeStyle = 'rgba(72, 42, 14, 0.035)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.restore();

    // Cinematic warm chiaroscuro edge burn (candlelit library feel)
    const burn = ctx.createRadialGradient(
      lightX,
      lightY,
      Math.min(w, h) * 0.32,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.71
    );
    burn.addColorStop(0, 'rgba(42, 22, 6, 0)');
    burn.addColorStop(0.68, 'rgba(38, 19, 5, 0.24)');
    burn.addColorStop(0.9, 'rgba(24, 11, 2, 0.58)');
    burn.addColorStop(1, 'rgba(14, 6, 1, 0.82)');
    ctx.fillStyle = burn;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Generates and caches a crisp aged papyrus / historical parchment texture for hist_scroll.
 */
export function getCachedHistoryParchmentCanvas(
  baseWidth: number,
  baseHeight: number,
  seed: number,
  isSheetCard: boolean = false
): HTMLCanvasElement {
  const w = Math.max(240, Math.round(baseWidth * 0.5));
  const h = Math.max(180, Math.round(baseHeight * 0.5));
  const key = `hist-parchment-v1|${w}x${h}|${seed}|sheet=${isSheetCard ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const cx = w * 0.5;
    const cy = h * 0.46;
    const rad = ctx.createRadialGradient(
      cx,
      cy,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    rad.addColorStop(0, '#FBF1DA');
    rad.addColorStop(0.52, '#EFE0BC');
    rad.addColorStop(0.84, '#DFC48F');
    rad.addColorStop(1, isSheetCard ? '#CFAF74' : '#B79056');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 4209));
    // Papyrus criss-cross reed fibers
    ctx.save();
    for (let i = 0; i < 95; i++) {
      const horiz = rng() > 0.38;
      ctx.strokeStyle =
        rng() > 0.5
          ? `rgba(122, 82, 34, ${(0.03 + rng() * 0.045).toFixed(3)})`
          : `rgba(255, 248, 232, ${(0.05 + rng() * 0.06).toFixed(3)})`;
      ctx.lineWidth = 0.8 + rng() * 1.4;
      ctx.beginPath();
      if (horiz) {
        const y = rng() * h;
        const x0 = rng() * w * 0.35;
        const x1 = x0 + w * (0.28 + rng() * 0.65);
        ctx.moveTo(x0, y);
        ctx.bezierCurveTo(
          x0 + (x1 - x0) * 0.35,
          y + (rng() - 0.5) * 4,
          x0 + (x1 - x0) * 0.7,
          y + (rng() - 0.5) * 4,
          Math.min(w, x1),
          y + (rng() - 0.5) * 3
        );
      } else {
        const x = rng() * w;
        const y0 = rng() * h * 0.35;
        const y1 = y0 + h * (0.28 + rng() * 0.65);
        ctx.moveTo(x, y0);
        ctx.lineTo(x + (rng() - 0.5) * 4, Math.min(h, y1));
      }
      ctx.stroke();
    }

    // Gentle tea/age stains
    for (let i = 0; i < 14; i++) {
      const sx = rng() * w;
      const sy = rng() * h;
      const sr = (0.07 + rng() * 0.16) * Math.min(w, h);
      const stain = ctx.createRadialGradient(sx, sy, sr * 0.1, sx, sy, sr);
      stain.addColorStop(0, 'rgba(120, 74, 28, 0.07)');
      stain.addColorStop(1, 'rgba(120, 74, 28, 0)');
      ctx.fillStyle = stain;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    if (!isSheetCard) {
      // Soft aged burn at the outer corners
      const burn = ctx.createRadialGradient(
        cx,
        cy,
        Math.min(w, h) * 0.36,
        w * 0.5,
        h * 0.5,
        Math.max(w, h) * 0.72
      );
      burn.addColorStop(0, 'rgba(72, 40, 12, 0)');
      burn.addColorStop(0.76, 'rgba(72, 40, 12, 0.14)');
      burn.addColorStop(1, 'rgba(42, 20, 4, 0.42)');
      ctx.fillStyle = burn;
      ctx.fillRect(0, 0, w, h);
    }
  });
}

/**
 * Generates and caches faint topographic contour lines on a soft dusk terrain gradient for hist_path.
 */
export function getCachedHistoryContourCanvas(
  baseWidth: number,
  baseHeight: number,
  seed: number,
  darkTheme: boolean = false,
  accentHex: string = '',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.max(240, Math.round(baseWidth * 0.5));
  const h = Math.max(180, Math.round(baseHeight * 0.5));
  const shouldHarmonize = harmonizeBg && Boolean(accentHex);
  const key = `hist-contour-v2|${w}x${h}|${seed}|dark=${darkTheme ? 1 : 0}|a=${shouldHarmonize ? accentHex.trim().toUpperCase() : 'off'}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (darkTheme) {
      grad.addColorStop(0, harmonizeBackdropHex('#090D16', accentHex, 0.28, shouldHarmonize));
      grad.addColorStop(0.55, harmonizeBackdropHex('#0F172A', accentHex, 0.3, shouldHarmonize));
      grad.addColorStop(1, harmonizeBackdropHex('#1A1328', accentHex, 0.32, shouldHarmonize));
    } else {
      // Soft dusk warm cream -> misty lavender sky, subtly harmonized with accent
      grad.addColorStop(0, harmonizeBackdropHex('#F5EFE6', accentHex, 0.2, shouldHarmonize));
      grad.addColorStop(0.52, harmonizeBackdropHex('#EAE4EE', accentHex, 0.22, shouldHarmonize));
      grad.addColorStop(1, harmonizeBackdropHex('#DFD8E8', accentHex, 0.24, shouldHarmonize));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (shouldHarmonize) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, {
        isLight: !darkTheme,
        intensity: darkTheme ? 0.6 : 0.45,
      });
    }

    const rng = mulberry32(combineSeed(seed, 5317));
    const centers = [
      { cx: w * (0.2 + rng() * 0.16), cy: h * (0.25 + rng() * 0.16) },
      { cx: w * (0.7 + rng() * 0.16), cy: h * (0.68 + rng() * 0.16) },
      { cx: w * (0.48 + rng() * 0.1), cy: h * (0.46 + rng() * 0.1) },
    ];

    ctx.save();
    ctx.lineWidth = 1;
    for (let ci = 0; ci < centers.length; ci++) {
      const c = centers[ci];
      const rings = 7;
      for (let r = 1; r <= rings; r++) {
        const radX = r * Math.min(w, h) * 0.085;
        const radY = r * Math.min(w, h) * 0.062;
        ctx.strokeStyle = darkTheme
          ? `rgba(148, 163, 184, ${(0.065 - r * 0.005).toFixed(3)})`
          : `rgba(100, 88, 118, ${(0.095 - r * 0.008).toFixed(3)})`;
        ctx.beginPath();
        const steps = 36;
        for (let s = 0; s <= steps; s++) {
          const ang = (s / steps) * Math.PI * 2;
          const wobble =
            1 +
            0.09 * Math.sin(ang * 3 + ci * 1.3 + r * 0.4) +
            0.05 * Math.cos(ang * 5 - ci * 0.9);
          const px = c.cx + Math.cos(ang) * radX * wobble;
          const py = c.cy + Math.sin(ang) * radY * wobble;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    }
    ctx.restore();
  });
}

/**
 * Pre-generates 6 deterministic film grain tile canvases.
 */
export function getCachedFilmGrainTile(frameIndex: number, seed: number): HTMLCanvasElement {
  const tileIdx = Math.abs(frameIndex) % 6;
  const w = 320;
  const h = 180;
  const key = `grain-tile|${seed}|${tileIdx}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const imgData = ctx.createImageData(w, h);
    const data = imgData.data;
    const rng = mulberry32(combineSeed(seed, 700 + tileIdx * 37));

    for (let i = 0; i < data.length; i += 4) {
      const v = rng() * 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    ctx.putImageData(imgData, 0, 0);
  });
}

/**
 * Pre-generates and caches the Midnight Blue radial sky gradient + volumetric light beam + cinematic vignette.
 */
export function getCachedMidnightBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#5CA0FF',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `midnight-bg-v3|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const isHorizontal = w >= h;
    const cx = isHorizontal ? w * 0.34 : w * 0.5;
    const cy = isHorizontal ? h * 0.46 : h * 0.32;
    const bgGrad = ctx.createRadialGradient(cx, cy, w * 0.04, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    bgGrad.addColorStop(0, harmonizeBackdropHex('#163B73', accentHex, 0.38, harmonizeBg));
    bgGrad.addColorStop(0.38, harmonizeBackdropHex('#0D2347', accentHex, 0.38, harmonizeBg));
    bgGrad.addColorStop(0.74, harmonizeBackdropHex('#061126', accentHex, 0.34, harmonizeBg));
    bgGrad.addColorStop(1, harmonizeBackdropHex('#020610', accentHex, 0.24, harmonizeBg));
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { intensity: 0.75 });
    }

    // Subtle diagonal volumetric moonlight shaft from top-left toward center
    ctx.save();
    const beamGrad = ctx.createLinearGradient(0, 0, w * 0.85, h * 0.85);
    beamGrad.addColorStop(0, harmonizeBg ? hexToRgba(accentHex, 0.14) : 'rgba(130, 190, 255, 0.12)');
    beamGrad.addColorStop(0.45, harmonizeBg ? hexToRgba(accentHex, 0.055) : 'rgba(85, 145, 230, 0.05)');
    beamGrad.addColorStop(1, 'rgba(10, 25, 50, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w * 0.65, 0);
    ctx.lineTo(w, h * 0.85);
    ctx.lineTo(0, h * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Deep cinematic edge vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.74);
    vig.addColorStop(0, 'rgba(3, 7, 18, 0)');
    vig.addColorStop(0.7, 'rgba(2, 5, 14, 0.36)');
    vig.addColorStop(1, 'rgba(1, 3, 9, 0.78)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Pre-generates and caches a multi-cloud cinematic atmospheric fog texture.
 */
export function getCachedCinematicFogLayer(
  baseWidth: number,
  baseHeight: number,
  seed: number,
  layerIdx: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.45);
  const h = Math.round(baseHeight * 0.45);
  const key = `cinematic-fog|${w}x${h}|${seed}|${layerIdx}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const rng = mulberry32(combineSeed(seed, 910 + layerIdx * 131));
    ctx.clearRect(0, 0, w, h);

    const puffCount = 22;
    for (let i = 0; i < puffCount; i++) {
      const px = rng() * w;
      const py = (0.18 + rng() * 0.76) * h;
      const rx = (0.16 + rng() * 0.28) * w;
      const ry = (0.08 + rng() * 0.16) * h;

      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / Math.max(1, rx));
      const grad = ctx.createRadialGradient(0, 0, rx * 0.05, 0, 0, rx);
      const isWarm = rng() > 0.32;
      if (isWarm) {
        grad.addColorStop(0, 'rgba(245, 176, 65, 0.11)');
        grad.addColorStop(0.5, 'rgba(180, 115, 40, 0.05)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        grad.addColorStop(0, 'rgba(38, 72, 96, 0.12)');
        grad.addColorStop(0.55, 'rgba(16, 34, 52, 0.06)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
}

// ============================================================================
// PHRASE MODE CACHED ASSETS (P1 - P6)
// ============================================================================

/**
 * P1 (Calligraphy Ink): Rice paper #EFE7D6 with cached fibers and subtle ink-wash clouds.
 */
export function getCachedRicePaperCanvas(
  baseWidth: number,
  baseHeight: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `rice-paper|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#EFE7D6';
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 1101));

    // Subtle ink-wash clouds
    for (let i = 0; i < 14; i++) {
      const cx = rng() * w;
      const cy = rng() * h;
      const r = (0.12 + rng() * 0.25) * Math.min(w, h);
      const grad = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
      const isDarkWash = rng() > 0.35;
      grad.addColorStop(0, isDarkWash ? 'rgba(30, 26, 22, 0.045)' : 'rgba(255, 252, 245, 0.25)');
      grad.addColorStop(0.6, isDarkWash ? 'rgba(30, 26, 22, 0.018)' : 'rgba(255, 252, 245, 0.08)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine organic rice paper fibers
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 220; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 8 + rng() * 24;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle = rng() > 0.5 ? 'rgba(90, 76, 58, 0.09)' : 'rgba(255, 253, 248, 0.28)';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.quadraticCurveTo(
        fx + Math.cos(ang + 0.3) * len * 0.5,
        fy + Math.sin(ang + 0.3) * len * 0.5,
        fx + Math.cos(ang) * len,
        fy + Math.sin(ang) * len
      );
      ctx.stroke();
    }

    // Gentle warm paper edge vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.36,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(120, 102, 76, 0)');
    vig.addColorStop(1, 'rgba(110, 90, 64, 0.24)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * P1 (Calligraphy Ink): Irregular bristle brush-stroke mask sprite (drawn right-to-left via destination-in).
 * Left side of the mask has irregular dry bristle tips.
 */
export function getCachedBrushMaskSprite(
  width: number,
  height: number,
  seed: number,
  lineIdx: number
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(width));
  const h = Math.max(32, Math.round(height));
  const key = `brush-mask|${w}x${h}|${seed}|${lineIdx}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const rng = mulberry32(combineSeed(seed, 1200 + lineIdx * 53));
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FFFFFF';

    // Solid body on the right 82% of the mask
    const bristleZoneW = Math.min(110, Math.round(w * 0.22));
    ctx.fillRect(bristleZoneW, 0, w - bristleZoneW, h);

    // Irregular horizontal bristle fingers extending from bristleZoneW towards 0 on the left
    const bristleCount = Math.max(18, Math.round(h / 4));
    const sliceH = h / bristleCount;
    for (let b = 0; b < bristleCount; b++) {
      const reach = (0.15 + rng() * 0.85) * bristleZoneW;
      const tipX = bristleZoneW - reach;
      const y = b * sliceH;
      ctx.beginPath();
      ctx.moveTo(bristleZoneW + 4, y - 0.8);
      ctx.lineTo(tipX, y + sliceH * (0.2 + rng() * 0.6));
      ctx.lineTo(bristleZoneW + 4, y + sliceH + 0.8);
      ctx.closePath();
      ctx.fill();
    }
  });
}

/**
 * P2 (Torn Paper Stop-Motion): Kraft board background #C9A878 with warm spotlight, cutting-mat markings, and organic fibers.
 */
export function getCachedKraftPaperCanvas(
  baseWidth: number,
  baseHeight: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `kraft-bg-v2|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const rad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.75
    );
    rad.addColorStop(0, '#D7B98B');
    rad.addColorStop(0.55, '#C4A170');
    rad.addColorStop(1, '#9A7848');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    const rng = mulberry32(combineSeed(seed, 2101));

    for (let i = 0; i < data.length; i += 4) {
      const n = (rng() - 0.5) * 22;
      data[i] = clamp(data[i] + n, 0, 255);
      data[i + 1] = clamp(data[i + 1] + n * 0.88, 0, 255);
      data[i + 2] = clamp(data[i + 2] + n * 0.72, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle horizontal kraft ribbing lines
    ctx.strokeStyle = 'rgba(75, 52, 24, 0.065)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Subtle studio cutting-mat / collage board grid crosshairs
    ctx.strokeStyle = 'rgba(62, 42, 18, 0.09)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let x = step; x < w; x += step) {
      for (let y = step; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(x - 4, y);
        ctx.lineTo(x + 4, y);
        ctx.moveTo(x, y - 4);
        ctx.lineTo(x, y + 4);
        ctx.stroke();
      }
    }

    // Deep warm corner vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.32,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.74
    );
    vig.addColorStop(0, 'rgba(65, 45, 22, 0)');
    vig.addColorStop(0.7, 'rgba(55, 36, 15, 0.22)');
    vig.addColorStop(1, 'rgba(32, 19, 6, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * P3 (Punch Words): Charcoal #101114 with faint radial glow and halftone dots.
 */
export function getCachedPunchBackdropCanvas(
  baseWidth: number,
  baseHeight: number,
  accentHex: string
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `punch-bg|${w}x${h}|${accentHex}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#101114';
    ctx.fillRect(0, 0, w, h);

    // Faint radial glow in center
    const glow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.04,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.58
    );
    glow.addColorStop(0, hexToRgba(accentHex, 0.16));
    glow.addColorStop(0.55, hexToRgba(accentHex, 0.05));
    glow.addColorStop(1, 'rgba(16, 17, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);

    // Halftone dot pattern
    const spacing = 18;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.045)';
    for (let y = spacing / 2; y < h; y += spacing) {
      for (let x = spacing / 2; x < w; x += spacing) {
        const dx = (x - w * 0.5) / (w * 0.5);
        const dy = (y - h * 0.5) / (h * 0.5);
        const dist = Math.sqrt(dx * dx + dy * dy);
        const r = clamp((1 - dist * 0.65) * 2.2, 0.6, 2.2);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  });
}

/**
 * P4 (Cinematic Title): Dark blue-black gradient with light vignette.
 */
export function getCachedCinematicTitleBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#4F8CFF',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `cin-title-bg-v2|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, harmonizeBackdropHex('#050811', accentHex, 0.3, harmonizeBg));
    grad.addColorStop(0.5, harmonizeBackdropHex('#0B1324', accentHex, 0.35, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#04060C', accentHex, 0.25, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { intensity: 0.72 });
    }

    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.68)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * P5 (Neon Sign): Near-black brick wall #07080C with subtle procedural bricks and vignette.
 */
export function getCachedNeonWallBackdrop(
  baseWidth: number,
  baseHeight: number,
  seed: number,
  mainColor: string
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `neon-wall|${w}x${h}|${seed}|${mainColor}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#07080C';
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 5101));
    const brickW = 64;
    const brickH = 26;

    for (let row = 0; row * brickH < h * 0.78; row++) {
      const y = row * brickH;
      const offsetX = row % 2 === 1 ? -brickW / 2 : 0;
      for (let col = 0; col * brickW + offsetX < w; col++) {
        const x = col * brickW + offsetX;
        const shade = 10 + Math.floor(rng() * 10);
        ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 7})`;
        ctx.fillRect(x + 1.5, y + 1.5, brickW - 3, brickH - 3);
      }
    }

    // Ambient wall spill from neon
    const wallGlow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.44,
      w * 0.04,
      w * 0.5,
      h * 0.44,
      Math.max(w, h) * 0.52
    );
    wallGlow.addColorStop(0, hexToRgba(mainColor, 0.16));
    wallGlow.addColorStop(0.55, hexToRgba(mainColor, 0.05));
    wallGlow.addColorStop(1, 'rgba(7, 8, 12, 0)');
    ctx.fillStyle = wallGlow;
    ctx.fillRect(0, 0, w, h);

    // Dark floor horizon line at 78% height
    const floorGrad = ctx.createLinearGradient(0, h * 0.75, 0, h);
    floorGrad.addColorStop(0, '#050609');
    floorGrad.addColorStop(1, '#090B12');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, h * 0.76, w, h * 0.24);

    // Vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * 0.3,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.74
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.76)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * P6 (Annotate): Dark slate #0F1115 with faint notebook grid.
 */
export function getCachedAnnotateBackdropCanvas(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#FFE066',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `annotate-bg-v2|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = harmonizeBackdropHex('#0F1115', accentHex, 0.24, harmonizeBg);
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { intensity: 0.45 });
    }

    const gridStep = 28;
    ctx.strokeStyle = 'rgba(245, 247, 250, 0.042)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = gridStep; x < w; x += gridStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = gridStep; y < h; y += gridStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Subtle major grid lines every 4 cells
    ctx.strokeStyle = 'rgba(245, 247, 250, 0.075)';
    ctx.beginPath();
    for (let x = gridStep * 4; x < w; x += gridStep * 4) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = gridStep * 4; y < h; y += gridStep * 4) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();
  });
}

/**
 * Style 4 (pixel_terminal): Near-black blue #05070D with soft monitor light-spill and radial vignette.
 */
export function getCachedPixelTerminalBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string,
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `pixel-term-bg-v2|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = harmonizeBackdropHex('#05070D', accentHex, 0.25, harmonizeBg);
    ctx.fillRect(0, 0, w, h);

    // Soft monitor light-spill in center
    const spill = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.04,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.58
    );
    spill.addColorStop(0, hexToRgba(accentHex, harmonizeBg ? 0.2 : 0.16));
    spill.addColorStop(0.45, hexToRgba(accentHex, 0.07));
    spill.addColorStop(1, 'rgba(5, 7, 13, 0)');
    ctx.fillStyle = spill;
    ctx.fillRect(0, 0, w, h);

    // CRT vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.25,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vig.addColorStop(1, 'rgba(0, 0, 0, 0.74)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Style 4 (pixel_terminal): Cached pixel-grid/LCD mask and soft horizontal scanlines.
 */
export function getCachedLcdScanlineOverlay(
  baseWidth: number,
  baseHeight: number,
  pixelDensity: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth);
  const h = Math.round(baseHeight);
  const step = Math.max(2, pixelDensity * 2);
  const key = `pixel-term-lcd|${w}x${h}|${step}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);

    // Soft horizontal scanlines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1.5);
    }

    // Subtle vertical LCD pixel-grid mesh
    ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
    for (let x = 0; x < w; x += step) {
      ctx.fillRect(x, 0, 1, h);
    }
  });
}

/**
 * Style 5 (old_typewriter): Dark walnut/mahogany desk #2A1F18 with wood grain, warm brass desk-lamp pool, and deep vignette.
 */
export function getCachedWoodDeskBackdrop(
  baseWidth: number,
  baseHeight: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `wood-desk-bg-v2|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#241912';
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 7101));
    // Rich wood-grain planks & streaks
    for (let i = 0; i < 85; i++) {
      const y = rng() * h;
      const bandH = 1.5 + rng() * 10;
      ctx.fillStyle =
        rng() > 0.48 ? 'rgba(14, 8, 4, 0.22)' : 'rgba(82, 54, 36, 0.14)';
      ctx.fillRect(0, y, w, bandH);
    }

    // Subtle horizontal plank join lines
    ctx.strokeStyle = 'rgba(10, 5, 2, 0.38)';
    ctx.lineWidth = 1.2;
    for (let py = h * 0.25; py < h; py += h * 0.25) {
      ctx.beginPath();
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
      ctx.stroke();
    }

    // Warm tungsten desk-lamp light pool from top-center
    const lamp = ctx.createRadialGradient(
      w * 0.5,
      h * 0.24,
      w * 0.04,
      w * 0.5,
      h * 0.45,
      Math.max(w, h) * 0.68
    );
    lamp.addColorStop(0, 'rgba(255, 198, 120, 0.28)');
    lamp.addColorStop(0.45, 'rgba(210, 140, 68, 0.10)');
    lamp.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, w, h);

    // Deep warm desk vignette
    const vig = ctx.createRadialGradient(
      w * 0.5,
      h * 0.48,
      Math.min(w, h) * 0.22,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.74
    );
    vig.addColorStop(0, 'rgba(58, 42, 31, 0)');
    vig.addColorStop(0.62, 'rgba(12, 7, 4, 0.35)');
    vig.addColorStop(1, 'rgba(4, 2, 1, 0.84)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Style 5 (old_typewriter): Archival cream paper sheet #F1E8D2 with cotton laid lines, warm lamp falloff, and fibers.
 */
export function getCachedTypewriterPaperSheet(
  sheetWidth: number,
  sheetHeight: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(sheetWidth));
  const h = Math.max(64, Math.round(sheetHeight));
  const key = `typewriter-sheet-v2|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    // Base warm archival cotton paper gradient (lit from top-center)
    const paperGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.22,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.85
    );
    paperGrad.addColorStop(0, '#FBF4E3');
    paperGrad.addColorStop(0.55, '#F1E8D2');
    paperGrad.addColorStop(1, '#DFCFAF');
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle horizontal laid-paper watermark lines
    ctx.strokeStyle = 'rgba(165, 145, 112, 0.11)';
    ctx.lineWidth = 1;
    for (let y = 8; y < h; y += 6) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Vertical archival margin rules on left and right edges
    const marginOffset = Math.max(18, Math.round(w * 0.045));
    ctx.strokeStyle = 'rgba(179, 38, 30, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginOffset, 0);
    ctx.lineTo(marginOffset, h);
    ctx.moveTo(w - marginOffset, 0);
    ctx.lineTo(w - marginOffset, h);
    ctx.stroke();

    // Seeded fine paper fibers & flecks
    const rng = mulberry32(combineSeed(seed, 7205));
    const fiberCount = Math.min(320, Math.round((w * h) / 2500));
    ctx.lineWidth = 1;
    for (let i = 0; i < fiberCount; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 4 + rng() * 12;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.42 ? 'rgba(125, 106, 78, 0.15)' : 'rgba(255, 252, 244, 0.36)';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Subtle vintage warm edge toning and double border crease
    ctx.strokeStyle = 'rgba(140, 122, 92, 0.32)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    ctx.strokeStyle = 'rgba(160, 142, 112, 0.16)';
    ctx.lineWidth = 1;
    ctx.strokeRect(5, 5, w - 10, h - 10);
  });
}

// ============================================================================
// MULTI POINTS ("نقاط") CACHED BACKDROPS & TEXTURES
// ============================================================================

/**
 * pts_cards: Soft light gradient #EEF1F7 -> #E2E7F2.
 */
export function getCachedPtsCardsBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#38BDF8',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `pts-cards-bg-v2|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, harmonizeBackdropHex('#F5F7FB', accentHex, 0.16, harmonizeBg));
    grad.addColorStop(0.55, harmonizeBackdropHex('#EEF1F7', accentHex, 0.2, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#E2E7F2', accentHex, 0.24, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { isLight: true, intensity: 0.75 });
    }
  });
}

/**
 * pts_checklist: Cream lined notebook paper #F6F0E0 (cached texture) with a red margin line on the right (RTL).
 */
export function getCachedChecklistPaperSheet(
  sheetWidth: number,
  sheetHeight: number,
  seed: number,
  isLtr: boolean = false
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(sheetWidth));
  const h = Math.max(64, Math.round(sheetHeight));
  const key = `pts-checklist-sheet|${w}x${h}|${seed}|${isLtr ? 'ltr' : 'rtl'}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = '#F6F0E0';
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 8301));

    // Subtle organic paper grain & fibers
    ctx.lineWidth = 1;
    const fiberCount = Math.min(260, Math.round((w * h) / 2800));
    for (let i = 0; i < fiberCount; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 5 + rng() * 14;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.45 ? 'rgba(140, 122, 92, 0.12)' : 'rgba(255, 253, 246, 0.35)';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Horizontal blue notebook ruling lines
    const ruleStep = 38;
    const headerPad = 56;
    ctx.strokeStyle = 'rgba(65, 115, 185, 0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = headerPad; y < h - 18; y += ruleStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Vertical double red margin line on the right (RTL) or left (LTR)
    const marginDist = Math.max(44, Math.round(w * 0.085));
    const marginX = isLtr ? marginDist : w - marginDist;
    ctx.strokeStyle = 'rgba(214, 64, 69, 0.48)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, h);
    ctx.moveTo(marginX + (isLtr ? 4 : -4), 0);
    ctx.lineTo(marginX + (isLtr ? 4 : -4), h);
    ctx.stroke();

    // Subtle notebook sheet border
    ctx.strokeStyle = 'rgba(155, 138, 108, 0.38)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  });
}

/**
 * pts_timeline:
 * - 'dark': Luxury midnight #070B14 -> #0D1324 with volumetric cyan/indigo glows, soft light shaft & vignette.
 * - 'purple': Deep cinematic velvet purple (#0D0718 -> #160B2A -> #1E1038) with orchid nebula glow & vignette.
 * - 'light': Calm snow-white gradient (#FFFFFF -> #F8FAFC -> #EFF6FF) with soft pastel halos & delicate grid.
 * - 'emerald': Abyssal emerald-obsidian (#041411 -> #08231D -> #0B2D24) with mint/teal volumetric glows.
 * - 'amber': Obsidian espresso-gold (#120B07 -> #1D110A -> #27170C) with warm amber/coral studio lighting.
 * - 'ocean': Deep abyssal ocean (#040E1F -> #081C38 -> #0C284D) with bioluminescent azure/teal depth glow.
 */
export function getCachedPtsTimelineBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#4DD8FF',
  theme: TimelineStyleTheme = 'dark',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `pts-timeline-bg-v7|${w}x${h}|${accentHex}|${theme}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const isLight = theme === 'light';

    const themeSpecs: Record<
      TimelineStyleTheme,
      {
        stops: [string, string, string];
        glow1Alpha: number;
        glow2Color: string;
        midColor: string;
        beamColor: string;
        gridStroke: string;
        crossColor: string;
        vignetteEdge: string;
      }
    > = {
      dark: {
        stops: ['#080C15', '#0D1424', '#121C32'],
        glow1Alpha: 0.16,
        glow2Color: harmonizeBg ? hexToRgba(accentHex, 0.12) : 'rgba(59, 130, 246, 0.11)',
        midColor: 'rgba(148, 163, 184, 0.035)',
        beamColor: 'rgba(226, 232, 240, 0.035)',
        gridStroke: 'rgba(226, 232, 240, 0.026)',
        crossColor: hexToRgba(accentHex, 0.12),
        vignetteEdge: 'rgba(3, 6, 12, 0.56)',
      },
      purple: {
        stops: ['#0D0916', '#150F24', '#1C1430'],
        glow1Alpha: 0.16,
        glow2Color: 'rgba(139, 92, 246, 0.13)',
        midColor: 'rgba(192, 132, 252, 0.045)',
        beamColor: 'rgba(233, 213, 255, 0.035)',
        gridStroke: 'rgba(233, 213, 255, 0.026)',
        crossColor: 'rgba(192, 132, 252, 0.12)',
        vignetteEdge: 'rgba(6, 4, 12, 0.58)',
      },
      light: {
        stops: ['#FFFFFF', '#F8FAFC', '#F1F5F9'],
        glow1Alpha: 0.08,
        glow2Color: harmonizeBg ? hexToRgba(accentHex, 0.07) : 'rgba(59, 130, 246, 0.055)',
        midColor: 'rgba(241, 245, 249, 0.35)',
        beamColor: 'rgba(255, 255, 255, 0.55)',
        gridStroke: 'rgba(15, 23, 42, 0.028)',
        crossColor: harmonizeBg ? hexToRgba(accentHex, 0.12) : 'rgba(30, 64, 175, 0.10)',
        vignetteEdge: 'rgba(203, 213, 225, 0.24)',
      },
      emerald: {
        stops: ['#051310', '#091F1A', '#0D2A23'],
        glow1Alpha: 0.15,
        glow2Color: 'rgba(16, 185, 129, 0.12)',
        midColor: 'rgba(52, 211, 153, 0.04)',
        beamColor: 'rgba(209, 250, 229, 0.035)',
        gridStroke: 'rgba(209, 250, 229, 0.025)',
        crossColor: 'rgba(52, 211, 153, 0.12)',
        vignetteEdge: 'rgba(2, 10, 8, 0.58)',
      },
      amber: {
        stops: ['#110C09', '#1A120D', '#241911'],
        glow1Alpha: 0.15,
        glow2Color: 'rgba(217, 119, 6, 0.13)',
        midColor: 'rgba(229, 169, 82, 0.04)',
        beamColor: 'rgba(254, 243, 199, 0.032)',
        gridStroke: 'rgba(254, 243, 199, 0.024)',
        crossColor: 'rgba(229, 169, 82, 0.12)',
        vignetteEdge: 'rgba(8, 5, 3, 0.58)',
      },
      ocean: {
        stops: ['#06101C', '#0A1A2E', '#0F2540'],
        glow1Alpha: 0.16,
        glow2Color: 'rgba(14, 165, 233, 0.13)',
        midColor: 'rgba(56, 189, 248, 0.045)',
        beamColor: 'rgba(224, 242, 254, 0.035)',
        gridStroke: 'rgba(224, 242, 254, 0.026)',
        crossColor: 'rgba(56, 189, 248, 0.12)',
        vignetteEdge: 'rgba(3, 8, 16, 0.58)',
      },
    };

    const spec = themeSpecs[theme] || themeSpecs.light;
    const tintStrength = theme === 'dark' ? 0.34 : isLight ? 0.14 : 0.16;

    // 1. Rich multi-stop diagonal canvas gradient
    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, harmonizeBackdropHex(spec.stops[0], accentHex, tintStrength, harmonizeBg));
    baseGrad.addColorStop(0.52, harmonizeBackdropHex(spec.stops[1], accentHex, tintStrength, harmonizeBg));
    baseGrad.addColorStop(1, harmonizeBackdropHex(spec.stops[2], accentHex, tintStrength, harmonizeBg));
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Volumetric Glow 1 (upper-left primary accent bloom)
    const glow1 = ctx.createRadialGradient(
      w * 0.28,
      h * 0.34,
      w * 0.02,
      w * 0.28,
      h * 0.34,
      Math.max(w, h) * 0.62
    );
    glow1.addColorStop(0, hexToRgba(accentHex, spec.glow1Alpha));
    glow1.addColorStop(0.45, hexToRgba(accentHex, spec.glow1Alpha * 0.42));
    glow1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow1;
    ctx.fillRect(0, 0, w, h);

    // 3. Volumetric Glow 2 (lower-right harmonic accent bloom)
    const glow2 = ctx.createRadialGradient(
      w * 0.74,
      h * 0.66,
      w * 0.02,
      w * 0.74,
      h * 0.66,
      Math.max(w, h) * 0.62
    );
    glow2.addColorStop(0, spec.glow2Color);
    glow2.addColorStop(0.55, isLight ? 'rgba(30, 64, 175, 0.025)' : 'rgba(0, 0, 0, 0)');
    glow2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(0, 0, w, h);

    // 4. Center atmospheric haze
    const midGlow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.01,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.48
    );
    midGlow.addColorStop(0, spec.midColor);
    midGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = midGlow;
    ctx.fillRect(0, 0, w, h);

    // 5. Subtle diagonal studio glass light beam
    const beamGrad = ctx.createLinearGradient(w * 0.08, 0, w * 0.72, h);
    beamGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    beamGrad.addColorStop(0.42, spec.beamColor);
    beamGrad.addColorStop(0.58, spec.beamColor);
    beamGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(0, 0, w, h);

    // 6. Architectural micro-grid + subtle crosshair nodes
    const step = 36;
    ctx.strokeStyle = spec.gridStroke;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    ctx.strokeStyle = spec.crossColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step * 2; x < w; x += step * 2) {
      for (let y = step * 2; y < h; y += step * 2) {
        ctx.moveTo(x - 2.5, y);
        ctx.lineTo(x + 2.5, y);
        ctx.moveTo(x, y - 2.5);
        ctx.lineTo(x, y + 2.5);
      }
    }
    ctx.stroke();

    // 7. Soft cinema edge vignette
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.26,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.68, isLight ? 'rgba(226, 232, 240, 0.06)' : 'rgba(0, 0, 0, 0.16)');
    vignette.addColorStop(1, spec.vignetteEdge);
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  });
}

export type PointsPackBackdropId =
  | 'pts_cinematic'
  | 'pts_crystal'
  | 'pts_orbit'
  | 'pts_steps';

/**
 * Cached 0.5x resolution studio backdrops for the visually distinct Points styles.
 * Eliminates per-frame gradient/grid/vignette overhead during 60fps preview & 4K export.
 */
export function getCachedPointsPackBackdrop(
  styleId: PointsPackBackdropId,
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#38BDF8',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(baseWidth * 0.5));
  const h = Math.max(64, Math.round(baseHeight * 0.5));
  const key = `pts-pack-bg-v4|${styleId}|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const paletteMap: Record<
      PointsPackBackdropId,
      { top: string; mid: string; bot: string; bloom2: string; centerBloom: string }
    > = {
      pts_cinematic: {
        top: '#04060B',
        mid: '#090E1A',
        bot: '#111626',
        bloom2: harmonizeBg ? hexToRgba(accentHex, 0.15) : 'rgba(251, 146, 60, 0.16)',
        centerBloom: harmonizeBg ? hexToRgba(accentHex, 0.08) : 'rgba(244, 63, 94, 0.08)',
      },
      pts_crystal: {
        top: '#07051A',
        mid: '#110E32',
        bot: '#1A1645',
        bloom2: harmonizeBg ? hexToRgba(accentHex, 0.18) : 'rgba(56, 189, 248, 0.24)',
        centerBloom: harmonizeBg ? hexToRgba(accentHex, 0.1) : 'rgba(167, 139, 250, 0.12)',
      },
      pts_orbit: {
        top: '#040714',
        mid: '#08122E',
        bot: '#0D1E46',
        bloom2: harmonizeBg ? hexToRgba(accentHex, 0.18) : 'rgba(56, 189, 248, 0.22)',
        centerBloom: harmonizeBg ? hexToRgba(accentHex, 0.11) : 'rgba(129, 140, 248, 0.14)',
      },
      pts_steps: {
        top: '#050B14',
        mid: '#0B172A',
        bot: '#11253E',
        bloom2: harmonizeBg ? hexToRgba(accentHex, 0.17) : 'rgba(56, 189, 248, 0.2)',
        centerBloom: harmonizeBg ? hexToRgba(accentHex, 0.09) : 'rgba(16, 185, 129, 0.1)',
      },
    };

    const pal = paletteMap[styleId];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, harmonizeBackdropHex(pal.top, accentHex, 0.28, harmonizeBg));
    grad.addColorStop(0.52, harmonizeBackdropHex(pal.mid, accentHex, 0.34, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex(pal.bot, accentHex, 0.34, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Primary, secondary, and center atmospheric studio blooms
    const r1 = Math.max(w, h) * 0.65;
    const bloom1 = ctx.createRadialGradient(w * 0.2, h * 0.18, w * 0.02, w * 0.2, h * 0.18, r1);
    bloom1.addColorStop(0, hexToRgba(accentHex, 0.24));
    bloom1.addColorStop(0.5, hexToRgba(accentHex, 0.08));
    bloom1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom1;
    ctx.fillRect(0, 0, w, h);

    const bloom2 = ctx.createRadialGradient(w * 0.82, h * 0.8, w * 0.02, w * 0.82, h * 0.8, r1 * 0.92);
    bloom2.addColorStop(0, pal.bloom2);
    bloom2.addColorStop(0.55, 'rgba(0,0,0,0)');
    bloom2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom2;
    ctx.fillRect(0, 0, w, h);

    const bloom3 = ctx.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, r1 * 0.72);
    bloom3.addColorStop(0, pal.centerBloom);
    bloom3.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom3;
    ctx.fillRect(0, 0, w, h);

    // Style-distinct studio architecture
    if (styleId === 'pts_steps') {
      // Rising vertical architectural light pillars + isometric perspective floor grid
      for (const px of [0.16, 0.38, 0.62, 0.84]) {
        const pillarW = Math.max(24, w * 0.08);
        const pg = ctx.createLinearGradient(0, h, 0, h * 0.12);
        pg.addColorStop(0, hexToRgba(accentHex, 0.11));
        pg.addColorStop(0.6, hexToRgba(accentHex, 0.03));
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.fillRect(w * px - pillarW * 0.5, h * 0.12, pillarW, h * 0.88);
      }

      ctx.strokeStyle = hexToRgba(accentHex, 0.1);
      ctx.lineWidth = 1;
      const horizonY = h * 0.24;
      const stepX = Math.max(32, Math.round(w / 14));
      ctx.beginPath();
      for (let x = -w * 0.35; x <= w * 1.35; x += stepX) {
        ctx.moveTo(w * 0.5 + (x - w * 0.5) * 0.22, horizonY);
        ctx.lineTo(x, h);
      }
      for (let row = 0; row < 9; row++) {
        const frac = row / 8;
        const y = horizonY + frac * frac * (h - horizonY);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
    } else if (styleId === 'pts_cinematic') {
      // Diagonal volumetric studio light shaft + anamorphic dual horizon flare
      const shaft = ctx.createLinearGradient(0, 0, w * 0.75, h);
      shaft.addColorStop(0, 'rgba(255,255,255,0.035)');
      shaft.addColorStop(0.45, hexToRgba(accentHex, 0.055));
      shaft.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shaft;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.42, 0);
      ctx.lineTo(w * 0.86, h);
      ctx.lineTo(w * 0.22, h);
      ctx.closePath();
      ctx.fill();

      const beam = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.58);
      beam.addColorStop(0, 'rgba(0,0,0,0)');
      beam.addColorStop(0.5, hexToRgba(accentHex, 0.1));
      beam.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(0, h * 0.42, w, h * 0.16);

      // Razor anamorphic flare core line
      const core = ctx.createLinearGradient(w * 0.08, 0, w * 0.92, 0);
      core.addColorStop(0, 'rgba(0,0,0,0)');
      core.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.fillRect(w * 0.08, h * 0.5 - 1, w * 0.84, 2);
    } else if (styleId === 'pts_crystal') {
      // Translucent faceted crystal prism shards & lattice lines
      const rng = mulberry32(4219);
      for (let k = 0; k < 8; k++) {
        const px = rng() * w;
        const py = rng() * h;
        const dx1 = (rng() - 0.5) * w * 0.34;
        const dy1 = (rng() - 0.5) * h * 0.34;
        const dx2 = (rng() - 0.5) * w * 0.34;
        const dy2 = (rng() - 0.5) * h * 0.34;
        ctx.fillStyle = k % 2 === 0 ? hexToRgba(accentHex, 0.045) : 'rgba(56, 189, 248, 0.04)';
        ctx.strokeStyle = k % 2 === 0 ? hexToRgba(accentHex, 0.12) : 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + dx1, py + dy1);
        ctx.lineTo(px + dx2, py + dy2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (styleId === 'pts_orbit') {
      // Soft cosmic nebula veil + dual-brightness starfield (rings render dynamically around active orbit center)
      const nebula = ctx.createLinearGradient(w * 0.1, h * 0.85, w * 0.9, h * 0.15);
      nebula.addColorStop(0, 'rgba(0,0,0,0)');
      nebula.addColorStop(0.45, hexToRgba(accentHex, 0.055));
      nebula.addColorStop(0.65, 'rgba(56, 189, 248, 0.045)');
      nebula.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = nebula;
      ctx.fillRect(0, 0, w, h);

      const rng = mulberry32(7731);
      for (let i = 0; i < 68; i++) {
        const sx = rng() * w;
        const sy = rng() * h;
        const sr = 0.55 + rng() * 1.25;
        ctx.fillStyle = i % 5 === 0 ? hexToRgba(accentHex, 0.45) : 'rgba(248, 250, 252, 0.28)';
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Gentle cinema edge vignette
    const vignette = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      Math.min(w, h) * 0.28,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.8
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(0.7, 'rgba(0,0,0,0.16)');
    vignette.addColorStop(1, 'rgba(2, 4, 10, 0.6)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  });
}

// ============================================================================
// IMAGE INSERT ("صورة") MODE PLACEHOLDER, FITTER, GREEN CHECK & CACHED ASSETS
// ============================================================================

/**
 * Generates a rich, crisp default placeholder image on canvas (1200x800) with zero external URLs.
 * Combines a scenic architectural/landscape dusk view with an overlaid analytics card so both
 * photographic styles (Polaroid, Cinematic, Newspaper) and screenshot styles (Browser, Spotlight) look great.
 */
export function getDefaultInsertImageCanvas(): HTMLCanvasElement {
  return getOrGenerateCachedCanvas('default-insert-image-v1', 1200, 800, (ctx, w, h) => {
    // 1. Deep twilight sky gradient
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
    skyGrad.addColorStop(0, '#0f172a');
    skyGrad.addColorStop(0.45, '#1e3a5f');
    skyGrad.addColorStop(0.78, '#b45309');
    skyGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Warm glowing sun / horizon light
    const sunGrad = ctx.createRadialGradient(w * 0.62, h * 0.56, 12, w * 0.62, h * 0.56, w * 0.35);
    sunGrad.addColorStop(0, 'rgba(253, 224, 71, 0.92)');
    sunGrad.addColorStop(0.35, 'rgba(251, 146, 60, 0.45)');
    sunGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h);

    // 3. Layered mountain & skyline silhouettes
    ctx.fillStyle = '#172554';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.68);
    ctx.lineTo(w * 0.22, h * 0.48);
    ctx.lineTo(w * 0.44, h * 0.61);
    ctx.lineTo(w * 0.72, h * 0.44);
    ctx.lineTo(w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.76);
    ctx.lineTo(w * 0.18, h * 0.64);
    ctx.lineTo(w * 0.38, h * 0.72);
    ctx.lineTo(w * 0.58, h * 0.6);
    ctx.lineTo(w * 0.84, h * 0.7);
    ctx.lineTo(w, h * 0.63);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // 4. Crisp UI / Analytics Card in the center (matches default 40% spotlight region [0.3..0.7])
    const cardX = w * 0.31;
    const cardY = h * 0.28;
    const cardW = w * 0.38;
    const cardH = h * 0.42;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.38)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 20);
    ctx.fill();
    ctx.stroke();

    // Header dots & bar inside card
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cardX + 30, cardY + 30, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(226, 232, 240, 0.75)';
    ctx.beginPath();
    ctx.roundRect(cardX + 52, cardY + 23, cardW * 0.45, 14, 7);
    ctx.fill();

    // Rising chart bars inside the card
    const bars = [0.32, 0.48, 0.42, 0.68, 0.84, 0.96];
    const barAreaX = cardX + 36;
    const barAreaY = cardY + 72;
    const barAreaW = cardW - 72;
    const barAreaH = cardH - 104;
    const barGap = 16;
    const barW = (barAreaW - barGap * (bars.length - 1)) / bars.length;

    bars.forEach((bVal, idx) => {
      const bh = barAreaH * bVal;
      const bx = barAreaX + idx * (barW + barGap);
      const by = barAreaY + barAreaH - bh;
      ctx.fillStyle = idx === bars.length - 1 ? '#fbbf24' : '#38bdf8';
      ctx.beginPath();
      ctx.roundRect(bx, by, barW, bh, 8);
      ctx.fill();
    });
    ctx.restore();
  });
}

export interface DrawnImageBounds {
  drawnX: number;
  drawnY: number;
  drawnW: number;
  drawnH: number;
}

/**
 * Draws an image into (destX, destY, destW, destH) using either 'cover' or 'contain' fit,
 * user crop (zoom, offsetX, offsetY), and optional pushInScale (1.0 -> 1.08),
 * never stretching the aspect ratio and preserving PNG transparency.
 */
export function drawFittedImage(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement | null | undefined,
  crop: CropState | undefined,
  fitMode: ImageFitMode,
  destX: number,
  destY: number,
  destW: number,
  destH: number,
  pushInScale: number = 1.0
): DrawnImageBounds {
  const img = source || getDefaultInsertImageCanvas();
  const srcW = 'naturalWidth' in img && img.naturalWidth > 0 ? img.naturalWidth : img.width;
  const srcH = 'naturalHeight' in img && img.naturalHeight > 0 ? img.naturalHeight : img.height;
  if (srcW <= 0 || srcH <= 0 || destW <= 0 || destH <= 0) {
    return { drawnX: destX, drawnY: destY, drawnW: destW, drawnH: destH };
  }

  const zoom = clamp((crop?.zoom || 1) * clamp(pushInScale, 0.9, 1.5), 1, 3.5);
  const offsetX = clamp(crop?.offsetX || 0, -1, 1);
  const offsetY = clamp(crop?.offsetY || 0, -1, 1);

  const destAspect = destW / destH;
  const srcAspect = srcW / srcH;

  if (fitMode === 'contain' && zoom <= 1.001) {
    let drawnW = destW;
    let drawnH = destH;
    if (srcAspect > destAspect) {
      drawnW = destW;
      drawnH = destW / srcAspect;
    } else {
      drawnH = destH;
      drawnW = destH * srcAspect;
    }
    const drawnX = destX + (destW - drawnW) * 0.5;
    const drawnY = destY + (destH - drawnH) * 0.5;
    ctx.drawImage(img, 0, 0, srcW, srcH, drawnX, drawnY, drawnW, drawnH);
    return { drawnX, drawnY, drawnW, drawnH };
  }

  if (fitMode === 'contain') {
    // Contain with user zoom/pan: compute fitted bounds, then zoom/pan inside those bounds
    let fitW = destW;
    let fitH = destH;
    if (srcAspect > destAspect) {
      fitW = destW;
      fitH = destW / srcAspect;
    } else {
      fitH = destH;
      fitW = destH * srcAspect;
    }
    const fitX = destX + (destW - fitW) * 0.5;
    const fitY = destY + (destH - fitH) * 0.5;

    const finalCropW = srcW / zoom;
    const finalCropH = srcH / zoom;
    const maxPanX = (srcW - finalCropW) / 2;
    const maxPanY = (srcH - finalCropH) / 2;
    const centerX = srcW / 2 - offsetX * maxPanX;
    const centerY = srcH / 2 - offsetY * maxPanY;
    const sx = clamp(centerX - finalCropW / 2, 0, srcW - finalCropW);
    const sy = clamp(centerY - finalCropH / 2, 0, srcH - finalCropH);

    ctx.drawImage(img, sx, sy, finalCropW, finalCropH, fitX, fitY, fitW, fitH);
    return { drawnX: fitX, drawnY: fitY, drawnW: fitW, drawnH: fitH };
  }

  // Cover mode
  let baseCropW = srcW;
  let baseCropH = srcH;
  if (srcAspect > destAspect) {
    baseCropW = srcH * destAspect;
  } else {
    baseCropH = srcW / destAspect;
  }

  const finalCropW = baseCropW / zoom;
  const finalCropH = baseCropH / zoom;
  const maxPanX = (srcW - finalCropW) / 2;
  const maxPanY = (srcH - finalCropH) / 2;
  const centerX = srcW / 2 - offsetX * maxPanX;
  const centerY = srcH / 2 - offsetY * maxPanY;
  const sx = clamp(centerX - finalCropW / 2, 0, srcW - finalCropW);
  const sy = clamp(centerY - finalCropH / 2, 0, srcH - finalCropH);

  ctx.drawImage(img, sx, sy, finalCropW, finalCropH, destX, destY, destW, destH);
  return { drawnX: destX, drawnY: destY, drawnW: destW, drawnH: destH };
}

const greenRatioCache = new Map<string, number>();

/**
 * Measures on a cached downscaled copy (64x64) the fraction of pixels in the green hue range.
 * Used to warn the user if > ~8% of the image's pixels are green-hued when Chroma Key Green is selected.
 */
export function getImageGreenPixelRatio(
  source: HTMLImageElement | HTMLCanvasElement | null | undefined,
  imageId: string = 'default-insert-image'
): number {
  const key = `green-ratio|${imageId}`;
  if (greenRatioCache.has(key)) {
    return greenRatioCache.get(key)!;
  }

  const img = source || getDefaultInsertImageCanvas();
  const sampleW = 64;
  const sampleH = 64;
  const canvas = createBufferCanvas(sampleW, sampleH);
  const ctx = canvas.getContext('2d');
  if (!ctx) return 0;

  ctx.clearRect(0, 0, sampleW, sampleH);
  ctx.drawImage(img, 0, 0, sampleW, sampleH);

  try {
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let totalOpaque = 0;
    let greenPixels = 0;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const a = data[i + 3];
      if (a >= 32) {
        totalOpaque++;
        if (isRgbPixelGreenHue(r, g, b, a)) {
          greenPixels++;
        }
      }
    }
    const ratio = totalOpaque > 0 ? greenPixels / totalOpaque : 0;
    if (greenRatioCache.size > 60) {
      const firstKey = greenRatioCache.keys().next().value;
      if (firstKey) greenRatioCache.delete(firstKey);
    }
    greenRatioCache.set(key, ratio);
    return ratio;
  } catch {
    return 0;
  }
}

/**
 * img_polaroid: Dark warm wall #2A1F18 with soft vignette.
 */
export function getCachedPolaroidWallBackdrop(
  baseWidth: number,
  baseHeight: number,
  seed: number = 1042,
  accentHex: string = '#F59E0B',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `img-polaroid-wall-v2|${w}x${h}|${seed}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.fillStyle = harmonizeBackdropHex('#2A1F18', accentHex, 0.24, harmonizeBg);
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { intensity: 0.45 });
    }

    // Warm spotlight pool
    const pool = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      w * 0.04,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.72
    );
    pool.addColorStop(0, harmonizeBg ? hexToRgba(accentHex, 0.11) : 'rgba(255, 214, 165, 0.14)');
    pool.addColorStop(0.55, 'rgba(42, 31, 24, 0)');
    pool.addColorStop(1, 'rgba(8, 5, 3, 0.74)');
    ctx.fillStyle = pool;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * img_browser: Gradient #1B2340 -> #3A2A6B with soft ambient glow.
 */
export function getCachedBrowserBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#4C8DFF',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `img-browser-bg-v2|${w}x${h}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, harmonizeBackdropHex('#1B2340', accentHex, 0.36, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#3A2A6B', accentHex, 0.36, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (harmonizeBg) {
      paintHarmonizedCanvasGlow(ctx, w, h, accentHex, { intensity: 0.7 });
    }

    const glow = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      w * 0.05,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.65
    );
    glow.addColorStop(0, hexToRgba(accentHex, 0.18));
    glow.addColorStop(1, 'rgba(27, 35, 64, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * img_newspaper: Aged newsprint paper texture (#EAE0C8 with fibers and column rules).
 */
export function getCachedNewsprintPaperCanvas(
  width: number,
  height: number,
  seed: number
): HTMLCanvasElement {
  const w = Math.max(64, Math.round(width));
  const h = Math.max(64, Math.round(height));
  const key = `img-newsprint-sheet|${w}x${h}|${seed}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.45,
      w * 0.06,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.78
    );
    grad.addColorStop(0, '#F3EBD7');
    grad.addColorStop(0.65, '#E7DCC2');
    grad.addColorStop(1, '#D3C3A3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 9103));
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (rng() - 0.5) * 18;
      data[i] = clamp(data[i] + n, 0, 255);
      data[i + 1] = clamp(data[i + 1] + n * 0.92, 0, 255);
      data[i + 2] = clamp(data[i + 2] + n * 0.78, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);

    // Subtle newsprint fibers
    ctx.lineWidth = 1;
    const fiberCount = Math.min(220, Math.round((w * h) / 2600));
    for (let i = 0; i < fiberCount; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 4 + rng() * 12;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.45 ? 'rgba(95, 80, 58, 0.14)' : 'rgba(255, 252, 242, 0.32)';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }
  });
}

/**
 * img_newspaper: Cached black-and-white halftone (grayscale + dot pattern) or color copy of the image.
 * Preserves PNG alpha transparency.
 */
export function getCachedHalftoneImageCanvas(
  source: HTMLImageElement | HTMLCanvasElement | null | undefined,
  imageId: string,
  crop: CropState,
  fitMode: ImageFitMode,
  width: number,
  height: number,
  keepColor: boolean = false
): HTMLCanvasElement {
  const w = Math.max(24, Math.round(width));
  const h = Math.max(24, Math.round(height));
  const key = `img-halftone|${imageId}|${crop.zoom.toFixed(2)}|${crop.offsetX.toFixed(2)}|${crop.offsetY.toFixed(2)}|${fitMode}|${w}x${h}|color=${keepColor ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    drawFittedImage(ctx, source, crop, fitMode, 0, 0, w, h, 1.0);

    if (keepColor) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;

    // 1. Convert to warm newsprint grayscale contrast
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 8) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const contrasted = clamp((lum - 0.5) * 1.25 + 0.52, 0.08, 0.95);
      // Mix between dark newsprint ink (#1E1B18) and warm paper (#EFE5CE)
      data[i] = Math.round(lerp(30, 239, contrasted));
      data[i + 1] = Math.round(lerp(27, 229, contrasted));
      data[i + 2] = Math.round(lerp(24, 206, contrasted));
    }
    ctx.putImageData(imgData, 0, 0);

    // 2. Overlay halftone dot pattern where pixels are opaque
    const step = 6;
    ctx.save();
    for (let y = 3; y < h; y += step) {
      for (let x = 3; x < w; x += step) {
        const idx = (y * w + x) * 4;
        const a = data[idx + 3];
        if (a < 40) continue;
        const lum = data[idx] / 255;
        const darkness = clamp(1 - lum, 0, 1);
        if (darkness > 0.12) {
          const radius = darkness * (step * 0.42);
          ctx.fillStyle = 'rgba(24, 20, 16, 0.34)';
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  });
}

/**
 * img_cinematic: Cached fitted & graded (normal or teal-and-orange) copy of the image.
 */
export function getCachedFittedGradedImageCanvas(
  source: HTMLImageElement | HTMLCanvasElement | null | undefined,
  imageId: string,
  crop: CropState,
  fitMode: ImageFitMode,
  width: number,
  height: number,
  tealOrangeGrade: boolean = true
): HTMLCanvasElement {
  const w = Math.max(24, Math.round(width));
  const h = Math.max(24, Math.round(height));
  const key = `img-cin-grade|${imageId}|${crop.zoom.toFixed(2)}|${crop.offsetX.toFixed(2)}|${crop.offsetY.toFixed(2)}|${fitMode}|${w}x${h}|grade=${tealOrangeGrade ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    drawFittedImage(ctx, source, crop, fitMode, 0, 0, w, h, 1.0);

    if (!tealOrangeGrade) return;

    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 8) continue;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const desatR = lerp(r, lum * 255, 0.28);
      const desatG = lerp(g, lum * 255, 0.28);
      const desatB = lerp(b, lum * 255, 0.28);

      const shadowWeight = Math.pow(1 - lum, 1.45);
      const highlightWeight = Math.pow(lum, 1.35);

      data[i] = clamp(desatR - shadowWeight * 22 + highlightWeight * 32, 0, 255);
      data[i + 1] = clamp(desatG + shadowWeight * 8 + highlightWeight * 10, 0, 255);
      data[i + 2] = clamp(desatB + shadowWeight * 30 - highlightWeight * 24, 0, 255);
    }
    ctx.putImageData(imgData, 0, 0);
  });
}

/**
 * img_floating: Soft pastel gradient with faint blobs.
 */
export function getCachedFloatingPastelBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#6366F1',
  seed: number = 1042,
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.round(baseWidth * 0.5);
  const h = Math.round(baseHeight * 0.5);
  const key = `img-floating-bg-v2|${w}x${h}|${accentHex}|${seed}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, harmonizeBackdropHex('#F5F3FF', accentHex, 0.22, harmonizeBg));
    grad.addColorStop(0.5, harmonizeBackdropHex('#EEF2FF', accentHex, 0.24, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex('#FCE7F3', accentHex, 0.2, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 9401));
    const blobColors = [
      hexToRgba(accentHex, 0.18),
      harmonizeBg ? hexToRgba(accentHex, 0.12) : 'rgba(236, 72, 153, 0.13)',
      'rgba(56, 189, 248, 0.12)',
      'rgba(168, 85, 247, 0.1)',
    ];
    for (let i = 0; i < 5; i++) {
      const bx = (0.15 + rng() * 0.7) * w;
      const by = (0.15 + rng() * 0.7) * h;
      const br = (0.22 + rng() * 0.25) * Math.min(w, h);
      const bGrad = ctx.createRadialGradient(bx, by, br * 0.05, bx, by, br);
      bGrad.addColorStop(0, blobColors[i % blobColors.length]);
      bGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

// ============================================================================
// LOWER THIRDS ("شرائط العناوين") OFFSCREEN CACHED SPRITES
// ============================================================================

export interface LtBlurredLineEntry {
  canvases: HTMLCanvasElement[]; // discrete blur levels [0 = sharp ... N-1 = softest]
  radii: number[];
  padX: number;
  padY: number;
  width: number;
  height: number;
  lineWidth: number;
  baselineOffsetY: number;
}

const ltBlurredLineSpriteCache = new Map<string, LtBlurredLineEntry>();

/**
 * Generates and caches ~6 discrete blur-level offscreen sprites for a single line of text
 * so `lt_minimal` can crossfade blur-to-sharp without ever invoking per-frame `ctx.filter`.
 */
export function getCachedLtBlurredLineSprites(params: {
  text: string;
  words: { text: string; isKeyword: boolean; x: number; width: number; fontSize: number }[];
  lineRightX: number;
  lineLeftX: number;
  lineWidth: number;
  fontFamily: string;
  fontWeight: number | string;
  fontSize: number;
  textColor: string;
  keywordColor: string;
  direction: ResolvedTextDirection;
}): LtBlurredLineEntry {
  const blurRadii = [0, 2, 4.5, 8, 12, 17];
  const padX = 28;
  const padY = 24;
  const rawW = Math.max(24, Math.ceil(params.lineWidth));
  const rawH = Math.max(24, Math.ceil(params.fontSize * 1.65));
  const canvasW = rawW + padX * 2;
  const canvasH = rawH + padY * 2;
  const baselineOffsetY = padY + params.fontSize * 1.05;

  const key = [
    'lt-blur-line',
    params.text,
    params.fontFamily,
    params.fontWeight,
    Math.round(params.fontSize),
    params.textColor,
    params.keywordColor,
    params.direction,
    canvasW,
    canvasH,
  ].join('|');

  const existing = ltBlurredLineSpriteCache.get(key);
  if (existing) return existing;

  // Build crisp sharp level-0 sprite first
  const sharpCanvas = getOrGenerateCachedCanvas(`${key}|r=0`, canvasW, canvasH, (bctx) => {
    bctx.clearRect(0, 0, canvasW, canvasH);
    const localShiftX = padX - params.lineLeftX;
    for (const w of params.words) {
      applyStudioCanvasTextProps(bctx, params.fontFamily, params.fontWeight, w.fontSize, params.direction);
      bctx.fillStyle = w.isKeyword ? params.keywordColor : params.textColor;
      drawBidiWord(bctx, w.text, w.x + localShiftX, baselineOffsetY, params.direction);
    }
  });

  const canvases: HTMLCanvasElement[] = [sharpCanvas];
  for (let i = 1; i < blurRadii.length; i++) {
    const r = blurRadii[i];
    const blurred = getOrGenerateCachedCanvas(`${key}|r=${r}`, canvasW, canvasH, (bctx) => {
      bctx.clearRect(0, 0, canvasW, canvasH);
      const bctxAny = bctx as CanvasRenderingContext2D;
      if (typeof bctxAny.filter === 'string') {
        bctxAny.filter = `blur(${r}px)`;
        bctx.drawImage(sharpCanvas, 0, 0);
        bctxAny.filter = 'none';
      } else {
        // Multi-tap concentric soft stamp fallback when Canvas filter isn't supported
        const taps = 8;
        bctx.globalAlpha = 0.22;
        for (let k = 0; k < taps; k++) {
          const ang = (k / taps) * Math.PI * 2;
          bctx.drawImage(sharpCanvas, Math.cos(ang) * r * 0.65, Math.sin(ang) * r * 0.65);
        }
        bctx.globalAlpha = 0.3;
        bctx.drawImage(sharpCanvas, 0, 0);
        bctx.globalAlpha = 1;
      }
    });
    canvases.push(blurred);
  }

  const entry: LtBlurredLineEntry = {
    canvases,
    radii: blurRadii,
    padX,
    padY,
    width: canvasW,
    height: canvasH,
    lineWidth: params.lineWidth,
    baselineOffsetY,
  };
  if (ltBlurredLineSpriteCache.size > 120) {
    const firstKey = ltBlurredLineSpriteCache.keys().next().value;
    if (firstKey) ltBlurredLineSpriteCache.delete(firstKey);
  }
  ltBlurredLineSpriteCache.set(key, entry);
  return entry;
}

/**
 * Generates and caches a single horizontal ticker strip sprite for `lt_news` ("شريط معلومة")
 * so scrolling animation draws purely via horizontal image slices (no per-frame re-shaping).
 */
export function getCachedLtTickerStrip(params: {
  text: string;
  fontFamily: string;
  fontWeight: number | string;
  fontSize: number;
  textColor: string;
  keywordColor: string;
  separatorColor: string;
  direction: ResolvedTextDirection;
}): { canvas: HTMLCanvasElement; stripWidth: number; stripHeight: number } {
  const fontSize = clamp(Math.round(params.fontSize), 14, 72);
  const stripHeight = Math.max(28, Math.ceil(fontSize * 1.7));
  const parsed = parseKeywordMarkup(params.text || '');
  const tokens = parsed.flatTokens.length > 0 ? parsed.flatTokens : [{ text: 'خبر عاجل', isKeyword: false, groupId: null }];

  // Measure on scratch buffer
  const scratch = createBufferCanvas(64, 64);
  const sctx = scratch.getContext('2d')!;
  applyStudioCanvasTextProps(sctx, params.fontFamily, params.fontWeight, fontSize, params.direction);
  const spaceW = Math.max(fontSize * 0.32, sctx.measureText(' ').width);
  const sepText = ' • ';
  const sepW = Math.max(fontSize * 0.9, sctx.measureText(sepText).width);
  const wordWidths = tokens.map((tok) => sctx.measureText(tok.text).width);
  const wordsTotalW =
    wordWidths.reduce((a, b) => a + b, 0) + Math.max(0, tokens.length - 1) * spaceW;
  const stripWidth = Math.max(120, Math.ceil(wordsTotalW + sepW + fontSize * 1.1));

  const key = [
    'lt-ticker-strip',
    params.text,
    params.fontFamily,
    params.fontWeight,
    fontSize,
    params.textColor,
    params.keywordColor,
    params.separatorColor,
    params.direction,
    stripWidth,
    stripHeight,
  ].join('|');

  const canvas = getOrGenerateCachedCanvas(key, stripWidth, stripHeight, (ctx) => {
    ctx.clearRect(0, 0, stripWidth, stripHeight);
    applyStudioCanvasTextProps(ctx, params.fontFamily, params.fontWeight, fontSize, params.direction);
    const baselineY = stripHeight * 0.5 + fontSize * 0.34;

    // Place words inside [sepW * 0.5 .. stripWidth - sepW * 0.5] preserving RTL or LTR order
    if (params.direction === 'rtl') {
      let rightX = stripWidth - fontSize * 0.45;
      for (let i = 0; i < tokens.length; i++) {
        ctx.fillStyle = tokens[i].isKeyword ? params.keywordColor : params.textColor;
        drawBidiWord(ctx, tokens[i].text, rightX, baselineY, 'rtl');
        rightX -= wordWidths[i] + spaceW;
      }
      ctx.fillStyle = params.separatorColor;
      ctx.beginPath();
      ctx.arc(fontSize * 0.45 + sepW * 0.32, stripHeight * 0.5, Math.max(3, fontSize * 0.14), 0, Math.PI * 2);
      ctx.fill();
    } else {
      let leftX = fontSize * 0.45;
      for (let i = 0; i < tokens.length; i++) {
        ctx.fillStyle = tokens[i].isKeyword ? params.keywordColor : params.textColor;
        drawBidiWord(ctx, tokens[i].text, leftX + wordWidths[i], baselineY, 'ltr');
        leftX += wordWidths[i] + spaceW;
      }
      ctx.fillStyle = params.separatorColor;
      ctx.beginPath();
      ctx.arc(stripWidth - fontSize * 0.45 - sepW * 0.32, stripHeight * 0.5, Math.max(3, fontSize * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  });

  return { canvas, stripWidth, stripHeight };
}

/**
 * Generates and caches a crisp painterly calligraphy brush-stroke panel with feathered bristles
 * and seeded ink droplets for `lt_ink`. Supports both warm-paper and opaque green-safe fills.
 */
export function getCachedLtInkBrushCanvas(params: {
  width: number;
  height: number;
  paperColor: string;
  accentColor: string;
  inkHighlight: string;
  seed: number;
  mirror: boolean;
  isGreen: boolean;
}): HTMLCanvasElement {
  const w = Math.max(80, Math.round(params.width));
  const h = Math.max(48, Math.round(params.height));
  const key = [
    'lt-ink-brush',
    w,
    h,
    params.paperColor,
    params.accentColor,
    params.inkHighlight,
    params.seed,
    params.mirror ? 'L' : 'R',
    params.isGreen ? 'G' : 'S',
  ].join('|');

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    ctx.clearRect(0, 0, w, h);
    const rng = mulberry32(combineSeed(params.seed, 7731));
    const padX = Math.max(12, Math.round(w * 0.03));
    const padY = Math.max(8, Math.round(h * 0.08));
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;

    const buildBrushPath = (inset: number = 0) => {
      const left = padX + inset;
      const right = padX + innerW - inset;
      const top = padY + inset;
      const bot = padY + innerH - inset;
      const midY = (top + bot) * 0.5;
      const steps = 16;

      ctx.beginPath();
      ctx.moveTo(left + innerH * 0.18, top + (rng() - 0.5) * 3);
      for (let i = 1; i <= steps; i++) {
        const u = i / steps;
        const x = lerp(left + innerH * 0.12, right - innerH * 0.1, u);
        const yJitter = Math.sin(u * Math.PI * 5 + rng() * 0.5) * 2.5 + (rng() - 0.5) * 3.5;
        ctx.lineTo(x, top + yJitter);
      }

      // Rough bristle cap on right
      const capSteps = 7;
      for (let i = 1; i <= capSteps; i++) {
        const u = i / capSteps;
        const y = lerp(top, bot, u);
        const bristleOut = (rng() - 0.25) * 14 * (params.isGreen ? 0.55 : 1);
        ctx.lineTo(right + bristleOut, y);
      }

      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const x = lerp(left + innerH * 0.1, right - innerH * 0.12, u);
        const yJitter = Math.cos(u * Math.PI * 4 + rng() * 0.6) * 2.5 + (rng() - 0.5) * 3.5;
        ctx.lineTo(x, bot + yJitter);
      }

      // Swept bristle tail on left
      for (let i = capSteps; i >= 0; i--) {
        const u = i / capSteps;
        const y = lerp(top, bot, u);
        const bristleOut = -rng() * 16 * (params.isGreen ? 0.5 : 1);
        ctx.lineTo(left + bristleOut, y + (u - 0.5) * 2);
      }
      ctx.closePath();

      // Subtle dry-brush trailing streak at midY edge
      void midY;
    };

    ctx.save();
    if (params.mirror) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }

    // Crisp ink edge shadow (solid offset on green mode; rich dark ink backing normally)
    ctx.save();
    ctx.translate(-5, 6);
    buildBrushPath(0);
    ctx.fillStyle = params.isGreen ? '#1F1A17' : 'rgba(20, 16, 13, 0.36)';
    ctx.fill();
    ctx.restore();

    // Main warm-paper calligraphy stroke
    buildBrushPath(0);
    if (params.isGreen) {
      ctx.fillStyle = params.paperColor;
    } else {
      const grad = ctx.createLinearGradient(padX, 0, padX + innerW, h);
      grad.addColorStop(0, params.paperColor);
      grad.addColorStop(0.55, mixHexColor(params.paperColor, '#FFFFFF', 0.12));
      grad.addColorStop(1, mixHexColor(params.paperColor, '#D6C8AF', 0.28));
      ctx.fillStyle = grad;
    }
    ctx.fill();

    // Fine vermilion / accent dry-brush edge stroke on anchor side
    ctx.save();
    buildBrushPath(2);
    ctx.clip();
    ctx.fillStyle = params.accentColor;
    ctx.fillRect(padX + innerW - Math.max(10, Math.round(w * 0.025)), 0, w, h);

    // Subtle horizontal bristle fiber streaks inside paper
    ctx.strokeStyle = params.isGreen ? 'rgba(30,24,20,0.06)' : 'rgba(30,24,20,0.08)';
    ctx.lineWidth = 1.4;
    for (let s = 0; s < 9; s++) {
      const sy = padY + rng() * innerH;
      const sx1 = padX + rng() * innerW * 0.35;
      const sx2 = sx1 + innerW * (0.25 + rng() * 0.45);
      ctx.beginPath();
      ctx.moveTo(sx1, sy);
      ctx.lineTo(sx2, sy + (rng() - 0.5) * 2.5);
      ctx.stroke();
    }

    // Refined warm gold-ochre calligraphy hairline along upper and lower paper inner margin
    ctx.strokeStyle = params.isGreen ? 'rgba(180, 128, 56, 0.36)' : 'rgba(180, 128, 56, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(padX + innerH * 0.18, padY + 6);
    ctx.lineTo(padX + innerW - innerH * 0.16, padY + 6);
    ctx.moveTo(padX + innerH * 0.16, padY + innerH - 6);
    ctx.lineTo(padX + innerW - innerH * 0.18, padY + innerH - 6);
    ctx.stroke();
    ctx.restore();

    // Seeded ink droplets near trailing edge
    const dropletCount = 6;
    for (let d = 0; d < dropletCount; d++) {
      const dx = padX - 2 + rng() * 18;
      const dy = padY + rng() * innerH;
      const dr = 1.8 + rng() * 3.4;
      ctx.fillStyle = d % 2 === 0 ? params.accentColor : params.inkHighlight;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  });
}

/**
 * Quiz Style 4 (quiz_paper): Cream archival exam paper #FBF6E8 with ruled horizontal lines,
 * vertical red margin rule on right (RTL) or left (LTR), and subtle paper grain.
 */
export function getCachedQuizPaperSheet(
  sheetWidth: number,
  sheetHeight: number,
  seed: number,
  isLtr: boolean = false,
  isGreen: boolean = false
): HTMLCanvasElement {
  const w = Math.max(80, Math.round(sheetWidth));
  const h = Math.max(80, Math.round(sheetHeight));
  const key = `quiz-paper-sheet|${w}x${h}|${seed}|${isLtr ? 'ltr' : 'rtl'}|${isGreen ? 'g' : 's'}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    if (isGreen) {
      ctx.fillStyle = '#F9F3E1';
    } else {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, '#FDF9EE');
      grad.addColorStop(0.55, '#F8F1DD');
      grad.addColorStop(1, '#EFE5C8');
      ctx.fillStyle = grad;
    }
    ctx.fillRect(0, 0, w, h);

    const rng = mulberry32(combineSeed(seed, 9511));

    // Organic fine paper fibers
    const fiberCount = Math.min(220, Math.round((w * h) / 3600));
    ctx.lineWidth = 1;
    for (let i = 0; i < fiberCount; i++) {
      const fx = rng() * w;
      const fy = rng() * h;
      const len = 5 + rng() * 14;
      const ang = rng() * Math.PI * 2;
      ctx.strokeStyle =
        rng() > 0.45 ? 'rgba(130, 112, 82, 0.11)' : 'rgba(255, 253, 248, 0.35)';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }

    // Horizontal ruled blue exam lines
    const topHeaderH = Math.max(54, Math.round(h * 0.11));
    const ruleStep = Math.max(28, Math.round(h * 0.056));
    ctx.strokeStyle = 'rgba(59, 130, 200, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = topHeaderH; y < h - 18; y += ruleStep) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Header exam separator double line
    ctx.strokeStyle = 'rgba(185, 28, 28, 0.34)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, topHeaderH - 8);
    ctx.lineTo(w, topHeaderH - 8);
    ctx.stroke();

    // Red vertical margin line (right side for RTL, left side for LTR)
    const marginDist = Math.max(46, Math.round(w * 0.072));
    const marginX = isLtr ? marginDist : w - marginDist;
    ctx.strokeStyle = 'rgba(205, 42, 42, 0.52)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(marginX, 0);
    ctx.lineTo(marginX, h);
    ctx.moveTo(marginX + (isLtr ? 4 : -4), 0);
    ctx.lineTo(marginX + (isLtr ? 4 : -4), h);
    ctx.stroke();

    // Crisp outer paper border
    ctx.strokeStyle = isGreen ? '#C7B894' : 'rgba(150, 132, 98, 0.42)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
  });
}

/**
 * Cached luminous studio backdrops for Lower Thirds ('style' mode only).
 * Built at 0.5x logical resolution for fast single-blit rendering at any FPS or 4K scale.
 */
export function getCachedLowerThirdBackdrop(
  baseWidth: number,
  baseHeight: number,
  accentHex: string = '#38BDF8',
  variant: 'dark' | 'broadcast' | 'glass' | 'ink' | 'minimal' = 'dark',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.max(120, Math.round(baseWidth * 0.5));
  const h = Math.max(120, Math.round(baseHeight * 0.5));
  const key = `lt-studio-bg-v3|${w}x${h}|${accentHex}|${variant}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    if (variant === 'ink') {
      const base = ctx.createLinearGradient(0, 0, w, h);
      base.addColorStop(0, harmonizeBackdropHex('#EBE3D5', accentHex, 0.14, harmonizeBg));
      base.addColorStop(0.55, harmonizeBackdropHex('#DFD4BF', accentHex, 0.14, harmonizeBg));
      base.addColorStop(1, harmonizeBackdropHex('#CFC1A8', accentHex, 0.14, harmonizeBg));
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);

      const warmSpot = ctx.createRadialGradient(w * 0.45, h * 0.38, w * 0.04, w * 0.5, h * 0.48, Math.max(w, h) * 0.72);
      warmSpot.addColorStop(0, 'rgba(255, 250, 240, 0.46)');
      warmSpot.addColorStop(0.65, 'rgba(235, 224, 202, 0.08)');
      warmSpot.addColorStop(1, 'rgba(92, 72, 48, 0.2)');
      ctx.fillStyle = warmSpot;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    const baseStops: Record<Exclude<typeof variant, 'ink'>, [string, string, string]> = {
      dark: ['#060B16', '#0B1325', '#0E1930'],
      broadcast: ['#060F22', '#0B1B38', '#071124'],
      glass: ['#081022', mixHexColor('#101D3B', accentHex, 0.18), '#060A15'],
      minimal: ['#070A12', '#0D1322', '#080C16'],
    };
    const stops = baseStops[variant];
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, harmonizeBackdropHex(stops[0], accentHex, 0.28, harmonizeBg));
    grad.addColorStop(0.52, harmonizeBackdropHex(stops[1], accentHex, 0.32, harmonizeBg));
    grad.addColorStop(1, harmonizeBackdropHex(stops[2], accentHex, 0.28, harmonizeBg));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Volumetric dual blooms
    const bloom1 = ctx.createRadialGradient(w * 0.74, h * 0.7, w * 0.01, w * 0.74, h * 0.7, Math.max(w, h) * 0.58);
    bloom1.addColorStop(0, hexToRgba(accentHex, variant === 'minimal' ? 0.13 : 0.22));
    bloom1.addColorStop(0.45, hexToRgba(accentHex, 0.065));
    bloom1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom1;
    ctx.fillRect(0, 0, w, h);

    const bloom2 = ctx.createRadialGradient(w * 0.22, h * 0.26, w * 0.01, w * 0.22, h * 0.26, Math.max(w, h) * 0.55);
    bloom2.addColorStop(
      0,
      harmonizeBg
        ? hexToRgba(accentHex, 0.12)
        : variant === 'broadcast'
          ? 'rgba(59, 130, 246, 0.14)'
          : 'rgba(124, 92, 255, 0.12)'
    );
    bloom2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom2;
    ctx.fillRect(0, 0, w, h);

    // Soft diagonal architectural studio light shaft
    const shaft = ctx.createLinearGradient(w * 0.15, 0, w * 0.78, h);
    shaft.addColorStop(0, 'rgba(255,255,255,0)');
    shaft.addColorStop(0.5, 'rgba(255,255,255,0.032)');
    shaft.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shaft;
    ctx.fillRect(0, 0, w, h);

    // Delicate dark studio grid (ultra-subtle architectural calibration)
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.024)';
    ctx.lineWidth = 1;
    const step = Math.max(36, Math.round(Math.min(w, h) * 0.11));
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
    }
    ctx.stroke();

    // Soft studio vignette
    const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2, 4, 10, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, w, h);
  });
}

/**
 * Cached serene educational & cultural studio backdrops for Quiz styles ('style' mode only).
 */
export function getCachedQuizBackdrop(
  baseWidth: number,
  baseHeight: number,
  styleId: QuizStyleId,
  accentHex: string = '#38BDF8',
  harmonizeBg: boolean = false
): HTMLCanvasElement {
  const w = Math.max(120, Math.round(baseWidth * 0.5));
  const h = Math.max(120, Math.round(baseHeight * 0.5));
  const key = `quiz-studio-bg-v3|${w}x${h}|${styleId}|${accentHex}|${harmonizeBg ? 1 : 0}`;

  return getOrGenerateCachedCanvas(key, w, h, (ctx) => {
    if (styleId === 'quiz_cards') {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, harmonizeBackdropHex('#F8FBFF', accentHex, 0.16, harmonizeBg));
      grad.addColorStop(0.5, harmonizeBackdropHex('#F1F5FC', accentHex, 0.18, harmonizeBg));
      grad.addColorStop(1, harmonizeBackdropHex('#E2EBF8', accentHex, 0.22, harmonizeBg));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const glowA = ctx.createRadialGradient(w * 0.2, h * 0.2, 8, w * 0.2, h * 0.2, Math.max(w, h) * 0.6);
      glowA.addColorStop(0, hexToRgba(accentHex, 0.13));
      glowA.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glowA;
      ctx.fillRect(0, 0, w, h);

      const glowB = ctx.createRadialGradient(w * 0.82, h * 0.82, 8, w * 0.82, h * 0.82, Math.max(w, h) * 0.55);
      glowB.addColorStop(0, harmonizeBg ? hexToRgba(accentHex, 0.09) : 'rgba(139, 92, 246, 0.08)');
      glowB.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = glowB;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.028)';
      ctx.lineWidth = 1;
      const step = Math.max(36, Math.round(Math.min(w, h) * 0.1));
      ctx.beginPath();
      for (let x = step; x < w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let y = step; y < h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      return;
    }

    if (styleId === 'quiz_paper') {
      const desk = ctx.createRadialGradient(w * 0.5, h * 0.36, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.82);
      desk.addColorStop(0, harmonizeBackdropHex('#323C4D', accentHex, 0.24, harmonizeBg));
      desk.addColorStop(0.55, harmonizeBackdropHex('#1D232E', accentHex, 0.24, harmonizeBg));
      desk.addColorStop(1, harmonizeBackdropHex('#10141B', accentHex, 0.2, harmonizeBg));
      ctx.fillStyle = desk;
      ctx.fillRect(0, 0, w, h);

      // Subtle warm study lamp wash
      const lamp = ctx.createRadialGradient(w * 0.5, h * 0.16, 10, w * 0.5, h * 0.2, Math.max(w, h) * 0.6);
      lamp.addColorStop(0, harmonizeBg ? hexToRgba(accentHex, 0.1) : 'rgba(253, 230, 138, 0.09)');
      lamp.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lamp;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (styleId === 'quiz_cinema') {
      const cin = ctx.createLinearGradient(0, 0, w, h);
      cin.addColorStop(0, harmonizeBackdropHex('#04060A', accentHex, 0.26, harmonizeBg));
      cin.addColorStop(0.5, harmonizeBackdropHex('#0B101B', accentHex, 0.32, harmonizeBg));
      cin.addColorStop(1, harmonizeBackdropHex('#040508', accentHex, 0.26, harmonizeBg));
      ctx.fillStyle = cin;
      ctx.fillRect(0, 0, w, h);

      const rim = ctx.createRadialGradient(w * 0.5, h * 0.45, 10, w * 0.5, h * 0.45, Math.max(w, h) * 0.64);
      rim.addColorStop(0, hexToRgba(accentHex, 0.14));
      rim.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rim;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    if (styleId === 'quiz_blocks') {
      const blk = ctx.createLinearGradient(0, 0, w, h);
      blk.addColorStop(0, harmonizeBackdropHex('#0F1534', accentHex, 0.34, harmonizeBg));
      blk.addColorStop(0.55, harmonizeBackdropHex('#161C44', accentHex, 0.34, harmonizeBg));
      blk.addColorStop(1, harmonizeBackdropHex('#0B0E24', accentHex, 0.3, harmonizeBg));
      ctx.fillStyle = blk;
      ctx.fillRect(0, 0, w, h);

      const g1 = ctx.createRadialGradient(w * 0.22, h * 0.28, 10, w * 0.22, h * 0.28, Math.max(w, h) * 0.55);
      g1.addColorStop(0, harmonizeBg ? hexToRgba(accentHex, 0.16) : 'rgba(59, 130, 246, 0.18)');
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const g2 = ctx.createRadialGradient(w * 0.78, h * 0.72, 10, w * 0.78, h * 0.72, Math.max(w, h) * 0.52);
      g2.addColorStop(0, hexToRgba(accentHex, 0.16));
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);
      return;
    }

    // quiz_stage: Refined cultural amphitheater gradient with subtle architectural rings
    const stageGrad = ctx.createRadialGradient(w * 0.5, h * 0.18, 12, w * 0.5, h * 0.48, Math.max(w, h) * 0.86);
    stageGrad.addColorStop(0, harmonizeBackdropHex('#221C54', accentHex, 0.34, harmonizeBg));
    stageGrad.addColorStop(0.48, harmonizeBackdropHex('#111132', accentHex, 0.34, harmonizeBg));
    stageGrad.addColorStop(1, harmonizeBackdropHex('#060814', accentHex, 0.28, harmonizeBg));
    ctx.fillStyle = stageGrad;
    ctx.fillRect(0, 0, w, h);

    const accentGlow = ctx.createRadialGradient(w * 0.5, h * 0.25, 10, w * 0.5, h * 0.25, Math.max(w, h) * 0.54);
    accentGlow.addColorStop(0, hexToRgba(accentHex, 0.18));
    accentGlow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = accentGlow;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.032)';
    ctx.lineWidth = 1;
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.92, Math.min(w, h) * (0.35 * r), Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    }
  });
}




