import {
  AspectRatioFormat,
  BackgroundMode,
  CropState,
  LowerThirdAnchor,
  LowerThirdAvatarShape,
  LowerThirdStyleId,
  LowerThirdType,
  QuoteContent,
  RenderSize,
  ResolvedTextDirection,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import {
  getDefaultPortraitCanvas,
  getCachedLowerThirdBackdrop,
  drawCroppedImage,
} from '../utils/assetCache';
import {
  clamp,
  computeLowerThirdSchedule,
  DEFAULT_LT_CHAPTER,
  DEFAULT_LT_MAIN_TEXT,
  DEFAULT_LT_SECONDARY_TEXT,
  DEFAULT_LT_TAG_TEXT,
  DEFAULT_LT_TIMING,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  hexToRgba,
  isGreenishColor,
  lerp,
  lowerThirdBoxToPixels,
  LowerThirdSchedule,
  mixHexColor,
  progress,
  resolveBackgroundMode,
  resolveTextDirection,
} from '../utils/math';
import {
  applyStudioCanvasTextProps,
  ArabicQuoteLayout,
  drawBidiWord,
  layoutArabicQuote,
  PositionedLine,
} from '../utils/textLayout';
import { deriveHarmonizedCardPalette } from '../utils/themeHarmony';

export interface LowerThirdFontSpec {
  mainMin: number;
  mainMax: number;
  secMin: number;
  secMax: number;
  openingMainMax: number;
  defaultFontWeight: number;
}

export interface LowerThirdResolvedColors {
  accent: string;
  secondary: string;
  keyword: string;
  panelBg: string;
  panelBgAlt: string;
  textPrimary: string;
  textSecondary: string;
  tagBg: string;
  tagText: string;
  border: string;
}

export interface LowerThirdBarGeometry {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  barX: number;
  barY: number;
  barW: number;
  barH: number;
  padX: number;
  padY: number;
  hasSlot: boolean;
  slotType: 'avatar' | 'chapter' | 'none';
  slotX: number;
  slotY: number;
  slotSize: number;
  textColX: number;
  textColW: number;
  tagChip: {
    visible: boolean;
    text: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fontSize: number;
  };
  mainLayout: ArabicQuoteLayout;
  secLayout: ArabicQuoteLayout | null;
  secondaryRawText: string;
  isCentered: boolean;
  anchorSide: 'right' | 'left' | 'center';
}

export interface LowerThirdProgress {
  shape: number;
  avatar: number;
  tag: number;
  mainLines: number[];
  secLines: number[];
  isExiting: boolean;
  overall: number;
}

export interface LowerThirdScene {
  W: number;
  H: number;
  format: AspectRatioFormat;
  bgMode: BackgroundMode;
  isGreen: boolean;
  isBlack: boolean;
  ltType: LowerThirdType;
  ltAnchor: LowerThirdAnchor;
  direction: ResolvedTextDirection;
  mirror: boolean; // false = RTL right-anchored default, true = flipped left
  anchorSide: 'right' | 'left' | 'center';
  mainText: string;
  secondaryText: string;
  tagText: string;
  chapterNumber: string;
  avatarEnabled: boolean;
  avatarShape: LowerThirdAvatarShape;
  avatarSource: HTMLImageElement | HTMLCanvasElement | null;
  avatarCrop: CropState;
  fontFamily: string;
  secFontFamily: string;
  fontSizeMultiplier: number;
  seed: number;
  schedule: LowerThirdSchedule;
  colors: LowerThirdResolvedColors;
  geo: LowerThirdBarGeometry;
  prog: LowerThirdProgress;
}

const DEFAULT_AVATAR_CROP: CropState = { zoom: 1, offsetX: 0, offsetY: 0 };

function computeEnvelope(
  t: number,
  enterStart: number,
  enterEnd: number,
  exitStart: number,
  exitEnd: number,
  easing: 'cubic' | 'back' = 'cubic'
): number {
  if (t <= enterStart) return 0;
  if (t >= exitEnd) return 0;

  if (t < enterEnd) {
    const u = progress(t, enterStart, enterEnd);
    return easing === 'back' ? easeOutBack(u, 1.35) : easeOutCubic(u);
  }
  if (t <= exitStart) {
    return 1;
  }
  const exitU = progress(t, exitStart, exitEnd);
  return 1 - easeInCubic(exitU);
}

/**
 * Resolves colors safely across 'style', 'green', and 'black' modes.
 */
export function resolveLowerThirdColors(
  custom: StyleCustomization,
  config: StyleMetadata,
  bgMode: BackgroundMode
): LowerThirdResolvedColors {
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';
  const lp = config.lightPalette;

  let accent = custom.accentColor || config.defaultAccent || '#38BDF8';
  let secondary =
    custom.ltSecondaryColor ||
    (isBlack && lp ? lp.surfaceBg || mixHexColor(accent, '#FFFFFF', 0.18) : '#0F172A');
  let keyword =
    custom.keywordColor ||
    config.defaultKeywordColor ||
    (isBlack && lp ? lp.keyword : mixHexColor(accent, '#FFFFFF', 0.35));

  // If user forced dark/black panel or secondary on black screen, lift outline/fill from lightPalette
  if (isBlack && lp) {
    accent = isGreenishColor(accent) ? accent : lp.accent || accent;
    keyword = custom.keywordColor || lp.keyword || keyword;
  }

  // On green background, ensure translucent panels become crisp opaque surfaces
  const panelBg =
    isBlack && lp
      ? lp.surfaceBg || '#141926'
      : custom.ltSecondaryColor || '#0E1525';
  const panelBgAlt =
    isBlack
      ? mixHexColor(panelBg, '#FFFFFF', 0.1)
      : mixHexColor(panelBg, '#1E293B', 0.35);

  const textPrimary =
    isBlack && lp ? lp.textPrimary || '#F8FAFC' : '#F8FAFC';
  const textSecondary =
    isBlack && lp ? lp.textSecondary || '#CBD5E1' : '#CBD5E1';
  const border =
    isBlack && lp
      ? lp.border || hexToRgba(accent, 0.72)
      : isGreen
        ? hexToRgba(accent, 0.95)
        : 'rgba(255,255,255,0.22)';

  return {
    accent,
    secondary,
    keyword,
    panelBg,
    panelBgAlt,
    textPrimary,
    textSecondary,
    tagBg: accent,
    tagText: '#08101E',
    border,
  };
}

/**
 * Draws the shared background for Lower Thirds scenes ('style' radial studio mood, solid '#00FF00', or '#000000').
 * Notice: Lower Thirds clips are designed primarily for overlay on green/black, while 'style' renders
 * a subtle dark studio preview canvas so creators can judge legibility and typography.
 */
export function drawLowerThirdBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  W: number,
  H: number,
  bgMode: BackgroundMode,
  accentHex: string,
  styleVariant: 'dark' | 'broadcast' | 'glass' | 'ink' | 'minimal' = 'dark',
  harmonizeBg: boolean = false
): void {
  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return;
  }

  if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    return;
  }

  // 'style' background: cached volumetric studio gradient tailored to style mood
  const cachedBg = getCachedLowerThirdBackdrop(W, H, accentHex, styleVariant, harmonizeBg);
  ctx.drawImage(cachedBg, 0, 0, W, H);

  ctx.restore();
}

