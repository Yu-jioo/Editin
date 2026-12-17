import {
  QuoteContent,
  RenderSize,
  SoundEvent,
  SoundEventType,
  SoundIntensity,
  StyleCustomization,
  StyleId,
  TimelineConfig,
} from '../types';
import {
  clamp,
  computeChatSchedule,
  computeHistorySchedule,
  computePointsSchedule,
  computeQuizSchedule,
  computeStatsSchedule,
  computeVideoTimeline,
  DEFAULT_BRANCH_TIMING,
  DEFAULT_CHAT_MESSAGES,
  DEFAULT_CHAT_TIMING,
  DEFAULT_HISTORY_EVENTS,
  DEFAULT_HISTORY_TIMING,
  DEFAULT_LT_TIMING,
  DEFAULT_POINTS_ITEMS,
  DEFAULT_POINTS_TIMING,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_TIMING,
  DEFAULT_STATS_ROWS,
  DEFAULT_STATS_TIMING,
  DEFAULT_VIDEO_CAPTION,
  DEFAULT_VIDEO_DURATION,
  getEffectiveTimeline,
  getImagePositionBox,
  getPhrasePositionBox,
  getStatsPositionBox,
  isPointsStaticRevealActive,
  lerp,
  resolveSplitScreenRenderParams,
  resolveTextDirection,
  sanitizeHistoryEvents,
  sanitizeQuizQuestions,
  sanitizeStatsRows,
  stripKeywordMarkers,
} from './math';
import {
  computeTypingScheduleForLayout,
  layoutArabicQuote,
} from './textLayout';
import { getStyleMetadata, resolveActiveStyleId } from '../styles';
import { MIDNIGHT_BLUE_CONFIG } from '../styles/style1MidnightBlue';
import { MANUSCRIPT_CONFIG } from '../styles/style2Manuscript';
import { MODERN_MINIMAL_CONFIG } from '../styles/style3ModernMinimal';
import { GLASSMORPHISM_CONFIG } from '../styles/style4Glassmorphism';
import { DOCUMENTARY_CONFIG } from '../styles/style5Documentary';
import { CINEMATIC_CONFIG } from '../styles/style6Cinematic';
import { CALLIGRAPHY_INK_CONFIG } from '../styles/phrase1Calligraphy';
import { TORN_PAPER_CONFIG } from '../styles/phrase2TornPaper';
import { ANNOTATE_CONFIG } from '../styles/phrase6Annotate';
import { PIXEL_TERMINAL_CONFIG } from '../styles/phrase4PixelTerminal';
import { OLD_TYPEWRITER_CONFIG } from '../styles/phrase5OldTypewriter';
import {
  buildHorizontalCardsFlyerPlan,
  buildPhraseFlyerPlan,
  buildPointsFlyerPlan,
  resolveFlyerCreature,
  resolvePointsFlyerLayout,
} from '../styles/flyer_core';
import { buildBranchTreeLayout } from '../styles/branchCore';
import { getBrFlyerEventTimes } from '../styles/branch1Flyer';
import { getBrMetroEventTimes } from '../styles/branch2Metro';
import { getBrNeuralEventTimes } from '../styles/branch3Neural';
import { getBrTreeEventTimes } from '../styles/branch4Tree';
import {
  computeGalleryLayout,
  computeGallerySchedule,
  getEffectiveGalleryItems,
  isGalleryActive,
  resolveGalleryBoxPixels,
} from '../styles/galleryCore';
import {
  computeOdometerEase,
  formatStatsValueParts,
  resolveStatsFormat,
} from '../styles/statsCore';
import { getLowerThirdEventTimes } from '../styles/lowerThirdCore';
import { LT_BAR_CONFIG } from '../styles/lt1Bar';
import { LT_GLASS_CONFIG } from '../styles/lt2Glass';
import { LT_BLOCKS_CONFIG } from '../styles/lt3Blocks';
import { LT_MINIMAL_CONFIG } from '../styles/lt4Minimal';
import { LT_NEWS_CONFIG } from '../styles/lt5News';
import { LT_INK_CONFIG } from '../styles/lt6Ink';
import { getQuizEventTimes } from '../styles/quizCore';
import { QUIZ_STAGE_THEME } from '../styles/quiz1Stage';

export interface SoundSceneInput {
  ctx?: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  content: QuoteContent;
  timeline: TimelineConfig;
  custom: StyleCustomization;
  size?: RenderSize;
  viewport?: RenderSize;
  hasVideoClipAudio?: boolean;
  videoClipAudioSpans?: Array<{ start: number; end: number }>;
  intensity?: SoundIntensity;
  totalDurationOverride?: number;
}

const FALLBACK_MEASURE_CTX = {
  font: '700 40px Cairo',
  save: () => {},
  restore: () => {},
  measureText: (str: string) => ({ width: Array.from(str).length * 20 }),
} as unknown as CanvasRenderingContext2D;

function resolveSceneSize(scene: SoundSceneInput): RenderSize {
  if (scene.size) return scene.size;
  if (scene.viewport) return scene.viewport;
  const isHoriz = scene.custom.format === '16:9';
  const baseWidth = isHoriz ? 1920 : 1080;
  const baseHeight = isHoriz ? 1080 : 1920;
  return { width: baseWidth, height: baseHeight, baseWidth, baseHeight, scale: 1 };
}

function getEventPriority(type: SoundEventType): number {
  switch (type) {
    case 'reveal':
    case 'keyword':
    case 'correct':
    case 'wrong':
      return 4;
    case 'enter':
    case 'countEnd':
    case 'exit':
    case 'stamp':
    case 'power':
      return 3;
    case 'line':
    case 'item':
    case 'node':
    case 'hop':
    case 'camera':
    case 'lineEnd':
      return 2;
    case 'word':
    case 'tick':
    case 'count':
    case 'keystroke':
    case 'draw':
    default:
      return 1;
  }
}

/**
 * Text rule: If a text has > ~10 words, emit a 'word' event only every 2nd or 3rd word
 * (ALWAYS keeping the first word, last word, and any keyword word).
 */
export function applyWordThinning(
  wordCandidates: Array<{
    t: number;
    x: number;
    isKeyword: boolean;
    wordIdx: number;
    text?: string;
  }>
): SoundEvent[] {
  const n = wordCandidates.length;
  if (n === 0) return [];
  const stride = n > 22 ? 3 : n > 10 ? 2 : 1;
  const out: SoundEvent[] = [];
  for (let i = 0; i < n; i++) {
    const c = wordCandidates[i];
    const mustKeep = i === 0 || i === n - 1 || c.isKeyword;
    if (!mustKeep && i % stride !== 0) continue;
    out.push({
      t: Number(c.t.toFixed(3)),
      type: 'word',
      index: i,
      level: clamp(i / Math.max(1, n - 1), 0, 1),
      x: clamp(c.x, 0, 1),
      intensity: c.isKeyword ? 0.85 : 0.65,
      label: c.text ? `كلمة: ${c.text}` : undefined,
    });
  }
  return out;
}

/**
 * Counter rule: Derive 'count' events from DISPLAYED value (each time a visible digit changes
 * using exact renderer easing + formatting). If changes exceed ~24/sec, subsample evenly.
 */
export function sampleCounterDigitEvents(params: {
  rowIndex: number;
  startSec: number;
  endSec: number;
  targetValue: number;
  format: StyleCustomization['statsFormat'];
  x: number;
  isEaseExpo?: boolean;
  label?: string;
}): SoundEvent[] {
  const { rowIndex, startSec, endSec, targetValue, format, x, isEaseExpo, label } = params;
  const span = Math.max(0.08, endSec - startSec);
  const sampleStep = 1 / 60;
  const numSamples = Math.max(4, Math.ceil(span / sampleStep));

  const rawChanges: Array<{ t: number; u: number }> = [];
  let prevDigits = '';

  for (let s = 0; s <= numSamples; s++) {
    const u = clamp(s / numSamples, 0, 1);
    const eased = isEaseExpo
      ? 1 - Math.pow(2, -10 * u)
      : computeOdometerEase(u);
    const curVal = targetValue * (u >= 1 ? 1 : eased);
    const parts = formatStatsValueParts(curVal, format, targetValue);
    if (parts.digitsStr !== prevDigits) {
      prevDigits = parts.digitsStr;
      if (s > 0 && u < 0.995) {
        rawChanges.push({
          t: startSec + u * span,
          u,
        });
      }
    }
  }

  // Subsample evenly if visible digit changes exceed ~24/sec
  const maxForRow = Math.max(1, Math.floor(span * 24));
  let selected = rawChanges;
  if (rawChanges.length > maxForRow) {
    selected = [];
    const stride = rawChanges.length / maxForRow;
    for (let k = 0; k < maxForRow; k++) {
      const idx = Math.min(rawChanges.length - 1, Math.floor(k * stride));
      selected.push(rawChanges[idx]);
    }
  }

  return selected.map((c, idx) => ({
    t: Number(c.t.toFixed(3)),
    type: 'count' as const,
    index: rowIndex * 100 + idx,
    level: clamp(c.u, 0, 1),
    x: clamp(x, 0, 1),
    intensity: 0.48 + 0.34 * c.u,
    label: label ? `عدّاد: ${label}` : undefined,
  }));
}

