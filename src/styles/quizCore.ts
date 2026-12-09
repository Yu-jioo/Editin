import {
  ArabicFontFamily,
  BackgroundMode,
  CropState,
  EnglishFontFamily,
  QuizMarkerType,
  QuizQuestionItem,
  QuizStyleId,
  QuoteContent,
  RenderSize,
  ResolvedTextDirection,
  SceneEventTimes,
  StyleCustomization,
  StyleLightPalette,
} from '../types';
import { drawCroppedImage } from '../utils/assetCache';
import {
  clamp,
  computeQuizSchedule,
  DEFAULT_QUIZ_CORRECT_COLOR,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_TIMING,
  DEFAULT_QUIZ_WRONG_COLOR,
  easeInCubic,
  easeOutBack,
  easeOutCubic,
  formatQuizMarker,
  getQuizPositionBox,
  hexToRgba,
  isGreenishColor,
  lerp,
  mixHexColor,
  progress,
  QUIZ_GREEN_SAFE_BLUE,
  resolveBackgroundMode,
  resolveQuizGreenSafeCorrectColor,
  resolveTextDirection,
  sanitizeQuizQuestions,
  ScheduledQuizQuestion,
  stripKeywordMarkers,
} from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import {
  applyStudioCanvasTextProps,
  ArabicQuoteLayout,
  drawBidiWord,
  layoutArabicQuote,
} from '../utils/textLayout';

export const QUIZ_COMMON_ALLOWED_FONTS: ArabicFontFamily[] = [
  'Cairo',
  'Readex Pro',
  'IBM Plex Sans Arabic',
  'Noto Kufi Arabic',
  'Noto Naskh Arabic',
  'Tajawal',
  'Amiri',
  'Aref Ruqaa',
  'Aref Ruqaa Ink',
  'Reem Kufi',
  'El Messiri',
  'Lalezar',
  'Rakkas',
  'Changa',
  'Almarai',
  'Almarai Bold',
  'Almarai ExtraBold',
  'Katibeh',
  'KOMission Black',
  'Zain Rounded instance mob',
  '29LT Azahar Display AL TN Trial Bold',
  'Lifta Swash Fixed Regular',
  'Palestine Regular',
];

export const QUIZ_COMMON_ALLOWED_ENGLISH_FONTS: EnglishFontFamily[] = [
  'Plus Jakarta Sans',
  'Outfit',
  'Manrope',
  'Lora',
  'Playfair Display',
  'Cormorant Garamond',
  'Cinzel',
  'Oswald',
  'Bebas Neue',
  'Special Elite',
  'Share Tech Mono',
  'VT323',
  'JetBrains Mono',
];

export interface QuizStyleThemeConfig {
  id: QuizStyleId;
  defaultAccent: string;
  defaultKeywordColor: string;
  defaultFont: ArabicFontFamily;
  defaultEnglishFont: EnglishFontFamily;
  minQuestionFont: number;
  maxQuestionFont: number;
  minOptionFont: number;
  maxOptionFont: number;
  lightPalette: StyleLightPalette;
  supportedBackgrounds: BackgroundMode[];
  recommendedBackground: BackgroundMode;
}

export function resolveQuizStyleColors(
  custom: StyleCustomization,
  cfg: QuizStyleThemeConfig,
  bgMode: BackgroundMode
): {
  accent: string;
  keyword: string;
  correct: string;
  wrong: string;
  textPrimary: string;
  textSecondary: string;
} {
  const safeGreenGuard = (hex: string, fallback: string) => {
    const c = (hex || '').trim() || fallback;
    if (bgMode === 'green' && isGreenishColor(c)) return fallback;
    return c;
  };

  const accent =
    bgMode === 'black'
      ? custom.accentColor || cfg.lightPalette.accent
      : safeGreenGuard(custom.accentColor || cfg.defaultAccent, QUIZ_GREEN_SAFE_BLUE);
  const keyword =
    bgMode === 'black'
      ? custom.keywordColor || cfg.lightPalette.keyword
      : safeGreenGuard(custom.keywordColor || cfg.defaultKeywordColor, '#FFD400');

  const rawCorrect = custom.quizCorrectColor || DEFAULT_QUIZ_CORRECT_COLOR;
  const correct = resolveQuizGreenSafeCorrectColor(rawCorrect, bgMode);
  const wrong = safeGreenGuard(
    custom.quizWrongColor || DEFAULT_QUIZ_WRONG_COLOR,
    '#EF4444'
  );

  const textPrimary =
    bgMode === 'black' ? cfg.lightPalette.textPrimary : '#F8FAFC';
  const textSecondary =
    bgMode === 'black' ? cfg.lightPalette.textSecondary : '#CBD5E1';

  return { accent, keyword, correct, wrong, textPrimary, textSecondary };
}

/**
 * Resolves Quiz background safely:
 * - Non-fullscreen positions disable 'style' background -> auto-fallback to 'green'
 * - Unsupported style backgrounds (e.g., quiz_paper 'black') fall back to 'green'
 */