/**
 * Shared luminous glass plate primitive for Lower Thirds styles.
 * Guarantees 100% opaque chroma-safe surfaces in Green mode (zero shadowBlur / alpha edge bleed),
 * high-contrast crisp glass borders in Black mode, and multi-stop refraction sheen in Style mode.
 */
export function drawLtGlassPlate(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  tracePath: () => void,
  opts: {
    x: number;
    y: number;
    w: number;
    h: number;
    bgMode: BackgroundMode;
    accent: string;
    panelBg: string;
    anchorSide: 'right' | 'left' | 'center';
    harmonizeBackground?: boolean;
    borderColor?: string;
    borderWidth?: number;
    tintAlpha?: number;
    sheenStrength?: number;
  }
): void {
  const isGreen = opts.bgMode === 'green';
  const isBlack = opts.bgMode === 'black';
  const harmonizeBg = opts.harmonizeBackground === true;
  const { x, y, w, h, accent, panelBg, anchorSide } = opts;
  if (w <= 2 || h <= 2) return;
  const cardPalette = deriveHarmonizedCardPalette(accent, {
    enabled: harmonizeBg,
    baseDarkHex: panelBg,
    alpha: 0.86,
  });

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.shadowColor = 'transparent';

  tracePath();
  ctx.save();
  ctx.clip();

  if (isGreen) {
    // 100% opaque solid gradient so chroma keying stays razor-sharp without green halo
    const solidTop = mixHexColor(panelBg, '#17223B', 0.25);
    const solidBot = mixHexColor(panelBg, '#070C17', 0.45);
    const g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, solidTop);
    g.addColorStop(1, solidBot);
    ctx.fillStyle = g;
    ctx.fillRect(x - 32, y - 4, w + 64, h + 8);

    // Subtle opaque internal bevel along top edge
    ctx.fillStyle = mixHexColor(solidTop, '#FFFFFF', 0.1);
    ctx.fillRect(x - 32, y, w + 64, 2);
  } else if (isBlack) {
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, mixHexColor(panelBg, '#1E293B', 0.28));
    g.addColorStop(1, mixHexColor(panelBg, '#090E1A', 0.52));
    ctx.fillStyle = g;
    ctx.fillRect(x - 32, y - 4, w + 64, h + 8);

    // Subtle luminous accent rim sheen on top
    const topGlow = ctx.createLinearGradient(x, y, x + w, y);
    topGlow.addColorStop(0, hexToRgba(accent, 0.14));
    topGlow.addColorStop(0.5, hexToRgba(accent, 0.34));
    topGlow.addColorStop(1, hexToRgba(accent, 0.14));
    ctx.fillStyle = topGlow;
    ctx.fillRect(x - 32, y, w + 64, 2);
  } else {
    // Luminous Frosted Glass base gradient harmonized with accent color
    const tintA = opts.tintAlpha ?? 0.2;
    const anchorXStart = anchorSide === 'left' ? x : x + w;
    const anchorXEnd = anchorSide === 'left' ? x + w : x;
    const baseG = ctx.createLinearGradient(anchorXStart, y, anchorXEnd, y + h);
    baseG.addColorStop(0, cardPalette.fillStart);
    baseG.addColorStop(0.48, cardPalette.fillMid);
    baseG.addColorStop(1, cardPalette.fillEnd);
    ctx.fillStyle = baseG;
    ctx.fillRect(x - 32, y - 4, w + 64, h + 8);

    // Diagonal crystal glass sheen wash
    const sheenAlpha = opts.sheenStrength ?? 0.14;
    const diag = ctx.createLinearGradient(x, y, x + w * 0.65, y + h);
    diag.addColorStop(0, `rgba(255, 255, 255, ${sheenAlpha.toFixed(3)})`);
    diag.addColorStop(0.45, `rgba(255, 255, 255, ${(sheenAlpha * 0.25).toFixed(3)})`);
    diag.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = diag;
    ctx.fillRect(x - 32, y - 4, w + 64, h * 0.72);

    // Subtle accent radial ambient bloom inside glass near anchor side
    const bloomX = anchorSide === 'left' ? x + w * 0.12 : anchorSide === 'center' ? x + w * 0.5 : x + w * 0.88;
    const bloom = ctx.createRadialGradient(bloomX, y + h * 0.5, 4, bloomX, y + h * 0.5, Math.max(w * 0.55, h * 1.4));
    bloom.addColorStop(0, hexToRgba(accent, harmonizeBg ? Math.max(tintA, 0.24) : tintA));
    bloom.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(x - 32, y - 4, w + 64, h + 8);
  }
  ctx.restore();

  // Crisp specular outer / inner border rim
  tracePath();
  if (isGreen) {
    ctx.strokeStyle = opts.borderColor || accent;
    ctx.lineWidth = opts.borderWidth ?? 2;
  } else if (isBlack) {
    ctx.strokeStyle = opts.borderColor || hexToRgba(accent, 0.78);
    ctx.lineWidth = opts.borderWidth ?? 1.8;
  } else {
    const rimGrad = ctx.createLinearGradient(x, y, x, y + h);
    rimGrad.addColorStop(0, cardPalette.borderStart);
    rimGrad.addColorStop(0.48, cardPalette.borderMid);
    rimGrad.addColorStop(1, cardPalette.borderEnd);
    ctx.strokeStyle = opts.borderColor || rimGrad;
    ctx.lineWidth = opts.borderWidth ?? 1.5;
  }
  ctx.stroke();

  ctx.restore();
}

