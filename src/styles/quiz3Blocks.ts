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
  descriptionAr: 'بلاطات زجاجية ملونة بتدرجات فاخرة وأشكال هندسية مصقولة لكل خيار',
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

// Distinct non-green jewel-toned geometric tile colors so green mode stays 100% chromakey safe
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
    harmonizeBackground: custom.harmonizeBackground === true,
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
    ctx.fillStyle = '#141736';
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.roundRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight, 24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Shrinking sleek top timer track + jewel counter ring
  {
    const { cx, cy, radius, barY, barW, barH } = layout.timerPos;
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
    if (
      tx > layout.boxX + 12 &&
      tx + trackW < layout.boxX + layout.boxWidth - 12
    ) {
      ctx.save();
      ctx.fillStyle =
        bgMode === 'green' ? '#252954' : 'rgba(255,255,255,0.14)';
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(tx, barY - 2, trackW, barH + 4, 8);
      ctx.fill();
      if (bgMode !== 'green') ctx.stroke();

      if (state.countdownFraction > 0.005) {
        const fillW = Math.max(barH + 4, trackW * state.countdownFraction);
        const fx = layout.direction === 'ltr' ? tx : tx + trackW - fillW;
        const barGrad = ctx.createLinearGradient(fx, barY, fx + fillW, barY);
        barGrad.addColorStop(0, mixHexColor(barColor, '#FFFFFF', 0.22));
        barGrad.addColorStop(1, barColor);
        ctx.fillStyle = barGrad;
        ctx.beginPath();
        ctx.roundRect(fx, barY - 2, fillW, barH + 4, 8);
        ctx.fill();
      }
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx + state.shakeX, cy + state.shakeY);
    ctx.scale(state.pulseScale, state.pulseScale);
    if (bgMode !== 'green') {
      ctx.beginPath();
      ctx.arc(0, 0, radius * 0.96, 0, Math.PI * 2);
      ctx.strokeStyle = hexToRgba(barColor, 0.35);
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (bgMode === 'black') {
      ctx.fillStyle = 'transparent';
    } else if (bgMode === 'green') {
      ctx.fillStyle = barColor;
    } else {
      const cg = ctx.createLinearGradient(0, -radius * 0.86, 0, radius * 0.86);
      cg.addColorStop(0, mixHexColor(barColor, '#FFFFFF', 0.2));
      cg.addColorStop(1, mixHexColor(barColor, '#0F172A', 0.15));
      ctx.fillStyle = cg;
    }
    ctx.strokeStyle =
      bgMode === 'style' ? 'rgba(255,255,255,0.45)' : barColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.86, 0, Math.PI * 2);
    if (bgMode !== 'black') ctx.fill();
    ctx.stroke();

    applyStudioCanvasTextProps(
      ctx,
      layout.fontFamily,
      800,
      Math.round(radius * 0.88),
      'ltr'
    );
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(state.countdownRemainingSec), 0, 1);
    ctx.restore();
  }

  const harmonizeBg = custom.harmonizeBackground === true;
  const blocksHeaderCard = deriveHarmonizedCardPalette(colors.accent, {
    enabled: harmonizeBg,
    baseDarkHex: '#181C40',
    alpha: 0.8,
  });

  drawQuizHeaderBadges(ctx, layout, {
    pillBg:
      bgMode === 'black'
        ? 'transparent'
        : bgMode === 'green'
          ? '#202452'
          : harmonizeBg
            ? blocksHeaderCard.fillMid
            : 'rgba(24, 28, 64, 0.78)',
    pillBorder: hexToRgba(colors.accent, 0.65),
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

  // Frosted white-slate glass question card with jewel accent bar
  if (bgMode !== 'black') {
    const qb = layout.questionBoxRect;
    const qx = qb.x - 10;
    const qy = qb.y - 6;
    const qw = qb.w + 20;
    const qh = qb.h + 12;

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
        borderColor:
          bgMode === 'green' ? '#0F172A' : hexToRgba(colors.accent, 0.38),
        borderWidth: bgMode === 'green' ? 2.5 : 1.8,
      }
    );

    // Top jewel gradient ribbon clipped cleanly to question card
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(qx, qy, qw, qh, 20);
    ctx.clip();
    const ribGrad = ctx.createLinearGradient(qx, qy, qx + qw, qy);
    ribGrad.addColorStop(0, colors.accent);
    ribGrad.addColorStop(0.5, mixHexColor(colors.accent, '#FDE047', 0.35));
    ribGrad.addColorStop(1, harmonizeBg ? mixHexColor(colors.accent, '#7C3AED', 0.45) : '#7C3AED');
    ctx.fillStyle = ribGrad;
    ctx.fillRect(qx, qy, qw, 4.5);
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
    ctx.fillStyle = `rgba(10, 12, 28, ${(state.suspenseDimAlpha * 0.72).toFixed(3)})`;
    ctx.fillRect(layout.boxX, layout.boxY, layout.boxWidth, layout.boxHeight);
    ctx.restore();
  }

  // Jewel-toned geometric glass option tiles
  const isLtr = layout.direction === 'ltr';
  for (let oi = 0; oi < layout.optionSlots.length; oi++) {
    const slot = layout.optionSlots[oi];
    const pop = state.optionPopProgress[oi];
    if (pop <= 0.01) continue;

    const isCorrect = oi === q.correctIndex;
    const blockCol = BLOCK_PALETTE[oi % BLOCK_PALETTE.length];
    let optScale = lerp(0.96, 1, pop);
    let optAlpha = clamp(pop, 0, 1);

    if (state.isSuspense) {
      optAlpha *= 0.84;
    } else if (state.isRevealed) {
      if (isCorrect) {
        optScale *= lerp(1, 1.036, state.revealProgress);
      } else {
        optScale *= lerp(1, 0.955, state.revealProgress);
        optAlpha *= lerp(1, 0.38, state.revealProgress);
      }
    }

    ctx.save();
    ctx.globalAlpha *= optAlpha;
    ctx.translate(slot.centerX, slot.centerY);
    ctx.scale(optScale, optScale);
    ctx.translate(-slot.centerX, -slot.centerY);

    if (bgMode === 'black') {
      drawQuizGlassPanel(
        ctx,
        () => {
          ctx.beginPath();
          ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 18);
        },
        {
          x: slot.x,
          y: slot.y,
          w: slot.w,
          h: slot.h,
          bgMode,
          accent: blockCol,
          isHighlighted: state.isRevealed && isCorrect,
          highlightColor: colors.correct,
          isWrongDimmed: state.isRevealed && !isCorrect,
          wrongColor: colors.wrong,
          borderWidth: state.isRevealed && isCorrect ? 2.8 : 2,
        }
      );
    } else {
      const tileCol = state.isRevealed && isCorrect ? colors.correct : blockCol;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 18);
      ctx.save();
      ctx.clip();

      if (bgMode === 'green') {
        const gTile = ctx.createLinearGradient(slot.x, slot.y, slot.x, slot.y + slot.h);
        gTile.addColorStop(0, mixHexColor(tileCol, '#FFFFFF', 0.08));
        gTile.addColorStop(1, mixHexColor(tileCol, '#0F172A', 0.22));
        ctx.fillStyle = state.isRevealed && isCorrect ? colors.correct : gTile;
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);
      } else {
        // Multi-stop translucent jewel gradient glass
        const jg = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w, slot.y + slot.h);
        jg.addColorStop(0, hexToRgba(mixHexColor(tileCol, '#FFFFFF', 0.14), 0.92));
        jg.addColorStop(0.55, hexToRgba(tileCol, 0.92));
        jg.addColorStop(1, hexToRgba(mixHexColor(tileCol, '#0B1022', 0.34), 0.95));
        ctx.fillStyle = jg;
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h);

        // Subtle upper glass sheen
        const sheen = ctx.createLinearGradient(slot.x, slot.y, slot.x + slot.w * 0.45, slot.y + slot.h * 0.7);
        sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
        sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(slot.x, slot.y, slot.w, slot.h * 0.65);

        // Subtle refined bottom lip rim inside the tile (clean glass thickness)
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fillRect(slot.x, slot.y + slot.h - 4, slot.w, 4);
      }
      ctx.restore();

      // Specular glass edge rim
      ctx.beginPath();
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, 18);
      if (state.isRevealed && isCorrect) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
      } else if (bgMode === 'green') {
        ctx.strokeStyle = mixHexColor(tileCol, '#FFFFFF', 0.28);
        ctx.lineWidth = 1.6;
      } else {
        const rim = ctx.createLinearGradient(slot.x, slot.y, slot.x, slot.y + slot.h);
        rim.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
        rim.addColorStop(1, 'rgba(255, 255, 255, 0.12)');
        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.6;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Geometric shape badge with glass inset rim
    const br = layout.badgeRadius;
    const badgeCx = isLtr ? slot.x + br + 16 : slot.x + slot.w - br - 16;
    const badgeCy = slot.centerY;

    ctx.beginPath();
    ctx.roundRect(badgeCx - br, badgeCy - br, br * 2, br * 2, 12);
    ctx.fillStyle =
      bgMode === 'black'
        ? hexToRgba(blockCol, 0.24)
        : bgMode === 'green'
          ? mixHexColor(state.isRevealed && isCorrect ? colors.correct : blockCol, '#FFFFFF', 0.2)
          : 'rgba(255, 255, 255, 0.22)';
    ctx.fill();
    ctx.strokeStyle =
      bgMode === 'green' ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.34)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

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

    // Crisp option text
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
      drawQuizGlassPanel(
        ctx,
        () => {
          ctx.beginPath();
          ctx.roundRect(er.x, er.y, er.w, er.h, 16);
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
          borderWidth: 2,
        }
      );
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