export function resolveEffectiveQuizBackground(
  custom: StyleCustomization,
  supportedBackgrounds: BackgroundMode[] = ['style', 'green', 'black']
): {
  bgMode: BackgroundMode;
  isFullscreen: boolean;
} {
  const pos = custom.position || 'fullscreen';
  const boxInfo = getQuizPositionBox(pos, custom.format, 1920, 1080);
  const isFullscreen = boxInfo.effectivePosition === 'fullscreen';
  let bgMode = resolveBackgroundMode(custom);

  if (!isFullscreen && bgMode === 'style') {
    bgMode = 'green';
  }
  if (!supportedBackgrounds.includes(bgMode)) {
    bgMode = 'green';
  }
  return { bgMode, isFullscreen };
}

export function resolveQuizFont(
  custom: StyleCustomization,
  direction: ResolvedTextDirection,
  cfg: QuizStyleThemeConfig
): { family: string; weight: number } {
  if (direction === 'ltr') {
    const fam = custom.quoteFontOverride || cfg.defaultEnglishFont;
    return { family: fam, weight: 700 };
  }
  const fam = custom.quoteFontOverride || cfg.defaultFont;
  return { family: fam, weight: 700 };
}

export interface QuizComputedOptionSlot {
  index: number;
  text: string;
  markerText: string;
  x: number;
  y: number;
  w: number;
  h: number;
  layout: ArabicQuoteLayout;
  centerX: number;
  centerY: number;
}

export interface QuizQuestionLayoutResult {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'right' | 'left' | 'bottom' | 'fullscreen';
  isCompact: boolean;
  direction: ResolvedTextDirection;
  fontFamily: string;
  // Header area
  headerY: number;
  headerHeight: number;
  progressText: string;
  categoryText: string;
  showProgress: boolean;
  timerPos: {
    cx: number;
    cy: number;
    radius: number;
    barX: number;
    barY: number;
    barW: number;
    barH: number;
  };
  // Optional question image
  imageRect: { x: number; y: number; w: number; h: number } | null;
  // Question text
  questionLayout: ArabicQuoteLayout;
  questionBoxRect: { x: number; y: number; w: number; h: number };
  // Options grid
  optionSlots: QuizComputedOptionSlot[];
  optionFontSize: number;
  badgeRadius: number;
  // Explanation area
  explanationLayout: ArabicQuoteLayout | null;
  explanationRect: { x: number; y: number; w: number; h: number } | null;
}

/**
 * Computes deterministic, zero-overflow Quiz layout at final canvas size
 * across all 5 styles, 16:9 / 9:16 formats, compact/fullscreen positions, 2-4 options,
 * optional question image, and optional explanation.
 */