/**
 * Resolves full layout geometry & deterministic staggered timing for any of the 6 Lower Thirds styles.
 */
export function resolveLowerThirdScene(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  t: number,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize,
  styleConfig: StyleMetadata,
  fontSpec: LowerThirdFontSpec,
  options?: {
    hideAvatarInChapter?: boolean;
    alwaysShowSlotForChapter?: boolean;
    forceInlineTag?: boolean;
    preferTickerOnInfo?: boolean;
    slotShapeOverride?: 'circle' | 'rounded';
    barPaddingScale?: number;
  }
): LowerThirdScene {
  void timeline;
  const W = size.baseWidth;
  const H = size.baseHeight;
  const format: AspectRatioFormat = custom.format || (W >= H ? '16:9' : '9:16');

  let bgMode = resolveBackgroundMode(custom);
  if (styleConfig.supportedBackgrounds && !styleConfig.supportedBackgrounds.includes(bgMode)) {
    bgMode = styleConfig.recommendedBackground || 'style';
  }
  const isGreen = bgMode === 'green';
  const isBlack = bgMode === 'black';

  const ltType: LowerThirdType = content.ltType ?? custom.ltType ?? 'name_role';
  const ltAnchor: LowerThirdAnchor = custom.ltAnchor || 'bottom-right';
  const rawMain = (content.ltMainText ?? custom.ltMainText ?? DEFAULT_LT_MAIN_TEXT).trim();
  const mainText = rawMain.length > 0 ? rawMain : DEFAULT_LT_MAIN_TEXT;
  const secondaryText = (
    content.ltSecondaryText ??
    custom.ltSecondaryText ??
    DEFAULT_LT_SECONDARY_TEXT
  ).trim();
  const tagText = (content.ltTagText ?? custom.ltTagText ?? DEFAULT_LT_TAG_TEXT).trim();
  const chapterNumber =
    (content.ltChapterNumber ?? custom.ltChapterNumber ?? DEFAULT_LT_CHAPTER).trim() ||
    DEFAULT_LT_CHAPTER;

  const direction = resolveTextDirection(custom, `${mainText} ${secondaryText}`);
  const defaultRight = direction === 'rtl';
  const mirror = Boolean(custom.ltMirror);
  const visualOnRight = mirror ? !defaultRight : defaultRight;

  const isCenteredAnchor =
    ltAnchor === 'top-center' || ltAnchor === 'middle-center' || ltAnchor === 'bottom-center';
  const isCentered =
    (ltType === 'opening' && (isCenteredAnchor || ltAnchor === 'bottom-right')) ||
    (isCenteredAnchor && ltType === 'opening');

  const anchorSide: 'right' | 'left' | 'center' = isCentered
    ? 'center'
    : visualOnRight
      ? 'right'
      : 'left';

  const fontFamily = custom.quoteFontOverride || styleConfig.defaultQuoteFont || 'Cairo';
  const secFontFamily = custom.authorFontOverride || styleConfig.defaultAuthorFont || 'Tajawal';
  const fontSizeMultiplier = clamp(custom.fontSizeMultiplier || 1.0, 0.7, 1.35);

  const avatarEnabled =
    (content.ltAvatarEnabled ?? custom.ltAvatarEnabled ?? true) && ltType !== 'opening';
  const avatarShape: LowerThirdAvatarShape =
    options?.slotShapeOverride || content.ltAvatarShape || custom.ltAvatarShape || 'circle';
  const avatarSource = content.ltAvatarSource ?? content.photoSource ?? null;
  const avatarCrop = content.ltAvatarCrop || custom.ltAvatarCrop || content.crop || DEFAULT_AVATAR_CROP;

  const styleId = (styleConfig.id as LowerThirdStyleId) || 'lt_bar';
  const schedule = computeLowerThirdSchedule(
    mainText,
    secondaryText,
    tagText,
    custom.ltTiming || DEFAULT_LT_TIMING,
    styleId
  );

  const colors = resolveLowerThirdColors(custom, styleConfig, bgMode);

  // Box bounds in logical base pixels
  const { boxX, boxY, boxWidth, boxHeight } = lowerThirdBoxToPixels(
    custom.ltBox,
    W,
    H,
    Boolean(custom.ltAllowOutOfMargin)
  );

  const padScale = options?.barPaddingScale ?? 1.0;
  const padX = Math.round(clamp(boxHeight * 0.14 * padScale, 14, 34));
  const padY = Math.round(clamp(boxHeight * 0.11 * padScale, 10, 26));

  // Determine slot (Avatar or Chapter numeral block)
  let slotType: 'avatar' | 'chapter' | 'none' = 'none';
  if (ltType === 'chapter') {
    slotType = 'chapter';
  } else if (avatarEnabled && (ltType === 'name_role' || ltType === 'info')) {
    slotType = 'avatar';
  }

  const hasSlot = slotType !== 'none';
  const maxAllowedSlot = Math.min(Math.round(boxWidth * 0.24), Math.round(boxHeight - padY * 1.3));
  const slotSize = hasSlot
    ? clamp(Math.round(boxHeight * (ltType === 'chapter' ? 0.68 : 0.62)), 40, Math.max(44, maxAllowedSlot))
    : 0;
  const slotGap = hasSlot ? clamp(Math.round(slotSize * 0.26), 12, 26) : 0;

  // Tag chip measurement
  const hasTag = tagText.length > 0 && !options?.forceInlineTag;
  const tagFontSize = clamp(Math.round(boxHeight * 0.125 * fontSizeMultiplier), 13, 24);
  let tagW = 0;
  let tagH = 0;
  if (hasTag) {
    ctx.save();
    applyStudioCanvasTextProps(ctx, secFontFamily, 700, tagFontSize, direction);
    const measuredTag = ctx.measureText(tagText).width;
    ctx.restore();
    tagH = Math.round(tagFontSize * 1.72);
    tagW = Math.min(Math.round(boxWidth * 0.45), Math.ceil(measuredTag + tagFontSize * 1.4));
  }
  const tagGapY = hasTag ? clamp(Math.round(boxHeight * 0.045), 6, 12) : 0;

  // Available column width & height for text inside box
  const reservedW = padX * 2 + (hasSlot ? slotSize + slotGap : 0);
  const textColW = Math.max(96, boxWidth - reservedW);
  const availTextH = Math.max(36, boxHeight - padY * 2 - (hasTag ? tagH + tagGapY : 0));

  const mainRatio = secondaryText ? 0.58 : 0.92;
  const secRatio = secondaryText ? 0.36 : 0;

  const baseMainMax =
    ltType === 'opening'
      ? Math.min(fontSpec.openingMainMax, Math.round(boxHeight * 0.38))
      : Math.min(fontSpec.mainMax, Math.round(boxHeight * 0.34));
  const baseMainMin = Math.min(baseMainMax, fontSpec.mainMin);

  const textAlignForLayout: 'right' | 'center' | 'left' = isCentered
    ? 'center'
    : anchorSide === 'right'
      ? 'right'
      : 'left';

  // Fit mainText + secondaryText iteratively if combined height exceeds availTextH
  let fitScale = 1.0;
  let mainLayout!: ArabicQuoteLayout;
  let secLayout: ArabicQuoteLayout | null = null;

  for (let attempt = 0; attempt < 6; attempt++) {
    const mMax = Math.max(16, Math.round(baseMainMax * fitScale));
    const mMin = Math.max(14, Math.min(mMax, Math.round(baseMainMin * fitScale)));
    const mBoxH = Math.max(24, Math.round(availTextH * mainRatio));

    mainLayout = layoutArabicQuote(ctx, {
      text: mainText,
      quotationMarks: 'none',
      fontFamily,
      fontWeight: fontSpec.defaultFontWeight,
      minFontSize: mMin,
      maxFontSize: mMax,
      fontSizeMultiplier,
      lineHeightRatio: 1.28,
      boxX: 0,
      boxY: 0,
      boxWidth: textColW,
      boxHeight: mBoxH,
      align: textAlignForLayout,
      direction,
      verticalAlign: 'top',
    });

    if (secondaryText.length > 0) {
      const sMax = Math.max(13, Math.round(Math.min(fontSpec.secMax, mainLayout.fontSize * 0.64) * fitScale));
      const sMin = Math.max(12, Math.min(sMax, Math.round(fontSpec.secMin * fitScale)));
      const sBoxH = Math.max(20, Math.round(availTextH * secRatio));
      const useTickerSizing = Boolean(options?.preferTickerOnInfo && ltType === 'info');
      secLayout = layoutArabicQuote(ctx, {
        text: useTickerSizing ? 'شريط أخبار عاجل' : secondaryText,
        quotationMarks: 'none',
        fontFamily: secFontFamily,
        fontWeight: 500,
        minFontSize: sMin,
        maxFontSize: sMax,
        fontSizeMultiplier: clamp(fontSizeMultiplier, 0.75, 1.2),
        lineHeightRatio: 1.32,
        boxX: 0,
        boxY: 0,
        boxWidth: textColW,
        boxHeight: sBoxH,
        align: textAlignForLayout,
        direction,
        verticalAlign: 'top',
      });
    } else {
      secLayout = null;
    }

    const totalTextH =
      mainLayout.totalHeight + (secLayout ? Math.max(6, Math.round(mainLayout.fontSize * 0.16)) + secLayout.totalHeight : 0);
    if (totalTextH <= availTextH * 1.02 && mainLayout.lines.length <= 2) {
      break;
    }
    fitScale *= 0.84;
  }

  const gapBetweenTexts = secLayout ? Math.max(5, Math.round(mainLayout.fontSize * 0.15)) : 0;
  const contentTextW = Math.max(
    mainLayout.maxLineWidth,
    secLayout && !(options?.preferTickerOnInfo && ltType === 'info') ? secLayout.maxLineWidth : 0,
    hasTag ? tagW : 0,
    options?.preferTickerOnInfo && ltType === 'info' ? Math.round(textColW * 0.78) : 0
  );

  // Adaptive bar width & height inside [boxX..boxX+boxWidth, boxY..boxY+boxHeight]
  const rawBarW = Math.ceil(
    padX * 2 +
      (hasSlot ? slotSize + slotGap : 0) +
      Math.min(textColW, Math.max(96, contentTextW + 12))
  );
  const barW = clamp(
    isCentered ? Math.max(rawBarW, Math.round(boxWidth * 0.68)) : rawBarW,
    Math.min(boxWidth, 160),
    boxWidth
  );

  const stackContentH =
    (hasTag ? tagH + tagGapY : 0) +
    mainLayout.totalHeight +
    (secLayout ? gapBetweenTexts + secLayout.totalHeight : 0);

  const rawBarH = Math.ceil(padY * 2 + Math.max(slotSize, stackContentH));
  const barH = clamp(rawBarH, Math.min(boxHeight, 68), boxHeight);

  // Align bar horizontally inside box according to anchorSide
  let barX = boxX + Math.round((boxWidth - barW) * 0.5);
  if (anchorSide === 'right') {
    barX = boxX + boxWidth - barW;
  } else if (anchorSide === 'left') {
    barX = boxX;
  }

  // Align bar vertically inside box based on anchor row
  let barY = boxY + Math.round((boxHeight - barH) * 0.5);
  if (ltAnchor.startsWith('top-')) {
    barY = boxY;
  } else if (ltAnchor.startsWith('bottom-')) {
    barY = boxY + boxHeight - barH;
  }

  // Slot coordinates inside bar
  const slotX =
    anchorSide === 'left'
      ? barX + padX
      : barX + barW - padX - slotSize;
  const slotY = barY + Math.round((barH - slotSize) * 0.5);

  // Text column X & W inside bar
  const innerTextColW = Math.max(60, barW - padX * 2 - (hasSlot ? slotSize + slotGap : 0));
  const textColX =
    anchorSide === 'left'
      ? barX + padX + (hasSlot ? slotSize + slotGap : 0)
      : barX + padX;

  const textBlockTopY = barY + Math.round((barH - stackContentH) * 0.5);

  // Reposition tag chip & layouts cleanly inside (textColX, textBlockTopY)
  let cursorY = textBlockTopY;
  let tagX = textColX;
  const tagY = cursorY;
  if (hasTag) {
    if (anchorSide === 'center') {
      tagX = textColX + Math.round((innerTextColW - tagW) * 0.5);
    } else if (anchorSide === 'right') {
      tagX = textColX + innerTextColW - tagW;
    } else {
      tagX = textColX;
    }
    cursorY += tagH + tagGapY;
  }

  // Re-layout / offset mainLayout & secLayout cleanly at final (textColX, cursorY)
  const finalMainLayout = layoutArabicQuote(ctx, {
    text: mainText,
    quotationMarks: 'none',
    fontFamily,
    fontWeight: fontSpec.defaultFontWeight,
    minFontSize: mainLayout.fontSize,
    maxFontSize: mainLayout.fontSize,
    fontSizeMultiplier: 1.0,
    lineHeightRatio: mainLayout.lineHeightRatio,
    boxX: textColX,
    boxY: cursorY,
    boxWidth: innerTextColW,
    boxHeight: Math.max(mainLayout.totalHeight + 4, 24),
    align: textAlignForLayout,
    direction,
    verticalAlign: 'top',
  });

  cursorY += finalMainLayout.totalHeight + gapBetweenTexts;

  const finalSecLayout =
    secLayout && secondaryText.length > 0
      ? layoutArabicQuote(ctx, {
          text: secondaryText,
          quotationMarks: 'none',
          fontFamily: secFontFamily,
          fontWeight: 500,
          minFontSize: secLayout.fontSize,
          maxFontSize: secLayout.fontSize,
          fontSizeMultiplier: 1.0,
          lineHeightRatio: secLayout.lineHeightRatio,
          boxX: textColX,
          boxY: cursorY,
          boxWidth: innerTextColW,
          boxHeight: Math.max(secLayout.totalHeight + 4, 20),
          align: textAlignForLayout,
          direction,
          verticalAlign: 'top',
        })
      : null;

  // Staggered progress curves (faster reverse exit)
  const {
    shapeStart,
    avatarStart,
    tagStart,
    mainTextStart,
    secondaryTextStart,
    enterEnd,
    exitStart,
    totalDuration,
  } = schedule;

  const exitSpan = Math.max(0.25, totalDuration - exitStart);
  const shapeExitStart = exitStart + exitSpan * 0.28;
  const avatarExitStart = exitStart + exitSpan * 0.16;
  const tagExitStart = exitStart + exitSpan * 0.12;
  const mainExitStart = exitStart + exitSpan * 0.05;
  const secExitStart = exitStart;

  const shapeP = computeEnvelope(
    t,
    shapeStart,
    Math.max(shapeStart + 0.22, enterEnd * 0.65),
    shapeExitStart,
    totalDuration,
    'cubic'
  );
  const avatarP = computeEnvelope(
    t,
    avatarStart,
    Math.max(avatarStart + 0.24, enterEnd * 0.8),
    avatarExitStart,
    totalDuration - exitSpan * 0.1,
    'cubic'
  );
  const tagP = computeEnvelope(
    t,
    tagStart,
    Math.max(tagStart + 0.2, enterEnd * 0.84),
    tagExitStart,
    totalDuration - exitSpan * 0.16,
    'cubic'
  );

  const mainLinesP = finalMainLayout.lines.map((_, idx) => {
    const ls = mainTextStart + idx * 0.07;
    const le = Math.max(ls + 0.22, Math.min(enterEnd, ls + 0.3));
    return computeEnvelope(t, ls, le, mainExitStart, totalDuration - exitSpan * 0.2, 'cubic');
  });

  const secLinesP = (finalSecLayout?.lines || []).map((_, idx) => {
    const ls = secondaryTextStart + idx * 0.06;
    const le = Math.max(ls + 0.2, Math.min(enterEnd, ls + 0.28));
    return computeEnvelope(t, ls, le, secExitStart, totalDuration - exitSpan * 0.25, 'cubic');
  });

  const overall = computeEnvelope(t, 0, enterEnd, exitStart, totalDuration, 'cubic');

  return {
    W,
    H,
    format,
    bgMode,
    isGreen,
    isBlack,
    ltType,
    ltAnchor,
    direction,
    mirror,
    anchorSide,
    mainText,
    secondaryText,
    tagText,
    chapterNumber,
    avatarEnabled,
    avatarShape,
    avatarSource,
    avatarCrop,
    fontFamily,
    secFontFamily,
    fontSizeMultiplier,
    seed: custom.seed ?? 1042,
    schedule,
    colors,
    geo: {
      boxX,
      boxY,
      boxWidth,
      boxHeight,
      barX,
      barY,
      barW,
      barH,
      padX,
      padY,
      hasSlot,
      slotType,
      slotX,
      slotY,
      slotSize,
      textColX,
      textColW: innerTextColW,
      tagChip: {
        visible: hasTag,
        text: tagText,
        x: tagX,
        y: tagY,
        w: tagW,
        h: tagH,
        fontSize: tagFontSize,
      },
      mainLayout: finalMainLayout,
      secLayout: finalSecLayout,
      secondaryRawText: secondaryText,
      isCentered,
      anchorSide,
    },
    prog: {
      shape: shapeP,
      avatar: avatarP,
      tag: tagP,
      mainLines: mainLinesP,
      secLines: secLinesP,
      isExiting: t > exitStart,
      overall,
    },
  };
}

