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
import { clamp, easeOutCubic, hexToRgba, isGreenishColor, lerp, mixHexColor } from '../utils/math';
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
  descriptionAr: 'مخطوطة كريمية مصقولة بساعة نحاسية وقلم حبر يطوّق الإجابة الصحيحة',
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
    harmonizeBackground: custom.harmonizeBackground === true,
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

  // Use classic red pen stroke unless green-safe blue swap applies in green mode
  const rawCorrectWasGreen = isGreenishColor(custom.quizCorrectColor || '#22C55E');
  const penColor =
    bgMode === 'green' && rawCorrectWasGreen
      ? colors.correct // #2F6BFF in green mode if green was requested
      : '#DC2626';

  const paperTiltDeg = layout.isCompact ? -0.9 : -1.35;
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

  // Archival paper shadow (strictly zero shadowBlur in green mode)
  if (bgMode === 'style') {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.42)';
    ctx.shadowBlur = 28;
    ctx.shadowOffsetY = 12;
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

  const harmonizeBg = custom.harmonizeBackground === true;
  // Subtle brass archival corner seal border on paper sheet (gently harmonized with accent in style mode)
  ctx.save();
  ctx.strokeStyle =
    bgMode === 'green'
      ? '#D4C3A1'
      : harmonizeBg
        ? hexToRgba(mixHexColor('#B4915F', colors.accent, 0.28), 0.44)
        : 'rgba(180, 145, 95, 0.42)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(
    layout.boxX + 8,
    layout.boxY + 8,
    layout.boxWidth - 16,
    layout.boxHeight - 16
  );
  ctx.restore();

  // Header badges styled like refined archival ink stamps
  drawQuizHeaderBadges(ctx, layout, {
    pillBg:
      bgMode === 'green'
        ? '#EEF2FF'
        : hexToRgba(harmonizeBg ? colors.accent : '#1D4ED8', 0.08),
    pillBorder: harmonizeBg && bgMode === 'style' ? colors.accent : '#1D4ED8',
    pillText: '#1E293B',
    catBg: bgMode === 'green' ? '#FEF2F2' : 'rgba(185, 28, 28, 0.09)',
    catText: '#991B1B',
    alpha: state.questionFadeIn,
    bgMode,
  });

  // Brass pocket-watch dial timer in header
  {
    const { cx, cy, radius } = layout.timerPos;
    const dialCol = state.isFinal3Sec ? '#DC2626' : '#92400E';
    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);

    // Outer brass bezel ring
    ctx.beginPath();
    ctx.arc(0, 0, radius + 3.5, 0, Math.PI * 2);
    ctx.strokeStyle = bgMode === 'green' ? '#B45309' : 'rgba(180, 83, 9, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Cream dial face
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    if (bgMode === 'green') {
      ctx.fillStyle = '#FFFDF7';
    } else {
      const df = ctx.createRadialGradient(0, -radius * 0.2, 2, 0, 0, radius);
      df.addColorStop(0, '#FFFDF7');
      df.addColorStop(1, '#F5EBD4');
      ctx.fillStyle = df;
    }
    ctx.fill();
    ctx.strokeStyle = dialCol;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // 12 subtle pocket-watch dial ticks
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.28)';
    ctx.lineWidth = 1.2;
    for (let ti = 0; ti < 12; ti++) {
      const ang = (ti / 12) * Math.PI * 2 - Math.PI * 0.5;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * radius * 0.72, Math.sin(ang) * radius * 0.72);
      ctx.lineTo(Math.cos(ang) * radius * 0.84, Math.sin(ang) * radius * 0.84);
      ctx.stroke();
    }

    // Smooth sweeping ink arc
    if (state.countdownFraction > 0.005) {
      ctx.beginPath();
      ctx.arc(
        0,
        0,
        radius - 4.5,
        -Math.PI * 0.5,
        -Math.PI * 0.5 + Math.PI * 2 * state.countdownFraction
      );
      ctx.strokeStyle = penColor;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      700,
      Math.round(radius * 0.88),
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

  // Vellum glass option strips on exam sheet
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    let optAlpha = clamp(pop, 0, 1);
    if (state.isSuspense) optAlpha *= 0.85;
    else if (state.isRevealed && !isCorrect) {
      optAlpha *= lerp(1, 0.52, state.revealProgress);
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    const s =
      lerp(0.96, 1, pop) *
      (state.isRevealed && isCorrect ? lerp(1, 1.028, state.revealProgress) : 1);
    ctx.scale(s, s);
    ctx.translate(-slot.centerX, -slot.centerY);

    // Translucent vellum card over ruled sheet (100% opaque cream in green mode)
    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 11);
    if (bgMode === 'green') {
      ctx.fillStyle =
        state.isRevealed && isCorrect ? '#F0F6FF' : '#FFFDF9';
    } else {
      const vg = ctx.createLinearGradient(slot.x, slot.y, slot.x, slot.y + slot.h);
      vg.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
      vg.addColorStop(1, 'rgba(252, 248, 236, 0.62)');
      ctx.fillStyle = vg;
    }
    ctx.fill();

    // Subtle top specular hairline on vellum
    if (bgMode === 'style') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.fillRect(slot.x + 8, slot.y + 1, Math.max(0, slot.w - 16), 1.5);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 11);
    ctx.strokeStyle =
      state.isRevealed && isCorrect
        ? penColor
        : bgMode === 'green'
          ? '#CBD5E1'
          : 'rgba(100, 116, 139, 0.36)';
    ctx.lineWidth = state.isRevealed && isCorrect ? 2.2 : 1.5;
    ctx.stroke();

    // Crisp letter circle marker
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 14 : slot.x + slot.w - br - 14;
    const badgeCy = slot.centerY;
    ctx.beginPath();
    ctx.arc(badgeCx, badgeCy, br * 0.88, 0, Math.PI * 2);
    ctx.fillStyle =
      bgMode === 'green'
        ? state.isRevealed && isCorrect
          ? penColor
          : '#EFF4FB'
        : state.isRevealed && isCorrect
          ? hexToRgba(penColor, 0.14)
          : 'rgba(29, 78, 216, 0.08)';
    ctx.fill();
    ctx.strokeStyle =
      state.isRevealed && isCorrect ? penColor : '#1E293B';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      700,
      Math.round(br * 0.95),
      'ltr'
    );
    ctx.fillStyle =
      bgMode === 'green' && state.isRevealed && isCorrect
        ? '#FFFFFF'
        : '#1E293B';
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

    // Animated red/blue pen circle on correct OR calm pen strike on wrong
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
        ctx.save();
        ctx.strokeStyle = colors.wrong;
        ctx.lineWidth = 2.8;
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

  // Calm confetti burst (style only — quiz_paper doesn't allow black & green hides particles)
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
      count: 18,
    });
  }

  // Teacher's margin annotation card after reveal
  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    ctx.fillStyle = bgMode === 'green' ? '#FFFDF8' : hexToRgba(penColor, 0.08);
    ctx.strokeStyle = bgMode === 'green' ? penColor : hexToRgba(penColor, 0.65);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(er.x, er.y, er.w, er.h, 10);
    ctx.fill();
    ctx.stroke();

    // Accent pen rule along reading start side
    ctx.fillStyle = penColor;
    const markX = isLtr ? er.x + 8 : er.x + er.w - 12;
    ctx.beginPath();
    ctx.roundRect(markX, er.y + 7, 4, Math.max(10, er.h - 14), 2);
    ctx.fill();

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
