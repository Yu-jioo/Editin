import {
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StatsNumberFormatConfig,
  StatsPaletteId,
  StatsRowItem,
  StatsStyleId,
  StyleCustomization,
  StyleLightPalette,
} from '../types';
import {
  clamp,
  computeStatsSchedule,
  DEFAULT_STATS_FORMAT,
  DEFAULT_STATS_ROWS,
  DEFAULT_STATS_SOURCE,
  DEFAULT_STATS_TIMING,
  DEFAULT_STATS_TITLE,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  getMasterExitFactor,
  getStatsPositionBox,
  hexToRgba,
  isGreenishColor,
  lerp,
  mixHexColor,
  normalizeStatsDigitChars,
  progress,
  resolveBackgroundMode,
  resolveTextDirection,
  sanitizeStatsRows,
} from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import {
  applyStudioCanvasTextProps,
  drawBidiWord,
  layoutArabicQuote,
} from '../utils/textLayout';
import { deriveHarmonizedCardPalette } from '../utils/themeHarmony';

function safeColorForGreen(hex: string, fallbackHex: string = '#38BDF8'): string {
  const clean = (hex || '').trim();
  if (!/^#[0-9a-f]{3,8}$/i.test(clean)) return fallbackHex;
  return isGreenishColor(clean) ? fallbackHex : clean;
}

function safeHighlightBgForGreen(hex: string, fallbackHex: string = '#38BDF8'): string {
  return safeColorForGreen(hex, fallbackHex);
}

function safeHighlightTextForGreen(hex: string, fallbackHex: string = '#FFD166'): string {
  return safeColorForGreen(hex, fallbackHex);
}

function resolveAccentColor(
  custom: StyleCustomization,
  fallbackHex: string,
  bgMode: 'style' | 'green' | 'black'
): string {
  const candidate = (custom.accentColor || '').trim() || fallbackHex;
  return bgMode === 'green' ? safeColorForGreen(candidate, fallbackHex) : candidate;
}

function resolveKeywordColor(
  custom: StyleCustomization,
  fallbackHex: string,
  bgMode: 'style' | 'green' | 'black'
): string {
  const candidate = (custom.keywordColor || '').trim() || fallbackHex;
  return bgMode === 'green' ? safeColorForGreen(candidate, fallbackHex) : candidate;
}

export interface StatsPaletteMeta {
  id: StatsPaletteId;
  labelAr: string;
  colors: string[];
}

export const STATS_PALETTES: readonly StatsPaletteMeta[] = [
  {
    id: 'accent',
    labelAr: 'اللون المميز',
    colors: ['#38BDF8', '#818CF8', '#F472B6', '#FBBF24', '#FB7185', '#22D3EE', '#A78BFA', '#FB923C'],
  },
  {
    id: 'aurora',
    labelAr: 'شفق تقني',
    colors: ['#38BDF8', '#818CF8', '#C084FC', '#22D3EE', '#F472B6', '#FBBF24', '#60A5FA', '#FB7185'],
  },
  {
    id: 'editorial',
    labelAr: 'تحريري ذهبي',
    colors: ['#F59E0B', '#38BDF8', '#F43F5E', '#A78BFA', '#FB923C', '#E2E8F0', '#60A5FA', '#EC4899'],
  },
  {
    id: 'sunset',
    labelAr: 'غروب دافئ',
    colors: ['#FB7185', '#F59E0B', '#E879F9', '#60A5FA', '#F97316', '#FBBF24', '#818CF8', '#38BDF8'],
  },
] as const;

export function resolveStatsPaletteId(palette?: string | null): StatsPaletteId {
  if (
    palette === 'accent' ||
    palette === 'aurora' ||
    palette === 'editorial' ||
    palette === 'sunset'
  ) {
    return palette;
  }
  return 'aurora';
}

export function resolveStatsFormat(fmt?: Partial<StatsNumberFormatConfig> | null): StatsNumberFormatConfig {
  const decimals: 0 | 1 | 2 =
    fmt?.decimals === 1 ? 1 : fmt?.decimals === 2 ? 2 : 0;
  return {
    unit: fmt?.unit !== undefined ? String(fmt.unit) : DEFAULT_STATS_FORMAT.unit,
    unitPosition: fmt?.unitPosition || DEFAULT_STATS_FORMAT.unitPosition || 'auto',
    decimals,
    digits: fmt?.digits === 'arabic-indic' ? 'arabic-indic' : 'western',
    thousandsSeparator: fmt?.thousandsSeparator ?? DEFAULT_STATS_FORMAT.thousandsSeparator,
    compact: Boolean(fmt?.compact),
    maxValue:
      typeof fmt?.maxValue === 'number' && Number.isFinite(fmt.maxValue) && fmt.maxValue > 0
        ? fmt.maxValue
        : null,
  };
}

export function getStatsPaletteColors(
  custom: StyleCustomization,
  bgMode: 'style' | 'green' | 'black',
  lightPalette?: StyleLightPalette
): string[] {
  const pid = resolveStatsPaletteId(custom.statsPalette);
  const accent = resolveAccentColor(custom, lightPalette?.accent || '#38BDF8', bgMode);

  let baseColors: string[];
  if (pid === 'accent') {
    baseColors = [
      accent,
      mixHexColor(accent, '#FFFFFF', 0.26),
      mixHexColor(accent, '#818CF8', 0.48),
      mixHexColor(accent, '#F59E0B', 0.45),
      mixHexColor(accent, '#F472B6', 0.45),
      mixHexColor(accent, '#22D3EE', 0.42),
      mixHexColor(accent, '#A78BFA', 0.55),
      mixHexColor(accent, '#FB7185', 0.52),
    ];
  } else {
    const found = STATS_PALETTES.find((p) => p.id === pid) || STATS_PALETTES[1];
    baseColors = [...found.colors];
  }

  if (bgMode === 'green') {
    return baseColors.map((col, idx) => safeColorForGreen(col, idx % 2 === 0 ? '#38BDF8' : '#F59E0B'));
  }
  if (bgMode === 'black') {
    return baseColors.map((col) => mixHexColor(col, '#FFFFFF', 0.16));
  }
  return baseColors;
}

export function resolveStatRowColor(
  row: StatsRowItem,
  idx: number,
  custom: StyleCustomization,
  bgMode: 'style' | 'green' | 'black',
  lightPalette?: StyleLightPalette
): string {
  const pal = getStatsPaletteColors(custom, bgMode, lightPalette);
  const fallback = pal[idx % pal.length];
  if (row.color && /^#[0-9a-f]{3,8}$/i.test(row.color.trim())) {
    if (bgMode === 'green') {
      return safeColorForGreen(row.color.trim(), fallback);
    }
    if (bgMode === 'black') {
      return mixHexColor(row.color.trim(), '#FFFFFF', 0.12);
    }
    return row.color.trim();
  }
  return fallback;
}

export function hasStatsGreenColorClash(custom: StyleCustomization): boolean {
  const bgMode = resolveBackgroundMode(custom);
  if (bgMode !== 'green') return false;
  if (isGreenishColor(custom.accentColor)) return true;
  if (custom.keywordColor && isGreenishColor(custom.keywordColor)) return true;
  const rows = custom.statsRows || DEFAULT_STATS_ROWS;
  return rows.some((r) => Boolean(r.color && isGreenishColor(r.color)));
}

const ARABIC_INDIC_MAP = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

export function toDigitAlphabet(str: string, digitsMode: 'western' | 'arabic-indic'): string {
  if (digitsMode !== 'arabic-indic') return str;
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch >= '0' && ch <= '9') {
      out += ARABIC_INDIC_MAP[ch.charCodeAt(0) - 48];
    } else if (ch === '.') {
      out += '٫';
    } else if (ch === ',') {
      out += '٬';
    } else {
      out += ch;
    }
  }
  return out;
}