/**
 * Draws a single positioned line using line-level RTL/LTR clip wipe (never per-character).
 */
export function drawLineWipeReveal(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  line: PositionedLine,
  layout: ArabicQuoteLayout,
  textColor: string,
  keywordColor: string,
  p: number,
  anchorSide: 'right' | 'left' | 'center'
): void {
  const cleanP = clamp(p, 0, 1);
  if (cleanP <= 0.01) return;

  ctx.save();
  if (cleanP < 0.999) {
    const clipTop = line.topY - layout.fontSize * 0.35;
    const clipH = layout.lineHeight + layout.fontSize * 0.7;
    const fullW = Math.max(8, line.width + 18);
    const clipW = fullW * cleanP;
    const clipX =
      anchorSide === 'left'
        ? line.leftX - 8
        : anchorSide === 'center'
          ? line.leftX + (fullW - clipW) * 0.5 - 8
          : line.rightX + 8 - clipW;
    ctx.beginPath();
    ctx.rect(clipX, clipTop, clipW, clipH);
    ctx.clip();
  }

  ctx.globalAlpha *= clamp(cleanP * 1.35, 0, 1);
  for (const w of line.words) {
    applyStudioCanvasTextProps(ctx, layout.fontFamily, layout.fontWeight, w.fontSize, layout.direction);
    ctx.fillStyle = w.isKeyword ? keywordColor : textColor;
    drawBidiWord(ctx, w.text, w.x, line.y, layout.direction);
  }
  ctx.restore();
}

