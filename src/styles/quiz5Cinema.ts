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
import { clamp, easeOutCubic, hexToRgba, isSplitScreenActive, lerp } from '../utils/math';
import { applyStudioCanvasTextProps, drawBidiWord } from '../utils/textLayout';
import { deriveHarmonizedCardPalette, harmonizeBackdropHex } from '../utils/themeHarmony';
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
  descriptionAr: 'إطار وثائقي عريض بألواح زجاجية داكنة وعداد دقيق وكشف انسيابي هادئ',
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
    harmonizeBackground: custom.harmonizeBackground === true,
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

  // Calm documentary vignette in style mode (steady, no harsh heartbeat strobing)
  if (bgMode === 'style') {
    const vig = ctx.createRadialGradient(
      W * 0.5,
      H * 0.5,
      Math.min(W, H) * 0.28,
      W * 0.5,
      H * 0.5,
      Math.max(W, H) * 0.75
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(
      1,
      state.isFinal3Sec
        ? hexToRgba(colors.wrong, 0.2)
        : 'rgba(2, 4, 10, 0.42)'
    );
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, W, H);
  }

  // Letterbox cinema bars in style mode (4.5% top/bottom) with soft gold edge hairlines (hidden in Split Screen)
  if (bgMode === 'style' && !isSplitScreenActive(custom)) {
    const barH = Math.round(H * 0.045);
    ctx.fillStyle = '#03050A';
    ctx.fillRect(0, 0, W, barH);
    ctx.fillRect(0, H - barH, W, barH);
    const lineGrad = ctx.createLinearGradient(0, 0, W, 0);
    lineGrad.addColorStop(0, 'rgba(255,255,255,0)');
    lineGrad.addColorStop(0.5, hexToRgba(colors.accent, 0.38));
    lineGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = lineGrad;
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
    ctx.fillStyle = '#0B101D';
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 12);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  const harmonizeBg = custom.harmonizeBackground === true;
  const cinemaHeaderCard = deriveHarmonizedCardPalette(colors.accent, {
    enabled: harmonizeBg,
    baseDarkHex: '#0D1322',
    alpha: 0.84,
  });

  drawQuizHeaderBadges(ctx, layout, {
    pillBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#11182C'
          : harmonizeBg
            ? cinemaHeaderCard.fillMid
            : 'rgba(13, 19, 34, 0.82)',
    pillBorder: hexToRgba(colors.accent, 0.62),
    pillText: '#F8FAFC',
    catBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#1B243D'
          : hexToRgba(colors.accent, 0.16),
    catText: colors.accent,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Ultra-slim optical documentary countdown dial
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

    // Subtle dark glass backing
    if (bgMode !== 'black') {
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.fillStyle =
        bgMode === 'green'
          ? '#0C1220'
          : hexToRgba(harmonizeBackdropHex('#0A0E1A', colors.accent, 0.55, harmonizeBg), 0.78);
      ctx.fill();
    }

    // Outer optical hairline ring
    if (bgMode !== 'green') {
      ctx.beginPath();
      ctx.arc(0, 0, radius + 4, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(tCol, 0.25);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Fine optical ticks
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    for (let ti = 0; ti < 12; ti++) {
      const ang = (ti / 12) * Math.PI * 2 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * radius * 0.78, Math.sin(ang) * radius * 0.78);
      ctx.lineTo(Math.cos(ang) * radius * 0.88, Math.sin(ang) * radius * 0.88);
      ctx.stroke();
    }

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
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    applyStudioCanvasTextProps(
      ctx,
      'Outfit',
      300,
      Math.round(radius * 1.12),
      'ltr'
    );
    ctx.fillStyle = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : '#F8FAFC';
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

  // Sleek framed documentary glass question panel + subtle corner hairlines
  {
    const qb = layout.questionBoxRect;
    const qx = qb.x - 12;
    const qy = qb.y - 6;
    const qw = qb.w + 24;
    const qh = qb.h + 12;
    if (bgMode !== 'black') {
      drawQuizGlassPanel(
        ctx,
        () => {
          ctx.beginPath();
          ctx.roundRect(qx, qy, qw, qh, 10);
        },
        {
          x: qx,
          y: qy,
          w: qw,
          h: qh,
          bgMode,
          accent: colors.accent,
          baseDarkHex: '#0C1220',
          harmonizeBackground: harmonizeBg,
          borderWidth: bgMode === 'green' ? 2 : 1.2,
          sheenAlpha: 0.08,
        }
      );
    }

    // Subtle precision corner bracket ticks (style & black)
    if (bgMode !== 'green') {
      const tick = 14;
      ctx.save();
      ctx.strokeStyle = hexToRgba(colors.accent, 0.72);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(qx, qy + tick);
      ctx.lineTo(qx, qy);
      ctx.lineTo(qx + tick, qy);
      // Top-right
      ctx.moveTo(qx + qw - tick, qy);
      ctx.lineTo(qx + qw, qy);
      ctx.lineTo(qx + qw, qy + tick);
      // Bottom-left
      ctx.moveTo(qx, qy + qh - tick);
      ctx.lineTo(qx, qy + qh);
      ctx.lineTo(qx + tick, qy + qh);
      // Bottom-right
      ctx.moveTo(qx + qw - tick, qy + qh);
      ctx.lineTo(qx + qw, qy + qh);
      ctx.lineTo(qx + qw, qy + qh - tick);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: '#F8FAFC',
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${(state.suspenseDimAlpha * 0.75).toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Documentary noir glass option strips with calm silk sheen on reveal
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = lerp(0.96, 1, pop);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.8;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.03, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.965, state.revealProgress);
        optAlpha *= lerp(1, 0.38, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    drawQuizGlassPanel(
      ctx,
      () => {
        ctx.beginPath();
        ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 10);
      },
      {
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        bgMode,
        accent: colors.accent,
        baseDarkHex: '#0D1322',
        harmonizeBackground: harmonizeBg,
        isHighlighted: state.isRevealed && isCorrect,
        highlightColor: colors.correct,
        isWrongDimmed: state.isRevealed && !isCorrect,
        wrongColor: colors.wrong,
        borderWidth: state.isRevealed && isCorrect ? 2.6 : 1.5,
        sheenAlpha: 0.09,
      }
    );

    // Calm silk highlight sweep across revealed answer (style/black only, never glaring)
    if (state.isRevealed && isCorrect && bgMode !== 'green') {
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 10);
      ctx.clip();
      const beamX = lerp(slot.x - slot.w * 0.45, slot.x + slot.w * 1.15, state.revealProgress);
      const beam = ctx.createLinearGradient(beamX, slot.y, beamX + slot.w * 0.48, slot.y);
      beam.addColorStop(0, 'rgba(255,255,255,0)');
      beam.addColorStop(0.5, hexToRgba(colors.correct, 0.18));
      beam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beam;
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      ctx.restore();
    }

    // Outlined letter marker box
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 7);
    ctx.fillStyle =
      state.isRevealed && isCorrect
        ? 'rgba(255,255,255,0.16)'
        : bgMode === 'green'
          ? '#162038'
          : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? '#FFFFFF'
        : state.isRevealed && !isCorrect
          ? colors.wrong
          : hexToRgba(colors.accent, 0.85);
    ctx.lineWidth = 1.6;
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
      count: 18,
    });
  }

  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    if (bgMode !== 'black') {
      drawQuizGlassPanel(
        ctx,
        () => {
          ctx.beginPath();
          ctx.roundRect(er.x, er.y, er.w, er.h, 10);
        },
        {
          x: er.x,
          y: er.y,
          w: er.w,
          h: er.h,
          bgMode,
          accent: colors.correct,
          baseDarkHex: '#0A0F1C',
          borderColor: bgMode === 'green' ? colors.correct : hexToRgba(colors.correct, 0.75),
          borderWidth: 1.6,
        }
      );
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

  // Subtle deterministic film grain overlay in style mode only
  if (bgMode === 'style') {
    const tile = getCachedFilmGrainTile(Math.floor(t * 24), custom.seed || 1042);
    ctx.save();
    ctx.globalAlpha = 0.22;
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
