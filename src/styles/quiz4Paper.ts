import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { getCachedQuizPaperSheet } from '../utils/assetCache';
import { clamp, easeOutCubic, hexToRgba, isGreenishColor, lerp } from '../utils/math';
import { combineSeed, mulberry32 } from '../utils/random';
import { applyStudioCanvasTextProps, drawBidiWord } from '../utils/textLayout';
import {
  computeQuizQuestionLayout,
  drawQuizArabicTextLayout,
  drawQuizBackdrop,
  drawQuizConfettiBurst,
  drawQuizHeaderBadges,
  drawQuizQuestionImage,
  evaluateQuizFrameAtTime,
  getQuizEventTimes,
  hasQuizQuestionImage,
  QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
  QUIZ_COMMON_ALLOWED_FONTS,
  QuizStyleThemeConfig,
  resolveEffectiveQuizBackground,
  resolveQuizStyleColors,
} from './quizCore';

export const QUIZ_PAPER_THEME: QuizStyleThemeConfig = {
  id: 'quiz_paper',
  defaultAccent: '#1D4ED8',
  defaultKeywordColor: '#B91C1C',
  defaultFont: 'Aref Ruqaa',
  defaultEnglishFont: 'Special Elite',
  minQuestionFont: 24,
  maxQuestionFont: 50,
  minOptionFont: 18,
  maxOptionFont: 32,
  lightPalette: {
    textPrimary: '#1E293B',
    textSecondary: '#475569',
    accent: '#1D4ED8',
    keyword: '#B91C1C',
  },
  supportedBackgrounds: ['style', 'green'],
  recommendedBackground: 'green',
};

export const QUIZ_PAPER_CONFIG: StyleMetadata = {
  id: 'quiz_paper',
  mode: 'quiz',
  nameAr: 'ورقة امتحان',
  nameEn: 'Exam Paper',
  descriptionAr: 'ورقة اختبار كريمية بخط رقعة وحبر أحمر يرسم دائرة حول الإجابة الصحيحة',
  defaultAccent: QUIZ_PAPER_THEME.defaultAccent,
  defaultKeywordColor: QUIZ_PAPER_THEME.defaultKeywordColor,
  defaultQuoteFont: QUIZ_PAPER_THEME.defaultFont,
  defaultAuthorFont: 'Katibeh',
  defaultEnglishQuoteFont: QUIZ_PAPER_THEME.defaultEnglishFont,
  supportedBackgrounds: QUIZ_PAPER_THEME.supportedBackgrounds,
  recommendedBackground: QUIZ_PAPER_THEME.recommendedBackground,
  lightPalette: QUIZ_PAPER_THEME.lightPalette,
  allowedFonts: QUIZ_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
};

/**
 * Draws a trimmed double-pass hand-drawn pen oval circling the correct option.
 */
function drawAnimatedRedPenCircle(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  penColor: string,
  drawFrac: number,
  seed: number
): void {
  const frac = clamp(drawFrac, 0, 1);
  if (frac <= 0.01) return;

  const rng = mulberry32(combineSeed(seed, 4801));
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  const rx = w * 0.5 + 8;
  const ry = h * 0.5 + 7;

  const drawPass = (passOffset: number, passProgress: number, lw: number, alpha: number) => {
    if (passProgress <= 0.01) return;
    const totalPts = 36;
    const drawCount = Math.max(2, Math.floor(totalPts * passProgress));
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.strokeStyle = penColor;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= drawCount; i++) {
      const u = i / totalPts;
      const ang = -Math.PI * 0.15 + u * Math.PI * 2.12;
      const jitX = (rng() - 0.5) * 3.5 + passOffset;
      const jitY = (rng() - 0.5) * 3.0 - passOffset * 0.6;
      const px = cx + Math.cos(ang) * rx + jitX;
      const py = cy + Math.sin(ang) * ry + jitY;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  };

  drawPass(0, clamp(frac * 1.45, 0, 1), 4.2, 0.94);
  if (frac > 0.45) {
    drawPass(2.5, clamp((frac - 0.45) / 0.55, 0, 1), 2.4, 0.65);
  }
}