/**
 * Draws a single positioned line sliding smoothly upward from a strict horizontal line mask.
 */
export function drawLineMaskSlideUp(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  line: PositionedLine,
  layout: ArabicQuoteLayout,
  textColor: string,
  keywordColor: string,
  p: number
): void {
  const cleanP = clamp(p, 0, 1);
  if (cleanP <= 0.01) return;

  const maskTop = line.topY - layout.fontSize * 0.25;
  const maskH = layout.lineHeight + layout.fontSize * 0.5;
  const shiftY = (1 - cleanP) * layout.lineHeight * 0.75;

  ctx.save();
  ctx.beginPath();
  ctx.rect(line.leftX - 16, maskTop, line.width + 32, maskH);
  ctx.clip();

  ctx.globalAlpha *= clamp(cleanP * 1.4, 0, 1);
  ctx.translate(0, shiftY);
  for (const w of line.words) {
    applyStudioCanvasTextProps(ctx, layout.fontFamily, layout.fontWeight, w.fontSize, layout.direction);
    ctx.fillStyle = w.isKeyword ? keywordColor : textColor;
    drawBidiWord(ctx, w.text, w.x, line.y, layout.direction);
  }
  ctx.restore();
}

/**
 * Draws circular or rounded-rect avatar photo (or canvas silhouette fallback) cleanly clipped.
 */
