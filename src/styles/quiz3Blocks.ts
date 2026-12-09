import {
  PureStyleRenderer,
  QuoteContent,
  RenderSize,
  SceneEventTimes,
  StyleCustomization,
  StyleMetadata,
  TimelineConfig,
} from '../types';
import { clamp, easeOutCubic, hexToRgba, lerp, mixHexColor } from '../utils/math';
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

export const QUIZ_BLOCKS_THEME: QuizStyleThemeConfig = {
  id: 'quiz_blocks',
  defaultAccent: '#F97316',
  defaultKeywordColor: '#FDE047',
  defaultFont: 'Almarai ExtraBold',
  defaultEnglishFont: 'Outfit',
  minQuestionFont: 24,
  maxQuestionFont: 52,
  minOptionFont: 18,
  maxOptionFont: 34,
  lightPalette: {
    textPrimary: '#FFFFFF',
    textSecondary: '#E2E8F0',
    accent: '#FB923C',
    keyword: '#FDE047',
    surfaceBg: 'rgba(0,0,0,0)',
    border: '#FFFFFF',
  },
  supportedBackgrounds: ['style', 'green', 'black'],
  recommendedBackground: 'green',
};

export const QUIZ_BLOCKS_CONFIG: StyleMetadata = {
  id: 'quiz_blocks',
  mode: 'quiz',
  nameAr: 'كتل ملونة',
  nameEn: 'Colored Blocks',
  descriptionAr: 'كتل هندسية نابضة بألوان مميزة وأشكال هندسية واضحة لكل خيار',
  defaultAccent: QUIZ_BLOCKS_THEME.defaultAccent,
  defaultKeywordColor: QUIZ_BLOCKS_THEME.defaultKeywordColor,
  defaultQuoteFont: QUIZ_BLOCKS_THEME.defaultFont,
  defaultAuthorFont: 'Cairo',
  defaultEnglishQuoteFont: QUIZ_BLOCKS_THEME.defaultEnglishFont,
  supportedBackgrounds: QUIZ_BLOCKS_THEME.supportedBackgrounds,
  recommendedBackground: QUIZ_BLOCKS_THEME.recommendedBackground,
  lightPalette: QUIZ_BLOCKS_THEME.lightPalette,
  allowedFonts: QUIZ_COMMON_ALLOWED_FONTS,
  allowedEnglishFonts: QUIZ_COMMON_ALLOWED_ENGLISH_FONTS,
};

// Generic distinct non-green geometric block colors so green mode stays 100% chromakey safe
const BLOCK_PALETTE = ['#E11D48', '#2563EB', '#D97706', '#7C3AED'];

function drawGenericShapeIcon(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  idx: number,
  cx: number,
  cy: number,
  r: number,
  color: string
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  const shapeKind = idx % 4;
  if (shapeKind === 0) {
    // Triangle
    ctx.moveTo(cx, cy - r * 0.78);
    ctx.lineTo(cx + r * 0.78, cy + r * 0.65);
    ctx.lineTo(cx - r * 0.78, cy + r * 0.65);
    ctx.closePath();
  } else if (shapeKind === 1) {
    // Diamond
    ctx.moveTo(cx, cy - r * 0.85);
    ctx.lineTo(cx + r * 0.85, cy);
    ctx.lineTo(cx, cy + r * 0.85);
    ctx.lineTo(cx - r * 0.85, cy);
    ctx.closePath();
  } else if (shapeKind === 2) {
    // Circle
    ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
  } else {
    // Rounded Square
    ctx.roundRect(cx - r * 0.68, cy - r * 0.68, r * 1.36, r * 1.36, 4);
  }
  ctx.fill();
  ctx.restore();
}

