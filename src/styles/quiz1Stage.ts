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
  descriptionAr: 'ألواح زجاجية سداسية بإطار ذهبي ومؤقت ثقافي هادئ نحو الإجابة الصحيحة',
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
  const bevel = Math.min(h * 0.42, 22);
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
    harmonizeBackground: custom.harmonizeBackground === true,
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

  const harmonizeBg = custom.harmonizeBackground === true;
  const stageHeaderCard = deriveHarmonizedCardPalette(colors.accent, {
    enabled: harmonizeBg,
    baseDarkHex: '#161A3A',
    alpha: 0.78,
  });

  // Refined stage amphitheater frame in compact layout
  if (bgMode !== 'black' && layout.isCompact) {
    drawQuizGlassPanel(
      ctx,
      () => {
        ctx.beginPath();
        ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 22);
      },
      {
        x: layout.boxX,
        y: layout.boxY,
        w: layout.boxWidth,
        h: layout.boxHeight,
        bgMode,
        accent: colors.accent,
        baseDarkHex: '#131538',
        harmonizeBackground: harmonizeBg,
        borderWidth: bgMode === 'green' ? 2.8 : 1.6,
        sheenAlpha: 0.06,
      }
    );
  }

  // Calm warm ambient halo behind revealed correct plate (style mode only)
  const correctSlot = layout.optionSlots[q.correctIndex];
  if (bgMode === 'style' && state.isRevealed && correctSlot) {
    ctx.save();
    ctx.globalAlpha *= state.revealProgress * 0.55;
    const spotGrad = ctx.createRadialGradient(
      correctSlot.centerX,
      correctSlot.centerY,
      8,
      correctSlot.centerX,
      correctSlot.centerY,
      Math.max(correctSlot.w, correctSlot.h) * 0.85
    );
    spotGrad.addColorStop(0, hexToRgba(colors.correct, 0.24));
    spotGrad.addColorStop(0.6, hexToRgba(colors.accent, 0.08));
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
          ? '#1A1C46'
          : harmonizeBg
            ? stageHeaderCard.fillMid
            : 'rgba(22, 26, 58, 0.72)',
    pillBorder: bgMode === 'black' ? colors.accent : hexToRgba(colors.accent, 0.52),
    pillText: '#F8FAFC',
    catBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? mixHexColor('#1A1C46', colors.accent, 0.24)
          : hexToRgba(colors.accent, 0.18),
    catText: bgMode === 'green' ? '#FFFFFF' : colors.keyword,
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Optical cultural circular dial timer at top center
  {
    const { cx, cy, radius } = layout.timerPos;
    const timerColor = state.isFinal3Sec ? colors.wrong : colors.accent;
    const activeDialColor = state.isRevealed ? colors.correct : timerColor;
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);

    // Outer architectural halo ring
    if (bgMode !== 'green') {
      ctx.beginPath();
      ctx.arc(0, 0, radius + 5, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(activeDialColor, 0.24);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    // Dial face
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    if (bgMode === 'black') {
      ctx.fillStyle = 'rgba(10, 14, 24, 0.25)';
    } else if (bgMode === 'green') {
      ctx.fillStyle = '#121536';
    } else {
      const dg = ctx.createRadialGradient(0, -radius * 0.28, 2, 0, 0, radius);
      dg.addColorStop(0, harmonizeBackdropHex('#222659', colors.accent, 0.65, harmonizeBg));
      dg.addColorStop(1, harmonizeBackdropHex('#0C0F29', colors.accent, 0.65, harmonizeBg));
      ctx.fillStyle = dg;
    }
    ctx.fill();

    // Base dial track
    ctx.strokeStyle =
      bgMode === 'green' ? '#313674' : 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = Math.max(3.5, radius * 0.12);
    ctx.stroke();

    // Subtle radial dial tick marks
    const tickCount = 12;
    ctx.strokeStyle =
      bgMode === 'green' ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1.2;
    for (let ti = 0; ti < tickCount; ti++) {
      const ang = (ti / tickCount) * Math.PI * 2 - Math.PI * 0.5;
      const rIn = radius * 0.74;
      const rOut = radius * 0.84;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
      ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
      ctx.stroke();
    }

    // Smooth dual-track active countdown arc
    if (state.countdownFraction > 0.005) {
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * state.countdownFraction
      );
      ctx.strokeStyle = activeDialColor;
      ctx.lineWidth = Math.max(4.2, radius * 0.145);
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Countdown numeral (digits only)
    const numStr = String(state.countdownRemainingSec);
    applyStudioCanvasTextProps(
      ctx,
      'Cairo',
      800,
      Math.round(radius * 0.88),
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

  // Hexagonal glass question plate
  if (bgMode !== 'black') {
    const qb = layout.questionBoxRect;
    const qx = qb.x - 10;
    const qy = qb.y - 6;
    const qw = qb.w + 20;
    const qh = qb.h + 12;
    drawQuizGlassPanel(
      ctx,
      () => traceHexPlatePath(ctx, qx, qy, qw, qh),
      {
        x: qx,
        y: qy,
        w: qw,
        h: qh,
        bgMode,
        accent: colors.accent,
        baseDarkHex: '#17153E',
        harmonizeBackground: harmonizeBg,
        borderWidth: bgMode === 'green' ? 2.4 : 1.7,
        sheenAlpha: 0.12,
      }
    );

    // Subtle upper cultural crown line on question glass plate (style mode)
    if (bgMode === 'style') {
      const bevel = Math.min(qh * 0.42, 22);
      ctx.save();
      const crownGrad = ctx.createLinearGradient(qx + bevel, qy, qx + qw - bevel, qy);
      crownGrad.addColorStop(0, 'rgba(255,255,255,0)');
      crownGrad.addColorStop(0.5, hexToRgba(colors.accent, 0.72));
      crownGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = crownGrad;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(qx + bevel + 12, qy + 1);
      ctx.lineTo(qx + qw - bevel - 12, qy + 1);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: colors.textPrimary,
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
    lineStaggerSec: 0.13,
    lineDurSec: 0.34,
  });

  // Gentle suspense veil before reveal
  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(6, 9, 24, ${(state.suspenseDimAlpha * 0.75).toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Luminous hexagonal glass option plates
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optScale = lerp(0.96, 1, pop);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.84;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.032, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.965, state.revealProgress);
        optAlpha *= lerp(1, 0.42, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    // Crisp hard offset backing in green mode only
    if (bgMode === 'green') {
      ctx.save();
      ctx.translate(3, 4);
      traceHexPlatePath(ctx, slot.x, slot.y, slot.w, slot.h);
      ctx.fillStyle = '#0A0D22';
      ctx.fill();
      ctx.restore();
    }

    drawQuizGlassPanel(
      ctx,
      () => traceHexPlatePath(ctx, slot.x, slot.y, slot.w, slot.h),
      {
        x: slot.x,
        y: slot.y,
        w: slot.w,
        h: slot.h,
        bgMode,
        accent: colors.accent,
        baseDarkHex: '#1A184A',
        harmonizeBackground: harmonizeBg,
        isHighlighted: state.isRevealed && isCorrect,
        highlightColor: colors.correct,
        isWrongDimmed: state.isRevealed && !isCorrect,
        wrongColor: colors.wrong,
        borderWidth: state.isRevealed && isCorrect ? 3.2 : 1.8,
        sheenAlpha: 0.11,
      }
    );

    // Refined jewel badge inside hex plate
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 20 : slot.x + slot.w - br - 20;
    const badgeCy = slot.centerY;

    // Outer concentric halo ring on badge
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, br + 3, 0, Math.PI * 2);
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? 'rgba(255,255,255,0.48)'
        : state.isRevealed && !isCorrect
          ? hexToRgba(colors.wrong, 0.35)
          : hexToRgba(colors.accent, 0.36);
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, br, 0, Math.PI * 2);
    if (state.isRevealed && isCorrect) {
      ctx.fillStyle = '#FFFFFF';
    } else if (state.isRevealed && !isCorrect) {
      ctx.fillStyle = colors.wrong;
    } else if (bgMode === 'green') {
      ctx.fillStyle = colors.accent;
    } else {
      const bgGrad = ctx.createLinearGradient(badgeCx, badgeCy - br, badgeCx, badgeCy + br);
      bgGrad.addColorStop(0, mixHexColor(colors.accent, '#FFF3C4', 0.26));
      bgGrad.addColorStop(1, mixHexColor(colors.accent, '#78350F', 0.18));
      ctx.fillStyle = bgGrad;
    }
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
        Math.round(br * 1.04),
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

  // Calm confetti burst on correct answer (style & black ONLY)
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

  // Optional explanation glass card after reveal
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
          baseDarkHex: '#121833',
          borderColor: bgMode === 'green' ? colors.correct : hexToRgba(colors.correct, 0.72),
          borderWidth: 1.8,
          sheenAlpha: 0.09,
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
};

export const getQuizStageEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_STAGE_THEME);
