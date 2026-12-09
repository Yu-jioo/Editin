import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedFilmGrainTile } from '../utils/assetCache';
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

export const QUIZ_CINEMA_THEME: QuizStyleThemeConfig = {
  id: 'quiz_cinema',
  defaultAccent: '#F59E0B',
  defaultKeywordColor: '#FDE047',
  defaultFont: 'Reem Kufi',
  defaultEnglishFont: 'Cinzel',
  minQuestionFont: 24,
  maxQuestionFont: 52,
  minOptionFont: 18,
  maxOptionFont: 32,
  lightPalette: {
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    accent: '#FBBF24',
    keyword: '#FDE047',
    surfaceBg: 'rgba(0,0,0,0)',
    border: '#FBBF24',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const QUIZ_CINEMA_CONFIG: StyleMetadata = {
  id: 'quiz_cinema',
  mode: 'quiz',
  nameAr: 'سينمائي',
  nameEn: 'Cinematic',
  descriptionAr: 'إطار سينمائي عريض مع عداد رقمي ضخم ونبضة ضوئية كاشفة عند الجواب',
  defaultAccent: QUIZ_CINEMA_THEME.defaultAccent,
  defaultKeywordColor: QUIZ_CINEMA_THEME.defaultKeywordColor,
  defaultQuoteFont: QUIZ_CINEMA_THEME.defaultFont,
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: QUIZ_CINEMA_THEME.defaultEnglishFont,
  supportedBackgrounds: QUIZ_CINEMA_THEME.supportedBackgrounds,
  recommendedBackground: QUIZ_CINEMA_THEME.recommendedBackground,
  lightPalette: QUIZ_CINEMA_THEME.lightPalette,
  allowedFonts: QUIZ_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
};

export const renderQuizCinema: PureStyleRenderer = (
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
    QUIZ_CINEMA_THEME.supportedBackgrounds
  );
  const colors = resolveQuizStyleColors(custom, QUIZ_CINEMA_THEME, bgMode);
  const state = evaluateQuizFrameAtTime(t, custom, content);
  const q = state.activeQ.question;

  drawQuizBackdrop(ctx, 'quiz_cinema', bgMode, W, H, {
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
    QUIZ_CINEMA_THEME,
    size,
    hasQuizQuestionImage(content, q)
  );

  // Subtle heartbeat vignette in style mode (pulses softly in final 3 seconds)
  if (bgMode === 'style') {
    const heartbeat = state.isFinal3Sec ? 0.55 + Math.sin(t * Math.PI * 2) * 0.25 : 0.42;
    const vig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.5,
      Math.min(W, H) * 0.25,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(
      1,
      state.isFinal3Sec
        ? hexToRgba(colors.wrong, heartbeat * 0.42)
        : `rgba(0, 0, 0, ${heartbeat.toFixed(2)})`
    );
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // Letterbox cinema bars in style mode (4.5% top/bottom)
  if (bgMode === 'style') {
    const barH = Math.round(H * 0.045);
    ctx.fillStyle = '#020305';
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
    ctx.strokeStyle = hexToRgba(colors.accent, 0.25);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, barH);
    ctx.lineTo(W, barH);
    ctx.moveTo(0, H - barH);
    ctx.lineTo(W, H - barH);
    ctx.stroke();
  }

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  if (bgMode === 'green' && layout.isCompact) {
    ctx.save();
    ctx.fillStyle = '#090C14';
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  drawQuizHeaderBadges(ctx, layout, {
    pillBg: bgMode === 'black' ? 'transparent' : 'rgba(15, 23, 42, 0.85)',
    pillBorder: hexToRgba(colors.accent, 0.7),
    pillText: '#F8FAFC',
    catBg: bgMode === 'black' ? 'transparent' : hexToRgba(colors.accent, 0.16),
    catText: colors.accent,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Huge thin cinema countdown numeral + slim ring
  {
    const { cx, cy, radius } = layout.timerPos;
    const tCol = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : colors.accent;
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (state.countdownFraction > 0.005) {
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * state.countdownFraction
      );
      ctx.strokeStyle = tCol;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    applyStudioCanvasTextProps(
      ctx,
      'Outfit',
      300,
      Math.round(radius * 1.15),
      'ltr'
    );
    ctx.fillStyle = state.isFinal3Sec ? colors.wrong : '#F8FAFC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.countdownRemainingSec), 0, 2);
    ctx.restore();
  }

  drawQuizQuestionImage(
    ctx,
    content,
    q,
    layout.imageRect,
    colors.accent,
    bgMode,
    state.questionFadeIn
  );

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: '#F8FAFC',
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${state.suspenseDimAlpha.toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Outlined cinema lines with letter markers & sweeping light beam on reveal
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = clamp(pop, 0, 1.12);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.72;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.04, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.96, state.revealProgress);
        optAlpha *= lerp(1, 0.35, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 8);
    ctx.fillStyle =
      bgMode === 'black'
        ? state.isRevealed && isCorrect
          ? hexToRgba(colors.correct, 0.2)
          : 'rgba(0,0,0,0)'
        : bgMode === 'green'
          ? state.isRevealed && isCorrect
            ? colors.correct
            : '#0B0F19'
          : state.isRevealed && isCorrect
            ? hexToRgba(colors.correct, 0.24)
            : 'rgba(15, 23, 42, 0.56)';
    ctx.fill();

    // Sweeping light beam across correct cinema option line on reveal (style/black only)
    if (state.isRevealed && isCorrect && bgMode !== 'green') {
      ctx.save();
      ctx.clip();
      const beamX = lerp(slot.x - slot.w * 0.4, slot.x + slot.w * 1.1, state.revealProgress);
      const beam = ctx.createLinearGradient(beamX, slot.y, beamX + slot.w * 0.45, slot.y);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(0.5, hexToRgba(colors.correct, 0.42));
      beam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 8);
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? colors.correct
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : hexToRgba(colors.accent, 0.78);
    ctx.lineWidth = state.isRevealed && isCorrect ? 2.8 : 1.6;
    ctx.stroke();

    // Outlined letter marker box
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 6);
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? '#FFFFFF'
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : colors.accent;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    if (state.isRevealed) {
      drawQuizResultMark(
        ctx,
        isCorrect ? 'check' : 'cross',
        badgeCx,
        badgeCy,
        br * 0.85,
        isCorrect ? '#FFFFFF' : colors.wrong,
        easeOutCubic(clamp(state.revealProgress * 1.4, 0, 1))
      );
    } else {
      applyStudioCanvasTextProps(
        ctx,
        layout.fontFamily,
        700,
        Math.round(br * 0.98),
        'ltr'
      );
      ctx.fillStyle = colors.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slot.markerText, badgeCx, badgeCy + 1);
    }

    for (const line of slot.layout.lines) {
      for (const word of line.words) {
        applyStudioCanvasTextProps(
          ctx,
          slot.layout.fontFamily,
          700,
          word.fontSize,
          slot.layout.direction
        );
        ctx.fillStyle = '#F8FAFC';
        drawBidiWord(ctx, word.text, word.x, word.y, slot.layout.direction);
      }
    }

    ctx.restore();
  }

  const correctSlot = layout.optionSlots[q.correctIndex];
  if (state.isRevealed && correctSlot) {
    drawQuizConfettiBurst(ctx, {
      originX: correctSlot.centerX,
      originY: correctSlot.centerY,
      spreadW: correctSlot.w,
      spreadH: correctSlot.h,
      elapsedSec: state.confettiTimeSec,
      seed: (custom.seed || 1042) + state.activeIndex * 83,
      bgMode,
      colors: [colors.correct, colors.accent, '#FFFFFF', '#FDE047'],
      count: 24,
    });
  }

  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    ctx.strokeStyle = hexToRgba(colors.correct, 0.72);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(er.x, er.y, er.w, er.h, 8);
    if (bgMode !== 'black') {
      ctx.fillStyle = bgMode === 'green' ? '#0B0F19' : 'rgba(10, 14, 24, 0.85)';
      ctx.fill();
    }
    ctx.stroke();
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

  // Subtle deterministic film grain overlay in style mode only
  if (bgMode === 'style') {
    const tile = getCachedFilmGrainTile(Math.floor(t * 24), custom.seed || 1042);
    ctx.save();
    ctx.globalAlpha = 0.28;
    ctx.drawImage(tile, 0, 0, W, H);
    ctx.restore();
  }
};

export const getQuizCinemaEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_CINEMA_THEME);