export const renderQuizPaper: PureStyleRenderer = (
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
    QUIZ_PAPER_THEME.supportedBackgrounds
  );
  const colors = resolveQuizStyleColors(custom, QUIZ_PAPER_THEME, bgMode);
  const state = evaluateQuizFrameAtTime(t, custom, content);
  const q = state.activeQ.question;

  drawQuizBackdrop(ctx, 'quiz_paper', bgMode, W, H, {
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
    QUIZ_PAPER_THEME,
    size,
    hasQuizQuestionImage(content, q)
  );

  // Use classic red pen stroke unless user customized a non-green highlight or green-safe blue swap applies
  const rawCorrectWasGreen = isGreenishColor(custom.quizCorrectColor || '#22C55E');
  const penColor =
    bgMode === 'green' && rawCorrectWasGreen
      ? colors.correct // #2F6BFF in green mode if green was requested
      : '#DC2626';

  const paperTiltDeg = layout.isCompact ? -0.9 : -1.4;
  const paperTiltRad = (paperTiltDeg * Math.PI) / 180;
  const sheetCenterX = layout.boxX + layout.boxWidth * 0.5;
  const sheetCenterY = layout.boxY + layout.boxHeight * 0.5;

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  ctx.save();
  ctx.translate(sheetCenterX, sheetCenterY);
  ctx.rotate(paperTiltRad);
  ctx.translate(-sheetCenterX, -sheetCenterY);

  // Crisp paper shadow (hard offset in green mode, soft drop shadow in style mode)
  if (bgMode === 'style') {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#F9F3E1';
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  } else if (bgMode === 'green') {
    ctx.fillStyle = '#2B2318';
    ctx.fillRect(layout.boxX + 6, layout.boxY + 7, layout.boxWidth, layout.boxHeight);
  }

  const sheetCanvas = getCachedQuizPaperSheet(
    layout.boxWidth,
    layout.boxHeight,
    custom.seed || 1042,
    layout.direction === 'ltr',
    bgMode === 'green'
  );
  ctx.drawImage(sheetCanvas, layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);

  // Header badges styled like ink stamp on exam sheet
  drawQuizHeaderBadges(ctx, layout, {
    pillBg: 'rgba(29, 78, 216, 0.08)',
    pillBorder: '#1D4ED8',
    pillText: '#1E293B',
    catBg: 'rgba(185, 28, 28, 0.09)',
    catText: '#991B1B',
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Hand-drawn clock dial timer in header
  {
    const { cx, cy, radius } = layout.timerPos;
    const dialCol = state.isFinal3Sec ? '#DC2626' : '#1E293B';
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);

    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.strokeStyle = dialCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Sweeping clock hand / countdown arc
    if (state.countdownFraction > 0.005) {
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius - 5,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * state.countdownFraction
      );
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 3.5;
      ctx.stroke();
    }

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      700,
      Math.round(radius * 0.9),
      'ltr'
    );
    ctx.fillStyle = state.isFinal3Sec ? '#DC2626' : '#0F172A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.countdownRemainingSec), 0, 1);
    ctx.restore();
  }

  drawQuizQuestionImage(
    ctx,
    content,
    q,
    layout.imageRect,
    '#B91C1C',
    bgMode,
    state.questionFadeIn
  );

  // Handwritten-style ink question text on paper
  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: '#1E293B',
    keywordColor: colors.keyword,
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  // Options on exam paper
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optAlpha = clamp(pop, 0, 1);
    if (state.isSuspense) optAlpha *= 0.8;
    else if (state.isRevealed && !isCorrect) {
      optAlpha *= lerp(1, 0.52, state.revealProgress);
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    const s = clamp(pop, 0, 1.1) * (state.isRevealed && isCorrect ? lerp(1, 1.03, state.revealProgress) : 1);
    ctx.scale(s, s);
    ctx.translate(-slot.centerX, -slot.centerY);

    // Faint pencil box outline on exam sheet
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 10);
    ctx.fill();
    ctx.stroke();

    // Letter circle marker (a, b, c, d)
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 14 : slot.x + slot.w - br - 14;
    const badgeCy = slot.centerY;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, br * 0.9, 0, Math.PI * 2);
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 2;
    ctx.stroke();

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      700,
      Math.round(br * 0.95),
      'ltr'
    );
    ctx.fillStyle = '#1E293B';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(slot.markerText, badgeCx, badgeCy + 1);

    // Option text
    for (const line of slot.layout.lines) {
      for (const word of line.words) {
        applyStudioCanvasTextProps(
          ctx,
          slot.layout.fontFamily,
          700,
          word.fontSize,
          slot.layout.direction
        );
        ctx.fillStyle = '#0F172A';
        drawBidiWord(ctx, word.text, word.x, word.y, slot.layout.direction);
      }
    }

    // Animated red/blue pen circle on correct OR brisk cross-out strike on wrong!
    if (state.isRevealed) {
      const pAnim = easeOutCubic(clamp(state.revealProgress * 1.3, 0, 1));
      if (isCorrect) {
        drawAnimatedRedPenCircle(
          ctx,
          slot.x,
          slot.y,
          slot.w,
          slot.h,
          penColor,
          pAnim,
          (custom.seed || 1042) + state.activeIndex * 31
        );
      } else {
        // Cross out wrong option with slanted pen stroke
        ctx.save();
        ctx.strokeStyle = colors.wrong;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        const sx = slot.x + 14;
        const ex = lerp(sx, slot.x + slot.w - 14, pAnim);
        ctx.beginPath();
        ctx.moveTo(sx, slot.centerY + 4);
        ctx.lineTo(ex, slot.centerY - 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  // Confetti burst (style only — quiz_paper doesn't allow black & green hides particles)
  const correctSlot = layout.optionSlots[q.correctIndex];
  if (state.isRevealed && correctSlot) {
    drawQuizConfettiBurst(ctx, {
      originX: correctSlot.centerX,
      originY: correctSlot.centerY,
      spreadW: correctSlot.w,
      spreadH: correctSlot.h,
      elapsedSec: state.confettiTimeSec,
      seed: (custom.seed || 1042) + state.activeIndex * 71,
      bgMode,
      colors: [penColor, '#1D4ED8', '#F59E0B', '#B91C1C'],
      count: 20,
    });
  }

  // Teacher's margin note explanation after reveal
  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    ctx.fillStyle = hexToRgba(penColor, 0.08);
    ctx.strokeStyle = hexToRgba(penColor, 0.65);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(er.x, er.y, er.w, er.h, 8);
    ctx.fill();
    ctx.stroke();
    drawQuizArabicTextLayout(ctx, layout.explanationLayout, {
      baseColor: penColor,
      keywordColor: '#1E293B',
      t,
      revealStartSec: state.activeQ.explanationTime,
      instant: true,
    });
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
};

export const getQuizPaperEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_PAPER_THEME);