export interface FormattedStatsParts {
  signStr: string;
  digitsStr: string;
  scaledValue: number;
  compactSuffix: string;
  prefixUnit: string;
  suffixUnit: string;
  fullText: string;
}

/**
 * Formats a numeric value using the current StatsNumberFormatConfig cleanly without breaking
 * compact scale suffixes across counting animation frames (via `scaleAnchorValue`).
 */
export function formatStatsValueParts(
  value: number,
  rawFormat?: Partial<StatsNumberFormatConfig> | null,
  scaleAnchorValue?: number
): FormattedStatsParts {
  const fmt = resolveStatsFormat(rawFormat);
  const safeVal = Number.isFinite(value) ? value : 0;
  const anchorAbs = Math.abs(
    scaleAnchorValue !== undefined && Number.isFinite(scaleAnchorValue) ? scaleAnchorValue : safeVal
  );

  let divisor = 1;
  let compactSuffix = '';
  if (fmt.compact) {
    if (anchorAbs >= 1e9) {
      divisor = 1e9;
      compactSuffix = 'مليار';
    } else if (anchorAbs >= 1e6) {
      divisor = 1e6;
      compactSuffix = 'مليون';
    } else if (anchorAbs >= 1e3) {
      divisor = 1e3;
      compactSuffix = 'ألف';
    }
  }

  const scaledValue = safeVal / divisor;
  const isNeg = scaledValue < -1e-9;
  const absScaled = Math.abs(scaledValue);

  const effectiveDecimals =
    compactSuffix && fmt.decimals === 0 && anchorAbs / divisor < 10 ? 1 : fmt.decimals;

  const fixed = absScaled.toFixed(effectiveDecimals);
  const [intPartRaw, decPartRaw] = fixed.split('.');

  let intPart = intPartRaw;
  if (fmt.thousandsSeparator && intPart.length > 3) {
    intPart = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  const rawNumStr = decPartRaw !== undefined ? `${intPart}.${decPartRaw}` : intPart;
  const digitsStr = toDigitAlphabet(rawNumStr, fmt.digits);
  const signStr = isNeg ? '-' : '';

  const trimmedUnit = fmt.unit.trim();
  const isPrefixUnit =
    trimmedUnit.length > 0 &&
    (fmt.unitPosition === 'prefix' ||
      (fmt.unitPosition !== 'suffix' &&
        ['$', '€', '£', '¥', 'USD', 'EUR'].includes(trimmedUnit)));

  const prefixUnit = isPrefixUnit ? trimmedUnit : '';
  const suffixUnit = trimmedUnit && !isPrefixUnit ? trimmedUnit : '';

  const core = `${signStr}${digitsStr}${compactSuffix ? ` ${compactSuffix}` : ''}`;
  const fullText = [
    prefixUnit,
    core,
    suffixUnit ? (suffixUnit === '%' ? '%' : ` ${suffixUnit}`) : '',
  ]
    .filter(Boolean)
    .join(prefixUnit ? '' : '');

  return {
    signStr,
    digitsStr,
    scaledValue,
    compactSuffix,
    prefixUnit,
    suffixUnit,
    fullText,
  };
}

export function resolveStatsFontFamily(
  custom: StyleCustomization,
  defaultFont: string = 'Cairo'
): string {
  return custom.quoteFontOverride && custom.quoteFontOverride.trim()
    ? custom.quoteFontOverride.trim()
    : defaultFont;
}

export function resolveStatsFontScale(custom: StyleCustomization): number {
  return clamp(custom.fontSizeMultiplier ?? 1.0, 0.7, 1.3);
}

/**
 * Normalized balanced ease-out curve for odometer counting:
 * snappy start with a clean, non-stalling tail that reaches exactly 1.0 at t=1.
 */
export function computeOdometerEase(rawProgress: number): number {
  const u = clamp(rawProgress, 0, 1);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  const k = 5.8;
  const expoNorm = (1 - Math.pow(2, -k * u)) / (1 - Math.pow(2, -k));
  const cubic = 1 - Math.pow(1 - u, 3);
  return clamp(0.6 * expoNorm + 0.4 * cubic, 0, 1);
}

export interface OdometerDigitSlotState {
  glyphDigitA: number | null;
  glyphDigitB: number | null;
  frac: number;
  wholeQ: number;
}

/**
 * Computes smooth continuous reel state for any digit slot at progress u in [0..1].
 * - placeFromRight = 0 (ones / least-significant digit): rolls continuously across [0..1]
 *   to targetUnitsInt with balanced deceleration.
 * - placeFromRight >= 1 (tens, hundreds, thousands, ...): rolls smoothly through every integer step
 *   from 0 to Math.floor(targetUnitsInt / 10^p), settling gracefully left-to-right before u=1
 *   so higher digits NEVER teleport, flicker across frames, or hang mid-cell.
 */
export function computeOdometerDigitSlot(
  targetUnitsInt: number,
  rawProgress: number,
  placeFromRight: number,
  effDecimals: number
): OdometerDigitSlotState {
  const u = clamp(rawProgress, 0, 1);
  const p = Math.max(0, Math.floor(placeFromRight));
  const P10 = Math.pow(10, p);
  const finalWholeQ = Math.floor(Math.max(0, targetUnitsInt) / P10 + 1e-9);
  const isAlwaysVisible = p <= Math.max(0, effDecimals);

  if (finalWholeQ === 0) {
    return {
      glyphDigitA: isAlwaysVisible ? 0 : null,
      glyphDigitB: null,
      frac: 0,
      wholeQ: 0,
    };
  }

  let reelPos: number;
  if (p === 0) {
    reelPos = u >= 1 ? finalWholeQ : finalWholeQ * computeOdometerEase(u);
  } else {
    const arriveU = clamp(1 - p * 0.08, 0.56, 0.9);
    const localU = clamp(u / arriveU, 0, 1);
    reelPos = localU >= 1 ? finalWholeQ : finalWholeQ * computeOdometerEase(localU);
  }

  const wholeQ = Math.floor(reelPos + 1e-9);
  let frac = clamp(reelPos - wholeQ, 0, 1);
  if (frac < 1e-5) frac = 0;

  if (!isAlwaysVisible && wholeQ === 0) {
    return {
      glyphDigitA: null,
      glyphDigitB: frac > 0 ? 1 : null,
      frac,
      wholeQ,
    };
  }

  const baseDigit = wholeQ % 10;
  const nextDigit = (baseDigit + 1) % 10;
  return {
    glyphDigitA: baseDigit,
    glyphDigitB: frac > 0 ? nextDigit : null,
    frac,
    wholeQ,
  };
}

/**
 * Draws an odometer-style counting numeric readout.
 * - Reserves exact horizontal width of the final target value's digit slots so there is ZERO horizontal jitter.
 * - Reels DIGITS ONLY vertically inside tight slot clips with smooth continuous transitions (never splits Arabic words).
 * - Adds a subtle seeded settle micro-bounce at count completion.
 */
export function drawOdometerValue(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  targetValue: number,
  rawProgress: number,
  rawFormat: Partial<StatsNumberFormatConfig> | null | undefined,
  opts: {
    x: number;
    y: number;
    fontSize: number;
    fontFamily: string;
    fontWeight?: string | number;
    color: string;
    unitColor?: string;
    bgMode: 'style' | 'green' | 'black';
    align?: 'center' | 'left' | 'right';
    maxWidth?: number;
    seed?: number;
    rowIdx?: number;
    alpha?: number;
  }
): { totalWidth: number; height: number } {
  const fmt = resolveStatsFormat(rawFormat);
  const u = clamp(rawProgress, 0, 1);

  const targetParts = formatStatsValueParts(targetValue, fmt, targetValue);
  const targetStr = targetParts.digitsStr;
  const effDecimals =
    targetStr.includes('.') || targetStr.includes('٫')
      ? targetStr.split(/[.,٫]/).pop()?.length || 0
      : 0;
  const scalePow = Math.pow(10, effDecimals);
  const targetUnitsInt = Math.round(
    Number(Math.abs(targetParts.scaledValue).toFixed(effDecimals)) * scalePow
  );

  const fontWeight = opts.fontWeight ?? 800;
  let fontSize = Math.max(12, opts.fontSize);
  let unitSize = Math.max(10, Math.round(fontSize * 0.48));

  const measureSlotLayout = (fSize: number, uSize: number) => {
    ctx.font = `${fontWeight} ${fSize}px '${opts.fontFamily}', sans-serif`;
    const sampleSet = fmt.digits === 'arabic-indic' ? ARABIC_INDIC_MAP : ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
    let maxDigitW = 0;
    for (const d of sampleSet) {
      maxDigitW = Math.max(maxDigitW, ctx.measureText(d).width);
    }
    maxDigitW *= 1.05;

    const targetDigits = targetParts.digitsStr;
    const signW = targetParts.signStr ? ctx.measureText(targetParts.signStr).width * 1.04 : 0;

    const slotWidths: number[] = [];
    let digitsTotalW = 0;
    for (let i = 0; i < targetDigits.length; i++) {
      const ch = targetDigits[i];
      const isDigit = (ch >= '0' && ch <= '9') || ARABIC_INDIC_MAP.includes(ch);
      const w = isDigit ? maxDigitW : ctx.measureText(ch).width * 1.06;
      slotWidths.push(w);
      digitsTotalW += w;
    }

    ctx.font = `700 ${uSize}px '${opts.fontFamily}', sans-serif`;
    const prefixW = targetParts.prefixUnit ? ctx.measureText(targetParts.prefixUnit).width + fSize * 0.14 : 0;
    const compactW = targetParts.compactSuffix ? ctx.measureText(targetParts.compactSuffix).width + fSize * 0.2 : 0;
    const suffixW = targetParts.suffixUnit
      ? ctx.measureText(targetParts.suffixUnit).width + (targetParts.suffixUnit === '%' ? fSize * 0.08 : fSize * 0.18)
      : 0;

    return {
      maxDigitW,
      signW,
      slotWidths,
      digitsTotalW,
      prefixW,
      compactW,
      suffixW,
      totalW: prefixW + signW + digitsTotalW + compactW + suffixW,
    };
  };

  let layout = measureSlotLayout(fontSize, unitSize);
  if (opts.maxWidth && opts.maxWidth > 20 && layout.totalW > opts.maxWidth) {
    const shrink = clamp((opts.maxWidth / layout.totalW) * 0.96, 0.35, 1);
    fontSize = Math.max(11, Math.round(fontSize * shrink));
    unitSize = Math.max(9, Math.round(fontSize * 0.48));
    layout = measureSlotLayout(fontSize, unitSize);
  }

  // Seeded tiny settle bounce when counter finishes its count (~u in [0.9..1.0])
  const rng = mulberry32(combineSeed(opts.seed ?? 1042, 4100 + (opts.rowIdx ?? 0) * 37));
  const bounceAmp = 0.028 + rng() * 0.018;
  let settleScale = 1.0;
  if (u > 0.9 && u < 1.0) {
    const sp = (u - 0.9) / 0.1;
    settleScale = 1 + Math.sin(sp * Math.PI) * bounceAmp * (1 - sp * 0.5);
  }

  const align = opts.align || 'center';
  const startX =
    align === 'center'
      ? opts.x - layout.totalW * 0.5
      : align === 'right'
        ? opts.x - layout.totalW
        : opts.x;

  const isGreen = opts.bgMode === 'green';
  const drawTextWithGreenRule = (text: string, tx: number, ty: number, sizePx: number, fill: string) => {
    if (isGreen) {
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, sizePx * 0.075);
      ctx.strokeStyle = '#071018';
      ctx.strokeText(text, tx, ty);
      ctx.restore();
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, tx, ty);
  };

  ctx.save();
  if ((opts.alpha ?? 1) < 1) {
    ctx.globalAlpha *= clamp(opts.alpha ?? 1, 0, 1);
  }
  if (Math.abs(settleScale - 1) > 0.0005) {
    const cx = startX + layout.totalW * 0.5;
    ctx.translate(cx, opts.y);
    ctx.scale(settleScale, settleScale);
    ctx.translate(-cx, -opts.y);
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';

  let cursorX = startX;
  const uColor = opts.unitColor || mixHexColor(opts.color, '#CBD5E1', 0.35);

  // Prefix unit (e.g., $)
  if (targetParts.prefixUnit) {
    ctx.font = `700 ${unitSize}px '${opts.fontFamily}', sans-serif`;
    drawTextWithGreenRule(
      targetParts.prefixUnit,
      cursorX + (layout.prefixW - fontSize * 0.14) * 0.5,
      opts.y - fontSize * 0.06,
      unitSize,
      uColor
    );
    cursorX += layout.prefixW;
  }

  // Sign (if negative)
  if (targetParts.signStr) {
    ctx.font = `${fontWeight} ${fontSize}px '${opts.fontFamily}', sans-serif`;
    if (u > 0 || targetUnitsInt === 0) {
      drawTextWithGreenRule(
        targetParts.signStr,
        cursorX + layout.signW * 0.5,
        opts.y,
        fontSize,
        opts.color
      );
    }
    cursorX += layout.signW;
  }

  // Digit & separator slots (left-to-right numeric order, fixed slot geometry, smooth waterfall reels)
  ctx.font = `${fontWeight} ${fontSize}px '${opts.fontFamily}', sans-serif`;
  const targetDigitsOnly = normalizeStatsDigitChars(targetStr).replace(/[^0-9]/g, '');

  let digitIdx = 0;
  const totalDigits = targetDigitsOnly.length;
  const reelCellH = fontSize * 1.12;

  for (let s = 0; s < targetStr.length; s++) {
    const tChar = targetStr[s];
    const slotW = layout.slotWidths[s];
    const slotCenterX = cursorX + slotW * 0.5;
    const isDigitSlot = (tChar >= '0' && tChar <= '9') || ARABIC_INDIC_MAP.includes(tChar);

    if (!isDigitSlot) {
      const remainingDigitsAfter = targetStr
        .slice(s + 1)
        .split('')
        .filter((c) => (c >= '0' && c <= '9') || ARABIC_INDIC_MAP.includes(c)).length;
      const isDecimalSep = tChar === '.' || tChar === '٫';
      let sepAlpha = 1;
      if (!isDecimalSep && u < 1) {
        const leftDigitState = computeOdometerDigitSlot(
          targetUnitsInt,
          u,
          remainingDigitsAfter,
          effDecimals
        );
        sepAlpha = leftDigitState.wholeQ >= 1 ? 1 : leftDigitState.frac;
      }

      if (sepAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha *= sepAlpha;
        drawTextWithGreenRule(tChar, slotCenterX, opts.y, fontSize, opts.color);
        ctx.restore();
      }
      cursorX += slotW;
      continue;
    }

    const placeFromRight = totalDigits - 1 - digitIdx; // 0 = least-significant shown digit
    digitIdx += 1;

    const slotState = computeOdometerDigitSlot(targetUnitsInt, u, placeFromRight, effDecimals);
    if (slotState.glyphDigitA === null && slotState.glyphDigitB === null) {
      cursorX += slotW;
      continue;
    }

    if (slotState.frac === 0 && slotState.glyphDigitA !== null) {
      const glyph = toDigitAlphabet(String(slotState.glyphDigitA), fmt.digits);
      drawTextWithGreenRule(glyph, slotCenterX, opts.y, fontSize, opts.color);
      cursorX += slotW;
      continue;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(cursorX - 2, opts.y - reelCellH * 0.52, slotW + 4, reelCellH * 1.04);
    ctx.clip();

    if (slotState.glyphDigitA !== null) {
      const glyphA = toDigitAlphabet(String(slotState.glyphDigitA), fmt.digits);
      drawTextWithGreenRule(
        glyphA,
        slotCenterX,
        opts.y - slotState.frac * reelCellH,
        fontSize,
        opts.color
      );
    }
    if (slotState.glyphDigitB !== null) {
      const glyphB = toDigitAlphabet(String(slotState.glyphDigitB), fmt.digits);
      drawTextWithGreenRule(
        glyphB,
        slotCenterX,
        opts.y + (1 - slotState.frac) * reelCellH,
        fontSize,
        opts.color
      );
    }
    ctx.restore();

    cursorX += slotW;
  }

  // Compact Arabic word suffix ("ألف" / "مليون" / "مليار") — whole Arabic word in one fillText call
  if (targetParts.compactSuffix) {
    ctx.font = `700 ${unitSize}px '${opts.fontFamily}', sans-serif`;
    const wordW = layout.compactW - fontSize * 0.2;
    drawTextWithGreenRule(
      targetParts.compactSuffix,
      cursorX + fontSize * 0.2 + wordW * 0.5,
      opts.y + fontSize * 0.06,
      unitSize,
      uColor
    );
    cursorX += layout.compactW;
  }

  // Suffix unit (%, ريال, etc.)
  if (targetParts.suffixUnit) {
    ctx.font = `700 ${unitSize}px '${opts.fontFamily}', sans-serif`;
    const pad = targetParts.suffixUnit === '%' ? fontSize * 0.08 : fontSize * 0.18;
    const uW = layout.suffixW - pad;
    drawTextWithGreenRule(
      targetParts.suffixUnit,
      cursorX + pad + uW * 0.5,
      opts.y - (targetParts.suffixUnit === '%' ? fontSize * 0.08 : -fontSize * 0.04),
      unitSize,
      uColor
    );
  }

  ctx.restore();

  return {
    totalWidth: layout.totalW,
    height: reelCellH,
  };
}

/**
 * Draws an optional delta chip ("+18%" with ▲ or "-4%" with ▼).
 */
export function drawStatsDeltaChip(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  deltaStr: string | undefined,
  x: number,
  y: number,
  fontSize: number,
  fontFamily: string,
  alpha: number,
  bgMode: 'style' | 'green' | 'black',
  align: 'center' | 'left' | 'right' = 'center'
): { width: number; height: number } {
  if (!deltaStr || !deltaStr.trim() || alpha <= 0.01) {
    return { width: 0, height: 0 };
  }
  const clean = deltaStr.trim();
  const isNeg = clean.startsWith('-') || clean.startsWith('−');
  const arrow = isNeg ? '▼' : '▲';
  const display = `${arrow} ${clean}`;

  ctx.save();
  ctx.globalAlpha *= clamp(alpha, 0, 1);
  ctx.font = `700 ${Math.round(fontSize)}px '${fontFamily}', sans-serif`;
  const textW = ctx.measureText(display).width;
  const padX = fontSize * 0.72;
  const chipW = textW + padX * 2;
  const chipH = fontSize * 1.72;
  const radius = Math.min(chipH * 0.34, fontSize * 0.45);

  const chipX =
    align === 'center' ? x - chipW * 0.5 : align === 'right' ? x - chipW : x;
  const chipY = y - chipH * 0.5;

  const isGreen = bgMode === 'green';
  // Never use chroma-key green in green mode
  const posBg = isGreen ? '#0284C7' : bgMode === 'black' ? '#0EA5E9' : '#059669';
  const negBg = isGreen ? '#E11D48' : '#E11D48';
  const fillCol = isNeg ? negBg : posBg;

  if (isGreen) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#071018';
    ctx.beginPath();
    ctx.roundRect(chipX + 3, chipY + 3, chipW, chipH, radius);
    ctx.fill();
    ctx.fillStyle = fillCol;
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, chipW, chipH, radius);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
  } else {
    ctx.fillStyle = bgMode === 'black' ? hexToRgba(fillCol, 0.24) : hexToRgba(fillCol, 0.2);
    ctx.beginPath();
    ctx.roundRect(chipX, chipY, chipW, chipH, radius);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(fillCol, 0.65);
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = isNeg ? '#FDA4AF' : bgMode === 'black' ? '#7DD3FC' : '#6EE7B7';
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(display, chipX + chipW * 0.5, chipY + chipH * 0.52);
  ctx.restore();

  return { width: chipW, height: chipH };
}

/**
 * Computes deterministic event timestamps for any Stats style:
 * returns { enterStart, rowTimes[], countEnd[], keywordTimes[] }
 */
export function getStatsEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  styleId: StatsStyleId
): SceneEventTimes {
  const rows = sanitizeStatsRows(content.statsRows ?? custom.statsRows, styleId === 'num_line' ? 12 : 8);
  const sched = computeStatsSchedule(
    rows,
    content.statsTiming ?? custom.statsTiming ?? DEFAULT_STATS_TIMING,
    styleId,
    custom.statsCounterLayout ?? 'sequence'
  );

  const titleRaw = (content.statsTitle ?? custom.statsTitle ?? (content.quoteText || DEFAULT_STATS_TITLE)).trim();
  const keywordTimes: number[] = [];
  if (titleRaw) {
    const region = getStatsPositionBox(custom.position || 'center', custom.format, size.baseWidth, size.baseHeight);
    const fontFamily = resolveStatsFontFamily(custom, 'Cairo');
    const titleFontPx = clamp(Math.round(region.boxHeight * 0.068 * resolveStatsFontScale(custom)), 18, 56);
    const dir = resolveTextDirection(custom, titleRaw);
    const layout = layoutArabicQuote(ctx, {
      text: titleRaw,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 800,
      minFontSize: Math.max(14, Math.round(titleFontPx * 0.65)),
      maxFontSize: titleFontPx,
      fontSizeMultiplier: 1,
      keywordScaleMultiplier: 1.04,
      lineHeightRatio: 1.3,
      boxX: region.boxX + region.boxWidth * 0.04,
      boxY: region.boxY + region.boxHeight * 0.03,
      boxWidth: region.boxWidth * 0.92,
      boxHeight: region.boxHeight * 0.25,
      align: 'center',
      direction: dir,
    });
    const kwWordIndices: number[] = [];
    const totalWords = Math.max(1, layout.words.length);
    for (let wi = 0; wi < layout.words.length; wi++) {
      if (layout.words[wi].isKeyword) {
        kwWordIndices.push(wi);
      }
    }
    const seenGroups = new Set<number>();
    for (const wi of kwWordIndices) {
      const grpId = layout.words[wi].groupId;
      if (grpId !== null && seenGroups.has(grpId)) continue;
      if (grpId !== null) seenGroups.add(grpId);
      const revealT = 0.08 + (wi / totalWords) * (sched.introDuration * 0.8);
      keywordTimes.push(Number(revealT.toFixed(3)));
    }
  }

  return {
    enterStart: 0.05,
    rowTimes: sched.rowTimes,
    itemTimes: sched.rowTimes,
    countEnd: sched.countEnd,
    keywordTimes,
  };
}

