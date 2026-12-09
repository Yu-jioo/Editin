import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { clamp, easeOutCubic, hexToRgba, lerp } from '../utils/math';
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

export const QUIZ_CARDS_THEME: QuizStyleThemeConfig = {
  id: 'quiz_cards',
  defaultAccent: '#2563EB',
  defaultKeywordColor: '#E11D48',
  defaultFont: 'IBM Plex Sans Arabic',
  defaultEnglishFont: 'Plus Jakarta Sans',
  minQuestionFont: 24,
  maxQuestionFont: 50,
  minOptionFont: 18,
  maxOptionFont: 32,
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    accent: '#60A5FA',
    keyword: '#FDE047',
    surfaceBg: 'rgba(255, 255, 255, 0.08)',
    border: '#60A5FA',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const QUIZ_CARDS_CONFIG: StyleMetadata = {
  id: 'quiz_cards',
  mode: 'quiz',
  nameAr: 'بطاقات عصرية',
  nameEn: 'Modern Cards',
  descriptionAr: 'بطاقات بيضاء نظيفة بشريط مؤقت خطي وظلال ناعمة حديثة',
  defaultAccent: QUIZ_CARDS_THEME.defaultAccent,
  defaultKeywordColor: QUIZ_CARDS_THEME.defaultKeywordColor,
  defaultQuoteFont: QUIZ_CARDS_THEME.defaultFont,
  defaultAuthorFont: 'Readex Pro',
  defaultEnglishQuoteFont: QUIZ_CARDS_THEME.defaultEnglishFont,
  supportedBackgrounds: QUIZ_CARDS_THEME.supportedBackgrounds,
  recommendedBackground: QUIZ_CARDS_THEME.recommendedBackground,
  lightPalette: QUIZ_CARDS_THEME.lightPalette,
  allowedFonts: QUIZ_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
};

export const renderQuizCards: PureStyleRenderer = (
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
    QUIZ_CARDS_THEME.supportedBackgrounds
  );
  const colors = resolveQuizStyleColors(custom, QUIZ_CARDS_THEME, bgMode);
  const state = evaluateQuizFrameAtTime(t, custom, content);
  const q = state.activeQ.question;

  drawQuizBackdrop(ctx, 'quiz_cards', bgMode, W, H, {
    t,
    seed: custom.seed || 1042,
    accentColor: colors.accent,
  });

  const layout = computeQuizQuestionLayout(
    ctx,
    q,
    state.activeIndex,
    state.totalQuestions,
    custom,
    QUIZ_CARDS_THEME,
    size,
    hasQuizQuestionImage(content, q)
  );

  const isLightUi = bgMode !== 'black';
  const mainTextCol = isLightUi ? '#0F172A' : '#FFFFFF';
  const cardSurface = isLightUi ? '#FFFFFF' : 'rgba(0,0,0,0)';
  const cardBorder = isLightUi ? '#E2E8F0' : colors.accent;

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  // Clean outer card container when compact on green
  if (bgMode === 'green' && layout.isCompact) {
    ctx.save();
    ctx.fillStyle = '#E8EDF6';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Header progress & category chips
  drawQuizHeaderBadges(ctx, layout, {
    pillBg: bgMode === 'black' ? 'transparent' : '#FFFFFF',
    pillBorder: bgMode === 'black' ? colors.accent : '#CBD5E1',
    pillText: isLightUi ? '#0F172A' : '#FFFFFF',
    catBg: bgMode === 'black' ? 'transparent' : hexToRgba(colors.accent, 0.14),
    catText: bgMode === 'black' ? colors.keyword : colors.accent,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Slim linear progress bar + crisp countdown pill
  {
    const { cx, cy, radius, barX, barY, barW, barH } = layout.timerPos;
    const barColor = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : colors.accent;

    // Linear bar spanning header
    const barTotalW = Math.max(80, Math.min(barW, layout.boxWidth * 0.42));
    const adjustedBarX =
      layout.direction === 'ltr'
        ? cx - radius - barTotalW - 14
        : cx + radius + 14;
    if (adjustedBarX > layout.boxX + 12 && adjustedBarX + barTotalW < layout.boxX + layout.boxWidth - 12) {
      ctx.save();
      ctx.fillStyle = bgMode === 'black' ? 'rgba(255,255,255,0.18)' : '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(adjustedBarX, barY, barTotalW, barH, barH * 0.5);
      ctx.fill();

      const fillW = Math.max(barH, barTotalW * state.countdownFraction);
      if (state.countdownFraction > 0.005) {
        ctx.fillStyle = barColor;
        ctx.beginPath();
        ctx.roundRect(
          layout.direction === 'ltr' ? adjustedBarX : adjustedBarX + barTotalW - fillW,
          barY,
          fillW,
          barH,
          barH * 0.5
        );
        ctx.fill();
      }
      ctx.restore();
    }

    // Numeric timer badge
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);
    ctx.fillStyle = bgMode === 'black' ? 'transparent' : barColor;
    ctx.strokeStyle = barColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(-radius, -radius * 0.72, radius * 2, radius * 1.44, 14);
    if (bgMode !== 'black') ctx.fill();
    ctx.stroke();

    applyStudioCanvasTextProps(
      ctx,
      'Plus Jakarta Sans',
      800,
      Math.round(radius * 0.85),
      'ltr'
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.countdownRemainingSec), 0, 1);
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

  // Question rounded white card
  if (bgMode !== 'black') {
    const qb = layout.questionBoxRect;
    ctx.save();
    if (bgMode === 'style') {
      ctx.shadowColor = 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 22;
      ctx.shadowOffsetY = 8;
    } else if (bgMode === 'green') {
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(qb.x - 6, qb.y - 2, qb.w + 16, qb.h + 12, 18);
      ctx.fill();
    }
    ctx.fillStyle = cardSurface;
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(qb.x - 10, qb.y - 6, qb.w + 20, qb.h + 12, 18);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.stroke();
    ctx.restore();
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: mainTextCol,
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  // Suspense beat dim
  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(15, 23, 42, ${(state.suspenseDimAlpha * 0.65).toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Option cards
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = clamp(pop, 0, 1.15);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.82;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.038, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.96, state.revealProgress);
        optAlpha *= lerp(1, 0.45, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    if (bgMode === 'style') {
      ctx.shadowColor = isCorrect && state.isRevealed
        ? hexToRgba(colors.correct, 0.25)
        : 'rgba(15, 23, 42, 0.07)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
    } else if (bgMode === 'green') {
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(slot.x + 3, slot.y + 4, slot.w, slot.h, 16);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 16);
    if (bgMode === 'black') {
      ctx.fillStyle =
        state.isRevealed && isCorrect
          ? hexToRgba(colors.correct, 0.24)
          : 'rgba(0,0,0,0)';
    } else if (state.isRevealed && isCorrect) {
      ctx.fillStyle = colors.correct;
    } else {
      ctx.fillStyle = '#FFFFFF';
    }
    ctx.fill();
    ctx.shadowBlur = 0;

    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? colors.correct
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : cardBorder;
    ctx.lineWidth = state.isRevealed ? 2.8 : 2;
    ctx.stroke();

    // Letter badge
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 10);
    if (state.isRevealed && isCorrect) {
      ctx.fillStyle = '#FFFFFF';
    } else if (state.isRevealed && !isCorrect) {
      ctx.fillStyle = hexToRgba(colors.wrong, 0.14);
    } else {
      ctx.fillStyle = hexToRgba(colors.accent, 0.12);
    }
    ctx.fill();

    if (state.isRevealed) {
      drawQuizResultMark(
        ctx,
        isCorrect ? 'check' : 'cross',
        badgeCx,
        badgeCy,
        br * 0.85,
        isCorrect ? colors.correct : colors.wrong,
        easeOutCubic(clamp(state.revealProgress * 1.4, 0, 1))
      );
    } else {
      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        800,
        Math.round(br * 1.02),
        'ltr'
      );
      ctx.fillStyle = bgMode === 'black' ? '#FFFFFF' : colors.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.markerText, badgeCx, badgeCy + 1);
    }

    const optTextCol =
      bgMode === 'black'
        ? '#FFFFFF'
        : state.isRevealed && isCorrect
          ? '#FFFFFF'
          : '#0F172A';
    for (const line of slot.layout.lines) {
      for (const word of line.words) {
        applyStudioCanvasTextProps(
          ctx,
          slot.layout.fontFamily,
          700,
          word.fontSize,
          slot.layout.direction
        );
        ctx.fillStyle = optTextCol;
        drawBidiWord(ctx, word.text, word.x, word.y, slot.layout.direction);
      }
    }

    ctx.restore();
  }

  // Confetti burst (style & black only)
  const correctSlot = layout.optionSlots[q.correctIndex];
  if (state.isRevealed && correctSlot) {
    drawQuizConfettiBurst(ctx, {
      originX: correctSlot.centerX,
      originY: correctSlot.centerY,
      spreadW: correctSlot.w,
      spreadH: correctSlot.h,
      elapsedSec: state.confettiTimeSec,
      seed: (custom.seed || 1042) + state.activeIndex * 53,
      bgMode,
      colors: [colors.correct, colors.accent, colors.keyword, '#38BDF8'],
    });
  }

  // Explanation card
  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    if (bgMode !== 'black') {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = colors.correct;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(er.x, er.y, er.w, er.h, 14);
      ctx.fill();
      ctx.stroke();
    }
    drawQuizArabicTextLayout(ctx, layout.explanationLayout, {
      baseColor: isLightUi ? '#1E293B' : '#FFFFFF',
      keywordColor: colors.keyword,
      t,
      revealStartSec: state.activeQ.explanationTime,
      instant: true,
    });
    ctx.restore();
  }

  ctx.restore();
};

export const getQuizCardsEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_CARDS_THEME);