export function computeQuizQuestionLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  q: QuizQuestionItem,
  qIndex: number,
  totalQuestions: number,
  custom: StyleCustomization,
  cfg: QuizStyleThemeConfig,
  size: RenderSize,
  hasImage: boolean
): QuizQuestionLayoutResult {
  const W = size.baseWidth;
  const H = size.baseHeight;
  const pos = getQuizPositionBox(custom.position || 'fullscreen', custom.format, W, H);
  const { boxX, boxY, boxWidth, boxHeight, effectivePosition, isCompact } = pos;

  const combinedSample = `${q.questionText} ${q.options.join(' ')}`;
  const direction = resolveTextDirection(custom, combinedSample);
  const isLtr = direction === 'ltr';
  const fontSpec = resolveQuizFont(custom, direction, cfg);
  const markerType: QuizMarkerType = custom.quizMarkerType || 'arabic-letters';
  const showProgress = custom.quizShowProgress !== false;
  const progressText = isLtr
    ? `Question ${qIndex + 1} of ${totalQuestions}`
    : `سؤال ${qIndex + 1} من ${totalQuestions}`;
  const categoryText = (q.category || '').trim();
  const hasExplanation = Boolean((q.explanation || '').trim());

  const mult = clamp(custom.fontSizeMultiplier || 1.0, 0.7, 1.3);
  const isNarrow = boxWidth < 760 || custom.format === '9:16';
  const isBottomBand = effectivePosition === 'bottom';
  const scaleDownCompact = isBottomBand ? 0.68 : isCompact ? 0.82 : 1.0;

  const padX = Math.round(clamp(boxWidth * 0.042, 18, 52));
  const padY = Math.round(clamp(boxHeight * (isBottomBand ? 0.045 : 0.04), 14, 42));
  const innerX = boxX + padX;
  const innerW = Math.max(160, boxWidth - padX * 2);

  // Header & timer dimensions
  const timerStyleIsCircular =
    cfg.id === 'quiz_stage' || cfg.id === 'quiz_paper' || cfg.id === 'quiz_cinema';
  const headerH = isBottomBand
    ? Math.round(clamp(boxHeight * 0.16, 40, 62))
    : Math.round(clamp(boxHeight * (timerStyleIsCircular ? 0.15 : 0.115), 54, 134));
  const headerY = boxY + padY;

  const timerRadius = isBottomBand
    ? Math.round(headerH * 0.42)
    : Math.round(clamp(headerH * 0.44, 24, 58));
  const timerCx = timerStyleIsCircular
    ? cfg.id === 'quiz_paper'
      ? isLtr
        ? innerX + innerW - timerRadius - 8
        : innerX + timerRadius + 8
      : boxX + boxWidth * 0.5
    : isLtr
      ? innerX + innerW - timerRadius - 6
      : innerX + timerRadius + 6;
  const timerCy = headerY + headerH * 0.5;
  const barW = Math.max(120, innerW - (timerRadius * 2 + 22));
  const barH = Math.max(8, Math.round(headerH * 0.16));
  const barX = isLtr ? innerX : innerX + timerRadius * 2 + 22;
  const barY = timerCy - barH * 0.5;

  const contentTopY = headerY + headerH + Math.round(clamp(boxHeight * 0.02, 8, 22));
  const contentBottomY = boxY + boxHeight - padY;
  const availContentH = Math.max(120, contentBottomY - contentTopY);

  const optionCount = clamp(q.options.length, 2, 4);
  const useTwoCols = !isNarrow && (isBottomBand || optionCount >= 2);
  const numOptRows = useTwoCols ? Math.ceil(optionCount / 2) : optionCount;

  // Compute iterative shrink ratio if text + image + options + explanation exceed available height
  let fittedQuestionLayout: ArabicQuoteLayout | null = null;
  let fittedOptionSlots: QuizComputedOptionSlot[] = [];
  let fittedOptFont = 28;
  let fittedBadgeR = 20;
  let fittedExpLayout: ArabicQuoteLayout | null = null;
  let fittedExpRect: { x: number; y: number; w: number; h: number } | null = null;
  let fittedImageRect: { x: number; y: number; w: number; h: number } | null = null;
  let fittedQuestionBoxRect = { x: innerX, y: contentTopY, w: innerW, h: 80 };

  const attemptSteps = [1.0, 0.9, 0.82, 0.74, 0.66, 0.58];
  for (let aIdx = 0; aIdx < attemptSteps.length; aIdx++) {
    const shrink = attemptSteps[aIdx];

    // Image slot allocation (only when an actual uploaded image is active)
    let qBoxX = innerX;
    let qBoxW = innerW;
    let imgRect: { x: number; y: number; w: number; h: number } | null = null;
    const gapAfterQ = Math.round(clamp(availContentH * 0.032 * shrink, 8, 26));
    const optGapX = Math.round(clamp(innerW * 0.024, 12, 28));
    const optGapY = Math.round(clamp(availContentH * 0.024 * shrink, 8, 20));
    const expEstH = hasExplanation
      ? Math.round(clamp(availContentH * 0.14 * shrink, 38, 108))
      : 0;
    const gapBeforeExp = hasExplanation ? Math.round(clamp(availContentH * 0.022, 8, 18)) : 0;

    let qAreaMaxH = Math.round(availContentH * (isBottomBand ? 0.34 : 0.36));
    if (hasImage) {
      if (isBottomBand || (custom.format === '16:9' && !isNarrow)) {
        const imgW = Math.round(clamp(innerW * 0.25, 130, 320));
        const imgH = Math.round(clamp(qAreaMaxH * 0.95, 72, 240));
        imgRect = {
          x: isLtr ? innerX + innerW - imgW : innerX,
          y: contentTopY,
          w: imgW,
          h: imgH,
        };
        qBoxW = Math.max(160, innerW - imgW - 22);
        qBoxX = isLtr ? innerX : innerX + imgW + 22;
      } else {
        const imgH = Math.round(clamp(availContentH * 0.22 * shrink, 68, 220));
        const imgW = Math.round(clamp(imgH * 1.45, 110, innerW * 0.72));
        imgRect = {
          x: innerX + (innerW - imgW) * 0.5,
          y: contentTopY,
          w: imgW,
          h: imgH,
        };
        qAreaMaxH = Math.round(availContentH * 0.24);
      }
    }

    const qStartY =
      imgRect && !isBottomBand && !(custom.format === '16:9' && !isNarrow)
        ? imgRect.y + imgRect.h + 10
        : contentTopY;

    const qAlign: 'right' | 'center' | 'left' =
      imgRect && (isBottomBand || (custom.format === '16:9' && !isNarrow))
        ? isLtr
          ? 'left'
          : 'right'
        : 'center';

    const minQFont = Math.max(15, Math.round(cfg.minQuestionFont * scaleDownCompact * shrink));
    const maxQFont = Math.max(minQFont + 4, Math.round(cfg.maxQuestionFont * scaleDownCompact * shrink));

    const qLayout = layoutArabicQuote(ctx, {
      text: q.questionText,
      quotationMarks: 'none',
      fontFamily: fontSpec.family,
      fontWeight: fontSpec.weight,
      minFontSize: minQFont,
      maxFontSize: maxQFont,
      fontSizeMultiplier: mult,
      lineHeightRatio: 1.45,
      boxX: qBoxX,
      boxY: qStartY,
      boxWidth: qBoxW,
      boxHeight: Math.max(54, qAreaMaxH),
      align: qAlign,
      direction,
      verticalAlign: 'top',
    });

    const usedQuestionBottom = Math.max(
      qStartY + qLayout.totalHeight + 6,
      imgRect && (isBottomBand || (custom.format === '16:9' && !isNarrow))
        ? imgRect.y + imgRect.h
        : 0
    );

    const optionsTopY = usedQuestionBottom + gapAfterQ;
    const remainingForOptsAndExp = contentBottomY - optionsTopY - expEstH - gapBeforeExp;
    const rowH = Math.floor(
      Math.max(38, (remainingForOptsAndExp - optGapY * (numOptRows - 1)) / numOptRows)
    );
    const colW = useTwoCols ? Math.floor((innerW - optGapX) / 2) : innerW;

    const badgeR = Math.round(clamp(rowH * 0.3, 13, 28));
    const badgePad = badgeR * 2 + Math.round(clamp(colW * 0.04, 14, 34));
    const textAvailW = Math.max(80, colW - badgePad - 20);
    const minOptF = Math.max(13, Math.round(cfg.minOptionFont * scaleDownCompact * shrink));
    const maxOptF = Math.max(
      minOptF + 2,
      Math.round(cfg.maxOptionFont * scaleDownCompact * shrink)
    );

    const optLayouts: ArabicQuoteLayout[] = [];
    let maxOptLines = 1;
    let commonOptFont = maxOptF;
    for (let oi = 0; oi < optionCount; oi++) {
      const optL = layoutArabicQuote(ctx, {
        text: q.options[oi],
        quotationMarks: 'none',
        fontFamily: fontSpec.family,
        fontWeight: 700,
        minFontSize: minOptF,
        maxFontSize: maxOptF,
        fontSizeMultiplier: mult,
        lineHeightRatio: 1.32,
        boxX: 0,
        boxY: 0,
        boxWidth: textAvailW,
        boxHeight: Math.max(30, rowH - 12),
        align: isLtr ? 'left' : 'right',
        direction,
        verticalAlign: 'center',
      });
      optLayouts.push(optL);
      commonOptFont = Math.min(commonOptFont, optL.fontSize);
      maxOptLines = Math.max(maxOptLines, optL.lines.length);
    }

    // Re-layout any option cleanly at the smallest shared option font if needed
    const slots: QuizComputedOptionSlot[] = [];
    for (let oi = 0; oi < optionCount; oi++) {
      const row = useTwoCols ? Math.floor(oi / 2) : oi;
      // In RTL 2-col grid, column 0 sits on the RIGHT (index 0 = أ on right, ب on left!)
      const colRaw = useTwoCols ? oi % 2 : 0;
      const colVisual = useTwoCols && !isLtr ? 1 - colRaw : colRaw;
      const isLastOddInTwoCols = useTwoCols && optionCount === 3 && oi === 2;
      const slotW = colW;
      const slotX = isLastOddInTwoCols
        ? innerX + (innerW - slotW) * 0.5
        : innerX + colVisual * (colW + optGapX);
      const slotY = optionsTopY + row * (rowH + optGapY);

      const textBoxX = isLtr ? slotX + badgeR * 2 + 24 : slotX + 14;
      const textBoxW = Math.max(70, slotW - badgeR * 2 - 38);
      const reOptL = layoutArabicQuote(ctx, {
        text: q.options[oi],
        quotationMarks: 'none',
        fontFamily: fontSpec.family,
        fontWeight: 700,
        minFontSize: Math.min(minOptF, commonOptFont),
        maxFontSize: Math.max(minOptF, commonOptFont),
        fontSizeMultiplier: 1.0,
        lineHeightRatio: 1.3,
        boxX: textBoxX,
        boxY: slotY + 6,
        boxWidth: textBoxW,
        boxHeight: Math.max(28, rowH - 12),
        align: isLtr ? 'left' : 'right',
        direction,
        verticalAlign: 'center',
      });

      slots.push({
        index: oi,
        text: q.options[oi],
        markerText: formatQuizMarker(oi, markerType),
        x: slotX,
        y: slotY,
        w: slotW,
        h: rowH,
        layout: reOptL,
        centerX: slotX + slotW * 0.5,
        centerY: slotY + rowH * 0.5,
      });
    }

    const optsBottom = optionsTopY + numOptRows * rowH + (numOptRows - 1) * optGapY;
    let expLayout: ArabicQuoteLayout | null = null;
    let expRect: { x: number; y: number; w: number; h: number } | null = null;
    if (hasExplanation) {
      const expY = optsBottom + gapBeforeExp;
      const expH = Math.max(36, contentBottomY - expY);
      expRect = { x: innerX, y: expY, w: innerW, h: expH };
      expLayout = layoutArabicQuote(ctx, {
        text: q.explanation!,
        quotationMarks: 'none',
        fontFamily: fontSpec.family,
        fontWeight: 500,
        minFontSize: Math.max(12, Math.round(14 * scaleDownCompact)),
        maxFontSize: Math.max(16, Math.round(24 * scaleDownCompact * shrink)),
        fontSizeMultiplier: mult,
        lineHeightRatio: 1.38,
        boxX: innerX + 18,
        boxY: expY + 6,
        boxWidth: Math.max(120, innerW - 36),
        boxHeight: Math.max(26, expH - 12),
        align: 'center',
        direction,
        verticalAlign: 'center',
      });
    }

    const totalUsedBottom = expRect ? expRect.y + expRect.h : optsBottom;
    const fitsHeight = totalUsedBottom <= contentBottomY + 2 && rowH >= 40;

    fittedQuestionLayout = qLayout;
    fittedOptionSlots = slots;
    fittedOptFont = commonOptFont;
    fittedBadgeR = badgeR;
    fittedExpLayout = expLayout;
    fittedExpRect = expRect;
    fittedImageRect = imgRect;
    fittedQuestionBoxRect = {
      x: qBoxX,
      y: qStartY,
      w: qBoxW,
      h: Math.max(40, usedQuestionBottom - qStartY),
    };

    if (fitsHeight || aIdx === attemptSteps.length - 1) {
      break;
    }
  }

  return {
    boxX,
    boxY,
    boxWidth,
    boxHeight,
    effectivePosition,
    isCompact,
    direction,
    fontFamily: fontSpec.family,
    headerY,
    headerHeight: headerH,
    progressText,
    categoryText,
    showProgress,
    timerPos: {
      cx: timerCx,
      cy: timerCy,
      radius: timerRadius,
      barX,
      barY,
      barW,
      barH,
    },
    imageRect: fittedImageRect,
    questionLayout: fittedQuestionLayout!,
    questionBoxRect: fittedQuestionBoxRect,
    optionSlots: fittedOptionSlots,
    optionFontSize: fittedOptFont,
    badgeRadius: fittedBadgeR,
    explanationLayout: fittedExpLayout,
    explanationRect: fittedExpRect,
  };
}