export interface StatsStageFrame {
  W: number;
  H: number;
  region: ReturnType<typeof getStatsPositionBox>;
  chartArea: { x: number; y: number; w: number; h: number };
  bgMode: 'style' | 'green' | 'black';
  accent: string;
  keywordColor: string;
  palette: string[];
  rows: StatsRowItem[];
  format: StatsNumberFormatConfig;
  schedule: ReturnType<typeof computeStatsSchedule>;
  fontFamily: string;
  fontScale: number;
  enterProgress: number;
  exitFactor: number;
  contentAlpha: number;
  riseOffsetY: number;
}

/**
 * Shared frame preparation: resolves stage box, computes schedule & fade/rise entrance,
 * paints background (handled by caller or helper), draws optional title + source with
 * keyword groups & auto-fit, and returns exact remaining chartArea so nothing clips or overlaps.
 */
export function prepareStatsFrame(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize,
  styleId: StatsStyleId,
  lightPalette: StyleLightPalette,
  defaultFont: string = 'Cairo'
): StatsStageFrame {
  const W = size.baseWidth;
  const H = size.baseHeight;
  const bgMode = resolveBackgroundMode(custom);
  const region = getStatsPositionBox(custom.position || 'center', custom.format, W, H);
  const maxRows = styleId === 'num_line' ? 12 : 8;
  const rows = sanitizeStatsRows(content.statsRows ?? custom.statsRows, maxRows);
  const format = resolveStatsFormat(content.statsFormat ?? custom.statsFormat);
  const schedule = computeStatsSchedule(
    rows,
    content.statsTiming ?? custom.statsTiming ?? DEFAULT_STATS_TIMING,
    styleId,
    custom.statsCounterLayout ?? 'sequence'
  );

  const accent = resolveAccentColor(custom, lightPalette.accent, bgMode);
  const keywordColor = resolveKeywordColor(custom, lightPalette.keyword, bgMode);
  const palette = getStatsPaletteColors(custom, bgMode, lightPalette);
  const fontFamily = resolveStatsFontFamily(custom, defaultFont);
  const fontScale = resolveStatsFontScale(custom);

  const enterP = progress(t, 0, schedule.introDuration);
  const enterEase = easeOutCubic(enterP);
  const exitFactor = getMasterExitFactor(t, schedule.exitStart, schedule.totalDuration);
  const contentAlpha = clamp(enterEase * exitFactor, 0, 1);
  const riseOffsetY = (1 - enterEase) * 26;

  // Estimate title/source budget respecting compact bands (top / bottom ~30% H)
  const titleRaw = (content.statsTitle ?? custom.statsTitle ?? (content.quoteText || DEFAULT_STATS_TITLE)).trim();
  const sourceRaw = (content.statsSource ?? custom.statsSource ?? '').trim();
  const isCompactBand = region.effectivePosition === 'top' || region.effectivePosition === 'bottom';

  let topReserved = 0;
  let bottomReserved = 0;

  if (titleRaw) {
    topReserved = isCompactBand
      ? Math.round(region.boxHeight * 0.22)
      : Math.round(Math.min(region.boxHeight * 0.16, 110));
  }
  if (sourceRaw) {
    bottomReserved = isCompactBand
      ? Math.round(region.boxHeight * 0.11)
      : Math.round(Math.min(region.boxHeight * 0.07, 46));
  }

  const padX = Math.round(region.boxWidth * (isCompactBand ? 0.03 : 0.04));
  const padY = Math.round(region.boxHeight * 0.03);

  const chartArea = {
    x: region.boxX + padX,
    y: region.boxY + padY + topReserved,
    w: Math.max(80, region.boxWidth - padX * 2),
    h: Math.max(60, region.boxHeight - padY * 2 - topReserved - bottomReserved),
  };

  return {
    W,
    H,
    region,
    chartArea,
    bgMode,
    accent,
    keywordColor,
    palette,
    rows,
    format,
    schedule,
    fontFamily,
    fontScale,
    enterProgress: enterEase,
    exitFactor,
    contentAlpha,
    riseOffsetY,
  };
}

