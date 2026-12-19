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
} from '../utils/math';
import { applyStudioCanvasTextProps, drawBidiWord } from '../utils/textLayout';
import { deriveHarmonizedCardPalette } from '../utils/themeHarmony';
import {
  computeQuizQuestionLayout,
  drawQuizArabicTextLayout,
  drawQuizBackdrop,
  drawQuizConfettiBurst,
  drawQuizGlassPanel,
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
  descriptionAr: 'لوحات زجاجية نهارية مصقولة بعمق ناعم وشريط مؤقت انسيابي أنيق',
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
    harmonizeBackground: custom.harmonizeBackground === true,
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

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  // Clean outer frosted frame when compact on green
  if (bgMode === 'green' && layout.isCompact) {
    ctx.save();
    ctx.fillStyle = '#EEF3FB';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 22);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const harmonizeBg = custom.harmonizeBackground === true;
  const lightCard = deriveHarmonizedCardPalette(colors.accent, {
    isLight: true,
    enabled: harmonizeBg,
    alpha: 0.94,
  });

  // Header progress & category chips
  drawQuizHeaderBadges(ctx, layout, {
    pillBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#FFFFFF'
          : harmonizeBg
            ? lightCard.fillStart
            : 'rgba(255, 255, 255, 0.88)',
    pillBorder:
      bgMode === 'black'
        ? colors.accent
        : bgMode === 'style' && harmonizeBg
          ? lightCard.borderMid
          : '#CBD5E1',
    pillText: isLightUi ? '#0F172A' : '#FFFFFF',
    catBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? mixHexColor('#FFFFFF', colors.accent, 0.14)
          : hexToRgba(colors.accent, 0.12),
    catText: bgMode === 'black' ? colors.keyword : colors.accent,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Sleek linear timer track + frosted gradient countdown pill
  {
    const { cx, cy, radius, barY, barW, barH } = layout.timerPos;
    const barColor = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : colors.accent;

    const barTotalW = Math.max(80, Math.min(barW, layout.boxWidth * 0.42));
    const adjustedBarX =
      layout.direction === 'ltr'
        ? cx - radius - barTotalW - 14
        : cx + radius + 14;
    if (
      adjustedBarX > layout.boxX + 12 &&
      adjustedBarX + barTotalW < layout.boxX + layout.boxWidth - 12
    ) {
      ctx.save();
      ctx.fillStyle =
        bgMode === 'black'
          ? 'rgba(255,255,255,0.16)'
          : bgMode === 'green'
            ? '#CBD5E1'
            : 'rgba(148, 163, 184, 0.34)';
      ctx.beginPath();
      ctx.roundRect(adjustedBarX, barY, barTotalW, barH, barH * 0.5);
      ctx.fill();

      const fillW = Math.max(barH, barTotalW * state.countdownFraction);
      if (state.countdownFraction > 0.005) {
        const fx =
          layout.direction === 'ltr'
            ? adjustedBarX
            : adjustedBarX + barTotalW - fillW;
        const barGrad = ctx.createLinearGradient(fx, barY, fx + fillW, barY);
        barGrad.addColorStop(0, mixHexColor(barColor, '#FFFFFF', 0.18));
        barGrad.addColorStop(1, barColor);
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(fx, barY, fillW, barH, barH * 0.5);
        ctx.fill();
      }
      ctx.restore();
    }

    // Numeric timer badge
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);
    if (bgMode === 'black') {
      ctx.fillStyle = 'transparent';
    } else if (bgMode === 'green') {
      ctx.fillStyle = barColor;
    } else {
      const pg = ctx.createLinearGradient(0, -radius * 0.72, 0, radius * 0.72);
      pg.addColorStop(0, mixHexColor(barColor, '#FFFFFF', 0.16));
      pg.addColorStop(1, barColor);
      ctx.fillStyle = pg;
    }
    ctx.strokeStyle =
      bgMode === 'style' ? 'rgba(255,255,255,0.55)' : barColor;
    ctx.lineWidth = bgMode === 'black' ? 2.2 : 1.6;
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

  // Frosted pearl glass question card
  if (bgMode !== 'black') {
    const qb = layout.questionBoxRect;
    const qx = qb.x - 10;
    const qy = qb.y - 6;
    const qw = qb.w + 20;
    const qh = qb.h + 12;

    if (bgMode === 'style') {
      ctx.save();
      ctx.shadowColor = harmonizeBg ? lightCard.shadowTint : 'rgba(15, 23, 42, 0.08)';
      ctx.shadowBlur = 18;
      ctx.shadowOffsetY = 6;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(qx, qy, qw, qh, 20);
      ctx.fill();
      ctx.restore();
    } else if (bgMode === 'green') {
      ctx.save();
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(qx + 3, qy + 4, qw, qh, 20);
      ctx.fill();
      ctx.restore();
    }

    drawQuizGlassPanel(
      ctx,
      () => {
        ctx.beginPath();
        ctx.roundRect(qx, qy, qw, qh, 20);
      },
      {
        x: qx,
        y: qy,
        w: qw,
        h: qh,
        bgMode,
        accent: colors.accent,
        isLightTheme: true,
        harmonizeBackground: harmonizeBg,
        borderColor: bgMode === 'green' ? '#CBD5E1' : undefined,
        borderWidth: 1.6,
      }
    );

    // Subtle top editorial accent bar inside question panel
    ctx.save();
    const accentW = Math.min(qw * 0.24, 110);
    const accentX = qx + (qw - accentW) * 0.5;
    ctx.fillStyle = bgMode === 'green' ? colors.accent : hexToRgba(colors.accent, 0.72);
    ctx.beginPath();
    ctx.roundRect(accentX, qy + 2, accentW, 3.5, 2);
    ctx.fill();
    ctx.restore();
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: mainTextCol,
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  // Gentle suspense veil
  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(15, 23, 42, ${(state.suspenseDimAlpha * 0.45).toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Frosted pearl glass option cards
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = lerp(0.96, 1, pop);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.85;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.03, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.965, state.revealProgress);
        optAlpha *= lerp(1, 0.46, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    if (bgMode === 'style') {
      ctx.save();
      ctx.shadowColor =
        isCorrect && state.isRevealed
          ? hexToRgba(colors.correct, 0.22)
          : harmonizeBg
            ? lightCard.shadowTint
            : 'rgba(15, 23, 42, 0.06)';
      ctx.shadowBlur = 16;
      ctx.shadowOffsetY = 5;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 16);
      ctx.fill();
      ctx.restore();
    } else if (bgMode === 'green') {
      ctx.save();
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.roundRect(slot.x + 2, slot.y + 3, slot.w, slot.h, 16);
      ctx.fill();
      ctx.restore();
    }

    drawQuizGlassPanel(
      ctx,
      () => {
        ctx.beginPath();
        ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 16);
      },
      {
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        bgMode,
        accent: colors.accent,
        isLightTheme: true,
        harmonizeBackground: harmonizeBg,
        isHighlighted: state.isRevealed && isCorrect,
        highlightColor: colors.correct,
        isWrongDimmed: state.isRevealed && !isCorrect,
        wrongColor: colors.wrong,
        borderWidth: state.isRevealed ? 2.4 : 1.6,
      }
    );

    // Letter badge with subtle frosted rim
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 11);
    if (state.isRevealed && isCorrect) {
      ctx.fillStyle = '#FFFFFF';
    } else if (state.isRevealed && !isCorrect) {
      ctx.fillStyle = hexToRgba(colors.wrong, 0.14);
    } else {
      ctx.fillStyle =
        bgMode === 'green'
          ? mixHexColor('#FFFFFF', colors.accent, 0.15)
          : hexToRgba(colors.accent, 0.11);
    }
    ctx.fill();

    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? 'rgba(255,255,255,0.6)'
        : state.isRevealed && !isCorrect
          ? hexToRgba(colors.wrong, 0.35)
          : hexToRgba(colors.accent, 0.25);
    ctx.lineWidth = 1.2;
    ctx.stroke();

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

  // Calm confetti burst (style & black only)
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

  // Frosted pearl explanation card with RTL/LTR start-edge accent bar
  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    if (bgMode !== 'black') {
      drawQuizGlassPanel(
        ctx,
        () => {
          ctx.beginPath();
          ctx.roundRect(er.x, er.y, er.w, er.h, 14);
        },
        {
          x: er.x,
          y: er.y,
          w: er.w,
          h: er.h,
          bgMode,
          accent: colors.correct,
          isLightTheme: true,
          borderColor: colors.correct,
          borderWidth: 1.8,
        }
      );

      // Clean vertical accent ribbon on reading start side
      ctx.fillStyle = colors.correct;
      const barW = 4.5;
      const barX = isLtr ? er.x + 8 : er.x + er.w - 8 - barW;
      ctx.beginPath();
      ctx.roundRect(barX, er.y + 8, barW, Math.max(12, er.h - 16), 3);
      ctx.fill();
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