export interface QuizActiveFrameState {
  schedule: ReturnType<typeof computeQuizSchedule>;
  activeQ: ScheduledQuizQuestion;
  activeIndex: number;
  totalQuestions: number;
  isCrossFadeOut: boolean;
  questionFadeIn: number;
  questionSlideOffset: number;
  sceneExitAlpha: number;
  countdownRemainingSec: number; // integer display countdown (N..0)
  countdownFraction: number; // 1.0 -> 0.0 smooth fill
  isCountdownActive: boolean;
  isFinal3Sec: boolean;
  pulseScale: number;
  shakeX: number;
  shakeY: number;
  isSuspense: boolean;
  suspenseDimAlpha: number;
  isRevealed: boolean;
  revealProgress: number; // 0..1 after revealTime
  explanationAlpha: number;
  optionPopProgress: number[]; // 0..1 per option (already back-eased)
  confettiTimeSec: number; // >= 0 after revealTime
}

/**
 * Evaluates all deterministic Quiz frame states as a pure function of `t`.
 */
export function evaluateQuizFrameAtTime(
  t: number,
  custom: StyleCustomization,
  content?: QuoteContent
): QuizActiveFrameState {
  const questions = sanitizeQuizQuestions(
    content?.quizQuestions ?? custom.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS
  );
  const timing = custom.quizTiming ?? DEFAULT_QUIZ_TIMING;
  const schedule = computeQuizSchedule(questions, timing);

  // Determine which question is visible at `t`
  let activeQ = schedule.questions[0];
  for (let i = 0; i < schedule.questions.length; i++) {
    const q = schedule.questions[i];
    if (t >= q.startTime) {
      activeQ = q;
    } else {
      break;
    }
  }

  // Incoming question slide+fade (0.42s from startTime)
  const enterP = progress(t, activeQ.startTime, activeQ.startTime + 0.42);
  const questionFadeIn = easeOutCubic(enterP);

  // Outgoing slide/fade during question transition or final clip exit
  let sceneExitAlpha = 1;
  let slideOutP = 0;
  if (t >= activeQ.exitStart) {
    const exitDur = Math.max(0.15, activeQ.exitEnd - activeQ.exitStart);
    slideOutP = easeInCubic(progress(t, activeQ.exitStart, activeQ.exitStart + exitDur));
    sceneExitAlpha = clamp(1 - slideOutP, 0, 1);
  }
  const questionSlideOffset =
    (1 - questionFadeIn) * 24 - slideOutP * 26;

  // Options pop in staggered (easeOutBack)
  const optionPopProgress = activeQ.optionTimes.map((optT) => {
    const p = progress(t, optT, optT + 0.34);
    return p <= 0 ? 0 : easeOutBack(p, 1.45);
  });

  // Countdown state
  let countdownRemainingSec = schedule.countdownDuration;
  let countdownFraction = 1;
  let isCountdownActive = false;
  if (t >= activeQ.countdownStart && t < activeQ.countdownEnd) {
    isCountdownActive = true;
    const rem = Math.max(0, activeQ.countdownEnd - t);
    countdownRemainingSec = clamp(Math.ceil(rem), 0, schedule.countdownDuration);
    countdownFraction = clamp(rem / schedule.countdownDuration, 0, 1);
  } else if (t >= activeQ.countdownEnd) {
    countdownRemainingSec = 0;
    countdownFraction = 0;
  }

  // Final 3 seconds pulse + seeded tiny shake
  const isFinal3Sec =
    isCountdownActive && countdownRemainingSec > 0 && countdownRemainingSec <= 3;
  let pulseScale = 1;
  let shakeX = 0;
  let shakeY = 0;
  if (isFinal3Sec) {
    const subSec = (t - activeQ.countdownStart) % 1;
    pulseScale = 1 + Math.sin(subSec * Math.PI) * 0.085;
    const frameBucket = Math.floor(t * 24);
    const rng = mulberry32(combineSeed(custom.seed || 1042, 4100 + frameBucket + activeQ.index * 97));
    shakeX = (rng() - 0.5) * 3.8;
    shakeY = (rng() - 0.5) * 3.8;
  }

  // Suspense beat [countdownEnd, revealTime)
  const isSuspense = t >= activeQ.suspenseStart && t < activeQ.revealTime;
  let suspenseDimAlpha = 0;
  if (isSuspense) {
    const sp = progress(t, activeQ.suspenseStart, activeQ.revealTime);
    suspenseDimAlpha = Math.sin(Math.min(1, sp * 1.35) * Math.PI * 0.5) * 0.24;
  }

  // Reveal state
  const isRevealed = t >= activeQ.revealTime;
  const revealProgress = isRevealed
    ? easeOutCubic(progress(t, activeQ.revealTime, activeQ.revealTime + 0.42))
    : 0;
  const explanationAlpha = isRevealed
    ? easeOutCubic(progress(t, activeQ.explanationTime, activeQ.explanationTime + 0.36))
    : 0;
  const confettiTimeSec = isRevealed ? Math.max(0, t - activeQ.revealTime) : -1;

  return {
    schedule,
    activeQ,
    activeIndex: activeQ.index,
    totalQuestions: schedule.questions.length,
    isCrossFadeOut: slideOutP > 0,
    questionFadeIn,
    questionSlideOffset,
    sceneExitAlpha,
    countdownRemainingSec,
    countdownFraction,
    isCountdownActive,
    isFinal3Sec,
    pulseScale,
    shakeX,
    shakeY,
    isSuspense,
    suspenseDimAlpha,
    isRevealed,
    revealProgress,
    explanationAlpha,
    optionPopProgress,
    confettiTimeSec,
  };
}