/**
 * Draws the shared Stats title (with *keyword* markup) and optional source line inside the region.
 */
export function drawStatsTitleAndSource(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  content: QuoteContent,
  custom: StyleCustomization,
  frame: StatsStageFrame,
  lightPalette: StyleLightPalette
): void {
  const { region, bgMode, keywordColor, fontFamily, fontScale, schedule, contentAlpha, riseOffsetY } = frame;
  if (contentAlpha <= 0.01) return;

  const titleRaw = (content.statsTitle ?? custom.statsTitle ?? (content.quoteText || DEFAULT_STATS_TITLE)).trim();
  const sourceRaw = (content.statsSource ?? custom.statsSource ?? '').trim();
  const isCompactBand = region.effectivePosition === 'top' || region.effectivePosition === 'bottom';
  const scaleRef = Math.min(region.boxWidth, region.boxHeight) / 700;

  if (titleRaw) {
    const targetTitleSize = clamp(
      Math.round((isCompactBand ? 24 : 38) * clamp(scaleRef, 0.72, 1.35) * fontScale),
      16,
      54
    );
    const maxTitleW = region.boxWidth * 0.9;
    const titleBoxH = isCompactBand ? region.boxHeight * 0.25 : region.boxHeight * 0.17;
    const titleBoxX = region.boxX + (region.boxWidth - maxTitleW) * 0.5;
    const titleBoxY = region.boxY + region.boxHeight * (isCompactBand ? 0.03 : 0.032) + riseOffsetY;
    const dir = resolveTextDirection(custom, titleRaw);

    const layout = layoutArabicQuote(ctx, {
      text: titleRaw,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: 800,
      minFontSize: Math.max(13, Math.round(targetTitleSize * 0.58)),
      maxFontSize: targetTitleSize,
      fontSizeMultiplier: 1,
      keywordScaleMultiplier: 1.04,
      lineHeightRatio: 1.24,
      boxX: titleBoxX,
      boxY: titleBoxY,
      boxWidth: maxTitleW,
      boxHeight: titleBoxH,
      align: 'center',
      direction: dir,
      verticalAlign: 'top',
    });

    const baseCol =
      bgMode === 'green' ? '#FFFFFF' : bgMode === 'black' ? lightPalette.textPrimary : '#F8FAFC';
    const kwCol =
      bgMode === 'green' ? safeHighlightTextForGreen(keywordColor, '#FFD166') : keywordColor;

    const titleAlpha = clamp(easeOutCubic(progress(t, 0, schedule.introDuration * 0.8)) * frame.exitFactor, 0, 1);

    ctx.save();
    ctx.globalAlpha = titleAlpha;
    if (bgMode === 'green') {
      ctx.shadowBlur = 0;
    }

    const totalWords = Math.max(1, layout.words.length);
    for (let wi = 0; wi < layout.words.length; wi++) {
      const w = layout.words[wi];
      if (w.lineIndex >= 2) continue;
      const gStart = (wi / totalWords) * (schedule.introDuration * 0.68);
      const gp = easeOutCubic(progress(t, gStart, gStart + 0.3));
      if (gp <= 0.01) continue;

      ctx.save();
      ctx.globalAlpha = titleAlpha * gp;
      const wordOffsetY = (1 - gp) * 10;
      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        layout.fontWeight,
        w.fontSize,
        layout.direction
      );
      if (bgMode === 'green') {
        ctx.shadowBlur = 0;
        ctx.lineJoin = 'round';
        ctx.lineWidth = Math.max(2, w.fontSize * 0.14);
        ctx.strokeStyle = '#071018';
        ctx.textAlign = 'right';
        ctx.direction = layout.direction;
        ctx.strokeText(w.text, w.x, w.y + wordOffsetY);
      }
      ctx.fillStyle = w.isKeyword ? kwCol : baseCol;
      drawBidiWord(ctx, w.text, w.x, w.y + wordOffsetY, layout.direction);
      ctx.restore();
    }

    // Per-line keyword highlight underline
    for (const rect of layout.keywordLineRects) {
      if (rect.lineIndex >= 2) continue;
      const ly = rect.baselineY + Math.max(2, layout.fontSize * 0.14);
      ctx.save();
      ctx.lineCap = 'round';
      if (bgMode === 'green') {
        ctx.strokeStyle = '#071018';
        ctx.lineWidth = Math.max(4, layout.fontSize * 0.12);
        ctx.beginPath();
        ctx.moveTo(rect.leftX, ly);
        ctx.lineTo(rect.rightX, ly);
        ctx.stroke();
      }
      ctx.strokeStyle = kwCol;
      ctx.lineWidth = Math.max(2, layout.fontSize * 0.075);
      ctx.beginPath();
      ctx.moveTo(rect.leftX, ly);
      ctx.lineTo(rect.rightX, ly);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  if (sourceRaw) {
    const srcSize = clamp(Math.round((isCompactBand ? 14 : 19) * clamp(scaleRef, 0.75, 1.25) * fontScale), 12, 26);
    const srcCol =
      bgMode === 'green' ? '#FFFFFF' : bgMode === 'black' ? lightPalette.textSecondary : '#94A3B8';
    const srcAlpha = clamp(easeOutCubic(progress(t, 0.15, schedule.introDuration)) * frame.exitFactor, 0, 1);

    ctx.save();
    ctx.globalAlpha = srcAlpha * 0.88;
    ctx.font = `600 ${srcSize}px '${fontFamily}', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sx = region.boxX + region.boxWidth * 0.5;
    const sy = region.boxY + region.boxHeight - srcSize * 0.95 + riseOffsetY * 0.5;
    if (bgMode === 'green') {
      ctx.shadowBlur = 0;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(2, srcSize * 0.14);
      ctx.strokeStyle = '#071018';
      ctx.strokeText(sourceRaw, sx, sy);
    }
    ctx.fillStyle = srcCol;
    ctx.fillText(sourceRaw, sx, sy);
    ctx.restore();
  }
}

export function drawStatsExitTransformStart(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  frame: StatsStageFrame
): void {
  const exitS = lerp(0.94, 1.0, frame.exitFactor);
  const cx = frame.region.boxX + frame.region.boxWidth * 0.5;
  const cy = frame.region.boxY + frame.region.boxHeight * 0.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(exitS, exitS);
  ctx.translate(-cx, -cy);
  ctx.globalAlpha *= frame.contentAlpha;
}

export function drawStatsSolidCard(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  bgMode: 'style' | 'green' | 'black',
  accent: string,
  opts?: {
    highlighted?: boolean;
    fillStyle?: string;
    borderStyle?: string;
    harmonizeBackground?: boolean;
  }
): void {
  const isGreen = bgMode === 'green';
  ctx.save();
  if (isGreen) {
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#060D17';
    ctx.beginPath();
    ctx.roundRect(x + 6, y + 6, w, h, radius);
    ctx.fill();

    ctx.fillStyle = opts?.fillStyle || '#0F172A';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();

    ctx.strokeStyle = opts?.highlighted ? safeHighlightBgForGreen(accent, '#38BDF8') : '#334155';
    ctx.lineWidth = opts?.highlighted ? 2.6 : 1.5;
    ctx.stroke();
  } else if (bgMode === 'black') {
    ctx.fillStyle = opts?.fillStyle || 'rgba(18, 25, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = opts?.borderStyle || hexToRgba(accent, opts?.highlighted ? 0.85 : 0.35);
    ctx.lineWidth = opts?.highlighted ? 2.2 : 1.2;
    ctx.stroke();
  } else {
    const harmonizeBg = opts?.harmonizeBackground === true;
    const cardPalette = deriveHarmonizedCardPalette(accent, {
      enabled: harmonizeBg,
      baseDarkHex: '#0F172A',
      alpha: 0.82,
    });
    if (opts?.fillStyle) {
      ctx.fillStyle = opts.fillStyle;
    } else {
      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, cardPalette.fillStart);
      grad.addColorStop(0.55, cardPalette.fillMid);
      grad.addColorStop(1, cardPalette.fillEnd);
      ctx.fillStyle = grad;
    }
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();

    if (harmonizeBg && !opts?.fillStyle) {
      ctx.save();
      ctx.clip();
      const sheen = ctx.createLinearGradient(x, y, x + w * 0.6, y + h * 0.55);
      sheen.addColorStop(0, cardPalette.topSheen);
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(x, y, w, h * 0.6);
      ctx.restore();
    }

    if (opts?.borderStyle) {
      ctx.strokeStyle = opts.borderStyle;
    } else if (opts?.highlighted) {
      ctx.strokeStyle = hexToRgba(accent, 0.85);
    } else {
      const rim = ctx.createLinearGradient(x, y, x, y + h);
      rim.addColorStop(0, cardPalette.borderStart);
      rim.addColorStop(0.5, cardPalette.borderMid);
      rim.addColorStop(1, cardPalette.borderEnd);
      ctx.strokeStyle = rim;
    }
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.lineWidth = opts?.highlighted ? 2.1 : 1.35;
    ctx.stroke();
  }
  ctx.restore();
}

export function computeCardRowGrid(
  count: number,
  area: { x: number; y: number; w: number; h: number },
  maxCols: number = 4
): { cols: number; rows: number; cellW: number; cellH: number; gap: number } {
  const n = Math.max(1, count);
  const aspect = area.w / Math.max(1, area.h);
  let cols = 1;
  if (n === 1) cols = 1;
  else if (n === 2) cols = aspect >= 0.9 ? 2 : 1;
  else if (n === 3) cols = aspect >= 1.15 ? 3 : 1;
  else if (n === 4) cols = aspect >= 1.45 ? 4 : 2;
  else cols = Math.min(maxCols, aspect >= 1.2 ? Math.min(4, Math.ceil(n / 2)) : 2);

  const rows = Math.ceil(n / cols);
  const gap = Math.round(Math.min(area.w, area.h) * (n > 2 ? 0.045 : 0.06));
  const cellW = (area.w - gap * (cols - 1)) / cols;
  const cellH = (area.h - gap * (rows - 1)) / rows;
  return { cols, rows, cellW, cellH, gap };
}

export {
  DEFAULT_STATS_FORMAT,
  DEFAULT_STATS_ROWS,
  DEFAULT_STATS_SOURCE,
  DEFAULT_STATS_TIMING,
  DEFAULT_STATS_TITLE,
  easeInOutCubic,
  easeOutBack,
  easeOutCubic,
  easeOutExpo,
  lerp,
  mixHexColor,
  progress,
};