/**
 * Global density cap (~12 sounds/sec default, scaling by intensity preset) and close-event merging
 * keeping highest priority: reveal/keyword/correct/wrong > enter/countEnd/exit/stamp/power > line/item/node/hop/camera > word/tick/count/keystroke/draw.
 */
export function applyDensityLimiter(
  events: SoundEvent[],
  intensity: SoundIntensity = 'medium'
): SoundEvent[] {
  if (events.length === 0) return [];
  const maxPerSec = intensity === 'light' ? 6 : 12;
  const mergeGapSec = intensity === 'light' ? 0.085 : intensity === 'full' ? 0.03 : 0.04;

  const sorted = [...events]
    .filter((e) => Number.isFinite(e.t) && e.t >= 0)
    .sort((a, b) => a.t - b.t || getEventPriority(b.type) - getEventPriority(a.type));

  // Step 1: Merge ultra-close events within mergeGapSec (except critical distinct chords > 15ms)
  const merged: SoundEvent[] = [];
  for (const ev of sorted) {
    if (merged.length === 0) {
      merged.push(ev);
      continue;
    }
    const prev = merged[merged.length - 1];
    const dt = ev.t - prev.t;
    if (dt < mergeGapSec && ev.type === prev.type) {
      if (ev.intensity > prev.intensity) {
        merged[merged.length - 1] = ev;
      }
      continue;
    }
    if (dt < 0.018 && getEventPriority(ev.type) <= getEventPriority(prev.type) && ev.type !== 'keyword') {
      continue;
    }
    merged.push(ev);
  }

  // Step 2: Sliding 1-second bucket cap (never exceeding maxPerSec in any 1.0s window)
  const accepted: SoundEvent[] = [];
  for (const ev of merged) {
    const windowEvents = accepted.filter((a) => ev.t - a.t < 1.0);
    if (windowEvents.length < maxPerSec) {
      accepted.push(ev);
      continue;
    }
    // Window is full: replace the lowest-priority event in the current window if this event strictly outranks it
    const evPrio = getEventPriority(ev.type);
    let minPrio = evPrio;
    let replaceIdx = -1;
    for (let i = accepted.length - 1; i >= 0; i--) {
      if (ev.t - accepted[i].t >= 1.0) break;
      const p = getEventPriority(accepted[i].type);
      if (p < minPrio) {
        minPrio = p;
        replaceIdx = i;
      }
    }
    if (replaceIdx >= 0) {
      accepted.splice(replaceIdx, 1);
      accepted.push(ev);
    }
  }

  // Light intensity trims rapid keystrokes/word ticks gracefully
  if (intensity === 'light') {
    return accepted.filter((ev, idx) => {
      if (ev.type === 'keystroke' || ev.type === 'tick' || ev.type === 'count') {
        return idx % 2 === 0;
      }
      return true;
    });
  }

  return accepted;
}

/**
 * Video & Multi-Item audio protection:
 * While a video clip with audio is active, attenuate SFX by 6 dB (* 0.5) and keep ONLY enter/exit/power/caption sounds.
 */
export function applyVideoClipAudioProtection(
  events: SoundEvent[],
  spans: Array<{ start: number; end: number }>
): SoundEvent[] {
  if (!spans || spans.length === 0) return events;
  const CAPTION_OR_EDGE_TYPES = new Set<SoundEventType>([
    'enter',
    'exit',
    'power',
    'line',
    'word',
    'keyword',
  ]);
  const out: SoundEvent[] = [];
  for (const ev of events) {
    const insideClip = spans.some((s) => ev.t >= s.start - 0.02 && ev.t <= s.end + 0.02);
    if (!insideClip) {
      out.push(ev);
      continue;
    }
    if (!CAPTION_OR_EDGE_TYPES.has(ev.type)) continue;
    out.push({
      ...ev,
      intensity: clamp(ev.intensity * 0.501, 0.05, 1), // -6 dB
    });
  }
  return out;
}

// =========================================================================
// PER-MODE EXTRACTORS (derived from the exact same layout/schedule math as render)
// =========================================================================

function extractQuoteSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const { baseWidth: W, baseHeight: H } = size;
  const isHoriz = custom.format === '16:9';
  const { enter, exitStart, total } = getEffectiveTimeline(timeline, content.quoteText);
  const direction = resolveTextDirection(custom, content.quoteText);
  const isLtr = direction === 'ltr';

  const events: SoundEvent[] = [];

  // Determine exact quote layout params per style (identical to renderer)
  let boxX = isHoriz ? W * 0.44 : W * 0.08;
  let boxY = isHoriz ? H * 0.16 : H * 0.43;
  let boxW = isHoriz ? W * 0.48 : W * 0.84;
  let boxH = isHoriz ? H * 0.52 : H * 0.34;
  let align: 'left' | 'right' | 'center' = isHoriz ? (isLtr ? 'left' : 'right') : 'center';
  let minFS = isHoriz ? 34 : 32;
  let maxFS = isHoriz ? 70 : 62;
  let weight = 700;
  let lhRatio = MIDNIGHT_BLUE_CONFIG.lineHeightRatio;
  let defaultFont = isLtr
    ? MIDNIGHT_BLUE_CONFIG.defaultEnglishQuoteFont
    : MIDNIGHT_BLUE_CONFIG.defaultQuoteFont;

  if (styleId === 'manuscript') {
    boxX = isHoriz ? W * 0.44 : W * 0.1;
    boxY = isHoriz ? H * 0.17 : H * 0.47;
    boxW = isHoriz ? W * 0.46 : W * 0.8;
    boxH = isHoriz ? H * 0.5 : H * 0.33;
    maxFS = isHoriz ? 68 : 60;
    lhRatio = MANUSCRIPT_CONFIG.lineHeightRatio;
    defaultFont = isLtr
      ? MANUSCRIPT_CONFIG.defaultEnglishQuoteFont
      : MANUSCRIPT_CONFIG.defaultQuoteFont;
  } else if (styleId === 'modern-minimal') {
    boxX = isHoriz ? W * 0.43 : W * 0.08;
    boxW = isHoriz ? W * 0.49 : W * 0.84;
    boxH = isHoriz ? H * 0.52 : H * 0.35;
    minFS = isHoriz ? 36 : 30;
    maxFS = isHoriz ? 72 : 56;
    weight = 800;
    lhRatio = MODERN_MINIMAL_CONFIG.lineHeightRatio;
    defaultFont = isLtr
      ? MODERN_MINIMAL_CONFIG.defaultEnglishQuoteFont
      : MODERN_MINIMAL_CONFIG.defaultQuoteFont;
  } else if (styleId === 'glassmorphism') {
    const panelX = isHoriz ? W * 0.22 : W * 0.08;
    const panelY = isHoriz ? H * 0.16 : H * 0.34;
    const panelW = isHoriz ? W * 0.68 : W * 0.84;
    const panelH = isHoriz ? H * 0.68 : H * 0.52;
    const portraitSize = isHoriz ? 330 : 280;
    boxX = isHoriz ? panelX + portraitSize * 0.68 : panelX + 48;
    boxY = isHoriz ? panelY + 56 : panelY + portraitSize * 0.45 + 24;
    boxW = isHoriz ? panelW - portraitSize * 0.68 - 72 : panelW - 96;
    boxH = isHoriz ? panelH - 185 : panelH - portraitSize * 0.45 - 165;
    minFS = isHoriz ? 32 : 30;
    maxFS = isHoriz ? 62 : 56;
    lhRatio = GLASSMORPHISM_CONFIG.lineHeightRatio;
    defaultFont = isLtr
      ? GLASSMORPHISM_CONFIG.defaultEnglishQuoteFont
      : GLASSMORPHISM_CONFIG.defaultQuoteFont;
  } else if (styleId === 'documentary') {
    const letterboxH = Math.round(H * 0.035);
    const photoAreaW = isHoriz ? Math.round(W * 0.44) : W;
    const photoAreaH = isHoriz ? H - letterboxH * 2 : Math.round((H - letterboxH * 2) * 0.43);
    const quotePanelX = isHoriz ? photoAreaW : 0;
    const quotePanelY = isHoriz ? letterboxH : letterboxH + photoAreaH;
    const quotePanelW = isHoriz ? W - photoAreaW : W;
    const quotePanelH = isHoriz ? H - letterboxH * 2 : H - letterboxH - quotePanelY;
    const padX = Math.round(quotePanelW * 0.1);
    boxX = quotePanelX + padX;
    boxY = quotePanelY + (isHoriz ? quotePanelH * 0.14 : quotePanelH * 0.08);
    boxW = quotePanelW - padX * 2;
    boxH = isHoriz ? quotePanelH * 0.54 : quotePanelH * 0.52;
    align = isLtr ? 'left' : 'right';
    minFS = isHoriz ? 32 : 30;
    maxFS = isHoriz ? 60 : 54;
    weight = 600;
    lhRatio = DOCUMENTARY_CONFIG.lineHeightRatio;
    defaultFont = isLtr
      ? DOCUMENTARY_CONFIG.defaultEnglishQuoteFont
      : DOCUMENTARY_CONFIG.defaultQuoteFont;
  } else if (styleId === 'cinematic') {
    boxX = isHoriz ? W * 0.32 : W * 0.08;
    boxY = isHoriz ? H * 0.26 : H * 0.38;
    boxW = isHoriz ? W * 0.6 : W * 0.84;
    boxH = isHoriz ? H * 0.44 : H * 0.35;
    minFS = isHoriz ? 38 : 34;
    maxFS = isHoriz ? 76 : 64;
    lhRatio = CINEMATIC_CONFIG.lineHeightRatio;
    defaultFont = isLtr
      ? CINEMATIC_CONFIG.defaultEnglishQuoteFont
      : CINEMATIC_CONFIG.defaultQuoteFont;
  }

  const quoteFont = custom.quoteFontOverride || defaultFont;
  const quoteLayout = layoutArabicQuote(ctx, {
    text: content.quoteText,
    quotationMarks: content.quotationMarks,
    fontFamily: quoteFont,
    fontWeight: weight,
    minFontSize: minFS,
    maxFontSize: maxFS,
    fontSizeMultiplier: custom.fontSizeMultiplier,
    lineHeightRatio: lhRatio,
    boxX,
    boxY,
    boxWidth: boxW,
    boxHeight: boxH,
    align,
    direction,
  });

  const enterT =
    styleId === 'cinematic'
      ? enter * 0.12
      : styleId === 'glassmorphism'
        ? enter * 0.1
        : styleId === 'modern-minimal'
          ? 0.04
          : styleId === 'documentary'
            ? 0.05
            : enter * 0.08;
  events.push({
    t: Number(enterT.toFixed(3)),
    type: 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.85,
  });

  if (styleId === 'midnight-blue' || styleId === 'glassmorphism' || styleId === 'modern-minimal') {
    events.push({
      t: Number((enter * 0.14).toFixed(3)),
      type: 'item',
      index: 0,
      level: 0.3,
      x: isHoriz ? 0.24 : 0.5,
      intensity: 0.65,
      label: styleId === 'modern-minimal' ? 'الشكل الهندسي' : 'الصورة الشخصية',
    });
  } else if (styleId === 'documentary') {
    events.push({
      t: Number((enter * 0.58).toFixed(3)),
      type: 'item',
      index: 0,
      level: 0.5,
      x: 0.5,
      intensity: 0.72,
      label: 'الشريط السفلي',
    });
  } else if (styleId === 'manuscript') {
    events.push({
      t: Number((enter * 0.75).toFixed(3)),
      type: 'item',
      index: 0,
      level: 0.5,
      x: 0.5,
      intensity: 0.68,
      label: 'توقيع الكاتب',
    });
  } else if (styleId === 'cinematic') {
    events.push({
      t: Number((enter * 0.28).toFixed(3)),
      type: 'camera',
      index: 0,
      level: 0.5,
      x: 0.5,
      intensity: 0.7,
      duration: 0.65,
      label: 'وهج العدسة',
    });
  }

  const totalWords = Math.max(1, quoteLayout.words.length);
  const numLines = Math.max(1, quoteLayout.lines.length);
  const wordCandidates: Array<{ t: number; x: number; isKeyword: boolean; wordIdx: number; text: string }> = [];
  const seenGroups = new Set<number>();

  if (styleId === 'manuscript') {
    const wipeStart = enter * 0.18;
    const wipeEnd = enter * 0.85;
    const lineDur = (wipeEnd - wipeStart) / Math.max(1, numLines * 0.78);
    for (let li = 0; li < quoteLayout.lines.length; li++) {
      const lStart = lerp(wipeStart, wipeEnd - lineDur, numLines > 1 ? li / (numLines - 1) : 0);
      events.push({
        t: Number(lStart.toFixed(3)),
        type: 'line',
        index: li,
        level: li / Math.max(1, numLines - 1),
        x: clamp((quoteLayout.lines[li].leftX + quoteLayout.lines[li].rightX) / (2 * W), 0, 1),
        intensity: 0.72,
      });
    }
    for (const rect of quoteLayout.keywordLineRects) {
      if (!seenGroups.has(rect.groupId)) {
        seenGroups.add(rect.groupId);
        const lStart = lerp(wipeStart, wipeEnd - lineDur, numLines > 1 ? rect.lineIndex / (numLines - 1) : 0);
        events.push({
          t: Number((lStart + lineDur * 0.45 + 0.15).toFixed(3)),
          type: 'keyword',
          index: seenGroups.size - 1,
          level: 0.8,
          x: clamp((rect.leftX + rect.rightX) / (2 * W), 0, 1),
          intensity: 0.9,
        });
      }
    }
  } else {
    const startFrac =
      styleId === 'cinematic' ? 0.12 : styleId === 'modern-minimal' ? 0.14 : styleId === 'documentary' ? 0.18 : 0.22;
    const endFrac =
      styleId === 'documentary' ? 0.92 : styleId === 'cinematic' ? 0.82 : styleId === 'midnight-blue' ? 0.85 : 0.72;
    const wStartT = enter * startFrac;
    const wEndT = enter * endFrac;
    const wordDur = styleId === 'midnight-blue' ? Math.max(0.22, (wEndT - wStartT) * 0.45) : 0;

    const lineAdded = new Set<number>();
    for (let i = 0; i < quoteLayout.words.length; i++) {
      const w = quoteLayout.words[i];
      const wTime =
        styleId === 'midnight-blue'
          ? lerp(wStartT, wEndT - wordDur, totalWords > 1 ? i / (totalWords - 1) : 0)
          : styleId === 'modern-minimal' || styleId === 'glassmorphism'
            ? wStartT + (w.globalWordIndex * (wEndT - wStartT)) / totalWords
            : lerp(wStartT, wEndT, i / totalWords);
      const wx = clamp((w.x - w.width * 0.5) / W, 0, 1);

      if (!lineAdded.has(w.lineIndex)) {
        lineAdded.add(w.lineIndex);
        events.push({
          t: Number(wTime.toFixed(3)),
          type: 'line',
          index: w.lineIndex,
          level: w.lineIndex / Math.max(1, numLines - 1),
          x: wx,
          intensity: 0.65,
        });
      }

      wordCandidates.push({
        t: wTime,
        x: wx,
        isKeyword: w.isKeyword,
        wordIdx: i,
        text: w.text,
      });

      if (w.isKeyword && w.groupId !== null && !seenGroups.has(w.groupId)) {
        seenGroups.add(w.groupId);
        const kwOff =
          styleId === 'modern-minimal' ? 0 : styleId === 'glassmorphism' ? 0.08 : 0.15;
        events.push({
          t: Number((wTime + kwOff).toFixed(3)),
          type: 'keyword',
          index: seenGroups.size - 1,
          level: 0.8,
          x: wx,
          intensity: 0.92,
          label: `كلمة مفتاحية: ${w.text}`,
        });
      }
    }
    events.push(...applyWordThinning(wordCandidates));
  }

  if (exitStart > 0.2 && exitStart < total) {
    events.push({
      t: Number(exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.62,
    });
  }

  return events;
}

function extractPhraseSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const { baseWidth: W, baseHeight: H } = size;
  const isHoriz = custom.format === '16:9';
  const pos = custom.position || 'center';
  const direction = resolveTextDirection(custom, content.quoteText);
  const posBox = getPhrasePositionBox(pos, custom.format, W, H, direction);
  const events: SoundEvent[] = [];

  if (styleId === 'phrase_flyer') {
    const plan = buildPhraseFlyerPlan(ctx, content, timeline, custom, size);
    const creature = resolveFlyerCreature(custom.flyerCreature);
    events.push({
      t: 0.06,
      type: 'enter',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.6,
      variantHint: creature,
    });
    // Creature sound on 'hop' events ONLY (no word clicks)
    const wps = plan.waypoints;
    let hopIdx = 0;
    for (let i = 1; i < wps.length; i++) {
      const wp = wps[i];
      if (wp.t - (events.length > 1 ? events[events.length - 1].t : 0) < 0.28) continue;
      events.push({
        t: Number(wp.t.toFixed(3)),
        type: 'hop',
        index: hopIdx++,
        level: clamp(i / Math.max(1, wps.length - 1), 0, 1),
        x: clamp(wp.x / W, 0, 1),
        intensity: clamp(0.45 + (wp.keywordGlow ?? 0) * 0.45, 0.35, 0.9),
        variantHint: creature,
        label: 'حركة الكائن الحي',
      });
    }
    plan.keywordTimes.forEach((kt, idx) => {
      events.push({
        t: Number(kt.toFixed(3)),
        type: 'keyword',
        index: idx,
        level: 0.85,
        x: 0.5,
        intensity: 0.88,
      });
    });
    if (plan.effective.exitStart < plan.effective.total) {
      events.push({
        t: Number(plan.effective.exitStart.toFixed(3)),
        type: 'exit',
        index: 0,
        level: 0,
        x: 0.5,
        intensity: 0.55,
      });
    }
    return events;
  }

  if (styleId === 'pixel_terminal' || styleId === 'old_typewriter') {
    const isTerminal = styleId === 'pixel_terminal';
    const typingSpeed = clamp(custom.typingSpeed ?? 18, 8, 30);
    const typingStartSec = isTerminal
      ? PIXEL_TERMINAL_CONFIG.timings.baseTypingStart
      : OLD_TYPEWRITER_CONFIG.timings.typingStartSec;
    const gapSec = isTerminal
      ? PIXEL_TERMINAL_CONFIG.timings.lineBreakGapSec
      : OLD_TYPEWRITER_CONFIG.timings.carriageReturnGapSec;
    const isFullscreen = pos === 'fullscreen';
    const font =
      custom.quoteFontOverride ||
      (direction === 'ltr'
        ? isTerminal
          ? PIXEL_TERMINAL_CONFIG.defaultEnglishQuoteFont
          : OLD_TYPEWRITER_CONFIG.defaultEnglishQuoteFont
        : isTerminal
          ? PIXEL_TERMINAL_CONFIG.defaultQuoteFont
          : OLD_TYPEWRITER_CONFIG.defaultQuoteFont);

    const layout = layoutArabicQuote(ctx, {
      text: content.quoteText,
      quotationMarks: 'none',
      fontFamily: font,
      fontWeight: 700,
      minFontSize: isFullscreen ? (isHoriz ? 48 : 40) : isHoriz ? 32 : 28,
      maxFontSize: isFullscreen ? (isHoriz ? 104 : 86) : isHoriz ? 68 : 56,
      fontSizeMultiplier: custom.fontSizeMultiplier,
      lineHeightRatio: isTerminal ? PIXEL_TERMINAL_CONFIG.lineHeightRatio : OLD_TYPEWRITER_CONFIG.lineHeightRatio,
      boxX: posBox.boxX,
      boxY: posBox.boxY,
      boxWidth: posBox.boxWidth,
      boxHeight: posBox.boxHeight,
      align: posBox.align,
      direction,
    });

    const sched = computeTypingScheduleForLayout(ctx, layout, typingStartSec, typingSpeed, gapSec);
    const eff = getEffectiveTimeline(timeline, content.quoteText, 'phrase', 0.35, {
      typingSpeed,
      typingStartSec,
      lineBreakGapSec: gapSec,
      estimatedLineBreaks: Math.max(0, layout.lines.length - 1),
    });

    events.push({
      t: 0.04,
      type: isTerminal ? 'power' : 'enter',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.8,
      variantHint: 'on',
    });
    if (isTerminal && custom.terminalBootLine) {
      events.push({
        t: PIXEL_TERMINAL_CONFIG.timings.bootTypingStart,
        type: 'line',
        index: 0,
        level: 0,
        x: direction === 'ltr' ? 0.25 : 0.75,
        intensity: 0.55,
        label: 'سطر الإقلاع',
      });
    }

    for (let i = 0; i < sched.allSteps.length; i++) {
      const st = sched.allSteps[i];
      if (st.isSpace) continue;
      events.push({
        t: Number(st.time.toFixed(3)),
        type: 'keystroke',
        index: i,
        level: i / Math.max(1, sched.allSteps.length - 1),
        x: clamp(st.revealedLeftX / W, 0.15, 0.85),
        intensity: 0.62,
      });
    }
    sched.lineEndTimes.forEach((lt, idx) => {
      events.push({
        t: Number(lt.toFixed(3)),
        type: 'lineEnd',
        index: idx,
        level: idx / Math.max(1, sched.lineEndTimes.length - 1),
        x: direction === 'ltr' ? 0.8 : 0.2,
        intensity: 0.78,
      });
    });
    sched.keywordTimes.forEach((kt, idx) => {
      events.push({
        t: Number(kt.toFixed(3)),
        type: 'keyword',
        index: idx,
        level: 0.9,
        x: 0.5,
        intensity: 0.85,
      });
    });
    events.push({
      t: Number(eff.exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.65,
      variantHint: 'off',
    });
    return events;
  }

  // Calligraphy, Torn Paper, Annotate
  const { enter, hold, exitStart, total } = getEffectiveTimeline(
    timeline,
    content.quoteText,
    'phrase',
    styleId === 'annotate' ? 0.55 : styleId === 'calligraphy-ink' ? 0.45 : 0.4
  );
  const cfg =
    styleId === 'torn-paper'
      ? TORN_PAPER_CONFIG
      : styleId === 'annotate'
        ? ANNOTATE_CONFIG
        : CALLIGRAPHY_INK_CONFIG;
  const font =
    custom.quoteFontOverride ||
    (direction === 'ltr' ? cfg.defaultEnglishQuoteFont : cfg.defaultQuoteFont);
  const isFullscreen = pos === 'fullscreen';
  const layout = layoutArabicQuote(ctx, {
    text: content.quoteText,
    quotationMarks: 'none',
    fontFamily: font,
    fontWeight: 700,
    minFontSize: isFullscreen ? (isHoriz ? 54 : 46) : isHoriz ? 36 : 32,
    maxFontSize: isFullscreen ? (isHoriz ? 108 : 90) : isHoriz ? 76 : 64,
    fontSizeMultiplier: custom.fontSizeMultiplier,
    lineHeightRatio: cfg.lineHeightRatio,
    boxX: posBox.boxX,
    boxY: posBox.boxY,
    boxWidth: posBox.boxWidth,
    boxHeight: posBox.boxHeight,
    align: posBox.align,
    direction,
  });

  events.push({
    t: 0.04,
    type: 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.72,
  });

  const numLines = Math.max(1, layout.lines.length);
  const maxRevealSpan = Math.min(enter + 0.35 * hold, enter * 0.95);
  const lineDur =
    styleId === 'torn-paper'
      ? 4 / 12
      : Math.max(0.28, (maxRevealSpan * 0.85) / numLines);

  for (let li = 0; li < numLines; li++) {
    const lStart = lerp(0.05, Math.max(0.08, maxRevealSpan - lineDur), numLines > 1 ? li / (numLines - 1) : 0);
    const lineObj = layout.lines[li];
    const lx = lineObj ? clamp((lineObj.leftX + lineObj.rightX) / (2 * W), 0, 1) : 0.5;
    events.push({
      t: Number(lStart.toFixed(3)),
      type: 'line',
      index: li,
      level: li / Math.max(1, numLines - 1),
      x: lx,
      intensity: 0.76,
    });
    if (styleId === 'torn-paper') {
      events.push({
        t: Number((lStart + 0.18).toFixed(3)),
        type: 'item',
        index: li,
        level: li / Math.max(1, numLines - 1),
        x: lx,
        intensity: 0.52,
        label: 'تثبيت الشريط اللاصق',
      });
    }
  }

  const seenGroups = new Set<number>();
  for (const rect of layout.keywordLineRects) {
    if (seenGroups.has(rect.groupId)) continue;
    seenGroups.add(rect.groupId);
    const lStart = lerp(0.05, Math.max(0.08, maxRevealSpan - lineDur), numLines > 1 ? rect.lineIndex / (numLines - 1) : 0);
    const rx = clamp((rect.leftX + rect.rightX) / (2 * W), 0, 1);

    if (styleId === 'annotate') {
      const drawStart = lStart + lineDur * 0.45 + 0.08;
      events.push({
        t: Number(drawStart.toFixed(3)),
        type: 'draw',
        index: seenGroups.size - 1,
        level: 0.5,
        x: rx,
        intensity: 0.72,
        duration: 0.35,
        speed: clamp(rect.width / (W * 0.4), 0.35, 1.0),
        label: 'رسم علامة التحديد',
      });
      events.push({
        t: Number((drawStart + 0.46).toFixed(3)),
        type: 'reveal',
        index: seenGroups.size - 1,
        level: 1,
        x: rx,
        intensity: 0.76,
        label: 'إغلاق الشكل',
      });
    } else if (styleId === 'calligraphy-ink') {
      events.push({
        t: Number((lStart + lineDur * 0.55).toFixed(3)),
        type: 'keyword',
        index: seenGroups.size - 1,
        level: 0.9,
        x: rx,
        intensity: 0.88,
      });
      events.push({
        t: Number((lStart + lineDur * 0.68).toFixed(3)),
        type: 'draw',
        index: seenGroups.size - 1,
        level: 0.6,
        x: rx,
        intensity: 0.6,
        duration: 0.24,
        speed: 0.75,
        label: 'سحبة فرشاة التسطير',
      });
    } else {
      events.push({
        t: Number((lStart + lineDur + 0.08).toFixed(3)),
        type: 'keyword',
        index: seenGroups.size - 1,
        level: 0.9,
        x: rx,
        intensity: 0.85,
      });
    }
  }

  if (exitStart < total) {
    events.push({
      t: Number(exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.58,
    });
  }
  return events;
}

function extractChatSoundEvents(
  _ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  custom: StyleCustomization
): SoundEvent[] {
  const messages = content.chatMessages ?? custom.chatMessages ?? DEFAULT_CHAT_MESSAGES;
  const timing = custom.chatTiming ?? DEFAULT_CHAT_TIMING;
  const sched = computeChatSchedule(messages, timing);
  const isTerminal = styleId === 'chat_terminal';
  const events: SoundEvent[] = [];

  events.push({
    t: 0.05,
    type: 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.7,
  });

  for (let i = 0; i < sched.items.length; i++) {
    const m = sched.items[i];
    const clean = stripKeywordMarkers(m.message.text);
    const hasKw = /\*[^*]+\*/.test(m.message.text);

    if (m.message.role === 'user') {
      const charCount = Math.min(24, Math.max(2, Array.from(clean).length));
      const span = Math.max(0.05, m.typingEnd - m.typingStart);
      for (let k = 0; k < charCount; k++) {
        events.push({
          t: Number((m.typingStart + (k / charCount) * span).toFixed(3)),
          type: 'keystroke',
          index: i * 100 + k,
          level: k / Math.max(1, charCount - 1),
          x: 0.55,
          intensity: 0.55,
        });
      }
      events.push({
        t: Number(m.sendTime.toFixed(3)),
        type: 'lineEnd',
        index: i,
        level: 0.5,
        x: 0.62,
        intensity: 0.82,
        label: isTerminal ? 'إدخال الأمر (Enter)' : 'إرسال الرسالة',
      });
    } else {
      // Thinking dots / spinner ticks
      const thinkSpan = m.typingEnd - m.typingStart;
      if (thinkSpan > 0.15) {
        const dotCount = Math.max(1, Math.min(4, Math.floor(thinkSpan / 0.28)));
        for (let d = 0; d < dotCount; d++) {
          events.push({
            t: Number((m.typingStart + 0.1 + d * 0.28).toFixed(3)),
            type: 'tick',
            index: i * 10 + d,
            level: d / Math.max(1, dotCount),
            x: 0.38,
            intensity: 0.42,
            label: isTerminal ? 'دوران المؤشر' : 'نقاط التفكير',
          });
        }
      }
      // Receive bubble / start of AI line
      events.push({
        t: Number(m.receiveTime.toFixed(3)),
        type: 'line',
        index: i,
        level: 0.4,
        x: 0.36,
        intensity: 0.78,
        label: 'استلام الرد',
      });
      // Word ticks across AI reply (thinned nicely every 2-3 words)
      const words = clean.split(/\s+/).filter(Boolean);
      const replySpan = Math.max(0.12, m.streamEnd - m.receiveTime);
      const wordCandidates = words.map((w, wi) => ({
        t: m.receiveTime + ((wi + 0.5) / Math.max(1, words.length)) * replySpan,
        x: 0.38,
        isKeyword: false,
        wordIdx: wi,
        text: w,
      }));
      // Always thin chat replies to every 2-3 words
      const stride = words.length > 14 ? 3 : 2;
      for (let wi = 0; wi < wordCandidates.length; wi++) {
        if (wi > 0 && wi % stride !== 0) continue;
        events.push({
          t: Number(wordCandidates[wi].t.toFixed(3)),
          type: 'word',
          index: i * 100 + wi,
          level: wi / Math.max(1, words.length),
          x: 0.38,
          intensity: 0.42,
        });
      }
      if (hasKw) {
        events.push({
          t: Number((m.receiveTime + replySpan * 0.45).toFixed(3)),
          type: 'keyword',
          index: i,
          level: 0.9,
          x: 0.42,
          intensity: 0.85,
        });
      }
    }
  }

  events.push({
    t: Number(sched.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.6,
  });

  return events;
}

function extractPointsSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const { baseWidth: W } = size;
  const events: SoundEvent[] = [];

  const staticReveal = isPointsStaticRevealActive(custom, styleId);

  if (styleId === 'pts_flyer') {
    const creature = resolveFlyerCreature(custom.flyerCreature);
    if (!staticReveal) {
      events.push({
        t: 0.06,
        type: 'enter',
        index: 0,
        level: 0,
        x: 0.5,
        intensity: 0.6,
        variantHint: creature,
      });
    }
    if (resolvePointsFlyerLayout(custom) === 'horizontal-cards') {
      const plan = buildHorizontalCardsFlyerPlan(ctx, content, custom, size);
      if (!staticReveal) {
        plan.calmFlight.hops.forEach((hop, idx) => {
          events.push({
            t: Number(hop.startT.toFixed(3)),
            type: 'hop',
            index: idx,
            level: idx / Math.max(1, plan.calmFlight.hops.length),
            x: clamp(hop.bezier.p3.x / W, 0, 1),
            intensity: 0.65,
            variantHint: creature,
          });
        });
      }
      plan.cards.forEach((c, idx) => {
        events.push({
          t: Number(c.sched.startTime.toFixed(3)),
          type: 'item',
          index: idx,
          level: idx / Math.max(1, plan.cards.length - 1),
          x: clamp((c.cardX + c.cardW * 0.5) / W, 0, 1),
          intensity: 0.8,
        });
      });
      plan.allKeywordTimes.forEach((kt, idx) => {
        events.push({ t: Number(kt.toFixed(3)), type: 'keyword', index: idx, level: 0.9, x: 0.5, intensity: 0.85 });
      });
      events.push({
        t: Number(plan.schedule.exitStart.toFixed(3)),
        type: 'exit',
        index: 0,
        level: 0,
        x: 0.5,
        intensity: 0.55,
      });
      return events;
    }

    const { schedule, layout, waypoints } = buildPointsFlyerPlan(ctx, content, custom, size);
    if (!staticReveal) {
      waypoints.slice(1).forEach((wp, idx) => {
        events.push({
          t: Number(wp.t.toFixed(3)),
          type: 'hop',
          index: idx,
          level: idx / Math.max(1, waypoints.length),
          x: clamp(wp.x / W, 0, 1),
          intensity: 0.65,
          variantHint: creature,
        });
      });
    }
    schedule.itemTimes.forEach((itT, idx) => {
      events.push({
        t: Number(itT.toFixed(3)),
        type: 'item',
        index: idx,
        level: idx / Math.max(1, schedule.itemTimes.length - 1),
        x: 0.5,
        intensity: 0.8,
      });
    });
    layout.allKeywordTimes.forEach((kt, idx) => {
      events.push({ t: Number(kt.toFixed(3)), type: 'keyword', index: idx, level: 0.9, x: 0.5, intensity: 0.85 });
    });
    events.push({
      t: Number(schedule.exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.55,
    });
    return events;
  }

  const rawTitle = content.pointsTitle ?? custom.pointsTitle ?? '';
  const items = (content.pointsItems ?? custom.pointsItems ?? DEFAULT_POINTS_ITEMS).filter(
    (it) => it && typeof it.text === 'string' && stripKeywordMarkers(it.text).trim().length > 0
  );
  const timing = content.pointsTiming ?? custom.pointsTiming ?? DEFAULT_POINTS_TIMING;
  const schedule = computePointsSchedule(rawTitle, items, timing, styleId as import('../types').PointsStyleId);

  if (!staticReveal) {
    events.push({
      t: 0.04,
      type: 'enter',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.78,
    });
  }

  schedule.items.forEach((it, idx) => {
    const level = schedule.items.length > 1 ? idx / (schedule.items.length - 1) : 0;
    const isConduitStyle =
      styleId === 'pts_timeline' ||
      styleId === 'pts_orbit' ||
      styleId === 'pts_steps';
    const xPos =
      styleId === 'pts_orbit'
        ? clamp(0.5 + Math.cos((idx / Math.max(1, schedule.items.length)) * Math.PI * 2 - Math.PI * 0.5) * 0.35, 0.15, 0.85)
        : isConduitStyle
          ? clamp(0.2 + level * 0.6, 0.15, 0.85)
          : 0.5;
    if (isConduitStyle && !staticReveal) {
      events.push({
        t: Number(Math.max(0.05, it.startTime - 0.16).toFixed(3)),
        type: 'draw',
        index: idx,
        level,
        x: xPos,
        intensity: 0.6,
        duration: 0.18,
      });
      events.push({
        t: Number(it.startTime.toFixed(3)),
        type: 'node',
        index: idx,
        level,
        x: xPos,
        intensity: 0.84,
      });
    } else {
      events.push({
        t: Number(it.startTime.toFixed(3)),
        type: 'item',
        index: idx,
        level,
        x: xPos,
        intensity: 0.84,
      });
    }

    if (/\*[^*]+\*/.test(it.item.text)) {
      events.push({
        t: Number((it.startTime + 0.24).toFixed(3)),
        type: 'keyword',
        index: idx,
        level: 0.9,
        x: xPos,
        intensity: 0.88,
      });
    }
  });

  events.push({
    t: Number(schedule.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.65,
  });

  return events;
}

function extractBranchSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const { baseWidth: W } = size;
  const getter =
    styleId === 'br_flyer'
      ? getBrFlyerEventTimes
      : styleId === 'br_metro'
        ? getBrMetroEventTimes
        : styleId === 'br_neural'
          ? getBrNeuralEventTimes
          : getBrTreeEventTimes;
  const evTimes = getter(ctx, content, timeline, custom, size);
  const creature = resolveFlyerCreature(custom.flyerCreature);
  const timing = content.branchTiming ?? custom.branchTiming ?? DEFAULT_BRANCH_TIMING;
  const events: SoundEvent[] = [];

  // Re-evaluate layout only if br_flyer needs hops (or use branch times cleanly)
  const plan =
    styleId === 'br_flyer'
      ? buildBranchTreeLayout({
          ctx,
          custom,
          size,
          styleId: 'br_flyer',
          allowedArabicFonts: ['Cairo'],
          defaultArabicFont: 'Cairo',
          defaultEnglishFont: 'Plus Jakarta Sans',
        })
      : null;

  events.push({
    t: 0.04,
    type: 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.72,
    variantHint: styleId === 'br_flyer' ? creature : custom.branchTreeTheme,
  });

  if (typeof evTimes.rootTime === 'number') {
    events.push({
      t: Number(evTimes.rootTime.toFixed(3)),
      type: 'node',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.88,
      label: 'العقدة الرئيسية',
    });
  }

  const branchTimes = evTimes.branchTimes || [];
  branchTimes.forEach((bt, bi) => {
    const bx = clamp(branchTimes.length > 1 ? 0.25 + (bi / (branchTimes.length - 1)) * 0.5 : 0.5, 0.2, 0.8);
    if (styleId !== 'br_flyer') {
      events.push({
        t: Number(Math.max(0.05, bt - 0.14).toFixed(3)),
        type: 'draw',
        index: bi,
        level: 0.5,
        x: bx,
        intensity: 0.58,
      });
    } else {
      events.push({
        t: Number(Math.max(0.05, bt - 0.12).toFixed(3)),
        type: 'hop',
        index: bi,
        level: 0.5,
        x: bx,
        intensity: 0.65,
        variantHint: creature,
      });
    }
    events.push({
      t: Number(bt.toFixed(3)),
      type: 'node',
      index: bi + 1,
      level: 0.5,
      x: bx,
      intensity: 0.82,
    });
  });

  const subTimes = evTimes.subTimes || [];
  let subIdx = 0;
  subTimes.forEach((arr, bi) => {
    const bx = clamp(branchTimes.length > 1 ? 0.25 + (bi / (branchTimes.length - 1)) * 0.5 : 0.5, 0.2, 0.8);
    arr.forEach((st) => {
      events.push({
        t: Number(st.toFixed(3)),
        type: 'node',
        index: 10 + subIdx++,
        level: 1.0,
        x: bx,
        intensity: 0.72,
      });
    });
  });

  evTimes.keywordTimes.forEach((kt, ki) => {
    events.push({
      t: Number(kt.toFixed(3)),
      type: 'keyword',
      index: ki,
      level: 0.9,
      x: 0.5,
      intensity: 0.88,
    });
  });

  const maxNodeT = Math.max(
    evTimes.rootTime || 0,
    ...(evTimes.branchTimes || [0]),
    ...subTimes.flat(),
    plan ? plan.schedule.totalDuration - (timing.endHold || 2.5) : 3.0
  );
  const exitT = plan ? plan.schedule.exitStart : maxNodeT + Math.max(0.8, timing.endHold || 2.0);
  events.push({
    t: Number(exitT.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.58,
  });
  void W;
  return events;
}

function extractImageOrVideoOrGallerySoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const { baseWidth: W, baseHeight: H } = size;
  const events: SoundEvent[] = [];

  if (isGalleryActive(custom)) {
    const items = getEffectiveGalleryItems(content, custom);
    const schedule = computeGallerySchedule({
      itemCount: items.length,
      appearance: custom.galleryAppearance,
      interval: custom.galleryInterval,
      endHold: custom.galleryEndHold,
    });
    const boxPx = resolveGalleryBoxPixels(custom, size);
    const layout = computeGalleryLayout({
      items,
      boxX: boxPx.boxX,
      boxY: boxPx.boxY,
      boxWidth: boxPx.boxWidth,
      boxHeight: boxPx.boxHeight,
      format: custom.format,
      seed: custom.seed,
      styleId: custom.galleryStyleId || 'gal_float',
      floatIntensity: custom.galleryFloatIntensity ?? 1.0,
      highlightEnabled: custom.galleryHighlightCurrent !== false,
    });

    events.push({
      t: 0.04,
      type: 'enter',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.75,
    });

    items.forEach((it, idx) => {
      const start = schedule.itemStarts[idx] ?? schedule.intro;
      const itemPos = layout.slots[idx];
      const normX = itemPos ? clamp(itemPos.cx / W, 0.1, 0.9) : 0.5;
      events.push({
        t: Number(start.toFixed(3)),
        type: 'item',
        index: idx,
        level: idx / Math.max(1, items.length - 1),
        x: normX,
        intensity: 0.82,
      });
      if (it.caption && /\*[^*]+\*/.test(it.caption)) {
        events.push({
          t: Number((start + 0.18).toFixed(3)),
          type: 'keyword',
          index: idx,
          level: 0.85,
          x: normX,
          intensity: 0.85,
        });
      }
    });

    events.push({
      t: Number(schedule.exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.6,
    });
    return events;
  }

  if (custom.mode === 'video' || styleId.startsWith('vid_')) {
    const duration =
      content.videoMeta?.duration && content.videoMeta.duration > 0
        ? content.videoMeta.duration
        : custom.videoDurationSec && custom.videoDurationSec > 0
          ? custom.videoDurationSec
          : DEFAULT_VIDEO_DURATION;
    const vt = computeVideoTimeline({
      videoDuration: duration,
      trimIn: custom.videoTrimIn ?? 0,
      trimOut: custom.videoTrimOut ?? duration,
      speed: custom.videoSpeed ?? 1.0,
      customDurationEnabled: custom.videoCustomDurationEnabled,
      customDuration: custom.videoCustomDuration,
    });
    events.push({
      t: 0.04,
      type: styleId === 'vid_crt' ? 'power' : 'enter',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.78,
      variantHint: 'on',
    });

    const rawCap = custom.videoCaption ?? content.videoCaption ?? DEFAULT_VIDEO_CAPTION;
    if (stripKeywordMarkers(rawCap).trim().length > 0) {
      const capStart = vt.clipStart * 0.65;
      events.push({
        t: Number(capStart.toFixed(3)),
        type: 'line',
        index: 0,
        level: 0,
        x: 0.5,
        intensity: 0.68,
      });
      if (/\*[^*]+\*/.test(rawCap)) {
        events.push({
          t: Number((capStart + 0.18).toFixed(3)),
          type: 'keyword',
          index: 0,
          level: 0.85,
          x: 0.5,
          intensity: 0.85,
        });
      }
    }

    if (styleId === 'vid_camcorder') {
      const span = vt.exitStart - vt.clipStart;
      const ticks = Math.min(8, Math.floor(span / 1.0));
      for (let k = 1; k <= ticks; k++) {
        events.push({
          t: Number((vt.clipStart + k * 1.0).toFixed(3)),
          type: 'tick',
          index: k,
          level: 0.3,
          x: 0.5,
          intensity: 0.35,
        });
      }
    }

    events.push({
      t: Number(vt.exitStart.toFixed(3)),
      type: 'exit',
      index: 0,
      level: 0,
      x: 0.5,
      intensity: 0.65,
      variantHint: 'off',
    });
    return events;
  }

  // Image mode
  const eff = getEffectiveTimeline(timeline, content.imageCaption || content.quoteText, 'image');
  const posBox = getImagePositionBox(custom.position || 'center', custom.format, W, H);
  const cx = clamp((posBox.boxX + posBox.boxWidth * 0.5) / W, 0.15, 0.85);
  events.push({
    t: 0.05,
    type: styleId === 'img_spotlight' ? 'power' : 'enter',
    index: 0,
    level: 0,
    x: cx,
    intensity: 0.82,
  });

  if (styleId === 'img_cinematic' || custom.imagePushIn) {
    events.push({
      t: Number((eff.enter * 0.3).toFixed(3)),
      type: 'camera',
      index: 0,
      level: 0.5,
      x: cx,
      intensity: 0.62,
    });
  }

  const rawCap = custom.imageCaption ?? content.imageCaption ?? '';
  if (stripKeywordMarkers(rawCap).trim().length > 0) {
    events.push({
      t: Number((eff.enter * 0.55).toFixed(3)),
      type: 'line',
      index: 0,
      level: 0,
      x: cx,
      intensity: 0.68,
    });
    if (/\*[^*]+\*/.test(rawCap)) {
      events.push({
        t: Number((eff.enter * 0.72).toFixed(3)),
        type: 'keyword',
        index: 0,
        level: 0.88,
        x: cx,
        intensity: 0.86,
      });
    }
  }

  events.push({
    t: Number(eff.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: cx,
    intensity: 0.62,
  });

  void ctx;
  return events;
}

function extractStatsSoundEvents(
  styleId: StyleId,
  content: QuoteContent,
  custom: StyleCustomization
): SoundEvent[] {
  const rows = sanitizeStatsRows(
    content.statsRows ?? custom.statsRows ?? DEFAULT_STATS_ROWS,
    styleId === 'num_line' ? 12 : 8
  );
  const timing = content.statsTiming ?? custom.statsTiming ?? DEFAULT_STATS_TIMING;
  const format = resolveStatsFormat(content.statsFormat ?? custom.statsFormat);
  const sched = computeStatsSchedule(
    rows,
    timing,
    styleId as import('../types').StatsStyleId,
    custom.statsCounterLayout ?? 'sequence'
  );
  const events: SoundEvent[] = [];

  events.push({
    t: 0.05,
    type: 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.75,
  });

  if (styleId === 'num_line') {
    const startT = sched.rowTimes[0] ?? sched.introDuration;
    const endT = sched.countEnd[sched.countEnd.length - 1] ?? startT + sched.countDuration;
    const span = Math.max(0.2, endT - startT);
    const segments = Math.max(1, rows.length - 1);
    for (let i = 0; i < rows.length; i++) {
      const frac = rows.length > 1 ? i / (rows.length - 1) : 0.5;
      const segT = startT + frac * span;
      const prevVal = i > 0 ? rows[i - 1].value : rows[i].value;
      const slope = Math.abs(rows[i].value - prevVal);
      if (i > 0) {
        events.push({
          t: Number((startT + ((i - 0.5) / segments) * span).toFixed(3)),
          type: 'draw',
          index: i - 1,
          level: frac,
          x: clamp(0.15 + frac * 0.7, 0.1, 0.9),
          intensity: 0.62,
          duration: span / segments,
          speed: clamp(slope / Math.max(1, Math.abs(rows[i].value)), 0.25, 1.0),
        });
      }
      events.push({
        t: Number(segT.toFixed(3)),
        type: 'item',
        index: i,
        level: frac,
        x: clamp(0.15 + frac * 0.7, 0.1, 0.9),
        intensity: 0.74,
      });
    }
    events.push({
      t: Number(endT.toFixed(3)),
      type: 'countEnd',
      index: rows.length - 1,
      level: 1,
      x: 0.85,
      intensity: 0.9,
    });
  } else {
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      const rStart = sched.rowTimes[r] ?? sched.introDuration;
      const rEnd = sched.countEnd[r] ?? rStart + sched.countDuration;
      const xPos =
        custom.statsCounterLayout === 'grid' && rows.length > 1
          ? clamp(0.25 + ((r % 2) * 0.5), 0.2, 0.8)
          : 0.5;

      events.push({
        t: Number(rStart.toFixed(3)),
        type: 'item',
        index: r,
        level: rows.length > 1 ? r / (rows.length - 1) : 0,
        x: xPos,
        intensity: 0.72,
      });

      if (styleId === 'num_rings' || styleId === 'num_donut') {
        events.push({
          t: Number((rStart + 0.04).toFixed(3)),
          type: 'draw',
          index: r,
          level: rows.length > 1 ? r / (rows.length - 1) : 0.5,
          x: xPos,
          intensity: 0.64,
        });
      }

      // Emit exact visible-digit change 'count' events matching rendered odometer/numbers
      const counterEvents = sampleCounterDigitEvents({
        rowIndex: r,
        startSec: rStart,
        endSec: rEnd,
        targetValue: row.value,
        format,
        x: xPos,
        isEaseExpo: styleId === 'num_bars',
        label: row.label,
      });
      events.push(...counterEvents);

      events.push({
        t: Number(rEnd.toFixed(3)),
        type: 'countEnd',
        index: r,
        level: rows.length > 1 ? r / (rows.length - 1) : 1,
        x: xPos,
        intensity: 0.9,
        label: `نهاية عدّ: ${row.label}`,
      });
    }
  }

  events.push({
    t: Number(sched.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.6,
  });

  return events;
}

function extractLowerThirdSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const cfgMap: Record<string, typeof LT_BAR_CONFIG> = {
    lt_bar: LT_BAR_CONFIG,
    lt_glass: LT_GLASS_CONFIG,
    lt_blocks: LT_BLOCKS_CONFIG,
    lt_minimal: LT_MINIMAL_CONFIG,
    lt_news: LT_NEWS_CONFIG,
    lt_ink: LT_INK_CONFIG,
  };
  const cfg = cfgMap[styleId] || LT_BAR_CONFIG;
  const ltEv = getLowerThirdEventTimes(ctx, content, timeline, custom, size, cfg);
  const anchorX =
    custom.ltAnchor === 'bottom-left' || custom.ltAnchor === 'top-left'
      ? 0.25
      : custom.ltAnchor === 'bottom-center' || custom.ltAnchor === 'top-center'
        ? 0.5
        : 0.75;

  const events: SoundEvent[] = [
    {
      t: Number(ltEv.enterStart.toFixed(3)),
      type: 'enter',
      index: 0,
      level: 0,
      x: anchorX,
      intensity: 0.82,
    },
  ];

  (ltEv.textTimes || []).forEach((tt, idx) => {
    events.push({
      t: Number(tt.toFixed(3)),
      type: 'line',
      index: idx,
      level: idx * 0.5,
      x: anchorX,
      intensity: 0.7,
    });
  });

  if (typeof ltEv.tagTime === 'number') {
    events.push({
      t: Number(ltEv.tagTime.toFixed(3)),
      type: 'item',
      index: 0,
      level: 0.7,
      x: anchorX,
      intensity: 0.76,
      label: 'شارة التعريف',
    });
  }

  ltEv.keywordTimes.forEach((kt, idx) => {
    events.push({
      t: Number(kt.toFixed(3)),
      type: 'keyword',
      index: idx,
      level: 0.9,
      x: anchorX,
      intensity: 0.86,
    });
  });

  const ltTiming = custom.ltTiming || DEFAULT_LT_TIMING;
  const exitT = ltTiming.enterDuration + ltTiming.holdDuration;
  events.push({
    t: Number(exitT.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: anchorX,
    intensity: 0.62,
  });
  return events;
}

function extractQuizSoundEvents(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  styleId: StyleId,
  content: QuoteContent,
  timeline: TimelineConfig,
  custom: StyleCustomization,
  size: RenderSize
): SoundEvent[] {
  const questions = sanitizeQuizQuestions(
    content?.quizQuestions ?? custom.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS
  );
  const timing = custom.quizTiming ?? DEFAULT_QUIZ_TIMING;
  const schedule = computeQuizSchedule(questions, timing);
  const evTimes = getQuizEventTimes(ctx, content, timeline, custom, size, {
    ...QUIZ_STAGE_THEME,
    id: styleId as import('../types').QuizStyleId,
  });

  const events: SoundEvent[] = [];
  for (let qi = 0; qi < schedule.questions.length; qi++) {
    const q = schedule.questions[qi];
    events.push({
      t: Number(q.questionEnterTime.toFixed(3)),
      type: 'enter',
      index: qi,
      level: 0,
      x: 0.5,
      intensity: 0.82,
      label: `سؤال ${qi + 1}`,
    });

    q.optionTimes.forEach((ot, oi) => {
      const optCount = Math.max(1, q.optionTimes.length);
      events.push({
        t: Number(ot.toFixed(3)),
        type: 'item',
        index: qi * 10 + oi,
        level: oi / Math.max(1, optCount - 1),
        x: clamp(optCount > 2 ? (oi % 2 === 0 ? 0.65 : 0.35) : 0.5, 0.2, 0.8),
        intensity: 0.72,
      });
    });

    q.tickTimes.forEach((tt, ti) => {
      const isFinal3 = Boolean(schedule.countdownFinal3Flags[qi]?.[ti]);
      events.push({
        t: Number(tt.toFixed(3)),
        type: 'tick',
        index: qi * 30 + ti,
        level: clamp(ti / Math.max(1, q.tickTimes.length - 1), 0, 1),
        x: 0.5,
        intensity: isFinal3 ? 0.92 : 0.62,
        label: isFinal3 ? 'عد تنازلي أخير' : 'تكة المؤقت',
      });
    });

    if (q.suspenseStart < q.revealTime) {
      events.push({
        t: Number(q.suspenseStart.toFixed(3)),
        type: 'camera',
        index: qi,
        level: 0.8,
        x: 0.5,
        intensity: 0.74,
        duration: Math.max(0.25, q.revealTime - q.suspenseStart),
        label: 'وقفة الترقب',
      });
    }

    events.push({
      t: Number(q.revealTime.toFixed(3)),
      type: 'reveal',
      index: qi,
      level: 1,
      x: 0.5,
      intensity: 0.95,
      label: 'كشف الإجابة',
    });
    events.push({
      t: Number((q.revealTime + 0.03).toFixed(3)),
      type: 'correct',
      index: qi,
      level: 1,
      x: 0.5,
      intensity: 0.88,
    });
  }

  evTimes.keywordTimes.forEach((kt, idx) => {
    events.push({
      t: Number(kt.toFixed(3)),
      type: 'keyword',
      index: idx,
      level: 0.9,
      x: 0.5,
      intensity: 0.84,
    });
  });

  events.push({
    t: Number(schedule.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.62,
  });

  return events;
}

function extractHistorySoundEvents(
  styleId: StyleId,
  content: QuoteContent,
  custom: StyleCustomization
): SoundEvent[] {
  const histEvents = sanitizeHistoryEvents(content.historyEvents ?? custom.historyEvents ?? DEFAULT_HISTORY_EVENTS);
  const timing = custom.historyTiming ?? DEFAULT_HISTORY_TIMING;
  const camActive = (custom.historyCamera ?? 'follow') !== 'off';
  const schedule = computeHistorySchedule(histEvents, timing, { cameraActive: camActive });
  const events: SoundEvent[] = [];

  events.push({
    t: Number(schedule.enterStart.toFixed(3)),
    type: styleId === 'hist_neon' ? 'power' : 'enter',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.8,
  });

  if (styleId === 'hist_film') {
    const filmTicks = Math.min(10, Math.floor((schedule.exitStart - schedule.enterStart) / 0.85));
    for (let k = 1; k <= filmTicks; k++) {
      events.push({
        t: Number((schedule.enterStart + k * 0.85).toFixed(3)),
        type: 'tick',
        index: k,
        level: 0.4,
        x: 0.5,
        intensity: 0.4,
      });
    }
  }

  schedule.events.forEach((se, idx) => {
    const totalEv = Math.max(1, schedule.events.length);
    const level = totalEv > 1 ? idx / (totalEv - 1) : 0;
    const xPos =
      custom.historyDirection === 'vertical'
        ? 0.5
        : clamp(0.85 - level * 0.7, 0.1, 0.9);

    if (idx > 0 && schedule.cameraMoveTimes[idx]) {
      events.push({
        t: Number(schedule.cameraMoveTimes[idx].toFixed(3)),
        type: 'camera',
        index: idx,
        level,
        x: xPos,
        intensity: 0.62,
      });
    }

    if (styleId === 'hist_path') {
      events.push({
        t: Number(Math.max(0.04, se.dateTime - 0.16).toFixed(3)),
        type: 'draw',
        index: idx,
        level,
        x: xPos,
        intensity: 0.58,
      });
    }

    if (styleId === 'hist_years' && idx > 0) {
      const prevT = schedule.events[idx - 1].dateTime;
      const rollSpan = Math.max(0.1, se.dateTime - prevT);
      const steps = Math.min(6, Math.max(2, Math.floor(rollSpan / 0.12)));
      for (let s = 1; s < steps; s++) {
        events.push({
          t: Number((prevT + (s / steps) * rollSpan * 0.75).toFixed(3)),
          type: 'count',
          index: idx * 10 + s,
          level: s / steps,
          x: xPos,
          intensity: 0.55,
        });
      }
    }

    events.push({
      t: Number(se.dateTime.toFixed(3)),
      type: 'node',
      index: idx,
      level,
      x: xPos,
      intensity: 0.85,
      label: se.event.dateText,
    });

    events.push({
      t: Number(se.titleTime.toFixed(3)),
      type: 'item',
      index: idx,
      level,
      x: xPos,
      intensity: 0.72,
      label: stripKeywordMarkers(se.event.title),
    });

    if (/\*[^*]+\*/.test(se.event.title)) {
      events.push({
        t: Number((se.titleTime + 0.12).toFixed(3)),
        type: 'keyword',
        index: idx,
        level: 0.9,
        x: xPos,
        intensity: 0.86,
      });
    }
  });

  events.push({
    t: Number(schedule.exitStart.toFixed(3)),
    type: 'exit',
    index: 0,
    level: 0,
    x: 0.5,
    intensity: 0.62,
  });
  return events;
}

/**
 * Unified, deterministic schedule-driven sound event extractor.
 * Computes SoundEvent[] directly from the exact visual timing formulas of each style.
 */
export function getSoundEvents(scene: SoundSceneInput): SoundEvent[] {
  const ctx = scene.ctx || FALLBACK_MEASURE_CTX;
  const size = resolveSceneSize(scene);
  const { content, timeline, custom } = scene;
  const splitResolved = resolveSplitScreenRenderParams(custom, size);
  const effectiveCustom = splitResolved.active ? splitResolved.panelCustom : custom;
  const effectiveSize = splitResolved.active ? splitResolved.panelSize : size;
  const styleId = resolveActiveStyleId(effectiveCustom);
  const meta = getStyleMetadata(styleId);
  const mode = effectiveCustom.mode || meta.mode || 'quote';

  let rawEvents: SoundEvent[] = [];

  if (mode === 'quote') {
    rawEvents = extractQuoteSoundEvents(ctx, styleId, content, timeline, effectiveCustom, effectiveSize);
  } else if (mode === 'phrase') {
    rawEvents = extractPhraseSoundEvents(ctx, styleId, content, timeline, effectiveCustom, effectiveSize);
  } else if (mode === 'chat') {
    rawEvents = extractChatSoundEvents(ctx, styleId, content, effectiveCustom);
  } else if (mode === 'points') {
    rawEvents = extractPointsSoundEvents(ctx, styleId, content, effectiveCustom, effectiveSize);
  } else if (mode === 'branch') {
    rawEvents = extractBranchSoundEvents(ctx, styleId, content, timeline, effectiveCustom, effectiveSize);
  } else if (mode === 'image' || mode === 'video') {
    rawEvents = extractImageOrVideoOrGallerySoundEvents(
      ctx,
      styleId,
      content,
      timeline,
      effectiveCustom,
      effectiveSize
    );
  } else if (mode === 'stats') {
    rawEvents = extractStatsSoundEvents(styleId, content, effectiveCustom);
  } else if (mode === 'lowerthird') {
    rawEvents = extractLowerThirdSoundEvents(ctx, styleId, content, timeline, effectiveCustom, effectiveSize);
  } else if (mode === 'quiz') {
    rawEvents = extractQuizSoundEvents(ctx, styleId, content, timeline, effectiveCustom, effectiveSize);
  } else if (mode === 'history') {
    rawEvents = extractHistorySoundEvents(styleId, content, effectiveCustom);
  }

  if (splitResolved.active) {
    const xStart = splitResolved.geometry.panelRect.x / splitResolved.geometry.fullWidth;
    const xSpan = splitResolved.geometry.panelRect.w / splitResolved.geometry.fullWidth;
    rawEvents = rawEvents.map((e) => ({
      ...e,
      x: clamp(xStart + clamp(e.x ?? 0.5, 0, 1) * xSpan, 0, 1),
    }));
  }

  // Clamp to timeline end if known
  if (typeof scene.totalDurationOverride === 'number' && scene.totalDurationOverride > 0) {
    const cap = scene.totalDurationOverride;
    rawEvents = rawEvents.map((e) => ({ ...e, t: clamp(e.t, 0, cap) }));
  }

  // Apply video / multi-item clip audio protection when clip audio is playing
  let spans: Array<{ start: number; end: number }> = scene.videoClipAudioSpans || [];
  if (spans.length === 0 && scene.hasVideoClipAudio) {
    if (isGalleryActive(custom)) {
      const items = getEffectiveGalleryItems(content, custom);
      const sched = computeGallerySchedule({
        itemCount: items.length,
        appearance: custom.galleryAppearance,
        interval: custom.galleryInterval,
        endHold: custom.galleryEndHold,
      });
      spans = items
        .map((it, idx) =>
          it.kind === 'video' && it.audioEnabled && it.hasAudio !== false && (it.audioVolume ?? 0.8) > 0.01
            ? { start: sched.itemStarts[idx] ?? sched.intro, end: sched.total }
            : null
        )
        .filter((s): s is { start: number; end: number } => Boolean(s));
    } else if (mode === 'video' && (custom.videoAudioEnabled ?? true) && (custom.videoAudioVolume ?? 0.85) > 0.01) {
      const duration =
        content.videoMeta?.duration && content.videoMeta.duration > 0
          ? content.videoMeta.duration
          : custom.videoDurationSec || DEFAULT_VIDEO_DURATION;
      const vt = computeVideoTimeline({
        videoDuration: duration,
        trimIn: custom.videoTrimIn ?? 0,
        trimOut: custom.videoTrimOut ?? duration,
        speed: custom.videoSpeed ?? 1.0,
        customDurationEnabled: custom.videoCustomDurationEnabled,
        customDuration: custom.videoCustomDuration,
      });
      spans = [{ start: vt.clipStart, end: vt.clipEnd }];
    }
  }

  const protectedEvents = applyVideoClipAudioProtection(rawEvents, spans);
  return applyDensityLimiter(protectedEvents, scene.intensity || 'medium');
}