/**
 * Shared line-by-line fade + rise renderer for ArabicQuestion / Explanation text layouts.
 * Supports multi-line *keyword* highlights without splitting Arabic letters.
 */
export function drawQuizArabicTextLayout(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  layout: ArabicQuoteLayout,
  opts: {
    baseColor: string;
    keywordColor: string;
    keywordFillBg?: string;
    t: number;
    revealStartSec: number;
    lineStaggerSec?: number;
    lineDurSec?: number;
    instant?: boolean;
    maxAlpha?: number;
  }
): void {
  const maxAlpha = opts.maxAlpha ?? 1;
  if (maxAlpha <= 0.005) return;

  const lineStagger = opts.lineStaggerSec ?? 0.14;
  const lineDur = opts.lineDurSec ?? 0.34;

  for (let li = 0; li < layout.lines.length; li++) {
    const line = layout.lines[li];
    const lineStart = opts.revealStartSec + li * lineStagger;
    const p = opts.instant ? 1 : easeOutCubic(progress(opts.t, lineStart, lineStart + lineDur));
    if (p <= 0.005) continue;

    const riseY = opts.instant ? 0 : (1 - p) * 18;

    ctx.save();
    ctx.globalAlpha *= p * maxAlpha;
    ctx.translate(0, riseY);

    // Optional per-line keyword pill/marker highlight behind keyword words on this line
    if (opts.keywordFillBg) {
      for (const rect of layout.keywordLineRects) {
        if (rect.lineIndex !== li) continue;
        ctx.fillStyle = opts.keywordFillBg;
        ctx.beginPath();
        ctx.roundRect(
          rect.leftX - 8,
          rect.topY - 2,
          rect.width + 16,
          rect.bottomY - rect.topY + 4,
          6
        );
        ctx.fill();
      }
    }

    for (const word of line.words) {
      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        layout.fontWeight,
        word.fontSize,
        layout.direction
      );
      ctx.fillStyle = word.isKeyword ? opts.keywordColor : opts.baseColor;
      drawBidiWord(ctx, word.text, word.x, word.y, layout.direction);
    }

    ctx.restore();
  }
}

