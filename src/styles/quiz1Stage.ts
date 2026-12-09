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
  easeOutCubic,
  hexToRgba,
  lerp,
  mixHexColor,
  progress,
} from '../utils/math';
import { applyStudioCanvasTextProps, drawBidiWord } from '../utils/textLayout';
import {
  computeQuizQuestionLayout,
  drawQuizArabicTextLayout,
  drawQuizBackdrop,
  drawQuizConfettiBurst,
  drawQuizHeaderBadges,
  drawQuizQuestionImage,
  drawQuizResultMark,
  evaluateQuizFrameAtTime,
  getQuizEventTimes,
  hasQuizQuestionImage,
  QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
  QUIZ_COMMON_ALLOWED_FONTS,
  QuizStyleThemeConfig,
  resolveEffectiveQuizBackground,
  resolveQuizStyleColors,
} from './quizCore';

export const QUIZ_STAGE_THEME: QuizStyleThemeConfig = {
  id: 'quiz_stage',
  defaultAccent: '#F59E0B',
  defaultKeywordColor: '#FDE047',
  defaultFont: 'Cairo',
  defaultEnglishFont: 'Plus Jakarta Sans',
  minQuestionFont: 24,
  maxQuestionFont: 52,
  minOptionFont: 18,
  maxOptionFont: 34,
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#FBBF24',
    keyword: '#FDE047',
    surfaceBg: 'rgba(18, 22, 46, 0.25)',
    border: '#FBBF24',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const QUIZ_STAGE_CONFIG: StyleMetadata = {
  id: 'quiz_stage',
  mode: 'quiz',
  nameAr: 'مسرح المسابقات',
  nameEn: 'Game Stage',
  descriptionAr: 'ألواح سداسية بشارات ذهبية وإضاءة كاشفة نحو الإجابة الصحيحة',
  defaultAccent: QUIZ_STAGE_THEME.defaultAccent,
  defaultKeywordColor: QUIZ_STAGE_THEME.defaultKeywordColor,
  defaultQuoteFont: QUIZ_STAGE_THEME.defaultFont,
  defaultAuthorFont: 'Tajawal',
  defaultEnglishQuoteFont: QUIZ_STAGE_THEME.defaultEnglishFont,
  supportedBackgrounds: QUIZ_STAGE_THEME.supportedBackgrounds,
  recommendedBackground: QUIZ_STAGE_THEME.recommendedBackground,
  lightPalette: QUIZ_STAGE_THEME.lightPalette,
  allowedFonts: QUIZ_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
};

function traceHexPlatePath(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number
): void {
  const bevel = Math.min(h * 0.44, 24);
  const midY = y + h * 0.5;
  ctx.beginPath();
  ctx.moveTo(x + bevel, y);
  ctx.lineTo(x + w - bevel, y);
  ctx.lineTo(x + w, midY);
  ctx.lineTo(x + w - bevel, y + h);
  ctx.lineTo(x + bevel, y + h);
  ctx.lineTo(x, midY);
  ctx.closePath();
}

export const renderQuizStage: PureStyleRenderer = (
  ctx,
  t,
  content: QuoteContent,
  _timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
) => {
  const W = size.baseWidth;
  const H = size.baseHeight;
  const { bgMode } = resolveEffectiveQuizBackground(
    custom,
    QUIZ_STAGE_THEME.supportedBackgrounds
  );
  const colors = resolveQuizStyleColors(custom, QUIZ_STAGE_THEME, bgMode);
  const state = evaluateQuizFrameAtTime(t, custom, content);
  const q = state.activeQ.question;

  drawQuizBackdrop(ctx, 'quiz_stage', bgMode, W, H, {
    t,
    seed: custom.seed || 1042,
    accentColor: colors.accent,
    isFinal3Sec: state.isFinal3Sec,
  });

  const layout = computeQuizQuestionLayout(
    ctx,
    q,
    state.activeIndex,
    state.totalQuestions,
    custom,
    QUIZ_STAGE_THEME,
    size,
    hasQuizQuestionImage(content, q)
  );

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  // Subtle stage container in compact non-fullscreen green mode for clarity
  if (bgMode !== 'black' && layout.isCompact) {
    ctx.save();
    ctx.fillStyle = bgMode === 'green' ? '#140F33' : 'rgba(13, 10, 34, 0.72)';
    ctx.strokeStyle = bgMode === 'green' ? colors.accent : hexToRgba(colors.accent, 0.42);
    ctx.lineWidth = bgMode === 'green' ? 3 : 2;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Spotlight cone snapping onto correct plate on reveal (style mode only)
  const correctSlot = layout.optionSlots[q.correctIndex];
  if (bgMode === 'style' && state.isRevealed && correctSlot) {
    ctx.save();
    ctx.globalAlpha *= state.revealProgress * 0.75;
    const spotGrad = ctx.createRadialGradient(
      correctSlot.centerX,
      correctSlot.centerY,
      10,
      correctSlot.centerX,
      correctSlot.centerY,
      Math.max(correctSlot.w, correctSlot.h) * 0.95
    );
    spotGrad.addColorStop(0, hexToRgba(colors.correct, 0.36));
    spotGrad.addColorStop(0.55, hexToRgba(colors.accent, 0.14));
    spotGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = spotGrad;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Header progress & category chips
  drawQuizHeaderBadges(ctx, layout, {
    pillBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#1E1646'
          : 'rgba(255,255,255,0.09)',
    pillBorder: bgMode === 'black' ? colors.accent : hexToRgba(colors.accent, 0.55),
    pillText: '#F8FAFC',
    catBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? mixHexColor('#1E1646', colors.accent, 0.25)
          : hexToRgba(colors.accent, 0.2),
    catText: bgMode === 'green' ? '#FFFFFF' : colors.keyword,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Circular stage timer at top center
  {
    const { cx, cy, radius } = layout.timerPos;
    const timerColor = state.isFinal3Sec ? colors.wrong : colors.accent;
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);

    // Outer backing circle
    ctx.fillStyle =
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#120D2D'
          : 'rgba(11, 14, 34, 0.88)';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle =
      bgMode === 'green' ? '#312E81' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = Math.max(4, radius * 0.14);
    ctx.stroke();

    // Active countdown arc
    if (state.countdownFraction > 0.005) {
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * state.countdownFraction
      );
      ctx.strokeStyle = state.isRevealed ? colors.correct : timerColor;
      ctx.lineWidth = Math.max(5, radius * 0.16);
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Countdown numeral (digits only!)
    const numStr = String(state.countdownRemainingSec);
    applyStudioCanvasTextProps(
      ctx,
      'Cairo',
      800,
      Math.round(radius * 0.92),
      'ltr'
    );
    ctx.fillStyle = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, 0, 2);
    ctx.restore();
  }

  // Optional question image
  drawQuizQuestionImage(
    ctx,
    content,
    q,
    layout.imageRect,
    colors.accent,
    bgMode,
    state.questionFadeIn
  );

  // Question text panel + line-by-line fade + rise
  if (bgMode !== 'black') {
    ctx.save();
    const qb = layout.questionBoxRect;
    traceHexPlatePath(ctx, qb.x - 10, qb.y - 6, qb.w + 20, qb.h + 12);
    ctx.fillStyle = bgMode === 'green' ? '#19133F' : 'rgba(20, 18, 52, 0.84)';
    ctx.fill();
    ctx.strokeStyle = bgMode === 'green' ? colors.accent : hexToRgba(colors.accent, 0.65);
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: colors.textPrimary,
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
    lineStaggerSec: 0.13,
    lineDurSec: 0.34,
  });

  // Suspense dim overlay over unselected canvas before reveal
  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(4, 6, 16, ${state.suspenseDimAlpha.toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Glossy hexagonal option plates with gold letter badges
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = clamp(pop, 0, 1.15);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.78;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.045, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.955, state.revealProgress);
        optAlpha *= lerp(1, 0.42, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    // Hard offset shadow in green mode, crisp dark base in style mode
    if (bgMode === 'green') {
      ctx.save();
      ctx.translate(4, 5);
      traceHexPlatePath(ctx, slot.x, slot.y, slot.w, slot.h);
      ctx.fillStyle = '#0B081C';
      ctx.fill();
      ctx.restore();
    }

    traceHexPlatePath(ctx, slot.x, slot.y, slot.w, slot.h);
    if (bgMode === 'black') {
      ctx.fillStyle =
        state.isRevealed && isCorrect
          ? hexToRgba(colors.correct, 0.22)
          : 'rgba(0,0,0,0)';
    } else if (state.isRevealed && isCorrect) {
      ctx.fillStyle =
        bgMode === 'green'
          ? colors.correct
          : mixHexColor(colors.correct, '#0E172A', 0.25);
    } else if (bgMode === 'green') {
      ctx.fillStyle = '#1E1A47';
    } else {
      const plateGrad = ctx.createLinearGradient(slot.x, slot.y, slot.x, slot.y + slot.h);
      plateGrad.addColorStop(0, '#2B2462');
      plateGrad.addColorStop(0.48, '#1B1845');
      plateGrad.addColorStop(1, '#121030');
      ctx.fillStyle = plateGrad;
    }
    ctx.fill();

    // Glossy top sheen highlight strip (style mode only)
    if (bgMode === 'style') {
      ctx.save();
      traceHexPlatePath(ctx, slot.x + 2, slot.y + 2, slot.w - 4, slot.h * 0.48);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.restore();
    }

    // Border ring
    traceHexPlatePath(ctx, slot.x, slot.y, slot.w, slot.h);
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? colors.correct
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : colors.accent;
    ctx.lineWidth = state.isRevealed && isCorrect ? 3.5 : 2.2;
    ctx.stroke();

    // Gold letter badge inside hex plate (on RIGHT for RTL, LEFT for LTR)
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 20 : slot.x + slot.w - br - 20;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, br, 0, Math.PI * 2);
    ctx.fillStyle =
      state.isRevealed && isCorrect
        ? '#FFFFFF'
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : colors.accent;
    ctx.fill();

    if (state.isRevealed) {
      drawQuizResultMark(
        ctx,
        isCorrect ? 'check' : 'cross',
        badgeCx,
        badgeCy,
        br * 0.85,
        isCorrect ? colors.correct : '#FFFFFF',
        easeOutCubic(clamp(state.revealProgress * 1.4, 0, 1))
      );
    } else {
      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        800,
        Math.round(br * 1.05),
        'ltr'
      );
      ctx.fillStyle = '#0F172A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.markerText, badgeCx, badgeCy + 1);
    }

    // Option text (bidi safe)
    for (const line of slot.layout.lines) {
      for (const word of line.words) {
        applyStudioCanvasTextProps(
          ctx,
          slot.layout.fontFamily,
          700,
          word.fontSize,
          slot.layout.direction
        );
        ctx.fillStyle = '#FFFFFF';
        drawBidiWord(ctx, word.text, word.x, word.y, slot.layout.direction);
      }
    }

    ctx.restore();
  }

  // Confetti burst on correct answer (style & black ONLY)
  if (state.isRevealed && correctSlot) {
    drawQuizConfettiBurst(ctx, {
      originX: correctSlot.centerX,
      originY: correctSlot.centerY,
      spreadW: correctSlot.w,
      spreadH: correctSlot.h,
      elapsedSec: state.confettiTimeSec,
      seed: (custom.seed || 1042) + state.activeIndex * 41,
      bgMode,
      colors: [colors.correct, colors.accent, colors.keyword, '#FFFFFF'],
    });
  }

  // Optional explanation line after reveal
  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    if (bgMode !== 'black') {
      ctx.fillStyle = bgMode === 'green' ? '#17113A' : 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = bgMode === 'green' ? colors.correct : hexToRgba(colors.correct, 0.6);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(er.x, er.y, er.w, er.h, 12);
      ctx.fill();
      ctx.stroke();
    }
    drawQuizArabicTextLayout(ctx, layout.explanationLayout, {
      baseColor: '#F8FAFC',
      keywordColor: colors.keyword,
      t,
      revealStartSec: state.activeQ.explanationTime,
      instant: true,
    });
    ctx.restore();
  }

  ctx.restore();
};

export const getQuizStageEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_STAGE_THEME);