export function drawLowerThirdAvatar(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  scene: LowerThirdScene,
  opts?: {
    borderColor?: string;
    borderWidth?: number;
    scale?: number;
    alpha?: number;
    haloRing?: boolean;
  }
): void {
  const { slotX, slotY, slotSize } = scene.geo;
  const scale = opts?.scale ?? scene.prog.avatar;
  if (scale <= 0.02 || slotSize <= 0) return;

  const cx = slotX + slotSize * 0.5;
  const cy = slotY + slotSize * 0.5;
  const radius = scene.avatarShape === 'circle' ? slotSize * 0.5 : Math.max(8, slotSize * 0.22);

  ctx.save();
  ctx.shadowBlur = 0;
  ctx.globalAlpha *= opts?.alpha ?? clamp(scene.prog.avatar * 1.25, 0, 1);
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);

  // Delicate luminous outer ring in style/black modes (never outside silhouette on green mode)
  if (!scene.isGreen && opts?.haloRing !== false) {
    ctx.strokeStyle = hexToRgba(scene.colors.accent, 0.35);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(slotX - 4, slotY - 4, slotSize + 8, slotSize + 8, radius + 4);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.roundRect(slotX, slotY, slotSize, slotSize, radius);
  ctx.save();
  ctx.clip();
  const src = scene.avatarSource || getDefaultPortraitCanvas();
  drawCroppedImage(ctx, src, scene.avatarCrop, slotX, slotY, slotSize, slotSize);

  // Subtle top glass catchlight inside avatar frame (style mode only)
  if (!scene.isGreen) {
    const catchG = ctx.createLinearGradient(slotX, slotY, slotX, slotY + slotSize * 0.45);
    catchG.addColorStop(0, 'rgba(255,255,255,0.16)');
    catchG.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = catchG;
    ctx.fillRect(slotX, slotY, slotSize, slotSize * 0.45);
  }
  ctx.restore();

  const bw = opts?.borderWidth ?? 2.5;
  if (bw > 0) {
    ctx.strokeStyle = opts?.borderColor || scene.colors.accent;
    ctx.lineWidth = bw;
    ctx.beginPath();
    ctx.roundRect(slotX, slotY, slotSize, slotSize, radius);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Returns deterministic SceneEventTimes for any Lower Thirds style.
 */
export function getLowerThirdEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize,
  styleConfig: StyleMetadata
): SceneEventTimes {
  const scene = resolveLowerThirdScene(ctx, 0, content, timeline, custom, size, styleConfig, {
    mainMin: 26,
    mainMax: 44,
    secMin: 18,
    secMax: 26,
    openingMainMax: 60,
    defaultFontWeight: 700,
  });
  const sched = scene.schedule;
  const textTimes = [sched.mainTextStart];
  if (scene.secondaryText) {
    textTimes.push(sched.secondaryTextStart);
  }

  const keywordTimes: number[] = [];
  if (scene.geo.mainLayout.keywordGroups.length > 0) {
    keywordTimes.push(Number((sched.mainTextStart + 0.14).toFixed(3)));
  }
  if (scene.geo.secLayout && scene.geo.secLayout.keywordGroups.length > 0) {
    keywordTimes.push(Number((sched.secondaryTextStart + 0.12).toFixed(3)));
  }

  return {
    enterStart: 0.08,
    textTimes,
    keywordTimes,
    tagTime: scene.geo.tagChip.visible ? sched.tagStart : undefined,
  };
}