/**
 * Draws a crisp vector checkmark (✓) or X mark inside a given center/radius.
 */
export function drawQuizResultMark(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  kind: 'check' | 'cross',
  cx: number,
  cy: number,
  radius: number,
  color: string,
  drawProgress: number = 1,
  lineWidth?: number
): void {
  const p = clamp(drawProgress, 0, 1);
  if (p <= 0.01) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth ?? Math.max(2.5, radius * 0.28);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'check') {
    const x1 = cx - radius * 0.45;
    const y1 = cy + radius * 0.05;
    const x2 = cx - radius * 0.12;
    const y2 = cy + radius * 0.4;
    const x3 = cx + radius * 0.5;
    const y3 = cy - radius * 0.38;

    ctx.beginPath();
    ctx.moveTo(x1, y1);
    if (p < 0.4) {
      const k = p / 0.4;
      ctx.lineTo(lerp(x1, x2, k), lerp(y1, y2, k));
    } else {
      ctx.lineTo(x2, y2);
      const k = (p - 0.4) / 0.6;
      ctx.lineTo(lerp(x2, x3, k), lerp(y2, y3, k));
    }
    ctx.stroke();
  } else {
    const d = radius * 0.42;
    const seg1 = clamp(p * 2, 0, 1);
    const seg2 = clamp((p - 0.5) * 2, 0, 1);
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d);
    ctx.lineTo(lerp(cx - d, cx + d, seg1), lerp(cy - d, cy + d, seg1));
    ctx.stroke();
    if (seg2 > 0) {
      ctx.beginPath();
      ctx.moveTo(cx + d, cy - d);
      ctx.lineTo(lerp(cx + d, cx - d, seg2), lerp(cy - d, cy + d, seg2));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Deterministic confetti-like particle burst emitted from the revealed correct card.
 * ONLY rendered in 'style' or 'black' mode (never in 'green' chroma mode).
 */
export function drawQuizConfettiBurst(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  opts: {
    originX: number;
    originY: number;
    spreadW: number;
    spreadH: number;
    elapsedSec: number;
    seed: number;
    bgMode: BackgroundMode;
    colors: string[];
    count?: number;
  }
): void {
  if (opts.bgMode === 'green') return; // Strict green-mode rule: zero particles
  if (opts.elapsedSec < 0 || opts.elapsedSec > 1.7) return;

  const p = clamp(opts.elapsedSec / 1.45, 0, 1);
  const alpha = p < 0.12 ? p / 0.12 : 1 - easeInCubic((p - 0.12) / 0.88);
  if (alpha <= 0.01) return;

  const rng = mulberry32(combineSeed(opts.seed, 9311));
  const count = opts.count ?? 28;

  ctx.save();
  for (let i = 0; i < count; i++) {
    const startOffsetX = (rng() - 0.5) * opts.spreadW * 0.72;
    const startOffsetY = (rng() - 0.5) * opts.spreadH * 0.4;
    const angle = -Math.PI * 0.5 + (rng() - 0.5) * Math.PI * 1.45;
    const speed = 130 + rng() * 260;
    const gravity = 280;
    const rotSpeed = (rng() - 0.5) * 9;
    const w = 7 + rng() * 8;
    const h = 4 + rng() * 5;
    const isCircle = rng() > 0.65;
    const col = opts.colors[Math.floor(rng() * opts.colors.length)];

    const t = opts.elapsedSec;
    const px = opts.originX + startOffsetX + Math.cos(angle) * speed * t * 0.85;
    const py =
      opts.originY +
      startOffsetY +
      Math.sin(angle) * speed * t +
      0.5 * gravity * t * t;

    ctx.save();
    ctx.globalAlpha = clamp(alpha * 0.92, 0, 1);
    ctx.translate(px, py);
    ctx.rotate(rotSpeed * t);
    ctx.fillStyle = col;
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.38, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * Draws the optional cropped question image into `imageRect` with crisp rounded corners.
 */
export function drawQuizQuestionImage(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  q: QuizQuestionItem,
  rect: { x: number; y: number; w: number; h: number } | null,
  borderColor: string,
  bgMode: BackgroundMode,
  alpha: number = 1
): void {
  if (!rect || alpha <= 0.01) return;
  const media = content.quizMedia?.[q.id];
  if (!media?.source) return;

  const crop: CropState = q.imageCrop || media.crop || { zoom: 1, offsetX: 0, offsetY: 0 };

  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 14);
  ctx.save();
  ctx.clip();
  drawCroppedImage(ctx, media.source, crop, rect.x, rect.y, rect.w, rect.h);
  ctx.restore();

  ctx.strokeStyle = bgMode === 'green' ? borderColor : hexToRgba(borderColor, 0.72);
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * Shared Quiz Backdrop drawer handling style / green (#00FF00) / black (#000000).
 */
export function drawQuizBackdrop(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: QuizStyleId,
  bgMode: BackgroundMode,
  W: number,
  H: number,
  opts: {
    t: number;
    seed: number;
    accentColor: string;
    isFinal3Sec?: boolean;
    revealFlash?: number;
  }
): void {
  if (bgMode === 'green') {
    ctx.fillStyle = '#00FF00';
    ctx.fillRect(0, 0, W, H);
    return;
  }
  if (bgMode === 'black') {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    return;
  }

  if (styleId === 'quiz_stage') {
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.18, 20, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    grad.addColorStop(0, '#2B1659');
    grad.addColorStop(0.48, '#130D2E');
    grad.addColorStop(1, '#060814');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Soft architectural stage spotlight cones from top-left & top-right
    const sway = Math.sin(opts.t * 0.7) * W * 0.04;
    const drawBeam = (topX: number, botX: number, col: string) => {
      const bGrad = ctx.createLinearGradient(topX, 0, botX, H * 0.92);
      bGrad.addColorStop(0, hexToRgba(col, 0.22));
      bGrad.addColorStop(0.65, hexToRgba(col, 0.05));
      bGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(topX - W * 0.05, 0);
      ctx.lineTo(topX + W * 0.05, 0);
      ctx.lineTo(botX + W * 0.22, H);
      ctx.lineTo(botX - W * 0.22, H);
      ctx.closePath();
      ctx.fill();
    };
    drawBeam(W * 0.22, W * 0.36 + sway, '#A855F7');
    drawBeam(W * 0.78, W * 0.64 - sway, opts.accentColor);
    return;
  }

  if (styleId === 'quiz_cards') {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#F8FAFF');
    grad.addColorStop(0.55, '#F4F6FB');
    grad.addColorStop(1, '#E6ECF7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  if (styleId === 'quiz_blocks') {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1B1442');
    grad.addColorStop(0.55, '#131636');
    grad.addColorStop(1, '#0C0F24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric shapes drifting very gently in background
    const rng = mulberry32(combineSeed(opts.seed || 1042, 3101));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const bx = rng() * W;
      const by = rng() * H + Math.sin(opts.t * 0.6 + i) * 14;
      const sz = 44 + rng() * 80;
      if (i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(bx, by, sz * 0.5, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.strokeRect(bx - sz * 0.5, by - sz * 0.5, sz, sz);
      }
    }
    ctx.restore();
    return;
  }

  if (styleId === 'quiz_paper') {
    const desk = ctx.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    desk.addColorStop(0, '#333C4B');
    desk.addColorStop(0.65, '#1E242E');
    desk.addColorStop(1, '#12161D');
    ctx.fillStyle = desk;
    ctx.fillRect(0, 0, W, H);
    return;
  }

  // quiz_cinema
  const cin = ctx.createLinearGradient(0, 0, 0, H);
  cin.addColorStop(0, '#040508');
  cin.addColorStop(0.5, '#0B0F18');
  cin.addColorStop(1, '#040508');
  ctx.fillStyle = cin;
  ctx.fillRect(0, 0, W, H);
}

/**
 * Shared Quiz deterministic event times extractor used by SFX & scene analyzers.
 */
export function getQuizEventTimes(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  _timeline: unknown,
  custom: StyleCustomization,
  size: RenderSize,
  cfg: QuizStyleThemeConfig
): SceneEventTimes {
  const questions = sanitizeQuizQuestions(
    content?.quizQuestions ?? custom.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS
  );
  const schedule = computeQuizSchedule(questions, custom.quizTiming ?? DEFAULT_QUIZ_TIMING);

  const keywordTimes: number[] = [];
  for (let qi = 0; qi < schedule.questions.length; qi++) {
    const q = schedule.questions[qi];
    const hasImg = Boolean(content.quizMedia?.[q.question.id]?.source);
    const layout = computeQuizQuestionLayout(
      ctx,
      q.question,
      qi,
      schedule.questions.length,
      custom,
      cfg,
      size,
      hasImg
    );
    const seen = new Set<number>();
    for (const rect of layout.questionLayout.keywordLineRects) {
      if (seen.has(rect.groupId)) continue;
      seen.add(rect.groupId);
      const lineRevealStart = q.questionEnterTime + rect.lineIndex * 0.14;
      keywordTimes.push(Number((lineRevealStart + 0.18).toFixed(3)));
    }
  }

  return {
    enterStart: schedule.questions[0]?.questionEnterTime ?? 0.08,
    keywordTimes,
    questionTimes: schedule.questionTimes,
    optionTimes: schedule.optionTimes,
    tickTimes: schedule.tickTimes,
    countdownFinal3Flags: schedule.countdownFinal3Flags,
    suspenseTimes: schedule.suspenseTimes,
    revealTimes: schedule.revealTimes,
  };
}

/**
 * Draws the shared Category & Progress pill/badge row in Quiz header.
 * Keeps crisp zero-glow edges in Green Mode.
 */
export function drawQuizHeaderBadges(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  layout: QuizQuestionLayoutResult,
  opts: {
    pillBg: string;
    pillBorder: string;
    pillText: string;
    catBg: string;
    catText: string;
    alpha: number;
    bgMode: BackgroundMode;
  }
): void {
  if (opts.alpha <= 0.01) return;
  const isLtr = layout.direction === 'ltr';
  const fontSize = Math.round(clamp(layout.headerHeight * 0.24, 15, 24));
  const pillH = Math.round(fontSize * 1.85);
  const y = layout.headerY + (layout.headerHeight - pillH) * 0.5;
  const padStart = layout.boxX + Math.round(clamp(layout.boxWidth * 0.042, 18, 52));
  const padEnd = layout.boxX + layout.boxWidth - Math.round(clamp(layout.boxWidth * 0.042, 18, 52));

  const drawChip = (label: string, anchorRight: boolean, xEdge: number, bg: string, border: string, txt: string) => {
    ctx.save();
    ctx.globalAlpha *= opts.alpha;
    applyStudioCanvasTextProps(ctx, layout.fontFamily, 700, fontSize, layout.direction);
    const tw = ctx.measureText(label).width;
    const cw = tw + fontSize * 1.5;
    const cx = anchorRight ? xEdge - cw : xEdge;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(cx, y, cw, pillH, 10);
    ctx.fill();
    if (border) {
      ctx.strokeStyle = border;
      ctx.lineWidth = opts.bgMode === 'green' ? 2 : 1.5;
      ctx.stroke();
    }
    ctx.fillStyle = txt;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + cw * 0.5, y + pillH * 0.5 + 1);
    ctx.restore();
    return cw;
  };

  let nextEdge = isLtr ? padStart : padEnd;
  if (layout.showProgress) {
    const used = drawChip(
      layout.progressText,
      !isLtr,
      nextEdge,
      opts.pillBg,
      opts.pillBorder,
      opts.pillText
    );
    nextEdge += isLtr ? used + 12 : -(used + 12);
  }
  if (layout.categoryText) {
    drawChip(
      layout.categoryText,
      !isLtr,
      nextEdge,
      opts.catBg,
      opts.pillBorder,
      opts.catText
    );
  }
  void stripKeywordMarkers;
  void mixHexColor;
}

/**
 * Helper to check if a Quiz question has a user-attached image source.
 */
export function hasQuizQuestionImage(content: QuoteContent, q: QuizQuestionItem): boolean {
  return Boolean(content.quizMedia?.[q.id]?.source);
}