export const renderQuizBlocks: PureStyleRenderer = (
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
    QUIZ_BLOCKS_THEME.supportedBackgrounds
  );
  const colors = resolveQuizStyleColors(custom, QUIZ_BLOCKS_THEME, bgMode);
  const state = evaluateQuizFrameAtTime(t, custom, content);
  const q = state.activeQ.question;

  drawQuizBackdrop(ctx, 'quiz_blocks', bgMode, W, H, {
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
    QUIZ_BLOCKS_THEME,
    size,
    hasQuizQuestionImage(content, q)
  );

  ctx.save();
  ctx.globalAlpha = state.sceneExitAlpha * state.questionFadeIn;
  ctx.translate(0, state.questionSlideOffset);

  if (bgMode === 'green' && layout.isCompact) {
    ctx.save();
    ctx.fillStyle = '#18143A';
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 26);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Shrinking top timer bar + bold counter
  {
    const { cx, cy, radius, barX, barY, barW, barH } = layout.timerPos;
    const barColor = state.isRevealed
      ? colors.correct
      : state.isFinal3Sec
        ? colors.wrong
        : colors.accent;
    const trackW = Math.max(90, Math.min(barW, layout.boxWidth * 0.44));
    const tx =
      layout.direction === 'ltr'
        ? cx - radius - trackW - 14
        : cx + radius + 14;
    if (tx > layout.boxX + 12 && tx + trackW < layout.boxX + layout.boxWidth - 12) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(tx, barY - 2, trackW, barH + 4, 8);
      ctx.fill();
      if (state.countdownFraction > 0.005) {
        ctx.fillStyle = barColor;
        const fillW = Math.max(barH + 4, trackW * state.countdownFraction);
        ctx.beginPath();
        ctx.roundRect(
          layout.direction === 'ltr' ? tx : tx + trackW - fillW,
          barY - 2,
          fillW,
          barH + 4,
          8
        );
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);
    ctx.fillStyle = bgMode === 'black' ? 'transparent' : barColor;
    ctx.strokeStyle = barColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.88, 0, Math.PI * 2);
    if (bgMode !== 'black') ctx.fill();
    ctx.stroke();

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      800,
      Math.round(radius * 0.9),
      'ltr'
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.countdownRemainingSec), 0, 1);
    ctx.restore();
  }

  drawQuizHeaderBadges(ctx, layout, {
    pillBg: bgMode === 'black' ? 'transparent' : '#252152',
    pillBorder: colors.accent,
    pillText: '#FFFFFF',
    catBg: bgMode === 'black' ? 'transparent' : colors.accent,
    catText: '#FFFFFF',
    alpha: state.questionFadeIn,
    bgMode,
  });

  drawQuizQuestionImage(
    ctx,
    content,
    q,
    layout.imageRect,
    colors.accent,
    bgMode,
    state.questionFadeIn
  );

  // Bold question block
  if (bgMode !== 'black') {
    const qb = layout.questionBoxRect;
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(qb.x - 10, qb.y - 6, qb.w + 20, qb.h + 12, 20);
    ctx.fill();
    ctx.strokeStyle = bgMode === 'green' ? '#0F172A' : hexToRgba(colors.accent, 0.35);
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  drawQuizArabicTextLayout(ctx, layout.questionLayout, {
    baseColor: bgMode === 'black' ? '#FFFFFF' : '#0F172A',
    keywordColor: bgMode === 'black' ? colors.keyword : '#E11D48',
    t,
    revealStartSec: state.activeQ.questionEnterTime,
  });

  if (state.isSuspense && bgMode !== 'green') {
    ctx.save();
    ctx.fillStyle = `rgba(10, 12, 28, ${state.suspenseDimAlpha.toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Geometric colored option blocks
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    const blockCol = BLOCK_PALETTE[oi % BLOCK_PALETTE.length];
    let optScale = clamp(pop, 0, 1.15);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.8;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.05, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.94, state.revealProgress);
        optAlpha *= lerp(1, 0.36, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    // Chunky bottom 3D-bevel lip
    if (bgMode !== 'black') {
      ctx.fillStyle =
        state.isRevealed && isCorrect
          ? mixHexColor(colors.correct, '#000000', 0.35)
          : mixHexColor(blockCol, '#000000', 0.38);
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y + 6, slot.w, slot.h, 20);
      ctx.fill();
    }

    ctx.beginPath();
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 20);
    if (bgMode === 'black') {
      ctx.fillStyle =
        state.isRevealed && isCorrect
          ? hexToRgba(colors.correct, 0.28)
          : 'rgba(0,0,0,0)';
      ctx.fill();
      ctx.strokeStyle =
        state.isRevealed && isCorrect
          ? colors.correct
          : state.isRevealed
            ? colors.wrong
            : blockCol;
      ctx.lineWidth = 3;
      ctx.stroke();
    } else {
      ctx.fillStyle = state.isRevealed && isCorrect ? colors.correct : blockCol;
      ctx.fill();
      if (state.isRevealed && isCorrect) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.5;
        ctx.stroke();
      }
    }

    // Generic geometric shape badge + marker
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 12);
    ctx.fillStyle =
      bgMode === 'black' ? hexToRgba(blockCol, 0.25) : 'rgba(255,255,255,0.22)';
    ctx.fill();

    if (state.isRevealed) {
      drawQuizResultMark(
        ctx,
        isCorrect ? 'check' : 'cross',
        badgeCx,
        badgeCy,
        br * 0.85,
        '#FFFFFF',
        easeOutCubic(clamp(state.revealProgress * 1.4, 0, 1)),
        3.2
      );
    } else {
      drawGenericShapeIcon(ctx, oi, badgeCx, badgeCy, br * 0.65, '#FFFFFF');
    }

    // Draw option text cleanly in crisp white
    for (const line of slot.layout.lines) {
      for (const word of line.words) {
        applyStudioCanvasTextProps(
          ctx,
          slot.layout.fontFamily,
          800,
          word.fontSize,
          slot.layout.direction
        );
        ctx.fillStyle = '#FFFFFF';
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
      seed: (custom.seed || 1042) + state.activeIndex * 67,
      bgMode,
      colors: [colors.correct, ...BLOCK_PALETTE, colors.keyword],
    });
  }

  if (layout.explanationLayout && layout.explanationRect && state.explanationAlpha > 0.01) {
    const er = layout.explanationRect;
    ctx.save();
    ctx.globalAlpha *= state.explanationAlpha;
    if (bgMode !== 'black') {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = colors.correct;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(er.x, er.y, er.w, er.h, 16);
      ctx.fill();
      ctx.stroke();
    }
    drawQuizArabicTextLayout(ctx, layout.explanationLayout, {
      baseColor: bgMode === 'black' ? '#FFFFFF' : '#0F172A',
      keywordColor: bgMode === 'black' ? colors.keyword : '#E11D48',
      t,
      revealStartSec: state.activeQ.explanationTime,
      instant: true,
    });
    ctx.restore();
  }

  ctx.restore();
};

export const getQuizBlocksEventTimes = (
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SceneEventTimes =>
  getQuizEventTimes(ctx, content, timeline, custom, size, QUIZ_BLOCKS_THEME);
