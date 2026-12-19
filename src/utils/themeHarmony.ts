import { clamp, hexToRgb, hexToRgba, lerp, mixHexColor } from './math';

export interface HslColor {
  h: number; // 0..360
  s: number; // 0..100
  l: number; // 0..100
}

/**
 * Converts a hex color (#RGB or #RRGGBB) to HSL ({ h: 0..360, s: 0..100, l: 0..100 }).
 */
export function hexToHsl(hex: string): HslColor {
  const { r: r255, g: g255, b: b255 } = hexToRgb(hex);
  const r = r255 / 255;
  const g = g255 / 255;
  const b = b255 / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 215, s: 0, l: Math.round(l * 1000) / 10 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  switch (max) {
    case r:
      h = (g - b) / d + (g < b ? 6 : 0);
      break;
    case g:
      h = (b - r) / d + 2;
      break;
    default:
      h = (r - g) / d + 4;
      break;
  }
  h /= 6;

  return {
    h: Math.round(h * 3600) / 10,
    s: Math.round(s * 1000) / 10,
    l: Math.round(l * 1000) / 10,
  };
}

/**
 * Converts HSL ({ h: 0..360, s: 0..100, l: 0..100 }) to a normalized #RRGGBB hex string.
 */
export function hslToHex(h: number, s: number, l: number): string {
  const hue = (((h % 360) + 360) % 360) / 360;
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;

  if (sat === 0) {
    const v = Math.round(lig * 255);
    const hex = v.toString(16).padStart(2, '0');
    return `#${hex}${hex}${hex}`.toUpperCase();
  }

  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };

  const q = lig < 0.5 ? lig * (1 + sat) : lig + sat - lig * sat;
  const p = 2 * lig - q;
  const r = Math.round(hue2rgb(p, q, hue + 1 / 3) * 255);
  const g = Math.round(hue2rgb(p, q, hue) * 255);
  const b = Math.round(hue2rgb(p, q, hue - 1 / 3) * 255);

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`.toUpperCase();
}

/**
 * Computes WCAG 2.1 relative luminance (0..1) for a hex color.
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/**
 * Computes WCAG contrast ratio (1..21) between two hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const lA = getRelativeLuminance(hexA);
  const lB = getRelativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Returns crisp obsidian (#060911) or crisp white (#FFFFFF) whichever achieves higher WCAG contrast.
 */
export function getContrastInkForAccent(accentHex: string): string {
  const darkInk = '#060911';
  const lightInk = '#FFFFFF';
  return getContrastRatio(accentHex, darkInk) >= getContrastRatio(accentHex, lightInk)
    ? darkInk
    : lightInk;
}

/**
 * Derives a vibrant, Chroma-Key-safe harmonized keyword highlight color from the accent color.
 * Avoids greenish hues (85°..158°) so keywords remain safe on Green Screen exports.
 */
export function deriveHarmonizedKeywordColor(accentHex: string): string {
  const { h, s } = hexToHsl(accentHex);
  const sat = s < 12 ? 78 : clamp(s, 72, 95);

  // Shift hue ~148° for lively complementary contrast, avoiding green chroma band (85..158)
  let targetHue = (h + 150) % 360;
  if (targetHue >= 82 && targetHue <= 162) {
    // Steer toward warm gold (44°) or vibrant coral-rose (346°) depending on which is further from accent
    targetHue = Math.abs(h - 44) > 55 ? 44 : 344;
  }

  // Ensure crisp brightness on dark & medium surfaces
  const targetLight = targetHue >= 35 && targetHue <= 62 ? 62 : 66;
  return hslToHex(targetHue, sat, targetLight);
}

/**
 * Shifts a backdrop hex color toward the hue of `accentHex` while preserving original perceptual lightness,
 * ensuring dark themes stay deep & crisp and light/paper themes stay airy & legible.
 */
export function harmonizeBackdropHex(
  baseHex: string,
  accentHex: string,
  strength: number = 0.28,
  enabled: boolean = false
): string {
  if (!enabled || strength <= 0.001) return baseHex;
  const baseHsl = hexToHsl(baseHex);
  const accHsl = hexToHsl(accentHex);
  if (accHsl.s < 6) return baseHex;

  // Shortest circular hue arc from base hue -> accent hue so colors shift cleanly without gray mud
  const rawDelta = accHsl.h - baseHsl.h;
  const wrappedDelta = ((rawDelta + 540) % 360) - 180;
  const hueWeight =
    baseHsl.s < 18
      ? 1
      : baseHsl.l < 28
        ? clamp(0.48 + strength * 1.75, 0.68, 0.97)
        : baseHsl.l > 75
          ? clamp(0.55 + strength * 1.25, 0.72, 0.94)
          : clamp(0.38 + strength * 1.7, 0.52, 0.92);
  const targetHue = (baseHsl.h + wrappedDelta * hueWeight + 360) % 360;

  const desiredSat =
    baseHsl.l < 28
      ? clamp(accHsl.s * 0.56, 16, 52)
      : baseHsl.l > 75
        ? clamp(accHsl.s * 0.28, 7, 25)
        : clamp(accHsl.s * 0.45, 14, 44);
  const satWeight = clamp(0.42 + strength * 1.65, 0.45, 0.94);
  const targetSat = lerp(baseHsl.s, desiredSat, satWeight);

  return hslToHex(targetHue, targetSat, baseHsl.l);
}

export interface HarmonizedCardPalette {
  fillStart: string;
  fillMid: string;
  fillEnd: string;
  borderStart: string;
  borderMid: string;
  borderEnd: string;
  innerGlow: string;
  topSheen: string;
  shadowTint: string;
  textPrimary: string;
  textSecondary: string;
}

/**
 * Derives rich multi-stop card fills, glowing rim borders, inner lighting, and crisp ink colors
 * for both dark glass/studio cards and light paper/editorial cards.
 */
export function deriveHarmonizedCardPalette(
  accentHex: string,
  options?: {
    isLight?: boolean;
    enabled?: boolean;
    baseDarkHex?: string;
    baseLightHex?: string;
    alpha?: number;
  }
): HarmonizedCardPalette {
  const isLight = Boolean(options?.isLight);
  const enabled = Boolean(options?.enabled);
  const alpha = clamp(options?.alpha ?? (isLight ? 0.94 : 0.84), 0.25, 1);

  if (isLight) {
    const base = options?.baseLightHex || '#FFFFFF';
    if (!enabled) {
      return {
        fillStart: hexToRgba('#FFFFFF', alpha),
        fillMid: hexToRgba('#F8FAFC', alpha),
        fillEnd: hexToRgba('#EFF4FB', alpha),
        borderStart: '#FFFFFF',
        borderMid: 'rgba(203, 213, 225, 0.9)',
        borderEnd: 'rgba(148, 163, 184, 0.65)',
        innerGlow: 'rgba(255, 255, 255, 0.35)',
        topSheen: 'rgba(255, 255, 255, 0.5)',
        shadowTint: 'rgba(15, 23, 42, 0.12)',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
      };
    }

    const { h, s } = hexToHsl(accentHex);
    const softAccent = hslToHex(h, clamp(s * 0.42, 12, 42), 95.5);
    const softMid = harmonizeBackdropHex(base, accentHex, 0.34, true);
    const softEnd = hslToHex((h + 20) % 360, clamp(s * 0.46, 14, 46), 91.5);
    const rimAccent = hslToHex(h, clamp(s * 0.78, 36, 86), 54);

    return {
      fillStart: hexToRgba(mixHexColor('#FFFFFF', softAccent, 0.55), alpha),
      fillMid: hexToRgba(softMid, alpha),
      fillEnd: hexToRgba(softEnd, alpha),
      borderStart: 'rgba(255, 255, 255, 0.96)',
      borderMid: hexToRgba(rimAccent, 0.42),
      borderEnd: hexToRgba(rimAccent, 0.24),
      innerGlow: hexToRgba(accentHex, 0.12),
      topSheen: 'rgba(255, 255, 255, 0.65)',
      shadowTint: hexToRgba(hslToHex(h, clamp(s * 0.4, 12, 38), 22), 0.16),
      textPrimary: '#0F172A',
      textSecondary: '#334155',
    };
  }

  const darkBase = options?.baseDarkHex || '#0F172A';
  if (!enabled) {
    return {
      fillStart: hexToRgba(mixHexColor(darkBase, '#1E293B', 0.35), alpha),
      fillMid: hexToRgba(darkBase, alpha),
      fillEnd: hexToRgba('#060B16', Math.min(1, alpha + 0.06)),
      borderStart: 'rgba(255, 255, 255, 0.34)',
      borderMid: hexToRgba(accentHex, 0.32),
      borderEnd: 'rgba(255, 255, 255, 0.12)',
      innerGlow: hexToRgba(accentHex, 0.16),
      topSheen: 'rgba(255, 255, 255, 0.14)',
      shadowTint: 'rgba(0, 0, 0, 0.45)',
      textPrimary: '#FFFFFF',
      textSecondary: '#CBD5E1',
    };
  }

  const { h, s } = hexToHsl(accentHex);
  const topTint = harmonizeBackdropHex(mixHexColor(darkBase, '#1E293B', 0.3), accentHex, 0.56, true);
  const midTint = harmonizeBackdropHex(darkBase, accentHex, 0.46, true);
  const botTint = harmonizeBackdropHex('#060A14', accentHex, 0.38, true);
  const glowBorder = hslToHex(h, clamp(s, 45, 95), 64);

  return {
    fillStart: hexToRgba(mixHexColor(topTint, accentHex, 0.16), alpha),
    fillMid: hexToRgba(midTint, alpha),
    fillEnd: hexToRgba(botTint, Math.min(1, alpha + 0.06)),
    borderStart: 'rgba(255, 255, 255, 0.42)',
    borderMid: hexToRgba(glowBorder, 0.46),
    borderEnd: hexToRgba(glowBorder, 0.18),
    innerGlow: hexToRgba(accentHex, 0.22),
    topSheen: 'rgba(255, 255, 255, 0.16)',
    shadowTint: hexToRgba(hslToHex(h, clamp(s * 0.45, 12, 42), 6), 0.55),
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
  };
}

/**
 * Paints rich dual-hue atmospheric radial blooms + subtle studio edge wash onto a 2D canvas backdrop.
 * Safe for both dark atmospheric and light paper styles (adjusts alpha cleanly).
 */
export function paintHarmonizedCanvasGlow(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  accentHex: string,
  options?: {
    isLight?: boolean;
    intensity?: number;
    centerA?: [number, number];
    centerB?: [number, number];
  }
): void {
  const isLight = Boolean(options?.isLight);
  const intensity = clamp(options?.intensity ?? 1, 0, 1.5);
  const { h, s } = hexToHsl(accentHex);
  const analogousHex = hslToHex((h + 28) % 360, clamp(s, 48, 92), isLight ? 54 : 62);
  const [ax, ay] = options?.centerA ?? [0.24, 0.24];
  const [bx, by] = options?.centerB ?? [0.78, 0.76];
  const rMax = Math.max(width, height);

  const a1 = (isLight ? 0.135 : 0.23) * intensity;
  const g1 = ctx.createRadialGradient(
    width * ax,
    height * ay,
    rMax * 0.01,
    width * ax,
    height * ay,
    rMax * 0.66
  );
  g1.addColorStop(0, hexToRgba(accentHex, a1));
  g1.addColorStop(0.5, hexToRgba(accentHex, a1 * 0.38));
  g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  const a2 = (isLight ? 0.095 : 0.165) * intensity;
  const g2 = ctx.createRadialGradient(
    width * bx,
    height * by,
    rMax * 0.01,
    width * bx,
    height * by,
    rMax * 0.62
  );
  g2.addColorStop(0, hexToRgba(analogousHex, a2));
  g2.addColorStop(0.55, hexToRgba(analogousHex, a2 * 0.32));
  g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);
}
