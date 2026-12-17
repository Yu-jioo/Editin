import {
  AspectRatioFormat,
  BackgroundMode,
  BranchNode,
  BranchStyleId,
  BranchSubItem,
  BranchTimingConfig,
  BranchTreeData,
  ChatMessage,
  ChatStyleId,
  ChatTimingConfig,
  ExportFps,
  ExportQuality,
  ExportResolution,
  GalleryAppearanceMode,
  HistoryCameraMode,
  HistoryDirectionMode,
  HistoryEraItem,
  HistoryEventItem,
  HistorySpacingMode,
  HistoryStyleId,
  HistoryTimingConfig,
  ImageStyleId,
  LowerThirdAnchor,
  LowerThirdStyleId,
  LowerThirdTimingConfig,
  LowerThirdType,
  PhrasePosition,
  PointsItem,
  PointsMarkerType,
  PointsStyleId,
  PointsTimingConfig,
  QuizMarkerType,
  QuizQuestionItem,
  QuizStyleId,
  QuizTimingConfig,
  RenderSize,
  ResolvedTextDirection,
  SplitScreenSide,
  SpotlightRegion,
  StatsCounterLayoutMode,
  StatsDigitMode,
  StatsNumberFormatConfig,
  StatsRowItem,
  StatsStyleId,
  StatsTimingConfig,
  StudioMode,
  StyleCustomization,
  StyleId,
  TextDirection,
  TimelineConfig,
  VideoEndBehavior,
  VideoLayoutBox,
  VideoStyleId,
} from '../types';

/**
 * Clamps a numeric value between min and max.
 */
export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

/**
 * Linearly interpolates between a and b by t.
 */
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp(t, 0, 1);
}

/**
 * Normalized progress of t within [start, end], clamped to [0, 1].
 */
export function progress(t: number, start: number, end: number): number {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

/**
 * Smooth ease-out cubic curve (fast start, gentle settle).
 */
export function easeOutCubic(x: number): number {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Smooth ease-in cubic curve (gentle start, fast exit).
 */
export function easeInCubic(x: number): number {
  const c = clamp(x, 0, 1);
  return c * c * c;
}

/**
 * Smooth ease-in-out cubic curve.
 */
export function easeInOutCubic(x: number): number {
  const c = clamp(x, 0, 1);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

/**
 * Smooth ease-out exponential curve (fast numeric count-up with silky settle).
 */
export function easeOutExpo(x: number): number {
  const c = clamp(x, 0, 1);
  return c >= 1 ? 1 : 1 - Math.pow(2, -10 * c);
}

/**
 * Smooth ease-in-out sine curve for graceful flying creature arcs.
 */
export function easeInOutSine(x: number): number {
  const c = clamp(x, 0, 1);
  return -(Math.cos(Math.PI * c) - 1) / 2;
}

/**
 * Quartic ease-out for crisp minimal animations.
 */
export function easeOutQuart(x: number): number {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 4);
}

/**
 * Ease-out back curve with slight overshoot for punchy scale reveals.
 */
export function easeOutBack(x: number, overshoot: number = 1.70158): number {
  const c = clamp(x, 0, 1);
  const c1 = overshoot;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(c - 1, 3) + c1 * Math.pow(c - 1, 2);
}

/**
 * Strips unescaped keyword marker asterisks so word counting reflects actual visible words.
 */
export function stripKeywordMarkers(text: string): string {
  if (!text) return '';
  return text.replace(/\\\*/g, '★').replace(/\*/g, '').replace(/★/g, '*');
}

/**
 * Counts words in an Arabic/multilingual string accurately (ignoring keyword asterisks).
 */
export function countWords(text: string): number {
  const cleaned = stripKeywordMarkers(text).trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

const ARABIC_COMBINING_MARK_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D4-\u08E1\u08E3-\u08FF]/;

/**
 * Counts logical keystrokes (base characters + spaces, grouping combining Arabic tashkeel with their base letter).
 */
export function countLogicalKeystrokes(text: string): number {
  const cleaned = stripKeywordMarkers(text).trim();
  if (!cleaned) return 0;
  let count = 0;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '\r' || ch === '\n') continue;
    if (!ARABIC_COMBINING_MARK_RE.test(ch)) {
      count++;
    }
  }
  return Math.max(1, count);
}

/**
 * Computes auto hold time for Quote mode: ~0.4s per word, minimum 4 seconds, clamped to 15s max.
 */
export function computeAutoHoldDuration(quoteText: string): number {
  const words = countWords(quoteText);
  const calculated = Math.round(words * 0.4 * 10) / 10;
  return clamp(Math.max(4, calculated), 2, 15);
}

/**
 * Computes auto hold time for Key Phrase mode: ~0.35s per word, minimum 2 seconds, max 8 seconds.
 */
export function computePhraseAutoHoldDuration(phraseText: string): number {
  const words = countWords(phraseText);
  const calculated = Math.round(words * 0.35 * 10) / 10;
  return clamp(calculated, 2.0, 8.0);
}

export const DEFAULT_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: 'msg-1',
    role: 'user',
    text: 'كيف أبدأ تعلم البرمجة بفعالية؟',
  },
  {
    id: 'msg-2',
    role: 'ai',
    text: 'ابدأ ببناء مشاريع صغيرة يومياً، فالسر الحقيقي يكمن في *الاستمرارية* والتطبيق العملي.',
  },
];

export const DEFAULT_CHAT_TIMING: ChatTimingConfig = {
  userTypingSpeed: 18, // 8-30 chars/s, default 18
  aiReplySpeed: 9, // 4-20 words/s, default 9
  thinkingDelay: 0.9, // 0-10 s, default 0.9
  messageGap: 0.4, // 0.2-3 s, default 0.4
  endHold: 2.0, // 1-6 s, default 2
};

export const DEFAULT_POINTS_TITLE = '٣ أسرار للنجاح';

export const DEFAULT_POINTS_ITEMS: PointsItem[] = [
  {
    id: 'pt-1',
    text: 'تحديد هدف واضح ومكتوب بدقة',
  },
  {
    id: 'pt-2',
    text: 'التعلم المستمر وتطوير المهارات يومياً',
  },
  {
    id: 'pt-3',
    text: 'الحفاظ على *الاستمرارية* رغم التحديات',
  },
];

export const MAX_POINTS_ITEMS = 12;

export const DEFAULT_POINTS_TIMING: PointsTimingConfig = {
  revealInterval: 1.2, // 0.4-3.0s, default 1.2s (2.5s for pts_ranking)
  autoInterval: false, // ~0.2s per word, min 0.8s
  endHold: 2.0, // 1.0-6.0s, default 2.0s
};

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Converts Western digits in a number or string into Arabic-Indic digits (٠-٩).
 */
export function toArabicIndicDigits(val: number | string): string {
  return String(val).replace(/\d/g, (d) => ARABIC_INDIC_DIGITS[Number(d)] || d);
}

/**
 * Formats a point marker according to markerType ('western' | 'arabic-indic' | 'bullets' | 'checks' | 'none').
 */
export function formatPointMarker(
  index: number,
  markerType: PointsMarkerType = 'arabic-indic',
  totalCount: number = index + 1,
  isCountdown: boolean = false
): string {
  const num = isCountdown ? Math.max(1, totalCount - index) : index + 1;
  switch (markerType) {
    case 'western':
      return String(num);
    case 'arabic-indic':
      return toArabicIndicDigits(num);
    case 'bullets':
      return '•';
    case 'checks':
      return '✓';
    case 'none':
      return '';
    default:
      return toArabicIndicDigits(num);
  }
}

/**
 * Counts word stats across the optional title and points items.
 * Soft warning if any item > 14 words or total exceeds scaled limit (80 words for <= 8 items, +12 words per item above 8).
 */
export function countPointsStats(
  title: string = '',
  items: PointsItem[] = []
): {
  totalWords: number;
  maxItemWords: number;
  longItemIndices: number[];
  hasLongItem: boolean;
  totalWordLimit: number;
  exceedsTotalLimit: boolean;
} {
  let totalWords = countWords(title || '');
  let maxItemWords = 0;
  let activeCount = 0;
  const longItemIndices: number[] = [];

  (items || []).forEach((item, idx) => {
    if (!item || !item.text) return;
    const w = countWords(item.text);
    if (w <= 0) return;
    activeCount++;
    totalWords += w;
    if (w > maxItemWords) maxItemWords = w;
    if (w > 14) {
      longItemIndices.push(idx + 1);
    }
  });

  const totalWordLimit = activeCount > 8 ? 80 + (activeCount - 8) * 12 : 80;

  return {
    totalWords,
    maxItemWords,
    longItemIndices,
    hasLongItem: maxItemWords > 14,
    totalWordLimit,
    exceedsTotalLimit: totalWords > totalWordLimit,
  };
}

/**
 * Parses quick-paste text for Multi Points mode:
 * - One item per line
 * - Strips leading "-", "•", "1.", "١.", "1)", "١)", etc.
 * - Ignores empty items, caps at MAX_POINTS_ITEMS (12) items.
 */
export function parseQuickPastePointsItems(rawPaste: string): PointsItem[] {
  if (!rawPaste || !rawPaste.trim()) return [];
  const lines = rawPaste.split(/\r?\n/);
  const parsed: PointsItem[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Strip leading bullets or numbering ("-", "•", "1.", "١.", "1-", "١)", etc.)
    // Be careful not to strip "*keyword*" at the start of a line unless "*" is followed by whitespace
    const stripped = trimmed
      .replace(/^(?:[-•●▪▸◦]+|\*\s+|(?:\d+|[٠-٩]+)\s*[.)\-:：])\s*/, '')
      .trim();

    if (stripKeywordMarkers(stripped).trim().length > 0 && parsed.length < MAX_POINTS_ITEMS) {
      parsed.push({
        id: `pt-${Date.now()}-${parsed.length + 1}`,
        text: stripped,
      });
    }
  }

  return parsed.slice(0, MAX_POINTS_ITEMS);
}

export interface ScheduledPointItem {
  index: number;
  displayNumber: number; // 1..N normally, or N..1 in pts_ranking
  item: PointsItem;
  startTime: number; // itemTimes[i]
  revealEnd: number; // when this item's entrance/typing/tick finishes
  activeEnd: number; // when the next item starts (or exitStart for the last item)
  intervalDuration: number;
  wordCount: number;
  keystrokeCount: number;
}

export interface PointsSceneSchedule {
  introDuration: number; // fixed 0.6s
  exitDuration: number; // fixed 0.6s
  requestedEndHold: number;
  effectiveEndHold: number;
  holdExtended: boolean;
  extendedReasonAr?: string;
  items: ScheduledPointItem[];
  itemTimes: number[];
  lastItemRevealEnd: number;
  pullBackStart?: number;
  pullBackEnd?: number;
  exitStart: number;
  totalDuration: number;
}

/**
 * Computes the deterministic schedule for Multi Points ("نقاط") mode.
 * - Fixed intro = 0.6s, fixed exit = 0.6s.
 * - Reveal interval = 0.4 - 3.0s (default 1.2s, or 2.5s for pts_ranking) or auto (~0.2s/word, min 0.8s).
 * - When cameraActive is enabled (non-ranking), guarantees:
 *   hold last item 0.6s -> ease out to full list 1.0s -> full view >= 1.5s before exit.
 * - Otherwise guarantees at least 0.8s of full visibility after the last item finishes revealing.
 */
export function computePointsSchedule(
  title: string = DEFAULT_POINTS_TITLE,
  items: PointsItem[] = DEFAULT_POINTS_ITEMS,
  timing: PointsTimingConfig = DEFAULT_POINTS_TIMING,
  styleId: PointsStyleId = 'pts_timeline',
  options?: { cameraActive?: boolean }
): PointsSceneSchedule {
  void title;
  const introDuration = 0.6;
  const exitDuration = 0.6;
  const defaultInterval = styleId === 'pts_ranking' ? 2.5 : 1.2;
  const baseInterval = clamp(timing?.revealInterval ?? defaultInterval, 0.4, 3.0);
  const autoInterval = Boolean(timing?.autoInterval);
  const requestedEndHold = clamp(timing?.endHold ?? 2.0, 1.0, 6.0);

  const validItems = (items || [])
    .filter((it) => it && typeof it.text === 'string' && stripKeywordMarkers(it.text).trim().length > 0)
    .slice(0, MAX_POINTS_ITEMS);

  const scheduledItems: ScheduledPointItem[] = [];
  const itemTimes: number[] = [];

  let cursor = introDuration;
  const totalCount = validItems.length;

  for (let i = 0; i < totalCount; i++) {
    const it = validItems[i];
    const words = Math.max(1, countWords(it.text));
    const keystrokes = Math.max(1, countLogicalKeystrokes(it.text));

    const itemInterval = autoInterval
      ? Math.max(styleId === 'pts_ranking' ? 1.2 : 0.8, Number((words * 0.2).toFixed(2)))
      : baseInterval;

    const startTime = Number(cursor.toFixed(3));
    itemTimes.push(startTime);

    const flyerWipeDur =
      styleId === 'pts_flyer'
        ? clamp(timing?.flyerRevealDuration ?? 0.65, 0.2, 2.0)
        : 0.38;

    // Estimate how long this item takes to finish its reveal animation
    let revealSpan = 0.42;
    if (styleId === 'pts_ranking') {
      // Slam number + text punch + keyword badge pop
      revealSpan = 0.52;
    } else if (styleId === 'pts_flyer') {
      revealSpan = Number(flyerWipeDur.toFixed(3));
    }

    const revealEnd = Number((startTime + revealSpan).toFixed(3));
    const minIntervalForReveal =
      styleId === 'pts_flyer' ? flyerWipeDur + 0.14 : itemInterval;
    const nextCursor =
      i < totalCount - 1
        ? Number((startTime + Math.max(itemInterval, minIntervalForReveal)).toFixed(3))
        : startTime;

    scheduledItems.push({
      index: i,
      displayNumber: styleId === 'pts_ranking' ? totalCount - i : i + 1,
      item: it,
      startTime,
      revealEnd,
      activeEnd: nextCursor,
      intervalDuration: itemInterval,
      wordCount: words,
      keystrokeCount: keystrokes,
    });

    if (i < totalCount - 1) {
      cursor = nextCursor;
    }
  }

  const lastItem = scheduledItems[scheduledItems.length - 1];
  const lastItemStart = lastItem ? lastItem.startTime : introDuration;
  const lastItemRevealEnd = lastItem ? lastItem.revealEnd : introDuration + 0.4;

  const cameraActive = Boolean(options?.cameraActive) && styleId !== 'pts_ranking';
  const pullBackStart = cameraActive
    ? Number((lastItemRevealEnd + 0.6).toFixed(3))
    : undefined;
  const pullBackEnd = cameraActive && pullBackStart !== undefined
    ? Number((pullBackStart + 1.0).toFixed(3))
    : undefined;

  // At least 0.8s of full visibility must remain after the last item finishes revealing;
  // when camera is active, hold last item 0.6s -> ease out 1.0s -> keep full list >= 1.5s.
  const minVisibleAfterReveal = cameraActive
    ? 3.1
    : totalCount > 8 && styleId !== 'pts_ranking'
      ? Number((0.8 + (totalCount - 8) * 0.2).toFixed(2))
      : 0.8;
  const rawExitStart = lastItemStart + requestedEndHold;
  const minRequiredExitStart = lastItemRevealEnd + minVisibleAfterReveal;

  let effectiveEndHold = requestedEndHold;
  let holdExtended = false;
  let extendedReasonAr: string | undefined;

  if (minRequiredExitStart > rawExitStart + 0.04) {
    effectiveEndHold = Number(
      (Math.ceil((minRequiredExitStart - lastItemStart) * 10) / 10).toFixed(1)
    );
    holdExtended = true;
    extendedReasonAr = cameraActive
      ? `تم تمديد ثبات النهاية تلقائياً إلى ${effectiveEndHold.toFixed(1)} ثانية لإتمام ابتعاد الكاميرا وضمان بقاء القائمة كاملة واضحة لمدة 1.5 ثانية على الأقل.`
      : `تم تمديد ثبات النهاية تلقائياً إلى ${effectiveEndHold.toFixed(1)} ثانية لضمان بقاء جميع النقاط واضحة لمدة ${minVisibleAfterReveal.toFixed(1)} ثانية على الأقل بعد اكتمال آخر نقطة.`;
  }

  const exitStart = Number((lastItemStart + effectiveEndHold).toFixed(2));
  if (lastItem) {
    lastItem.activeEnd = exitStart;
  }
  const totalDuration = Number((exitStart + exitDuration).toFixed(2));

  return {
    introDuration,
    exitDuration,
    requestedEndHold,
    effectiveEndHold,
    holdExtended,
    extendedReasonAr,
    items: scheduledItems,
    itemTimes,
    lastItemRevealEnd: Number(lastItemRevealEnd.toFixed(3)),
    pullBackStart,
    pullBackEnd,
    exitStart,
    totalDuration,
  };
}

/**
 * Counts total visible words across all non-empty chat messages.
 */
export function countChatTotalWords(messages: ChatMessage[] = []): number {
  let total = 0;
  for (const m of messages) {
    if (!m || !m.text) continue;
    total += countWords(m.text);
  }
  return total;
}

/**
 * Parses quick-paste text where lines starting with "س:" become user messages
 * and lines starting with "ج:" become AI replies. Empty messages are ignored. Max 8 messages.
 */
export function parseQuickPasteChatMessages(rawPaste: string): ChatMessage[] {
  if (!rawPaste || !rawPaste.trim()) return [];
  const rawLines = rawPaste.split(/\r?\n/);
  const parsed: ChatMessage[] = [];

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const userMatch = trimmed.match(/^(?:س|سؤال|Q)\s*[:：-]\s*(.*)$/i);
    const aiMatch = trimmed.match(/^(?:ج|جواب|رد|A)\s*[:：-]\s*(.*)$/i);

    if (userMatch) {
      const body = userMatch[1].trim();
      if (stripKeywordMarkers(body).trim().length > 0 && parsed.length < 8) {
        parsed.push({
          id: `msg-${Date.now()}-${parsed.length + 1}`,
          role: 'user',
          text: body,
        });
      }
    } else if (aiMatch) {
      const body = aiMatch[1].trim();
      if (stripKeywordMarkers(body).trim().length > 0 && parsed.length < 8) {
        parsed.push({
          id: `msg-${Date.now()}-${parsed.length + 1}`,
          role: 'ai',
          text: body,
        });
      }
    } else if (parsed.length > 0) {
      // Continuation line of previous message
      parsed[parsed.length - 1].text += `\n${trimmed}`;
    } else if (stripKeywordMarkers(trimmed).trim().length > 0 && parsed.length < 8) {
      parsed.push({
        id: `msg-${Date.now()}-1`,
        role: 'user',
        text: trimmed,
      });
    }
  }

  return parsed.filter((m) => stripKeywordMarkers(m.text).trim().length > 0).slice(0, 8);
}

export interface ScheduledChatMessage {
  index: number;
  message: ChatMessage;
  role: 'user' | 'ai';
  startTime: number;
  typingStart: number; // for user: typing start
  typingEnd: number; // for user: typing end
  sendTime: number; // for user: moment message is sent / Enter is pressed
  thinkingStart: number; // for ai: start of thinking indicator
  thinkingEnd: number; // for ai: end of thinking indicator
  receiveTime: number; // for ai: moment reply starts streaming
  streamEnd: number; // for ai: moment reply finishes streaming
  endTime: number;
  wordCount: number;
  keystrokeCount: number;
}

export interface ChatConversationSchedule {
  introDuration: number; // fixed 0.6s
  exitDuration: number; // fixed 0.6s
  endHold: number;
  items: ScheduledChatMessage[];
  conversationEnd: number;
  exitStart: number;
  totalDuration: number;
  sendTimes: number[];
  receiveTimes: number[];
}

/**
 * Builds the deterministic schedule for AI Chat mode from messages and ChatTimingConfig.
 * Empty messages are ignored. Max 8 messages.
 * Fixed intro = 0.6s, fixed exit = 0.6s.
 */
export function computeChatSchedule(
  messages: ChatMessage[] = DEFAULT_CHAT_MESSAGES,
  timing: ChatTimingConfig = DEFAULT_CHAT_TIMING,
  styleId: ChatStyleId = 'chat_modern'
): ChatConversationSchedule {
  const userTypingSpeed = clamp(timing?.userTypingSpeed ?? 18, 8, 30);
  const aiReplySpeed = clamp(timing?.aiReplySpeed ?? 9, 4, 20);
  const thinkingDelay = clamp(timing?.thinkingDelay ?? 0.9, 0, 10);
  const messageGap = clamp(timing?.messageGap ?? 0.4, 0.2, 3);
  const endHold = clamp(timing?.endHold ?? 2.0, 1, 6);

  const introDuration = 0.6;
  const exitDuration = 0.6;

  const validMessages = (messages || [])
    .filter((m) => m && typeof m.text === 'string' && stripKeywordMarkers(m.text).trim().length > 0)
    .slice(0, 8);

  const items: ScheduledChatMessage[] = [];
  const sendTimes: number[] = [];
  const receiveTimes: number[] = [];

  let cursor = introDuration;

  for (let i = 0; i < validMessages.length; i++) {
    const msg = validMessages[i];
    const words = Math.max(1, countWords(msg.text));
    const keystrokes = Math.max(1, countLogicalKeystrokes(msg.text));

    if (msg.role === 'user') {
      const startTime = Number(cursor.toFixed(3));
      const typingStart = startTime;
      const typingDur = Math.max(0.18, keystrokes / userTypingSpeed);
      const typingEnd = Number((typingStart + typingDur).toFixed(3));
      const sendTime = Number((typingEnd + 0.04).toFixed(3));
      const popSettle = styleId === 'chat_modern' ? 0.24 : 0.06;
      const endTime = Number((sendTime + popSettle).toFixed(3));

      sendTimes.push(sendTime);

      items.push({
        index: i,
        message: msg,
        role: 'user',
        startTime,
        typingStart,
        typingEnd,
        sendTime,
        thinkingStart: startTime,
        thinkingEnd: startTime,
        receiveTime: sendTime,
        streamEnd: endTime,
        endTime,
        wordCount: words,
        keystrokeCount: keystrokes,
      });

      cursor = endTime + messageGap;
    } else {
      const startTime = Number(cursor.toFixed(3));
      const thinkingStart = startTime;
      const thinkingEnd = Number((thinkingStart + thinkingDelay).toFixed(3));
      const receiveTime = thinkingEnd;
      // Each word fades in over ~0.12s at aiReplySpeed words/s
      const streamSpan = Math.max(0.22, (words - 1) / aiReplySpeed + 0.14);
      const streamEnd = Number((receiveTime + streamSpan).toFixed(3));
      const endTime = streamEnd;

      receiveTimes.push(receiveTime);

      items.push({
        index: i,
        message: msg,
        role: 'ai',
        startTime,
        typingStart: receiveTime,
        typingEnd: streamEnd,
        sendTime: receiveTime,
        thinkingStart,
        thinkingEnd,
        receiveTime,
        streamEnd,
        endTime,
        wordCount: words,
        keystrokeCount: keystrokes,
      });

      cursor = endTime + messageGap;
    }
  }

  const conversationEnd =
    items.length > 0 ? items[items.length - 1].endTime : introDuration + 0.5;
  const exitStart = Number((conversationEnd + endHold).toFixed(2));
  const totalDuration = Number((exitStart + exitDuration).toFixed(2));

  return {
    introDuration,
    exitDuration,
    endHold,
    items,
    conversationEnd,
    exitStart,
    totalDuration,
    sendTimes,
    receiveTimes,
  };
}

/**
 * Computes effective timeline durations and total duration.
 * In Phrase mode, ensures per-word or keystroke reveals finish by enter + 0.35 * hold and at least 0.8s
 * of full visibility remains after the last element (including annotations/underlines); otherwise extends hold.
 * In Chat mode, computes the deterministic schedule from chatMessages and chatTiming.
 * In Points mode, computes the deterministic schedule from pointsItems and pointsTiming.
 */
export function getEffectiveTimeline(
  timeline: TimelineConfig,
  quoteText: string,
  mode: StudioMode = 'quote',
  annotationExtraSec: number = 0,
  typingConfig?: {
    isTypingStyle?: boolean;
    typingSpeed?: number; // 8-30 chars/sec (default 18)
    typingStartSec?: number;
    lineBreakGapSec?: number;
    estimatedLineBreaks?: number;
    chatMessages?: ChatMessage[];
    chatTiming?: ChatTimingConfig;
    chatStyleId?: ChatStyleId;
    pointsTitle?: string;
    pointsItems?: PointsItem[];
    pointsTiming?: PointsTimingConfig;
    pointsStyleId?: PointsStyleId;
    pointsCamera?: 'off' | 'follow' | 'auto';
    branchData?: BranchTreeData;
    branchTiming?: BranchTimingConfig;
    branchStyleId?: BranchStyleId;
    branchCamera?: 'auto' | 'off' | 'follow';
    imageStyleId?: ImageStyleId;
    videoEnterDuration?: number;
    videoExitDuration?: number;
    videoDurationSec?: number;
    videoTrimIn?: number;
    videoTrimOut?: number;
    videoSpeed?: number;
    videoCustomDurationEnabled?: boolean;
    videoCustomDuration?: number;
    galleryEnabled?: boolean;
    galleryItemCount?: number;
    galleryAppearance?: GalleryAppearanceMode;
    galleryInterval?: number;
    galleryEndHold?: number;
    statsRows?: StatsRowItem[];
    statsTiming?: StatsTimingConfig;
    statsStyleId?: StatsStyleId;
    statsCounterLayout?: StatsCounterLayoutMode;
    ltMainText?: string;
    ltSecondaryText?: string;
    ltTagText?: string;
    ltTiming?: LowerThirdTimingConfig;
    ltStyleId?: LowerThirdStyleId;
    quizQuestions?: QuizQuestionItem[];
    quizTiming?: QuizTimingConfig;
    historyEvents?: HistoryEventItem[];
    historyTiming?: HistoryTimingConfig;
    historyCamera?: HistoryCameraMode;
  }
): {
  enter: number;
  hold: number;
  exit: number;
  exitStart: number;
  total: number;
  holdExtended?: boolean;
  extendedReasonAr?: string;
} {
  if (mode === 'history') {
    const camMode = typingConfig?.historyCamera ?? 'follow';
    const sched = computeHistorySchedule(
      typingConfig?.historyEvents ?? DEFAULT_HISTORY_EVENTS,
      typingConfig?.historyTiming ?? DEFAULT_HISTORY_TIMING,
      { cameraActive: camMode !== 'off' }
    );
    const enter = sched.enterStart;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended: sched.holdExtended,
      extendedReasonAr: sched.extendedReasonAr,
    };
  }
  if (mode === 'quiz') {
    const sched = computeQuizSchedule(
      typingConfig?.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS,
      typingConfig?.quizTiming ?? DEFAULT_QUIZ_TIMING
    );
    const enter = sched.questions[0]?.optionsSettled ?? 1.6;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
    };
  }
  if (mode === 'lowerthird') {
    const sched = computeLowerThirdSchedule(
      typingConfig?.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      typingConfig?.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      typingConfig?.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      typingConfig?.ltTiming ?? DEFAULT_LT_TIMING,
      typingConfig?.ltStyleId ?? 'lt_bar'
    );
    return {
      enter: sched.enterDuration,
      hold: sched.holdDuration,
      exit: sched.exitDuration,
      exitStart: sched.exitStart,
      total: sched.totalDuration,
    };
  }
  if (mode === 'stats') {
    const sched = computeStatsSchedule(
      typingConfig?.statsRows ?? DEFAULT_STATS_ROWS,
      typingConfig?.statsTiming ?? DEFAULT_STATS_TIMING,
      typingConfig?.statsStyleId ?? 'num_counter',
      typingConfig?.statsCounterLayout
    );
    const enter = sched.introDuration;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended: sched.holdExtended,
      extendedReasonAr: sched.extendedReasonAr,
    };
  }
  if (mode === 'branch') {
    const branchCameraMode = typingConfig?.branchCamera ?? 'follow';
    const sched = computeBranchSchedule(
      typingConfig?.branchData ?? DEFAULT_BRANCH_DATA,
      typingConfig?.branchTiming ?? DEFAULT_BRANCH_TIMING,
      { cameraActive: branchCameraMode === 'follow' }
    );
    const enter = sched.introDuration;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended: sched.holdExtended,
      extendedReasonAr: sched.extendedReasonAr,
    };
  }
  if (mode === 'points') {
    const activePtsStyle = typingConfig?.pointsStyleId ?? 'pts_timeline';
    const ptsCamMode = activePtsStyle === 'pts_ranking' ? 'off' : (typingConfig?.pointsCamera ?? 'off');
    const items = typingConfig?.pointsItems ?? DEFAULT_POINTS_ITEMS;
    const sched = computePointsSchedule(
      typingConfig?.pointsTitle ?? DEFAULT_POINTS_TITLE,
      items,
      typingConfig?.pointsTiming ?? DEFAULT_POINTS_TIMING,
      activePtsStyle,
      { cameraActive: ptsCamMode === 'follow' || (ptsCamMode === 'auto' && items.length >= 6) }
    );
    const enter = sched.introDuration;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended: sched.holdExtended,
      extendedReasonAr: sched.extendedReasonAr,
    };
  }
  if (mode === 'chat') {
    const sched = computeChatSchedule(
      typingConfig?.chatMessages ?? DEFAULT_CHAT_MESSAGES,
      typingConfig?.chatTiming ?? DEFAULT_CHAT_TIMING,
      typingConfig?.chatStyleId ?? 'chat_modern'
    );
    const enter = sched.introDuration;
    const exit = sched.exitDuration;
    const exitStart = sched.exitStart;
    const total = sched.totalDuration;
    const hold = Number(Math.max(1.0, exitStart - enter).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
    };
  }
  if (mode === 'phrase') {
    const enter = clamp(timeline.enterDuration, 0.4, 8.0);
    let hold = timeline.autoHold
      ? computePhraseAutoHoldDuration(quoteText)
      : clamp(timeline.holdDuration, 1.5, 15.0);
    const exit = clamp(timeline.exitDuration, 0.3, 2.0);

    const words = Math.max(1, countWords(quoteText));
    // Minimum comfortable per-word reveal span (~0.12s per word beyond enter)
    let revealFinishTime = enter + Math.max(0, Math.max(enter * 0.85, words * 0.12) - enter);

    if (typingConfig?.isTypingStyle) {
      const speed = clamp(typingConfig.typingSpeed ?? 18, 8, 30);
      const keystrokes = countLogicalKeystrokes(quoteText);
      const startSec = typingConfig.typingStartSec ?? 0.34;
      const lineBreaks = typingConfig.estimatedLineBreaks ?? Math.max(0, Math.ceil(words / 4) - 1);
      const lineGap = typingConfig.lineBreakGapSec ?? 0.12;
      const typingEndTime = startSec + keystrokes / speed + lineBreaks * lineGap;
      revealFinishTime = Math.max(revealFinishTime, typingEndTime);
    }

    const neededOverflowIntoHold = Math.max(0, revealFinishTime - enter);

    // Rule 1: Per-word or typing reveals must finish by enter + 0.35 * hold
    const minHoldForReveals = neededOverflowIntoHold > 0 ? neededOverflowIntoHold / 0.35 : 0;

    // Rule 2: At least 0.8s of full visibility must remain after the last element (including annotations/underlines)
    const lastElementTime = revealFinishTime + Math.max(0.25, annotationExtraSec);
    const minHoldForVisibility = Math.max(0, lastElementTime + 0.8 - enter);

    const requiredHold = Math.max(minHoldForReveals, minHoldForVisibility);
    let holdExtended = false;
    let extendedReasonAr: string | undefined;

    if (requiredHold > hold + 0.05) {
      hold = Number((Math.ceil(requiredHold * 10) / 10).toFixed(1));
      holdExtended = true;
      extendedReasonAr = typingConfig?.isTypingStyle
        ? `تم تمديد وقت الثبات تلقائياً إلى ${hold.toFixed(1)} ثانية لإتمام الكتابة الآلية وبقاء الجملة واضحة لمدة 0.8 ثانية على الأقل قبل الخروج.`
        : `تم تمديد وقت الثبات تلقائياً إلى ${hold.toFixed(1)} ثانية لضمان بقاء الجملة والتأثيرات واضحة لمدة 0.8 ثانية على الأقل قبل الخروج.`;
    }

    const total = Number((enter + hold + exit).toFixed(2));
    const exitStart = Number((enter + hold).toFixed(2));

    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended,
      extendedReasonAr,
    };
  }

  if ((mode === 'image' || mode === 'video') && typingConfig?.galleryEnabled) {
    const itemCount = clamp(Math.round(typingConfig.galleryItemCount ?? 4), 1, 8);
    const appearance: GalleryAppearanceMode =
      typingConfig.galleryAppearance === 'together' ? 'together' : 'stagger';
    const interval = clamp(typingConfig.galleryInterval ?? 0.7, 0.3, 2.0);
    const endHold = clamp(typingConfig.galleryEndHold ?? 3.0, 1.0, 8.0);
    const intro = 0.6;
    const exit = 0.6;
    const entranceDur = 0.7;
    const lastStart = appearance === 'stagger' ? intro + (itemCount - 1) * interval : intro;
    const enter = Number((lastStart + entranceDur).toFixed(2));
    const hold = Number(endHold.toFixed(2));
    const exitStart = Number((enter + hold).toFixed(2));
    const total = Number((exitStart + exit).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
    };
  }

  if (mode === 'image') {
    const enter = clamp(timeline.enterDuration, 0.3, 8.0);
    let hold = timeline.autoHold
      ? computePhraseAutoHoldDuration(quoteText || DEFAULT_IMAGE_CAPTION)
      : clamp(timeline.holdDuration, 1.0, 15.0);
    const exit = clamp(timeline.exitDuration, 0.3, 2.0);

    // Ensure spotlight camera zoom (~0.8s) + annotation draw (~0.5s) + 0.8s visibility fits comfortably
    const activeImgStyle = typingConfig?.imageStyleId;
    let holdExtended = false;
    let extendedReasonAr: string | undefined;
    if (activeImgStyle === 'img_spotlight') {
      const minSpotlightHold = 2.2;
      if (hold < minSpotlightHold - 0.04) {
        hold = minSpotlightHold;
        holdExtended = true;
        extendedReasonAr = `تم تمديد وقت الثبات تلقائياً إلى ${hold.toFixed(1)} ثانية لإتمام حركة التقريب ورسم التحديد وبقاء الصورة واضحة لمدة 0.8 ثانية على الأقل.`;
      }
    }

    const total = Number((enter + hold + exit).toFixed(2));
    const exitStart = Number((enter + hold).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
      holdExtended,
      extendedReasonAr,
    };
  }

  if (mode === 'video') {
    const enter = clamp(typingConfig?.videoEnterDuration ?? VIDEO_ENTER_DURATION, 0.3, 4.0);
    const exit = clamp(typingConfig?.videoExitDuration ?? VIDEO_EXIT_DURATION, 0.3, 2.0);
    const vt = computeVideoTimeline({
      videoDuration: typingConfig?.videoDurationSec ?? DEFAULT_VIDEO_DURATION,
      trimIn: typingConfig?.videoTrimIn ?? 0,
      trimOut: typingConfig?.videoTrimOut ?? typingConfig?.videoDurationSec ?? DEFAULT_VIDEO_DURATION,
      speed: typingConfig?.videoSpeed ?? 1.0,
      customDurationEnabled: typingConfig?.videoCustomDurationEnabled,
      customDuration: typingConfig?.videoCustomDuration,
    });
    const hold = vt.hold;
    const total = Number((enter + hold + exit).toFixed(2));
    const exitStart = Number((enter + hold).toFixed(2));
    return {
      enter,
      hold,
      exit,
      exitStart,
      total,
    };
  }

  const enter = clamp(timeline.enterDuration, 0.5, 8.0);
  const hold = timeline.autoHold
    ? computeAutoHoldDuration(quoteText)
    : clamp(timeline.holdDuration, 2.0, 15.0);
  const exit = clamp(timeline.exitDuration, 0.5, 2.0);
  const total = Number((enter + hold + exit).toFixed(2));
  const exitStart = Number((enter + hold).toFixed(2));

  return {
    enter,
    hold,
    exit,
    exitStart,
    total,
  };
}

export const DEFAULT_IMAGE_CAPTION = 'لحظة *تاريخية* توثّق بداية التحول الرقمي';
export const DEFAULT_IMAGE_SOURCE_LINE = 'المصدر: الأرشيف التقني ٢٠٢٥';
export const DEFAULT_SPOTLIGHT_REGION: SpotlightRegion = {
  x: 0.3,
  y: 0.3,
  w: 0.4,
  h: 0.4,
};
export const DEFAULT_IMAGE_TIMELINE: TimelineConfig = {
  enterDuration: 0.8,
  holdDuration: 3.0,
  exitDuration: 0.6,
  autoHold: false,
};

export const DEFAULT_VIDEO_CAPTION = 'لقطة *حية* توثّق الفكرة بوضوح';
export const DEFAULT_VIDEO_SOURCE_LINE = 'المصدر: مقطع توثيقي';
export const DEFAULT_VIDEO_DURATION = 6.0;
export const VIDEO_ENTER_DURATION = 0.6;
export const VIDEO_EXIT_DURATION = 0.5;
export const DEFAULT_VIDEO_BOX: VideoLayoutBox = {
  x: 18,
  y: 12,
  w: 64,
  h: 76,
};
export const DEFAULT_VIDEO_TIMELINE: TimelineConfig = {
  enterDuration: VIDEO_ENTER_DURATION,
  holdDuration: DEFAULT_VIDEO_DURATION,
  exitDuration: VIDEO_EXIT_DURATION,
  autoHold: false,
};

export interface VideoTimelineComputed {
  enter: number;
  hold: number;
  exit: number;
  clipStart: number;
  clipEnd: number;
  exitStart: number;
  total: number;
  trimmedDuration: number;
  naturalSpan: number;
  trimIn: number;
  trimOut: number;
  speed: number;
}

/**
 * Computes Video mode timing:
 * - Enter: 0.6s
 * - Exit: 0.5s
 * - Middle clip span: (trimOut - trimIn) / speed (automatic) OR customDuration when customDurationEnabled is true.
 */
export function computeVideoTimeline(params: {
  videoDuration?: number;
  trimIn?: number;
  trimOut?: number;
  speed?: number;
  customDurationEnabled?: boolean;
  customDuration?: number;
}): VideoTimelineComputed {
  const duration = Math.max(0.2, Number.isFinite(params.videoDuration) ? params.videoDuration! : DEFAULT_VIDEO_DURATION);
  const rawIn = clamp(params.trimIn ?? 0, 0, Math.max(0, duration - 0.1));
  const rawOut = clamp(params.trimOut ?? duration, rawIn + 0.1, duration);
  const trimmedDuration = Math.max(0.1, Number((rawOut - rawIn).toFixed(3)));
  const speed = clamp(params.speed ?? 1.0, 0.5, 2.0);
  const naturalSpan = Math.max(0.3, Number((trimmedDuration / speed).toFixed(2)));
  const middle =
    params.customDurationEnabled && Number.isFinite(params.customDuration)
      ? clamp(params.customDuration!, 0.5, 120)
      : naturalSpan;

  const enter = VIDEO_ENTER_DURATION;
  const exit = VIDEO_EXIT_DURATION;
  const clipStart = enter;
  const clipEnd = Number((enter + middle).toFixed(2));
  const exitStart = clipEnd;
  const total = Number((enter + middle + exit).toFixed(2));

  return {
    enter,
    hold: middle,
    exit,
    clipStart,
    clipEnd,
    exitStart,
    total,
    trimmedDuration,
    naturalSpan,
    trimIn: rawIn,
    trimOut: rawOut,
    speed,
  };
}

/**
 * Computes deterministic source video timestamp (in seconds) for any scene time `t`:
 * sourceTime = trimIn + elapsed * speed, respecting:
 * - Before clipStart: returns trimIn (first frame).
 * - Freeze endBehavior: clamps to trimOut.
 * - Loop endBehavior: wraps modulo trimmedDuration.
 */
export function computeVideoSourceTime(
  sceneT: number,
  opts: {
    clipStart?: number;
    clipEnd?: number;
    trimIn?: number;
    trimOut?: number;
    speed?: number;
    endBehavior?: VideoEndBehavior;
  }
): number {
  const clipStart = opts.clipStart ?? VIDEO_ENTER_DURATION;
  const trimIn = Math.max(0, opts.trimIn ?? 0);
  const trimOut = Math.max(trimIn + 0.1, opts.trimOut ?? trimIn + DEFAULT_VIDEO_DURATION);
  const trimmedDur = Math.max(0.1, trimOut - trimIn);
  const speed = clamp(opts.speed ?? 1.0, 0.5, 2.0);
  const clipEnd = opts.clipEnd ?? clipStart + trimmedDur / speed;
  const endBehavior: VideoEndBehavior = opts.endBehavior || 'freeze';

  if (sceneT <= clipStart) {
    return trimIn;
  }

  const effectiveElapsed = Math.min(Math.max(0, sceneT - clipStart), Math.max(0, clipEnd - clipStart));
  const rawAdvance = effectiveElapsed * speed;

  if (rawAdvance <= trimmedDur + 1e-6) {
    return clamp(trimIn + rawAdvance, trimIn, trimOut);
  }

  if (endBehavior === 'loop') {
    const wrapped = rawAdvance % trimmedDur;
    return clamp(trimIn + wrapped, trimIn, trimOut);
  }

  return trimOut;
}

/**
 * Returns the typing, chat, points, image, or video timeline configuration for getEffectiveTimeline.
 */
export function getTypingConfigForCustomization(custom?: StyleCustomization):
  | {
      isTypingStyle?: boolean;
      typingSpeed?: number;
      typingStartSec?: number;
      lineBreakGapSec?: number;
      chatMessages?: ChatMessage[];
      chatTiming?: ChatTimingConfig;
      chatStyleId?: ChatStyleId;
      pointsTitle?: string;
      pointsItems?: PointsItem[];
      pointsTiming?: PointsTimingConfig;
      pointsStyleId?: PointsStyleId;
      pointsCamera?: 'off' | 'follow' | 'auto';
      branchData?: BranchTreeData;
      branchTiming?: BranchTimingConfig;
      branchStyleId?: BranchStyleId;
      branchCamera?: 'auto' | 'off' | 'follow';
      imageStyleId?: ImageStyleId;
      videoStyleId?: VideoStyleId;
      videoDurationSec?: number;
      videoTrimIn?: number;
      videoTrimOut?: number;
      videoSpeed?: number;
      videoCustomDurationEnabled?: boolean;
      videoCustomDuration?: number;
      videoEnterDuration?: number;
      videoExitDuration?: number;
      galleryEnabled?: boolean;
      galleryItemCount?: number;
      galleryAppearance?: GalleryAppearanceMode;
      galleryInterval?: number;
      galleryEndHold?: number;
      statsRows?: StatsRowItem[];
      statsTiming?: StatsTimingConfig;
      statsStyleId?: StatsStyleId;
      statsCounterLayout?: StatsCounterLayoutMode;
      ltMainText?: string;
      ltSecondaryText?: string;
      ltTagText?: string;
      ltTiming?: LowerThirdTimingConfig;
      ltStyleId?: LowerThirdStyleId;
      quizQuestions?: QuizQuestionItem[];
      quizTiming?: QuizTimingConfig;
      historyEvents?: HistoryEventItem[];
      historyTiming?: HistoryTimingConfig;
      historyCamera?: HistoryCameraMode;
    }
  | undefined {
  if (!custom) return undefined;
  if (custom.mode === 'history') {
    return {
      historyEvents: custom.historyEvents ?? DEFAULT_HISTORY_EVENTS,
      historyTiming: custom.historyTiming ?? DEFAULT_HISTORY_TIMING,
      historyCamera: custom.historyCamera ?? 'follow',
    };
  }
  if (custom.mode === 'quiz') {
    return {
      quizQuestions: custom.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS,
      quizTiming: custom.quizTiming ?? DEFAULT_QUIZ_TIMING,
    };
  }
  if (custom.mode === 'lowerthird') {
    const candidate = custom.ltStyleId || custom.styleId;
    const activeLtStyle: LowerThirdStyleId =
      candidate === 'lt_bar' ||
      candidate === 'lt_glass' ||
      candidate === 'lt_blocks' ||
      candidate === 'lt_minimal' ||
      candidate === 'lt_news' ||
      candidate === 'lt_ink'
        ? candidate
        : 'lt_bar';
    return {
      ltMainText: custom.ltMainText ?? DEFAULT_LT_MAIN_TEXT,
      ltSecondaryText: custom.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT,
      ltTagText: custom.ltTagText ?? DEFAULT_LT_TAG_TEXT,
      ltTiming: custom.ltTiming ?? DEFAULT_LT_TIMING,
      ltStyleId: activeLtStyle,
    };
  }
  if (custom.mode === 'stats') {
    const candidate = custom.statsStyleId || custom.styleId;
    const activeStatsStyle: StatsStyleId =
      candidate === 'num_counter' ||
      candidate === 'num_rings' ||
      candidate === 'num_bars' ||
      candidate === 'num_line' ||
      candidate === 'num_donut' ||
      candidate === 'num_kpi'
        ? candidate
        : 'num_counter';
    return {
      statsRows: custom.statsRows ?? DEFAULT_STATS_ROWS,
      statsTiming: custom.statsTiming ?? DEFAULT_STATS_TIMING,
      statsStyleId: activeStatsStyle,
      statsCounterLayout: custom.statsCounterLayout ?? 'sequence',
    };
  }
  if (custom.mode === 'branch') {
    const candidate = custom.branchStyleId || custom.styleId;
    const activeBranchStyle: BranchStyleId =
      candidate === 'br_flyer' ||
      candidate === 'br_metro' ||
      candidate === 'br_neural' ||
      candidate === 'br_tree'
        ? candidate
        : 'br_flyer';
    return {
      branchData: custom.branchData ?? DEFAULT_BRANCH_DATA,
      branchTiming: custom.branchTiming ?? DEFAULT_BRANCH_TIMING,
      branchStyleId: activeBranchStyle,
      branchCamera: custom.branchCamera ?? 'follow',
    };
  }
  if ((custom.mode === 'video' || custom.mode === 'image') && custom.galleryEnabled) {
    const count =
      custom.galleryItems && custom.galleryItems.length > 0 ? custom.galleryItems.length : 4;
    return {
      galleryEnabled: true,
      galleryItemCount: count,
      galleryAppearance: custom.galleryAppearance || 'stagger',
      galleryInterval: custom.galleryInterval ?? 0.7,
      galleryEndHold: custom.galleryEndHold ?? 3.0,
    };
  }
  if (custom.mode === 'video') {
    const activeVideoStyle: VideoStyleId =
      custom.videoStyleId ||
      (custom.styleId === 'vid_crt' ||
      custom.styleId === 'vid_phone' ||
      custom.styleId === 'vid_cinematic' ||
      custom.styleId === 'vid_floating' ||
      custom.styleId === 'vid_pip' ||
      custom.styleId === 'vid_camcorder'
        ? custom.styleId
        : 'vid_floating');
    const dur = custom.videoDurationSec ?? DEFAULT_VIDEO_DURATION;
    return {
      videoStyleId: activeVideoStyle,
      videoDurationSec: dur,
      videoTrimIn: custom.videoTrimIn ?? 0,
      videoTrimOut: custom.videoTrimOut ?? dur,
      videoSpeed: custom.videoSpeed ?? 1.0,
      videoCustomDurationEnabled: custom.videoCustomDurationEnabled ?? false,
      videoCustomDuration: custom.videoCustomDuration,
      videoEnterDuration: VIDEO_ENTER_DURATION,
      videoExitDuration: VIDEO_EXIT_DURATION,
    };
  }
  if (custom.mode === 'image') {
    const validImageStyles = new Set<string>([
      'img_polaroid',
      'img_browser',
      'img_newspaper',
      'img_cinematic',
      'img_floating',
      'img_spotlight',
    ]);
    const activeImageStyle: ImageStyleId =
      custom.imageStyleId && validImageStyles.has(custom.imageStyleId)
        ? custom.imageStyleId
        : validImageStyles.has(custom.styleId)
          ? (custom.styleId as ImageStyleId)
          : 'img_polaroid';
    return {
      imageStyleId: activeImageStyle,
    };
  }
  if (custom.mode === 'points') {
    const validPointsStyles = new Set<string>([
      'pts_timeline',
      'pts_ranking',
      'pts_flyer',
      'pts_cinematic',
      'pts_crystal',
      'pts_orbit',
      'pts_steps',
    ]);
    const activePointsStyle: PointsStyleId =
      custom.pointsStyleId && validPointsStyles.has(custom.pointsStyleId)
        ? custom.pointsStyleId
        : validPointsStyles.has(custom.styleId)
          ? (custom.styleId as PointsStyleId)
          : 'pts_timeline';
    return {
      pointsTitle: custom.pointsTitle ?? DEFAULT_POINTS_TITLE,
      pointsItems: custom.pointsItems ?? DEFAULT_POINTS_ITEMS,
      pointsTiming: custom.pointsTiming ?? DEFAULT_POINTS_TIMING,
      pointsStyleId: activePointsStyle,
      pointsCamera: activePointsStyle === 'pts_ranking' ? 'off' : (custom.pointsCamera ?? 'off'),
    };
  }
  if (custom.mode === 'chat') {
    const activeChatStyle: ChatStyleId =
      custom.chatStyleId ||
      (custom.styleId === 'chat_terminal' ? custom.styleId : 'chat_modern');
    return {
      chatMessages: custom.chatMessages ?? DEFAULT_CHAT_MESSAGES,
      chatTiming: custom.chatTiming ?? DEFAULT_CHAT_TIMING,
      chatStyleId: activeChatStyle,
    };
  }
  const activeId =
    custom.mode === 'phrase' ? custom.phraseStyleId || custom.styleId : custom.styleId;
  if (activeId === 'pixel_terminal') {
    return {
      isTypingStyle: true,
      typingSpeed: clamp(custom.typingSpeed ?? 18, 8, 30),
      typingStartSec: custom.terminalBootLine ? 0.56 : 0.34,
      lineBreakGapSec: 0.1,
    };
  }
  if (activeId === 'old_typewriter') {
    return {
      isTypingStyle: true,
      typingSpeed: clamp(custom.typingSpeed ?? 18, 8, 30),
      typingStartSec: 0.32,
      lineBreakGapSec: 0.16,
    };
  }
  return undefined;
}

export const DEFAULT_SPLIT_SCREEN_SIZE_PCT = 40;
export const SPLIT_SCREEN_MIN_PCT = 25;
export const SPLIT_SCREEN_MAX_PCT = 60;

export interface SplitScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SplitScreenGeometry {
  active: boolean;
  side: SplitScreenSide;
  sizePct: number;
  greenPct: number;
  fullWidth: number;
  fullHeight: number;
  panelRect: SplitScreenRect;
  greenRect: SplitScreenRect;
  exportGreenWidth: number;
  exportGreenHeight: number;
  panelFormat: AspectRatioFormat;
  panelScale: number;
  virtualWidth: number;
  virtualHeight: number;
}

export function isSplitScreenSupportedMode(mode?: StudioMode): boolean {
  return (mode || 'quote') !== 'lowerthird';
}

export function isSplitScreenActive(
  custom?: Pick<StyleCustomization, 'splitScreenEnabled' | 'mode'> | null
): boolean {
  return Boolean(custom?.splitScreenEnabled) && isSplitScreenSupportedMode(custom?.mode);
}

export function resolveSplitScreenSide(
  custom?: Pick<StyleCustomization, 'splitScreenSide' | 'format'> | null
): SplitScreenSide {
  const raw = custom?.splitScreenSide;
  if (raw === 'right' || raw === 'left' || raw === 'top' || raw === 'bottom') {
    return raw;
  }
  return custom?.format === '16:9' ? 'right' : 'bottom';
}

export function resolveSplitScreenSizePct(
  custom?: Pick<StyleCustomization, 'splitScreenSizePct'> | null
): number {
  const raw = custom?.splitScreenSizePct;
  const val = typeof raw === 'number' && Number.isFinite(raw) ? raw : DEFAULT_SPLIT_SCREEN_SIZE_PCT;
  return clamp(Math.round(val), SPLIT_SCREEN_MIN_PCT, SPLIT_SCREEN_MAX_PCT);
}

export function computeSplitScreenGeometry(
  custom: Pick<
    StyleCustomization,
    'format' | 'mode' | 'splitScreenEnabled' | 'splitScreenSide' | 'splitScreenSizePct'
  >,
  resolutionScale: number = 1
): SplitScreenGeometry {
  const fullWidth = custom.format === '16:9' ? 1920 : 1080;
  const fullHeight = custom.format === '16:9' ? 1080 : 1920;
  const active = isSplitScreenActive(custom);
  const side = resolveSplitScreenSide(custom);
  const sizePct = resolveSplitScreenSizePct(custom);
  const greenPct = 100 - sizePct;

  let panelRect: SplitScreenRect = { x: 0, y: 0, w: fullWidth, h: fullHeight };
  let greenRect: SplitScreenRect = { x: 0, y: 0, w: 0, h: 0 };

  if (active) {
    if (side === 'left') {
      const pw = Math.round((fullWidth * sizePct) / 100);
      panelRect = { x: 0, y: 0, w: pw, h: fullHeight };
      greenRect = { x: pw, y: 0, w: fullWidth - pw, h: fullHeight };
    } else if (side === 'right') {
      const pw = Math.round((fullWidth * sizePct) / 100);
      panelRect = { x: fullWidth - pw, y: 0, w: pw, h: fullHeight };
      greenRect = { x: 0, y: 0, w: fullWidth - pw, h: fullHeight };
    } else if (side === 'top') {
      const ph = Math.round((fullHeight * sizePct) / 100);
      panelRect = { x: 0, y: 0, w: fullWidth, h: ph };
      greenRect = { x: 0, y: ph, w: fullWidth, h: fullHeight - ph };
    } else {
      const ph = Math.round((fullHeight * sizePct) / 100);
      panelRect = { x: 0, y: fullHeight - ph, w: fullWidth, h: ph };
      greenRect = { x: 0, y: 0, w: fullWidth, h: fullHeight - ph };
    }
  }

  const panelFormat: AspectRatioFormat =
    !active
      ? custom.format
      : panelRect.w >= panelRect.h * 1.15
        ? '16:9'
        : '9:16';

  const targetMinW = panelFormat === '9:16' ? 720 : 960;
  const targetMinH = panelFormat === '9:16' ? 920 : 680;
  const panelScale = active
    ? Math.min(1, panelRect.w / targetMinW, panelRect.h / targetMinH)
    : 1;

  const virtualWidth = active ? panelRect.w / panelScale : fullWidth;
  const virtualHeight = active ? panelRect.h / panelScale : fullHeight;

  return {
    active,
    side,
    sizePct,
    greenPct,
    fullWidth,
    fullHeight,
    panelRect,
    greenRect,
    exportGreenWidth: Math.round(greenRect.w * resolutionScale),
    exportGreenHeight: Math.round(greenRect.h * resolutionScale),
    panelFormat,
    panelScale,
    virtualWidth,
    virtualHeight,
  };
}

/**
 * Resolves the active BackgroundMode from StyleCustomization (backward-compatible with boolean greenScreen).
 * In Split Screen mode, 'black' background is disallowed and automatically falls back to 'style'.
 */
export function resolveBackgroundMode(custom: StyleCustomization): BackgroundMode {
  const raw: BackgroundMode = custom.backgroundMode
    ? custom.backgroundMode
    : custom.greenScreen
      ? 'green'
      : 'style';
  if (isSplitScreenActive(custom) && raw === 'black') {
    return 'style';
  }
  return raw;
}

export function resolveSplitScreenRenderParams(
  custom: StyleCustomization,
  size: RenderSize
): {
  active: boolean;
  geometry: SplitScreenGeometry;
  panelCustom: StyleCustomization;
  panelSize: RenderSize;
} {
  const geometry = computeSplitScreenGeometry(custom, size.scale);
  if (!geometry.active) {
    return {
      active: false,
      geometry,
      panelCustom: custom,
      panelSize: size,
    };
  }

  const bg = resolveBackgroundMode(custom);
  const panelCustom: StyleCustomization = {
    ...custom,
    format: geometry.panelFormat,
    position: 'fullscreen',
    backgroundMode: bg,
    greenScreen: bg === 'green',
    videoBox: { x: 6, y: 6, w: 88, h: 88 },
    videoAllowOutOfMargin: false,
  };

  const panelSize: RenderSize = {
    width: Math.max(1, Math.round(geometry.panelRect.w * size.scale)),
    height: Math.max(1, Math.round(geometry.panelRect.h * size.scale)),
    baseWidth: geometry.virtualWidth,
    baseHeight: geometry.virtualHeight,
    scale: size.scale * geometry.panelScale,
  };

  return {
    active: true,
    geometry,
    panelCustom,
    panelSize,
  };
}

export function isPointsStaticRevealSupportedStyle(
  styleId?: StyleId | string | null
): boolean {
  return styleId === 'pts_timeline' || styleId === 'pts_flyer';
}

export function isPointsStaticRevealActive(
  custom?: Pick<
    StyleCustomization,
    'mode' | 'styleId' | 'pointsStyleId' | 'pointsStaticReveal'
  > | null,
  explicitStyleId?: StyleId | string | null
): boolean {
  if (!custom?.pointsStaticReveal) return false;
  if (explicitStyleId) {
    return isPointsStaticRevealSupportedStyle(explicitStyleId);
  }
  if (custom.mode && custom.mode !== 'points') return false;
  const resolved = custom.pointsStyleId || custom.styleId;
  return isPointsStaticRevealSupportedStyle(resolved);
}

/**
 * Detects whether the text is predominantly Left-to-Right (English/Latin) or Right-to-Left (Arabic).
 */
export function detectTextDirection(
  text: string,
  configuredDirection: TextDirection = 'auto'
): ResolvedTextDirection {
  if (configuredDirection === 'rtl') return 'rtl';
  if (configuredDirection === 'ltr') return 'ltr';

  const cleaned = stripKeywordMarkers(text || '');
  const arabicMatches = cleaned.match(
    /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g
  );
  const latinMatches = cleaned.match(/[A-Za-z]/g);

  const arabicCount = arabicMatches ? arabicMatches.length : 0;
  const latinCount = latinMatches ? latinMatches.length : 0;

  if (latinCount > arabicCount) {
    return 'ltr';
  }
  return 'rtl';
}

/**
 * Resolves the effective text direction from customization and raw text.
 */
export function resolveTextDirection(
  custom?: StyleCustomization,
  text?: string
): ResolvedTextDirection {
  const configured = custom?.textDirection || 'auto';
  return detectTextDirection(text || '', configured);
}

/**
 * Computes the target layout bounding box and alignment for Key Phrase positions.
 * Enforces >= 6% safe margin on all sides:
 * - top / bottom: full-width band ~28% of height
 * - left / right: column ~44% of width, vertically centered
 * - center: box ~70% x 40%
 * - fullscreen: huge text filling the safe area (88% x 84%)
 */
export function getPhrasePositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080,
  direction: ResolvedTextDirection = 'rtl'
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  align: 'right' | 'center' | 'left';
} {
  const effectivePos: PhrasePosition =
    format === '9:16' && (position === 'left' || position === 'right') ? 'center' : position;

  const sideAlign = direction === 'ltr' ? 'left' : 'right';

  switch (effectivePos) {
    case 'top':
      return {
        boxX: Math.round(W * 0.08),
        boxY: Math.round(H * 0.06),
        boxWidth: Math.round(W * 0.84),
        boxHeight: Math.round(H * 0.28),
        align: 'center',
      };
    case 'bottom':
      return {
        boxX: Math.round(W * 0.08),
        boxY: Math.round(H * 0.66),
        boxWidth: Math.round(W * 0.84),
        boxHeight: Math.round(H * 0.28),
        align: 'center',
      };
    case 'right':
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round(H * 0.22),
        boxWidth: Math.round(W * 0.44),
        boxHeight: Math.round(H * 0.56),
        align: sideAlign,
      };
    case 'left':
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round(H * 0.22),
        boxWidth: Math.round(W * 0.44),
        boxHeight: Math.round(H * 0.56),
        align: sideAlign,
      };
    case 'fullscreen':
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round(H * 0.08),
        boxWidth: Math.round(W * 0.88),
        boxHeight: Math.round(H * 0.84),
        align: 'center',
      };
    case 'center':
    default:
      return {
        boxX: Math.round(W * 0.15),
        boxY: Math.round(H * 0.3),
        boxWidth: Math.round(W * 0.7),
        boxHeight: Math.round(H * 0.4),
        align: 'center',
      };
  }
}

/**
 * Computes the target chat window region for AI Chat mode:
 * - center: ~62% w x 84% h
 * - left / right column: ~44% w x 84% h (disabled in 9:16 -> falls back to center)
 * - fullscreen: safe area (6% margin -> 88% w x 88% h)
 */
export function getChatPositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'right' | 'left' | 'fullscreen';
} {
  let effectivePosition: 'center' | 'right' | 'left' | 'fullscreen' =
    position === 'right' || position === 'left' || position === 'fullscreen'
      ? position
      : 'center';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  switch (effectivePosition) {
    case 'right': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'right',
      };
    }
    case 'left': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'left',
      };
    }
    case 'fullscreen': {
      const boxX = Math.round(W * 0.06);
      const boxY = Math.round(H * 0.06);
      return {
        boxX,
        boxY,
        boxWidth: W - boxX * 2,
        boxHeight: H - boxY * 2,
        effectivePosition: 'fullscreen',
      };
    }
    case 'center':
    default: {
      const boxWidth = Math.round(W * 0.62);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'center',
      };
    }
  }
}

/**
 * Computes the target stage region for Multi Points ("نقاط") mode:
 * - center: ~70% w x 80% h
 * - left / right column: ~44% w x 84% h (disabled in 9:16 -> falls back to center)
 * - fullscreen: safe area (6% margin -> 88% w x 88% h)
 */
export function getPointsPositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'right' | 'left' | 'fullscreen';
} {
  let effectivePosition: 'center' | 'right' | 'left' | 'fullscreen' =
    position === 'right' || position === 'left' || position === 'fullscreen'
      ? position
      : 'center';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  switch (effectivePosition) {
    case 'right': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'right',
      };
    }
    case 'left': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'left',
      };
    }
    case 'fullscreen': {
      const boxX = Math.round(W * 0.06);
      const boxY = Math.round(H * 0.06);
      return {
        boxX,
        boxY,
        boxWidth: W - boxX * 2,
        boxHeight: H - boxY * 2,
        effectivePosition: 'fullscreen',
      };
    }
    case 'center':
    default: {
      const boxWidth = Math.round(W * 0.7);
      const boxHeight = Math.round(H * 0.8);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'center',
      };
    }
  }
}

// ============================================================================
// BRANCHING POINTS ("تفرّع") CONSTANTS, PARSER, REGION & SCHEDULE
// ============================================================================

export const MIN_BRANCH_BRANCHES = 2;
export const MAX_BRANCH_BRANCHES = 6;
export const MAX_BRANCH_SUBS = 4;
export const MAX_BRANCH_TOTAL_NODES = 24;

export const DEFAULT_BRANCH_DATA: BranchTreeData = {
  root: 'النجاح',
  branches: [
    {
      id: 'br-1',
      text: 'التخطيط *الاستراتيجي*',
      subs: [
        { id: 'br-1-s1', text: 'تحديد أهداف واضحة' },
        { id: 'br-1-s2', text: 'ترتيب الأولويات اليومية' },
      ],
    },
    {
      id: 'br-2',
      text: 'الاستمرارية والتطوير',
      subs: [
        { id: 'br-2-s1', text: 'التعلم من التجارب' },
        { id: 'br-2-s2', text: 'قياس التقدم أسبوعياً' },
      ],
    },
    {
      id: 'br-3',
      text: 'التركيز على الجودة',
      subs: [],
    },
  ],
};

export const DEFAULT_BRANCH_TIMING: BranchTimingConfig = {
  branchInterval: 1.4,
  subInterval: 0.6,
  endHold: 2.0,
};

/**
 * Sanitizes a BranchTreeData object:
 * - Removes empty branch/sub items (ignoring keyword markers when testing emptiness)
 * - Caps at max 6 branches, max 4 sub-points per branch, and max 24 total nodes (including root)
 * - Falls back safely to a minimal valid tree if empty
 */
export function sanitizeBranchTree(data?: BranchTreeData | null): BranchTreeData {
  const rawRoot = (data?.root || '').trim();
  const root = stripKeywordMarkers(rawRoot).trim().length > 0 ? rawRoot : DEFAULT_BRANCH_DATA.root;

  const rawBranches = Array.isArray(data?.branches) ? data!.branches : DEFAULT_BRANCH_DATA.branches;
  const cleanBranches: BranchNode[] = [];
  let totalNodes = 1; // root counts as 1 node

  for (let bi = 0; bi < rawBranches.length && cleanBranches.length < MAX_BRANCH_BRANCHES; bi++) {
    const b = rawBranches[bi];
    const bText = (b?.text || '').trim();
    if (stripKeywordMarkers(bText).trim().length === 0) continue;
    if (totalNodes >= MAX_BRANCH_TOTAL_NODES) break;

    totalNodes += 1;
    const cleanSubs: BranchSubItem[] = [];
    const rawSubs = Array.isArray(b?.subs) ? b.subs : [];
    for (let si = 0; si < rawSubs.length && cleanSubs.length < MAX_BRANCH_SUBS; si++) {
      const s = rawSubs[si];
      const sText = (s?.text || '').trim();
      if (stripKeywordMarkers(sText).trim().length === 0) continue;
      if (totalNodes >= MAX_BRANCH_TOTAL_NODES) break;
      totalNodes += 1;
      cleanSubs.push({
        id: s.id || `br-${bi + 1}-s${cleanSubs.length + 1}`,
        text: sText,
      });
    }

    cleanBranches.push({
      id: b.id || `br-${cleanBranches.length + 1}`,
      text: bText,
      subs: cleanSubs,
    });
  }

  if (cleanBranches.length === 0) {
    return {
      root,
      branches: DEFAULT_BRANCH_DATA.branches.slice(0, 2).map((b) => ({
        ...b,
        subs: b.subs.map((s) => ({ ...s })),
      })),
    };
  }

  return { root, branches: cleanBranches };
}

/**
 * Quick-paste parser for Branching Points ("تفرّع"):
 * - First non-empty line = root
 * - Subsequent unindented lines (not starting with "-") = branches (up to 6)
 * - Lines starting with "-" or indented with spaces/tabs = sub-points of the previous branch (up to 4)
 * - Empty items ignored; total nodes capped at 24.
 */
export function parseQuickPasteBranchTree(rawText: string): BranchTreeData {
  const rawLines = rawText.split(/\r?\n/);
  let root = '';
  const branches: BranchNode[] = [];
  let totalNodes = 0;

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (!root) {
      const cleanRoot = trimmed.replace(/^[-•–—]+\s*/, '').trim();
      if (stripKeywordMarkers(cleanRoot).trim().length > 0) {
        root = cleanRoot;
        totalNodes = 1;
      }
      continue;
    }

    const isIndented = /^[\t ]+/.test(rawLine);
    const hasDashPrefix = /^[-–—•]\s*/.test(trimmed);
    const isSubLine = (isIndented || hasDashPrefix) && branches.length > 0;

    if (isSubLine) {
      const parent = branches[branches.length - 1];
      const cleaned = trimmed.replace(/^[-–—•]\s*/, '').trim();
      if (
        stripKeywordMarkers(cleaned).trim().length > 0 &&
        parent.subs.length < MAX_BRANCH_SUBS &&
        totalNodes < MAX_BRANCH_TOTAL_NODES
      ) {
        parent.subs.push({
          id: `br-${branches.length}-s${parent.subs.length + 1}`,
          text: cleaned,
        });
        totalNodes += 1;
      }
    } else {
      const cleaned = trimmed.replace(/^(?:\d+|[٠-٩]+)[.)\-\s]+/, '').trim();
      if (
        stripKeywordMarkers(cleaned).trim().length > 0 &&
        branches.length < MAX_BRANCH_BRANCHES &&
        totalNodes < MAX_BRANCH_TOTAL_NODES
      ) {
        branches.push({
          id: `br-${branches.length + 1}`,
          text: cleaned,
          subs: [],
        });
        totalNodes += 1;
      }
    }
  }

  return sanitizeBranchTree({
    root: root || DEFAULT_BRANCH_DATA.root,
    branches: branches.length > 0 ? branches : DEFAULT_BRANCH_DATA.branches,
  });
}

/**
 * Counts nodes and words in a raw BranchTreeData and returns soft Arabic warnings
 * matching the specification (root ~6 words, branch ~8 words, sub ~10 words, max 24 nodes).
 */
export function countBranchStats(data?: BranchTreeData | null): {
  totalNodes: number;
  rootWords: number;
  branchCount: number;
  maxBranchWords: number;
  maxSubWords: number;
  warnings: string[];
} {
  const rootText = (data?.root || '').trim();
  const rootWords = countWords(rootText);
  const rawBranches = Array.isArray(data?.branches) ? data!.branches : [];

  let totalNodes = stripKeywordMarkers(rootText).trim().length > 0 ? 1 : 0;
  let validBranches = 0;
  let maxBranchWords = 0;
  let maxSubWords = 0;

  for (const b of rawBranches) {
    const bt = (b?.text || '').trim();
    if (stripKeywordMarkers(bt).trim().length === 0) continue;
    validBranches += 1;
    totalNodes += 1;
    maxBranchWords = Math.max(maxBranchWords, countWords(bt));
    for (const s of b.subs || []) {
      const st = (s?.text || '').trim();
      if (stripKeywordMarkers(st).trim().length === 0) continue;
      totalNodes += 1;
      maxSubWords = Math.max(maxSubWords, countWords(st));
    }
  }

  const warnings: string[] = [];
  if (rootWords > 6) {
    warnings.push(`النقطة الرئيسية تحتوي على ${rootWords} كلمات (المُوصى به حتى 6 كلمات للوضوح).`);
  }
  if (maxBranchWords > 8) {
    warnings.push(`أحد الفروع يتجاوز 8 كلمات (${maxBranchWords} كلمات) — يُفضّل الاختصار.`);
  }
  if (maxSubWords > 10) {
    warnings.push(`إحدى النقاط الفرعية تتجاوز 10 كلمات (${maxSubWords} كلمات) — يُفضّل الاختصار.`);
  }
  if (totalNodes > MAX_BRANCH_TOTAL_NODES) {
    warnings.push(`إجمالي العقد (${totalNodes}) يتجاوز الحد الأقصى (${MAX_BRANCH_TOTAL_NODES} عقدة) وسيتم الاكتفاء بأول ${MAX_BRANCH_TOTAL_NODES} عقدة.`);
  }

  return {
    totalNodes,
    rootWords,
    branchCount: validBranches,
    maxBranchWords,
    maxSubWords,
    warnings,
  };
}

/**
 * Target region for Branching Points ("تفرّع") mode:
 * - center: ~80% w x 84% h
 * - left / right: ~44% w x 84% h (disabled in 9:16 -> falls back to center)
 * - fullscreen: safe area (6% margin -> 88% w x 88% h)
 */
export function getBranchPositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'right' | 'left' | 'fullscreen';
} {
  let effectivePosition: 'center' | 'right' | 'left' | 'fullscreen' =
    position === 'right' || position === 'left' || position === 'fullscreen'
      ? position
      : 'center';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  switch (effectivePosition) {
    case 'right': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'right',
      };
    }
    case 'left': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'left',
      };
    }
    case 'fullscreen': {
      const boxX = Math.round(W * 0.06);
      const boxY = Math.round(H * 0.06);
      return {
        boxX,
        boxY,
        boxWidth: W - boxX * 2,
        boxHeight: H - boxY * 2,
        effectivePosition: 'fullscreen',
      };
    }
    case 'center':
    default: {
      const boxWidth = Math.round(W * 0.8);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'center',
      };
    }
  }
}

export interface ScheduledBranchSub {
  branchIndex: number;
  subIndex: number;
  sub: BranchSubItem;
  connectorStart: number;
  connectorEnd: number;
  popTime: number;
  settledTime: number;
}

export interface ScheduledBranchNode {
  branchIndex: number;
  branch: BranchNode;
  connectorStart: number;
  connectorEnd: number;
  popTime: number;
  settledTime: number;
  activeEnd: number;
  subs: ScheduledBranchSub[];
}

export interface BranchScheduleResult {
  tree: BranchTreeData;
  introDuration: number; // fixed 0.6s
  exitDuration: number; // fixed 0.6s
  rootTime: number;
  branches: ScheduledBranchNode[];
  branchTimes: number[];
  subTimes: number[][];
  lastNodeSettledTime: number;
  fullTreeVisibleStart: number;
  pullBackStart?: number;
  pullBackEnd?: number;
  exitStart: number;
  totalDuration: number;
  holdExtended: boolean;
  extendedReasonAr?: string;
}

/**
 * Deterministic timeline schedule for Branching Points ("تفرّع") mode:
 * - Intro 0.6s & Exit 0.6s fixed
 * - Root appears at 0.14s and settles by 0.6s
 * - Per branch: connector grows, branch node pops, then its sub-points follow in sequence
 * - When cameraActive is true: hold last cluster 0.6s -> ease out to full tree 1.0s -> keep full view >= 1.5s
 * - Otherwise guarantees >= 0.8s of full visibility after the last node settles
 */
export function computeBranchSchedule(
  rawTree?: BranchTreeData | null,
  rawTiming?: Partial<BranchTimingConfig>,
  options?: { cameraActive?: boolean }
): BranchScheduleResult {
  const tree = sanitizeBranchTree(rawTree);
  const introDuration = 0.6;
  const exitDuration = 0.6;
  const branchInterval = clamp(
    rawTiming?.branchInterval ?? DEFAULT_BRANCH_TIMING.branchInterval,
    0.8,
    3.0
  );
  const subInterval = clamp(
    rawTiming?.subInterval ?? DEFAULT_BRANCH_TIMING.subInterval,
    0.3,
    1.5
  );
  const requestedEndHold = clamp(
    rawTiming?.endHold ?? DEFAULT_BRANCH_TIMING.endHold,
    0.2,
    6.0
  );

  const rootTime = 0.14;
  const branches: ScheduledBranchNode[] = [];
  const branchTimes: number[] = [];
  const subTimes: number[][] = [];

  let cursorT = introDuration; // 0.6s: first branch begins right after root intro
  let lastNodeSettledTime = introDuration;

  for (let bi = 0; bi < tree.branches.length; bi++) {
    const branch = tree.branches[bi];
    const connectorDur = clamp(branchInterval * 0.28, 0.26, 0.48);
    const connectorStart = Number(cursorT.toFixed(3));
    const connectorEnd = Number((connectorStart + connectorDur).toFixed(3));
    const popTime = Number((connectorEnd - 0.04).toFixed(3));
    const settledTime = Number((popTime + 0.28).toFixed(3));

    const scheduledSubs: ScheduledBranchSub[] = [];
    const thisSubTimes: number[] = [];

    let subCursor = Number((popTime + Math.min(0.36, subInterval * 0.68)).toFixed(3));
    for (let si = 0; si < branch.subs.length; si++) {
      const sub = branch.subs[si];
      const subConnDur = clamp(subInterval * 0.42, 0.16, 0.34);
      const subConnStart = Number(subCursor.toFixed(3));
      const subConnEnd = Number((subConnStart + subConnDur).toFixed(3));
      const subPop = Number((subConnEnd - 0.03).toFixed(3));
      const subSettled = Number((subPop + 0.24).toFixed(3));

      scheduledSubs.push({
        branchIndex: bi,
        subIndex: si,
        sub,
        connectorStart: subConnStart,
        connectorEnd: subConnEnd,
        popTime: subPop,
        settledTime: subSettled,
      });
      thisSubTimes.push(subPop);
      lastNodeSettledTime = Math.max(lastNodeSettledTime, subSettled);
      subCursor = Number((subConnStart + subInterval).toFixed(3));
    }

    lastNodeSettledTime = Math.max(lastNodeSettledTime, settledTime);

    const branchFinish =
      scheduledSubs.length > 0
        ? scheduledSubs[scheduledSubs.length - 1].settledTime
        : settledTime;

    const nextBranchStart =
      scheduledSubs.length > 0
        ? Number((branchFinish + Math.max(0.36, branchInterval * 0.55)).toFixed(3))
        : Number((connectorStart + branchInterval).toFixed(3));

    branches.push({
      branchIndex: bi,
      branch,
      connectorStart,
      connectorEnd,
      popTime,
      settledTime,
      activeEnd: nextBranchStart,
      subs: scheduledSubs,
    });
    branchTimes.push(popTime);
    subTimes.push(thisSubTimes);

    cursorT = nextBranchStart;
  }

  const cameraActive = Boolean(options?.cameraActive);
  const pullBackStart = cameraActive
    ? Number((lastNodeSettledTime + 0.6).toFixed(3))
    : undefined;
  const pullBackEnd = cameraActive && pullBackStart !== undefined
    ? Number((pullBackStart + 1.0).toFixed(3))
    : undefined;

  // When camera is active: hold last branch cluster ~0.6s, ease out to full tree (~1.0s),
  // and keep full view for at least 1.5s before exit.
  const fullTreeVisibleStart = cameraActive && pullBackEnd !== undefined
    ? pullBackEnd
    : Number((lastNodeSettledTime + 0.12).toFixed(3));
  const rawExitStart = Number((lastNodeSettledTime + requestedEndHold).toFixed(3));
  const minRequiredExitStart = cameraActive
    ? Number((fullTreeVisibleStart + 1.5).toFixed(3))
    : Number((fullTreeVisibleStart + 0.85).toFixed(3));
  const holdExtended = rawExitStart < minRequiredExitStart - 0.001;
  const exitStart = Number(Math.max(rawExitStart, minRequiredExitStart).toFixed(3));
  const totalDuration = Number((exitStart + exitDuration).toFixed(3));

  return {
    tree,
    introDuration,
    exitDuration,
    rootTime,
    branches,
    branchTimes,
    subTimes,
    lastNodeSettledTime,
    fullTreeVisibleStart,
    pullBackStart,
    pullBackEnd,
    exitStart,
    totalDuration,
    holdExtended,
    extendedReasonAr: holdExtended
      ? cameraActive
        ? 'تم تمديد ثبات النهاية تلقائياً لإتمام ابتعاد الكاميرا وعرض الشجرة كاملة لمدة 1.5 ثانية على الأقل.'
        : 'تم تمديد ثبات النهاية تلقائياً لضمان وضوح الشجرة كاملة لمدة 0.8 ثانية على الأقل.'
      : undefined,
  };
}

const NON_GREEN_BRANCH_FALLBACKS = [
  '#4DD8FF',
  '#7C5CFF',
  '#FF6FB5',
  '#FFC857',
  '#FF8A4D',
  '#B28DFF',
];

/**
 * Replaces any green-hued hex color with a vibrant non-green alternative when Green Screen mode is active.
 */
export function sanitizeBranchColorForGreen(
  hex: string,
  index: number,
  isGreen: boolean
): string {
  if (!isGreen) return hex;
  if (!isGreenishColor(hex)) return hex;
  return NON_GREEN_BRANCH_FALLBACKS[Math.abs(index) % NON_GREEN_BRANCH_FALLBACKS.length];
}

export type EffectiveImagePosition =
  | 'center'
  | 'right'
  | 'left'
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'bottom-left'
  | 'fullscreen';

/**
 * Computes the target stage region for Image Insert ("صورة") mode:
 * - center: ~64% w x 76% h
 * - left / right: ~44% w x 80% h (disabled in 9:16 -> falls back to center)
 * - corners (top-right, top-left, bottom-right, bottom-left): ~34% w x 40% h (in 9:16: ~60% w x 26% h)
 * - fullscreen: safe area (6% margin -> 88% w x 88% h)
 * Applies the size slider `imageScale` (60% - 120%) while clamping to the 6% safe area so nothing overflows.
 */
export function getImagePositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080,
  imageScale: number = 1.0
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: EffectiveImagePosition;
} {
  const validSet = new Set<EffectiveImagePosition>([
    'center',
    'right',
    'left',
    'top-right',
    'top-left',
    'bottom-right',
    'bottom-left',
    'fullscreen',
  ]);
  let effectivePosition: EffectiveImagePosition = validSet.has(position as EffectiveImagePosition)
    ? (position as EffectiveImagePosition)
    : 'center';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  const safeMarginX = Math.round(W * 0.06);
  const safeMarginY = Math.round(H * 0.06);
  const maxSafeW = W - safeMarginX * 2;
  const maxSafeH = H - safeMarginY * 2;
  const scaleFactor = clamp(imageScale || 1.0, 0.6, 1.2);

  let baseW = Math.round(W * 0.64);
  let baseH = Math.round(H * 0.76);

  if (effectivePosition === 'fullscreen') {
    baseW = maxSafeW;
    baseH = maxSafeH;
  } else if (effectivePosition === 'left' || effectivePosition === 'right') {
    baseW = Math.round(W * 0.44);
    baseH = Math.round(H * 0.8);
  } else if (
    effectivePosition === 'top-right' ||
    effectivePosition === 'top-left' ||
    effectivePosition === 'bottom-right' ||
    effectivePosition === 'bottom-left'
  ) {
    baseW = Math.round(W * (format === '9:16' ? 0.6 : 0.34));
    baseH = Math.round(H * (format === '9:16' ? 0.26 : 0.4));
  }

  const boxWidth = clamp(Math.round(baseW * scaleFactor), 180, maxSafeW);
  const boxHeight = clamp(Math.round(baseH * scaleFactor), 160, maxSafeH);

  let boxX = Math.round((W - boxWidth) * 0.5);
  let boxY = Math.round((H - boxHeight) * 0.5);

  switch (effectivePosition) {
    case 'right':
      boxX = W - safeMarginX - boxWidth;
      boxY = Math.round((H - boxHeight) * 0.5);
      break;
    case 'left':
      boxX = safeMarginX;
      boxY = Math.round((H - boxHeight) * 0.5);
      break;
    case 'top-right':
      boxX = W - safeMarginX - boxWidth;
      boxY = safeMarginY;
      break;
    case 'top-left':
      boxX = safeMarginX;
      boxY = safeMarginY;
      break;
    case 'bottom-right':
      boxX = W - safeMarginX - boxWidth;
      boxY = H - safeMarginY - boxHeight;
      break;
    case 'bottom-left':
      boxX = safeMarginX;
      boxY = H - safeMarginY - boxHeight;
      break;
    case 'fullscreen':
    case 'center':
    default:
      boxX = Math.round((W - boxWidth) * 0.5);
      boxY = Math.round((H - boxHeight) * 0.5);
      break;
  }

  return {
    boxX: clamp(boxX, safeMarginX, W - safeMarginX - boxWidth),
    boxY: clamp(boxY, safeMarginY, H - safeMarginY - boxHeight),
    boxWidth,
    boxHeight,
    effectivePosition,
  };
}

/**
 * Computes the percentage layout box { x, y, w, h } (0..100) for a Video Insert quick position preset:
 * - center: 64x76%
 * - right / left: 44x80% (disabled in 9:16 -> falls back to center)
 * - corners: 34x40% in 16:9 (60x26% in 9:16) anchored inside 6% safe margin
 * - fullscreen: 6..94% safe area (x: 6, y: 6, w: 88, h: 88)
 */
export function getDefaultVideoBoxForPosition(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9'
): VideoLayoutBox {
  const validSet = new Set<EffectiveImagePosition>([
    'center',
    'right',
    'left',
    'top-right',
    'top-left',
    'bottom-right',
    'bottom-left',
    'fullscreen',
  ]);
  let pos: EffectiveImagePosition = validSet.has(position as EffectiveImagePosition)
    ? (position as EffectiveImagePosition)
    : 'center';

  if (format === '9:16' && (pos === 'left' || pos === 'right')) {
    pos = 'center';
  }

  switch (pos) {
    case 'fullscreen':
      return { x: 6, y: 6, w: 88, h: 88 };
    case 'right':
      return { x: 50, y: 10, w: 44, h: 80 };
    case 'left':
      return { x: 6, y: 10, w: 44, h: 80 };
    case 'top-right': {
      const w = format === '9:16' ? 60 : 34;
      const h = format === '9:16' ? 26 : 40;
      return { x: 94 - w, y: 6, w, h };
    }
    case 'top-left': {
      const w = format === '9:16' ? 60 : 34;
      const h = format === '9:16' ? 26 : 40;
      return { x: 6, y: 6, w, h };
    }
    case 'bottom-right': {
      const w = format === '9:16' ? 60 : 34;
      const h = format === '9:16' ? 26 : 40;
      return { x: 94 - w, y: 94 - h, w, h };
    }
    case 'bottom-left': {
      const w = format === '9:16' ? 60 : 34;
      const h = format === '9:16' ? 26 : 40;
      return { x: 6, y: 94 - h, w, h };
    }
    case 'center':
    default:
      return { x: 18, y: 12, w: 64, h: 76 };
  }
}

/**
 * Clamps a percentage VideoLayoutBox either to the 6% safe margin (6..94%)
 * or to the canvas edges (0..100%) if `allowOutOfMargin` is true.
 */
export function clampVideoBoxToSafeMargin(
  rawBox: VideoLayoutBox,
  allowOutOfMargin: boolean = false
): VideoLayoutBox {
  const minMargin = allowOutOfMargin ? -25 : 6;
  const maxRight = allowOutOfMargin ? 125 : 94;
  const maxSpan = allowOutOfMargin ? 120 : 88;
  const w = clamp(Number.isFinite(rawBox.w) ? rawBox.w : 64, 12, maxSpan);
  const h = clamp(Number.isFinite(rawBox.h) ? rawBox.h : 76, 12, maxSpan);
  const x = clamp(Number.isFinite(rawBox.x) ? rawBox.x : 18, minMargin, maxRight - w);
  const y = clamp(Number.isFinite(rawBox.y) ? rawBox.y : 12, minMargin, maxRight - h);
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    w: Number(w.toFixed(2)),
    h: Number(h.toFixed(2)),
  };
}

export interface VideoBoxSnapResult {
  box: VideoLayoutBox;
  snappedCenterX: boolean;
  snappedCenterY: boolean;
  snappedSafeLeft: boolean;
  snappedSafeRight: boolean;
  snappedSafeTop: boolean;
  snappedSafeBottom: boolean;
}

/**
 * Snaps a VideoLayoutBox to frame center X/Y and the 6% safe-area margins within threshold.
 */
export function snapVideoBoxToGuides(
  rawBox: VideoLayoutBox,
  allowOutOfMargin: boolean = false,
  thresholdPct: number = 1.25
): VideoBoxSnapResult {
  const box = { ...rawBox };
  let snappedCenterX = false;
  let snappedCenterY = false;
  let snappedSafeLeft = false;
  let snappedSafeRight = false;
  let snappedSafeTop = false;
  let snappedSafeBottom = false;

  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;

  if (Math.abs(cx - 50) <= thresholdPct) {
    box.x = 50 - box.w * 0.5;
    snappedCenterX = true;
  } else if (Math.abs(box.x - 6) <= thresholdPct) {
    box.x = 6;
    snappedSafeLeft = true;
  } else if (Math.abs(box.x + box.w - 94) <= thresholdPct) {
    box.x = 94 - box.w;
    snappedSafeRight = true;
  }

  if (Math.abs(cy - 50) <= thresholdPct) {
    box.y = 50 - box.h * 0.5;
    snappedCenterY = true;
  } else if (Math.abs(box.y - 6) <= thresholdPct) {
    box.y = 6;
    snappedSafeTop = true;
  } else if (Math.abs(box.y + box.h - 94) <= thresholdPct) {
    box.y = 94 - box.h;
    snappedSafeBottom = true;
  }

  return {
    box: clampVideoBoxToSafeMargin(box, allowOutOfMargin),
    snappedCenterX,
    snappedCenterY,
    snappedSafeLeft,
    snappedSafeRight,
    snappedSafeTop,
    snappedSafeBottom,
  };
}

export type VideoCornerHandle = 'nw' | 'ne' | 'sw' | 'se';

/**
 * Resizes a VideoLayoutBox from a corner handle, respecting aspect lock and safe margins.
 */
export function resizeVideoBoxFromCorner(
  startBox: VideoLayoutBox,
  handle: VideoCornerHandle,
  dxPct: number,
  dyPct: number,
  aspectLock: boolean = true,
  allowOutOfMargin: boolean = false
): VideoLayoutBox {
  const minW = 14;
  const minH = 14;
  const minBound = allowOutOfMargin ? -25 : 6;
  const maxBound = allowOutOfMargin ? 125 : 94;

  const anchorX = handle === 'nw' || handle === 'sw' ? startBox.x + startBox.w : startBox.x;
  const anchorY = handle === 'nw' || handle === 'ne' ? startBox.y + startBox.h : startBox.y;

  const signX = handle === 'nw' || handle === 'sw' ? -1 : 1;
  const signY = handle === 'nw' || handle === 'ne' ? -1 : 1;

  let nextW = Math.max(minW, startBox.w + dxPct * signX);
  let nextH = Math.max(minH, startBox.h + dyPct * signY);

  if (aspectLock && startBox.h > 0 && startBox.w > 0) {
    const ratio = startBox.w / startBox.h;
    if (Math.abs(dxPct) >= Math.abs(dyPct)) {
      nextH = Math.max(minH, nextW / ratio);
      nextW = nextH * ratio;
    } else {
      nextW = Math.max(minW, nextH * ratio);
      nextH = nextW / ratio;
    }
  }

  const maxAvailW = signX < 0 ? anchorX - minBound : maxBound - anchorX;
  const maxAvailH = signY < 0 ? anchorY - minBound : maxBound - anchorY;

  if (nextW > maxAvailW) {
    const k = maxAvailW / nextW;
    nextW = maxAvailW;
    if (aspectLock) nextH *= k;
  }
  if (nextH > maxAvailH) {
    const k = maxAvailH / nextH;
    nextH = maxAvailH;
    if (aspectLock) nextW *= k;
  }

  const x = signX < 0 ? anchorX - nextW : anchorX;
  const y = signY < 0 ? anchorY - nextH : anchorY;

  return clampVideoBoxToSafeMargin({ x, y, w: nextW, h: nextH }, allowOutOfMargin);
}

/**
 * Scales a VideoLayoutBox around its center from a baseline box using scale ratio (0.3 .. 1.2).
 */
export function scaleVideoBoxFromBase(
  baseBox: VideoLayoutBox,
  scaleRatio: number,
  allowOutOfMargin: boolean = false
): VideoLayoutBox {
  const s = clamp(scaleRatio, 0.3, 1.2);
  const cx = baseBox.x + baseBox.w * 0.5;
  const cy = baseBox.y + baseBox.h * 0.5;
  const w = baseBox.w * s;
  const h = baseBox.h * s;
  return clampVideoBoxToSafeMargin(
    {
      x: cx - w * 0.5,
      y: cy - h * 0.5,
      w,
      h,
    },
    allowOutOfMargin
  );
}

/**
 * Converts a percentage VideoLayoutBox to base canvas pixel coordinates.
 */
export function videoBoxToPixels(
  box: VideoLayoutBox | undefined,
  W: number,
  H: number,
  allowOutOfMargin: boolean = false
): { boxX: number; boxY: number; boxWidth: number; boxHeight: number } {
  const resolved = clampVideoBoxToSafeMargin(box || DEFAULT_VIDEO_BOX, allowOutOfMargin);
  return {
    boxX: Math.round((resolved.x / 100) * W),
    boxY: Math.round((resolved.y / 100) * H),
    boxWidth: Math.max(48, Math.round((resolved.w / 100) * W)),
    boxHeight: Math.max(48, Math.round((resolved.h / 100) * H)),
  };
}

/**
 * Checks if an RGB pixel (0-255) is in the green / yellow-green chroma key hue range.
 */
export function isRgbPixelGreenHue(r: number, g: number, b: number, a: number = 255): boolean {
  if (a < 32) return false;
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  if (d < 0.18 || gn < 0.35) return false;

  let h = 0;
  if (max === rn) {
    h = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
  } else if (max === gn) {
    h = ((bn - rn) / d + 2) * 60;
  } else {
    h = ((rn - gn) / d + 4) * 60;
  }

  return h >= 68 && h <= 165;
}

/**
 * Checks if a hex color is green or yellow-green (hue roughly 65° to 165° with noticeable saturation),
 * which would clash with Chroma Key (#00FF00) removal in video editors.
 */
export function isGreenishColor(hex: string): boolean {
  const { r, g, b } = hexToRgb(hex);
  return isRgbPixelGreenHue(r, g, b, 255);
}

/**
 * Master envelope visibility factor (1 during hold, eases in during enter, eases out during exit).
 */
export function getMasterExitFactor(t: number, exitStart: number, total: number): number {
  if (t <= exitStart) return 1;
  const p = progress(t, exitStart, total);
  return 1 - easeInCubic(p);
}

/**
 * Computes RenderSize for a given aspect ratio format and resolution preset.
 */
export function getRenderSize(
  format: AspectRatioFormat,
  resolution: ExportResolution = '1080p'
): RenderSize {
  const baseWidth = format === '16:9' ? 1920 : 1080;
  const baseHeight = format === '16:9' ? 1080 : 1920;

  let multiplier = 1;
  if (resolution === '1440p') multiplier = 4 / 3; // 2560x1440 or 1440x2560
  if (resolution === '4K') multiplier = 2; // 3840x2160 or 2160x3840

  const width = Math.round(baseWidth * multiplier);
  const height = Math.round(baseHeight * multiplier);

  return {
    width,
    height,
    baseWidth,
    baseHeight,
    scale: multiplier,
  };
}

/**
 * Calculates target video bitrate in bits per second based on resolution, fps, and quality preset.
 * For 1080p30: normal = 12 Mbps, high = 20 Mbps, max = 35 Mbps.
 * Scaled by pixel count ratio and frame rate ratio.
 */
export function getTargetBitrate(
  resolution: ExportResolution,
  fps: ExportFps,
  quality: ExportQuality
): number {
  const baseMbps = quality === 'normal' ? 12 : quality === 'high' ? 20 : 35;
  const pixelScale =
    resolution === '1080p' ? 1 : resolution === '1440p' ? (2560 * 1440) / (1920 * 1080) : 4;
  const fpsScale = fps === 60 ? 1.5 : 1.0;
  return Math.round(baseMbps * 1_000_000 * pixelScale * fpsScale);
}

/**
 * Converts hex color (#RRGGBB) to { r, g, b } components (0-255).
 */
export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const cleaned = hex.replace('#', '').trim();
  if (cleaned.length === 3) {
    const r = parseInt(cleaned[0] + cleaned[0], 16) || 0;
    const g = parseInt(cleaned[1] + cleaned[1], 16) || 0;
    const b = parseInt(cleaned[2] + cleaned[2], 16) || 0;
    return { r, g, b };
  }
  const num = parseInt(cleaned, 16);
  if (isNaN(num)) return { r: 111, g: 168, b: 255 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

/**
 * Returns an rgba(...) string from a hex color and alpha (0-1).
 */
export function hexToRgba(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

/**
 * Lightens or darkens a hex color by mixing it with white or black.
 */
export function mixHexColor(hex: string, targetHex: string, weight: number): string {
  const c1 = hexToRgb(hex);
  const c2 = hexToRgb(targetHex);
  const w = clamp(weight, 0, 1);
  const r = Math.round(lerp(c1.r, c2.r, w));
  const g = Math.round(lerp(c1.g, c2.g, w));
  const b = Math.round(lerp(c1.b, c2.b, w));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// ============================================================================
// STATS ("أرقام") CONSTANTS, PARSER, REGION BOX & SCHEDULE
// ============================================================================

export const STATS_INTRO_DURATION = 0.6;
export const STATS_EXIT_DURATION = 0.6;
export const STATS_MIN_VISIBILITY_AFTER_COUNT = 0.8;

export const DEFAULT_STATS_TITLE = 'أداء *النمو* الرقمي ٢٠٢٥';
export const DEFAULT_STATS_SOURCE = 'المصدر: التقرير السنوي للمؤشرات';

export const DEFAULT_STATS_ROWS: StatsRowItem[] = [
  { id: 'stat-1', label: 'الإيرادات', value: 84, delta: '+18%' },
  { id: 'stat-2', label: 'المستخدمون', value: 62, delta: '+12%' },
  { id: 'stat-3', label: 'الاحتفاظ', value: 49, delta: '+9%' },
];

export const DEFAULT_STATS_FORMAT: StatsNumberFormatConfig = {
  unit: '%',
  unitPosition: 'auto',
  decimals: 0,
  digits: 'western',
  thousandsSeparator: true,
  compact: false,
  maxValue: null,
};

export const DEFAULT_STATS_TIMING: StatsTimingConfig = {
  countDuration: 1.8,
  rowStagger: 0.25,
  endHold: 2.5,
};

/**
 * Converts Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) and Extended Arabic-Indic digits (۰۱۲۳۴۵۶۷۸۹)
 * as well as Arabic decimal/thousands separators to normalized ASCII forms, then parses a finite number.
 */
export function normalizeStatsDigitChars(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (code >= 0x0660 && code <= 0x0669) {
      out += String.fromCharCode(48 + (code - 0x0660));
    } else if (code >= 0x06f0 && code <= 0x06f9) {
      out += String.fromCharCode(48 + (code - 0x06f0));
    } else if (raw[i] === '٫') {
      out += '.';
    } else if (raw[i] === '٬') {
      out += ',';
    } else if (raw[i] === '−' || raw[i] === '–') {
      out += '-';
    } else {
      out += raw[i];
    }
  }
  return out;
}

export function parseStatsNumberValue(rawInput: string | number | undefined | null): number {
  if (typeof rawInput === 'number') {
    return Number.isFinite(rawInput) ? rawInput : 0;
  }
  if (!rawInput) return 0;
  let normalized = normalizeStatsDigitChars(String(rawInput)).trim();
  // Strip currency symbols, spaces, %, ألف/مليون if accidentally pasted
  let multiplier = 1;
  if (/مليار/.test(normalized)) multiplier = 1e9;
  else if (/مليون/.test(normalized)) multiplier = 1e6;
  else if (/ألف|الف/.test(normalized)) multiplier = 1e3;

  // Keep leading sign, digits, commas, dots
  normalized = normalized.replace(/[^0-9.,-]/g, '');
  // If both commas and dots exist, commas are thousands separators
  if (normalized.includes('.') && normalized.includes(',')) {
    normalized = normalized.replace(/,/g, '');
  } else if (normalized.includes(',') && !normalized.includes('.')) {
    // Heuristic: if comma followed by exactly 3 digits and optional more ,ddd groups, treat as thousands separator; otherwise decimal comma
    if (/^-?\d{1,3}(,\d{3})+$/.test(normalized)) {
      normalized = normalized.replace(/,/g, '');
    } else {
      normalized = normalized.replace(/,/g, '.');
    }
  }
  const parsed = parseFloat(normalized);
  if (!Number.isFinite(parsed)) return 0;
  return parsed * multiplier;
}

export function sanitizeStatsRows(
  rows?: StatsRowItem[] | null,
  maxRows: number = 12
): StatsRowItem[] {
  const source = Array.isArray(rows) ? rows : DEFAULT_STATS_ROWS;
  const cleaned: StatsRowItem[] = [];
  for (let i = 0; i < source.length && cleaned.length < maxRows; i++) {
    const r = source[i];
    if (!r) continue;
    const label = String(r.label || '').trim();
    const val = typeof r.value === 'number' && Number.isFinite(r.value) ? r.value : parseStatsNumberValue(r.value);
    if (!label && val === 0) continue;
    cleaned.push({
      id: r.id || `stat-${cleaned.length + 1}`,
      label: label || `بند ${cleaned.length + 1}`,
      value: val,
      color: r.color && r.color.trim() ? r.color.trim() : undefined,
      delta: r.delta && r.delta.trim() ? r.delta.trim() : undefined,
    });
  }
  if (cleaned.length === 0) {
    return DEFAULT_STATS_ROWS.map((r) => ({ ...r }));
  }
  return cleaned;
}

/**
 * Parses lines pasted from plain text or Excel/Sheets:
 * - "Label, Value" or "Label، Value" or "Label\tValue" or "Label\tValue\tDelta"
 * - Empty rows ignored; supports both Arabic-Indic and Latin digits.
 */
export function parseQuickPasteStatsRows(
  rawText: string,
  maxRows: number = 12
): StatsRowItem[] {
  const lines = rawText.split(/\r?\n/);
  const rows: StatsRowItem[] = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let parts: string[];
    if (trimmed.includes('\t')) {
      parts = trimmed.split('\t').map((p) => p.trim());
    } else if (trimmed.includes('؛') || trimmed.includes(';')) {
      parts = trimmed.split(/[؛;]/).map((p) => p.trim());
    } else if (trimmed.includes('،')) {
      parts = trimmed.split('،').map((p) => p.trim());
    } else if (trimmed.includes(',')) {
      // Split at the first comma or separate trailing numeric parts
      const rawParts = trimmed.split(',').map((p) => p.trim());
      if (rawParts.length >= 2) {
        parts = rawParts;
      } else {
        parts = [trimmed];
      }
    } else {
      // Fallback: trailing whitespace before a numeric token
      const m = trimmed.match(/^(.*?)\s+([+-]?[\d٠-٩۰-۹.,٫٬]+%?)$/);
      parts = m ? [m[1].trim(), m[2].trim()] : [trimmed, '0'];
    }

    const label = (parts[0] || '').trim();
    if (!label) continue;
    const rawVal = parts[1] ?? '0';
    const val = parseStatsNumberValue(rawVal);
    const delta = parts[2] ? parts[2].trim() : undefined;

    rows.push({
      id: `stat-${Date.now()}-${rows.length + 1}`,
      label,
      value: val,
      delta: delta || undefined,
    });
    if (rows.length >= maxRows) break;
  }

  return rows.length > 0 ? rows : DEFAULT_STATS_ROWS.map((r) => ({ ...r }));
}

export interface StatsSchedule {
  introDuration: number;
  exitDuration: number;
  countDuration: number;
  rowStagger: number;
  endHold: number;
  rowTimes: number[];
  countEnd: number[];
  lastCountEnd: number;
  exitStart: number;
  totalDuration: number;
  holdExtended: boolean;
  extendedReasonAr?: string;
}

/**
 * Computes deterministic schedule for Stats ("أرقام") mode:
 * - Fixed intro = 0.6s, fixed exit = 0.6s
 * - countDuration 0.8-3.0s (default 1.8), rowStagger 0-0.6s (default 0.25), endHold 1.0-6.0s (default 2.5)
 * - Guarantees at least 0.8s of full visibility after the last count finishes.
 */
export function computeStatsSchedule(
  rows?: StatsRowItem[] | null,
  timing?: Partial<StatsTimingConfig> | null,
  styleId: StatsStyleId = 'num_counter',
  counterLayout: StatsCounterLayoutMode = 'sequence'
): StatsSchedule {
  const maxRows = styleId === 'num_line' ? 12 : 8;
  const cleanRows = sanitizeStatsRows(rows, maxRows);
  const introDuration = STATS_INTRO_DURATION;
  const exitDuration = STATS_EXIT_DURATION;
  const countDuration = clamp(timing?.countDuration ?? DEFAULT_STATS_TIMING.countDuration, 0.8, 3.0);
  const rowStagger = clamp(timing?.rowStagger ?? DEFAULT_STATS_TIMING.rowStagger, 0.0, 0.6);
  const requestedHold = clamp(timing?.endHold ?? DEFAULT_STATS_TIMING.endHold, 1.0, 6.0);

  const rowTimes: number[] = [];
  const countEnd: number[] = [];

  const isSequenceCounter = styleId === 'num_counter' && counterLayout === 'sequence' && cleanRows.length > 1;
  const effectiveStep = isSequenceCounter
    ? countDuration + 0.45 + rowStagger
    : rowStagger;

  for (let i = 0; i < cleanRows.length; i++) {
    const startT = Number((introDuration + i * effectiveStep).toFixed(3));
    const endT = Number((startT + countDuration).toFixed(3));
    rowTimes.push(startT);
    countEnd.push(endT);
  }

  const lastCountEnd = countEnd.length > 0 ? Math.max(...countEnd) : introDuration + countDuration;
  const minVisibility = STATS_MIN_VISIBILITY_AFTER_COUNT;
  const holdExtended = (timing?.endHold ?? DEFAULT_STATS_TIMING.endHold) < minVisibility;
  const requiredHold = Math.max(requestedHold, minVisibility);
  const exitStart = Number((lastCountEnd + requiredHold).toFixed(2));

  const extendedReasonAr = holdExtended
    ? `تم تمديد وقت الثبات تلقائياً إلى ${requiredHold.toFixed(1)} ثانية لضمان بقاء الأرقام مكتملة لمدة 0.8 ثانية على الأقل قبل الخروج.`
    : undefined;

  const totalDuration = Number((exitStart + exitDuration).toFixed(2));

  return {
    introDuration,
    exitDuration,
    countDuration,
    rowStagger,
    endHold: Number((exitStart - lastCountEnd).toFixed(2)),
    rowTimes,
    countEnd,
    lastCountEnd,
    exitStart,
    totalDuration,
    holdExtended,
    extendedReasonAr,
  };
}

/**
 * Computes stage bounding box for Stats ("أرقام") mode matching exact specification:
 * - center: ~80% w x 80% h
 * - top / bottom band: ~30% h (88% w, top at 6% or bottom at 64%)
 * - left / right column: ~44% w x 84% h (disabled in 9:16 -> falls back to center)
 * - fullscreen: safe area (6% margin -> 88% w x 88% h)
 */
export function getStatsPositionBox(
  position: PhrasePosition = 'center',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'top' | 'bottom' | 'right' | 'left' | 'fullscreen';
} {
  let effectivePosition: 'center' | 'top' | 'bottom' | 'right' | 'left' | 'fullscreen' =
    position === 'top' ||
    position === 'bottom' ||
    position === 'right' ||
    position === 'left' ||
    position === 'fullscreen'
      ? position
      : 'center';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  switch (effectivePosition) {
    case 'top': {
      const boxWidth = Math.round(W * 0.88);
      const boxHeight = Math.round(H * 0.3);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round(H * 0.06),
        boxWidth,
        boxHeight,
        effectivePosition: 'top',
      };
    }
    case 'bottom': {
      const boxWidth = Math.round(W * 0.88);
      const boxHeight = Math.round(H * 0.3);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round(H * 0.64),
        boxWidth,
        boxHeight,
        effectivePosition: 'bottom',
      };
    }
    case 'right': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'right',
      };
    }
    case 'left': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'left',
      };
    }
    case 'fullscreen': {
      const boxX = Math.round(W * 0.06);
      const boxY = Math.round(H * 0.06);
      return {
        boxX,
        boxY,
        boxWidth: W - boxX * 2,
        boxHeight: H - boxY * 2,
        effectivePosition: 'fullscreen',
      };
    }
    case 'center':
    default: {
      const boxWidth = Math.round(W * 0.8);
      const boxHeight = Math.round(H * 0.8);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'center',
      };
    }
  }
}

// ============================================================================
// LOWER THIRDS ("شرائط العناوين") CONSTANTS, ANCHOR BOXES, SCHEDULE & HELPERS
// ============================================================================

export const DEFAULT_LT_MAIN_TEXT = 'طارق *المنصور*';
export const DEFAULT_LT_SECONDARY_TEXT = 'مخرج إبداعي ومؤسس استوديو الرؤية';
export const DEFAULT_LT_TAG_TEXT = 'ضيف';
export const DEFAULT_LT_CHAPTER = '٠١';

export const DEFAULT_LT_TIMING: LowerThirdTimingConfig = {
  enterDuration: 0.7,
  holdDuration: 4.0,
  exitDuration: 0.6,
  autoHold: false,
  customDurationEnabled: false,
  customDuration: 5.3,
};

export const DEFAULT_LT_BOX_16_9: VideoLayoutBox = {
  x: 48,
  y: 74,
  w: 46,
  h: 18,
};

export const DEFAULT_LT_BOX_9_16: VideoLayoutBox = {
  x: 8,
  y: 73,
  w: 86,
  h: 15,
};

/**
 * Computes percentage layout box { x, y, w, h } (0..100) for a Lower Third 9-point anchor preset.
 * Respects 6% safe margins (6..94%) and adapts comfortably to both 16:9 and 9:16 and to opening / info types.
 */
export function getLowerThirdBoxForAnchor(
  anchor: LowerThirdAnchor = 'bottom-right',
  format: AspectRatioFormat = '16:9',
  ltType: LowerThirdType = 'name_role'
): VideoLayoutBox {
  const safeAnchor = anchor === 'custom' ? 'bottom-right' : anchor;
  const isVertical = format === '9:16';

  let boxW = isVertical ? 84 : 46;
  let boxH = isVertical ? 15 : 18;

  if (ltType === 'opening') {
    boxW = isVertical ? 88 : 76;
    boxH = isVertical ? 22 : 28;
  } else if (ltType === 'info') {
    boxW = isVertical ? 88 : 66;
    boxH = isVertical ? 16 : 19;
  } else if (ltType === 'chapter') {
    boxW = isVertical ? 86 : 48;
    boxH = isVertical ? 16 : 20;
  }

  const [vPos, hPos] = safeAnchor.split('-') as ['top' | 'middle' | 'bottom', 'right' | 'center' | 'left'];

  let x = 94 - boxW;
  if (hPos === 'center') {
    x = (100 - boxW) * 0.5;
  } else if (hPos === 'left') {
    x = 6;
  } else {
    x = 94 - boxW;
  }

  let y = 94 - boxH - 2;
  if (vPos === 'top') {
    y = 7;
  } else if (vPos === 'middle') {
    y = (100 - boxH) * 0.5;
  } else {
    y = 94 - boxH - 2;
  }

  return clampLowerThirdBox({ x, y, w: boxW, h: boxH }, false);
}

/**
 * Clamps a percentage Lower Third layout box to safe margins (6..94%) or wider bounds if allowed.
 */
export function clampLowerThirdBox(
  rawBox: VideoLayoutBox,
  allowOutOfMargin: boolean = false
): VideoLayoutBox {
  const minMargin = allowOutOfMargin ? -20 : 6;
  const maxRight = allowOutOfMargin ? 120 : 94;
  const maxSpan = allowOutOfMargin ? 115 : 88;
  const w = clamp(Number.isFinite(rawBox.w) ? rawBox.w : 46, 18, maxSpan);
  const h = clamp(Number.isFinite(rawBox.h) ? rawBox.h : 18, 9, maxSpan);
  const x = clamp(Number.isFinite(rawBox.x) ? rawBox.x : 48, minMargin, maxRight - w);
  const y = clamp(Number.isFinite(rawBox.y) ? rawBox.y : 74, minMargin, maxRight - h);
  return {
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    w: Number(w.toFixed(2)),
    h: Number(h.toFixed(2)),
  };
}

/**
 * Snaps a Lower Third box to frame center X/Y and the 6% safe-area guides.
 */
export function snapLowerThirdBoxToGuides(
  rawBox: VideoLayoutBox,
  allowOutOfMargin: boolean = false,
  thresholdPct: number = 1.25
): VideoBoxSnapResult {
  const box = { ...rawBox };
  let snappedCenterX = false;
  let snappedCenterY = false;
  let snappedSafeLeft = false;
  let snappedSafeRight = false;
  let snappedSafeTop = false;
  let snappedSafeBottom = false;

  const cx = box.x + box.w * 0.5;
  const cy = box.y + box.h * 0.5;

  if (Math.abs(cx - 50) <= thresholdPct) {
    box.x = 50 - box.w * 0.5;
    snappedCenterX = true;
  } else if (Math.abs(box.x - 6) <= thresholdPct) {
    box.x = 6;
    snappedSafeLeft = true;
  } else if (Math.abs(box.x + box.w - 94) <= thresholdPct) {
    box.x = 94 - box.w;
    snappedSafeRight = true;
  }

  if (Math.abs(cy - 50) <= thresholdPct) {
    box.y = 50 - box.h * 0.5;
    snappedCenterY = true;
  } else if (Math.abs(box.y - 6) <= thresholdPct) {
    box.y = 6;
    snappedSafeTop = true;
  } else if (Math.abs(box.y + box.h - 94) <= thresholdPct) {
    box.y = 94 - box.h;
    snappedSafeBottom = true;
  }

  return {
    box: clampLowerThirdBox(box, allowOutOfMargin),
    snappedCenterX,
    snappedCenterY,
    snappedSafeLeft,
    snappedSafeRight,
    snappedSafeTop,
    snappedSafeBottom,
  };
}

/**
 * Resizes a Lower Third box from a corner handle with optional aspect lock.
 */
export function resizeLowerThirdBoxFromCorner(
  startBox: VideoLayoutBox,
  handle: VideoCornerHandle,
  dxPct: number,
  dyPct: number,
  aspectLock: boolean = false,
  allowOutOfMargin: boolean = false
): VideoLayoutBox {
  const minW = 18;
  const minH = 9;
  const minBound = allowOutOfMargin ? -20 : 6;
  const maxBound = allowOutOfMargin ? 120 : 94;

  const anchorX = handle === 'nw' || handle === 'sw' ? startBox.x + startBox.w : startBox.x;
  const anchorY = handle === 'nw' || handle === 'ne' ? startBox.y + startBox.h : startBox.y;

  const signX = handle === 'nw' || handle === 'sw' ? -1 : 1;
  const signY = handle === 'nw' || handle === 'ne' ? -1 : 1;

  let nextW = Math.max(minW, startBox.w + dxPct * signX);
  let nextH = Math.max(minH, startBox.h + dyPct * signY);

  if (aspectLock && startBox.h > 0 && startBox.w > 0) {
    const ratio = startBox.w / startBox.h;
    if (Math.abs(dxPct) >= Math.abs(dyPct)) {
      nextH = Math.max(minH, nextW / ratio);
      nextW = nextH * ratio;
    } else {
      nextW = Math.max(minW, nextH * ratio);
      nextH = nextW / ratio;
    }
  }

  const maxAvailW = signX < 0 ? anchorX - minBound : maxBound - anchorX;
  const maxAvailH = signY < 0 ? anchorY - minBound : maxBound - anchorY;

  if (nextW > maxAvailW) {
    const k = maxAvailW / nextW;
    nextW = maxAvailW;
    if (aspectLock) nextH *= k;
  }
  if (nextH > maxAvailH) {
    const k = maxAvailH / nextH;
    nextH = maxAvailH;
    if (aspectLock) nextW *= k;
  }

  const x = signX < 0 ? anchorX - nextW : anchorX;
  const y = signY < 0 ? anchorY - nextH : anchorY;

  return clampLowerThirdBox({ x, y, w: nextW, h: nextH }, allowOutOfMargin);
}

/**
 * Converts a Lower Third percentage box into base canvas pixel coordinates.
 */
export function lowerThirdBoxToPixels(
  box: VideoLayoutBox | undefined,
  W: number,
  H: number,
  allowOutOfMargin: boolean = false
): { boxX: number; boxY: number; boxWidth: number; boxHeight: number } {
  const defaultBox = W >= H ? DEFAULT_LT_BOX_16_9 : DEFAULT_LT_BOX_9_16;
  const resolved = clampLowerThirdBox(box || defaultBox, allowOutOfMargin);
  return {
    boxX: Math.round((resolved.x / 100) * W),
    boxY: Math.round((resolved.y / 100) * H),
    boxWidth: Math.max(120, Math.round((resolved.w / 100) * W)),
    boxHeight: Math.max(64, Math.round((resolved.h / 100) * H)),
  };
}

export interface LowerThirdSchedule {
  enterDuration: number;
  holdDuration: number;
  exitDuration: number;
  shapeStart: number;
  avatarStart: number;
  tagStart: number;
  mainTextStart: number;
  secondaryTextStart: number;
  enterEnd: number;
  exitStart: number;
  totalDuration: number;
  autoHoldSeconds: number;
}

/**
 * Computes auto hold duration for Lower Thirds (~0.3s per word, minimum 2.5s).
 */
export function computeLowerThirdAutoHold(
  mainText: string = '',
  secondaryText: string = '',
  tagText: string = ''
): number {
  const words = countWords(mainText) + countWords(secondaryText) + countWords(tagText);
  return Number(clamp(Math.max(2.5, words * 0.3), 2.5, 12.0).toFixed(1));
}

/**
 * Computes deterministic staggered schedule for Lower Thirds ("شرائط العناوين"):
 * - Default Enter 0.7s, Hold 4.0s (or Auto ~0.3s/word min 2.5s), Exit 0.6s
 * - Custom total duration overrides hold cleanly while preserving crisp entrance/exit
 * - Stagger order: shape -> avatar -> tag -> main text -> secondary text; exit reverses faster.
 */
export function computeLowerThirdSchedule(
  mainText: string = DEFAULT_LT_MAIN_TEXT,
  secondaryText: string = DEFAULT_LT_SECONDARY_TEXT,
  tagText: string = DEFAULT_LT_TAG_TEXT,
  timing?: Partial<LowerThirdTimingConfig> | null,
  styleId: LowerThirdStyleId = 'lt_bar'
): LowerThirdSchedule {
  void styleId;
  const enterDuration = clamp(timing?.enterDuration ?? DEFAULT_LT_TIMING.enterDuration, 0.4, 1.5);
  const exitDuration = clamp(timing?.exitDuration ?? DEFAULT_LT_TIMING.exitDuration, 0.3, 1.5);
  const autoHoldSeconds = computeLowerThirdAutoHold(mainText, secondaryText, tagText);

  let holdDuration = timing?.autoHold
    ? autoHoldSeconds
    : clamp(timing?.holdDuration ?? DEFAULT_LT_TIMING.holdDuration, 1.0, 15.0);

  if (timing?.customDurationEnabled && Number.isFinite(timing.customDuration)) {
    const targetTotal = clamp(timing.customDuration!, enterDuration + exitDuration + 0.8, 25.0);
    holdDuration = Number(Math.max(0.8, targetTotal - enterDuration - exitDuration).toFixed(2));
  }

  const shapeStart = 0;
  const avatarStart = Number((enterDuration * 0.14).toFixed(3));
  const tagStart = Number((enterDuration * 0.28).toFixed(3));
  const mainTextStart = Number((enterDuration * 0.36).toFixed(3));
  const secondaryTextStart = Number((enterDuration * 0.54).toFixed(3));
  const enterEnd = Number(enterDuration.toFixed(3));
  const exitStart = Number((enterDuration + holdDuration).toFixed(2));
  const totalDuration = Number((exitStart + exitDuration).toFixed(2));

  return {
    enterDuration,
    holdDuration,
    exitDuration,
    shapeStart,
    avatarStart,
    tagStart,
    mainTextStart,
    secondaryTextStart,
    enterEnd,
    exitStart,
    totalDuration,
    autoHoldSeconds,
  };
}

/**
 * Checks if any active Lower Third color clashes with Chroma Green (#00FF00).
 */
export function hasLowerThirdGreenColorClash(params: {
  accentColor: string;
  secondaryColor?: string;
  keywordColor?: string;
}): {
  hasClash: boolean;
  clashingLabelsAr: string[];
} {
  const clashingLabelsAr: string[] = [];
  if (isGreenishColor(params.accentColor)) {
    clashingLabelsAr.push('لون التمييز');
  }
  if (params.secondaryColor && isGreenishColor(params.secondaryColor)) {
    clashingLabelsAr.push('اللون الثانوي');
  }
  if (params.keywordColor && isGreenishColor(params.keywordColor)) {
    clashingLabelsAr.push('لون الكلمة المفتاحية');
  }
  return {
    hasClash: clashingLabelsAr.length > 0,
    clashingLabelsAr,
  };
}

// ============================================================================
// QUIZ ("سؤال واختيارات") CONSTANTS, PARSER, REGION BOX, SCHEDULE & HELPERS
// ============================================================================

export const MAX_QUIZ_QUESTIONS = 5;
export const QUIZ_QUESTION_TRANSITION_SEC = 0.6;
export const QUIZ_GREEN_SAFE_BLUE = '#2F6BFF';
export const DEFAULT_QUIZ_CORRECT_COLOR = '#22C55E';
export const DEFAULT_QUIZ_WRONG_COLOR = '#EF4444';

export const DEFAULT_QUIZ_TIMING: QuizTimingConfig = {
  countdownDuration: 8,
  optionStagger: 0.5,
  suspenseDuration: 0.9,
  revealHold: 3.0,
  questionTransition: QUIZ_QUESTION_TRANSITION_SEC,
};

export const DEFAULT_QUIZ_QUESTIONS: QuizQuestionItem[] = [
  {
    id: 'quiz-q-1',
    questionText: 'ما هو الكوكب *الأحمر* في مجموعتنا الشمسية؟',
    options: ['عطارد', 'المريخ', 'المشتري', 'زحل'],
    correctIndex: 1,
    explanation: 'يُعرف المريخ بالكوكب الأحمر بسبب انتشار غبار أكسيد الحديد على سطحه.',
    category: 'علوم الفضاء',
    imageCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
  },
  {
    id: 'quiz-q-2',
    questionText: 'ما اسم *أكبر* قارات العالم من حيث المساحة؟',
    options: ['أفريقيا', 'أوروبا', 'آسيا', 'أمريكا الشمالية'],
    correctIndex: 2,
    explanation: 'تُعدّ قارة آسيا أكبر قارات الأرض، وتشغل نحو ثلث مساحة اليابسة.',
    category: 'جغرافيا',
    imageCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
  },
];

/**
 * Normalizes and sanitizes 1..5 QuizQuestionItem entries.
 * Each valid question retains 2..4 non-empty options and a clamped correctIndex.
 */
export function sanitizeQuizQuestions(
  raw?: QuizQuestionItem[] | null
): QuizQuestionItem[] {
  const src = Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_QUIZ_QUESTIONS;
  const result: QuizQuestionItem[] = [];

  for (let i = 0; i < src.length && result.length < MAX_QUIZ_QUESTIONS; i++) {
    const q = src[i];
    if (!q || typeof q.questionText !== 'string') continue;
    const qText = q.questionText.trim();
    if (!stripKeywordMarkers(qText).trim()) continue;

    const cleanOptions = (Array.isArray(q.options) ? q.options : [])
      .map((opt) => (typeof opt === 'string' ? opt.trim() : ''))
      .filter((opt) => opt.length > 0)
      .slice(0, 4);

    while (cleanOptions.length < 2) {
      cleanOptions.push(`خيار ${cleanOptions.length + 1}`);
    }

    const safeCorrect = clamp(
      Math.round(Number.isFinite(q.correctIndex) ? q.correctIndex : 0),
      0,
      cleanOptions.length - 1
    );

    result.push({
      id: q.id || `quiz-q-${i + 1}`,
      questionText: qText,
      options: cleanOptions,
      correctIndex: safeCorrect,
      explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
      category: typeof q.category === 'string' ? q.category.trim() : '',
      imageCrop: q.imageCrop || { zoom: 1, offsetX: 0, offsetY: 0 },
    });
  }

  if (result.length === 0) {
    return [{ ...DEFAULT_QUIZ_QUESTIONS[0], options: [...DEFAULT_QUIZ_QUESTIONS[0].options] }];
  }
  return result;
}

/**
 * Parses a Quick-Paste Quiz block:
 * - First non-empty line = question (preserves *word* keyword markers)
 * - Following 2..4 lines = options; the correct option is marked with "*" at the start or "✓" at the end.
 * - Multiple questions can also be pasted separated by blank lines (up to 5 questions).
 */
export function parseQuickPasteQuizText(rawText: string): QuizQuestionItem[] {
  if (!rawText || !rawText.trim()) return [];

  const blocks = rawText
    .trim()
    .split(/\r?\n\s*\r?\n+/)
    .map((b) => b.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length >= 2);

  const parseBlock = (lines: string[], blockIdx: number): QuizQuestionItem | null => {
    const questionText = lines[0]?.trim() || '';
    if (!stripKeywordMarkers(questionText).trim()) return null;

    const rawOptionLines = lines.slice(1, 5);
    const options: string[] = [];
    let correctIndex = -1;

    for (let i = 0; i < rawOptionLines.length; i++) {
      let line = rawOptionLines[i].trim();
      let isCorrect = false;

      // Check trailing checkmark "✓" or "✔"
      if (/[\s]*[✓✔]\s*$/.test(line)) {
        isCorrect = true;
        line = line.replace(/[\s]*[✓✔]\s*$/, '').trim();
      }
      // Check leading "*" (either "* option" or "*option" when not a paired *keyword* token)
      if (/^\*/.test(line) && (!/^\*[^*]+\*/.test(line) || /^\*\s+/.test(line))) {
        isCorrect = true;
        line = line.replace(/^\*+\s*/, '').trim();
      }

      if (line.length > 0) {
        if (isCorrect && correctIndex === -1) {
          correctIndex = options.length;
        }
        options.push(line);
      }
    }

    while (options.length < 2) {
      options.push(`خيار ${options.length + 1}`);
    }

    return {
      id: `quiz-q-${Date.now()}-${blockIdx + 1}`,
      questionText,
      options: options.slice(0, 4),
      correctIndex: correctIndex >= 0 ? Math.min(correctIndex, options.length - 1) : 0,
      explanation: '',
      category: '',
      imageCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
    };
  };

  const parsed: QuizQuestionItem[] = [];
  if (blocks.length > 1) {
    for (let b = 0; b < blocks.length && parsed.length < MAX_QUIZ_QUESTIONS; b++) {
      const q = parseBlock(blocks[b], b);
      if (q) parsed.push(q);
    }
  } else {
    const allLines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (allLines.length >= 2) {
      const q = parseBlock(allLines, 0);
      if (q) parsed.push(q);
    }
  }

  return parsed;
}

const QUIZ_ARABIC_LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ'];
const QUIZ_LATIN_LETTERS = ['A', 'B', 'C', 'D', 'E'];

/**
 * Formats an option marker letter/number cleanly for Quiz badges.
 */
export function formatQuizMarker(
  index: number,
  markerType: QuizMarkerType = 'arabic-letters'
): string {
  const safeIdx = clamp(Math.floor(index), 0, 4);
  if (markerType === 'latin-letters') {
    return QUIZ_LATIN_LETTERS[safeIdx] || String(safeIdx + 1);
  }
  if (markerType === 'numbers') {
    return String(safeIdx + 1);
  }
  return QUIZ_ARABIC_LETTERS[safeIdx] || String(safeIdx + 1);
}

/**
 * Computes the layout stage box and compact mode flag for Quiz ("سؤال واختيارات") mode:
 * - fullscreen: 6% safe area (88% w x 88% h), full layout
 * - center: compact ~74% w x 80% h (86% w in 9:16)
 * - right / left: compact ~44% w x 84% h (disabled in 9:16 -> falls back to center)
 * - bottom: compact bottom band ~88% w x 38% h
 */
export function getQuizPositionBox(
  position: PhrasePosition = 'fullscreen',
  format: AspectRatioFormat = '16:9',
  W: number = 1920,
  H: number = 1080
): {
  boxX: number;
  boxY: number;
  boxWidth: number;
  boxHeight: number;
  effectivePosition: 'center' | 'right' | 'left' | 'bottom' | 'fullscreen';
  isCompact: boolean;
} {
  let effectivePosition: 'center' | 'right' | 'left' | 'bottom' | 'fullscreen' =
    position === 'center' ||
    position === 'right' ||
    position === 'left' ||
    position === 'bottom' ||
    position === 'fullscreen'
      ? position
      : 'fullscreen';

  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }

  switch (effectivePosition) {
    case 'right': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'right',
        isCompact: true,
      };
    }
    case 'left': {
      const boxWidth = Math.round(W * 0.44);
      const boxHeight = Math.round(H * 0.84);
      return {
        boxX: Math.round(W * 0.06),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'left',
        isCompact: true,
      };
    }
    case 'bottom': {
      const boxWidth = Math.round(W * 0.88);
      const boxHeight = Math.round(H * (format === '9:16' ? 0.42 : 0.38));
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round(H * 0.94 - boxHeight),
        boxWidth,
        boxHeight,
        effectivePosition: 'bottom',
        isCompact: true,
      };
    }
    case 'center': {
      const boxWidth = Math.round(W * (format === '9:16' ? 0.86 : 0.74));
      const boxHeight = Math.round(H * 0.8);
      return {
        boxX: Math.round((W - boxWidth) * 0.5),
        boxY: Math.round((H - boxHeight) * 0.5),
        boxWidth,
        boxHeight,
        effectivePosition: 'center',
        isCompact: true,
      };
    }
    case 'fullscreen':
    default: {
      const boxX = Math.round(W * 0.06);
      const boxY = Math.round(H * 0.06);
      return {
        boxX,
        boxY,
        boxWidth: W - boxX * 2,
        boxHeight: H - boxY * 2,
        effectivePosition: 'fullscreen',
        isCompact: false,
      };
    }
  }
}

export interface ScheduledQuizQuestion {
  index: number;
  question: QuizQuestionItem;
  startTime: number; // question card & text entrance start
  questionEnterTime: number; // start of line-by-line question reveal
  optionsStart: number; // start of option 0 pop
  optionTimes: number[]; // start time of each option pop
  optionsSettled: number; // when last option finishes popping
  countdownStart: number; // timer starts counting N..1
  tickTimes: number[]; // second-by-second tick timestamps
  countdownEnd: number; // timer reaches 0
  suspenseStart: number; // same as countdownEnd
  revealTime: number; // answer reveal + particles + check/X
  explanationTime: number; // explanation fades in
  revealHoldEnd: number; // end of hold, transition/exit begins
  transitionEnd: number; // 0.6s after revealHoldEnd
  exitStart: number; // start of outgoing slide/fade (revealHoldEnd)
  exitEnd: number; // end of outgoing slide/fade (revealHoldEnd + 0.3 for mid-transition, or +0.6 for final)
}

export interface QuizSceneSchedule {
  questions: ScheduledQuizQuestion[];
  countdownDuration: number;
  optionStagger: number;
  suspenseDuration: number;
  revealHold: number;
  questionTransition: number;
  exitDuration: number;
  exitStart: number;
  totalDuration: number;
  questionTimes: number[];
  optionTimes: number[][];
  tickTimes: number[][];
  countdownFinal3Flags: boolean[][];
  suspenseTimes: number[];
  revealTimes: number[];
}

/**
 * Computes deterministic phase schedule for each question in Quiz ("سؤال واختيارات") mode:
 * - Question reveal (line by line fade + rise)
 * - Options pop in staggered (0.3-0.8s)
 * - Countdown (3-20s, integer second ticks; last 3s pulse + seeded tiny shake)
 * - Suspense beat (0.6-1.5s, timer at 0, slight dim)
 * - Reveal -> Explanation fades in -> Hold (2-6s) -> Transition (0.6s) / Exit (0.6s)
 */
export function computeQuizSchedule(
  rawQuestions?: QuizQuestionItem[] | null,
  rawTiming?: Partial<QuizTimingConfig> | null
): QuizSceneSchedule {
  const cleanQuestions = sanitizeQuizQuestions(rawQuestions);
  const countdownDuration = Math.round(
    clamp(rawTiming?.countdownDuration ?? DEFAULT_QUIZ_TIMING.countdownDuration, 3, 20)
  );
  const optionStagger = clamp(
    rawTiming?.optionStagger ?? DEFAULT_QUIZ_TIMING.optionStagger,
    0.3,
    0.8
  );
  const suspenseDuration = clamp(
    rawTiming?.suspenseDuration ?? DEFAULT_QUIZ_TIMING.suspenseDuration,
    0.6,
    1.5
  );
  const revealHold = clamp(
    rawTiming?.revealHold ?? DEFAULT_QUIZ_TIMING.revealHold,
    2.0,
    6.0
  );
  const questionTransition = QUIZ_QUESTION_TRANSITION_SEC; // 0.6s fixed

  const scheduled: ScheduledQuizQuestion[] = [];
  const questionTimes: number[] = [];
  const optionTimes2D: number[][] = [];
  const tickTimes2D: number[][] = [];
  const countdownFinal3Flags2D: boolean[][] = [];
  const suspenseTimes: number[] = [];
  const revealTimes: number[] = [];

  let cursor = 0;

  for (let qi = 0; qi < cleanQuestions.length; qi++) {
    const q = cleanQuestions[qi];
    const startTime = Number(cursor.toFixed(3));
    const questionEnterTime = Number((startTime + 0.08).toFixed(3));
    const optionsStart = Number((startTime + 0.6).toFixed(3));
    const qOptionTimes: number[] = [];

    for (let oi = 0; oi < q.options.length; oi++) {
      qOptionTimes.push(Number((optionsStart + oi * optionStagger).toFixed(3)));
    }

    const lastOptTime =
      qOptionTimes.length > 0 ? qOptionTimes[qOptionTimes.length - 1] : optionsStart;
    const optionsSettled = Number((lastOptTime + 0.34).toFixed(3));
    const countdownStart = Number((optionsSettled + 0.08).toFixed(3));

    const qTickTimes: number[] = [];
    const qFinal3Flags: boolean[] = [];
    for (let sec = 0; sec < countdownDuration; sec++) {
      const remaining = countdownDuration - sec;
      qTickTimes.push(Number((countdownStart + sec).toFixed(3)));
      qFinal3Flags.push(remaining <= 3);
    }

    const countdownEnd = Number((countdownStart + countdownDuration).toFixed(3));
    const suspenseStart = countdownEnd;
    const revealTime = Number((suspenseStart + suspenseDuration).toFixed(3));
    const explanationTime = Number((revealTime + 0.16).toFixed(3));
    const revealHoldEnd = Number((revealTime + revealHold).toFixed(3));

    const isLast = qi === cleanQuestions.length - 1;
    const exitStart = revealHoldEnd;
    const exitEnd = Number(
      (revealHoldEnd + (isLast ? questionTransition : questionTransition * 0.5)).toFixed(3)
    );
    const transitionEnd = Number((revealHoldEnd + questionTransition).toFixed(3));

    scheduled.push({
      index: qi,
      question: q,
      startTime,
      questionEnterTime,
      optionsStart,
      optionTimes: qOptionTimes,
      optionsSettled,
      countdownStart,
      tickTimes: qTickTimes,
      countdownEnd,
      suspenseStart,
      revealTime,
      explanationTime,
      revealHoldEnd,
      transitionEnd,
      exitStart,
      exitEnd,
    });

    questionTimes.push(questionEnterTime);
    optionTimes2D.push(qOptionTimes);
    tickTimes2D.push(qTickTimes);
    countdownFinal3Flags2D.push(qFinal3Flags);
    suspenseTimes.push(suspenseStart);
    revealTimes.push(revealTime);

    // Overlap cross-transition smoothly: outgoing finishes at +0.3s, incoming starts entering at +0.3s (total transition 0.6s)
    cursor = Number((revealHoldEnd + questionTransition * 0.5).toFixed(3));
  }

  const lastQ = scheduled[scheduled.length - 1];
  const exitStart = lastQ ? lastQ.exitStart : 10;
  const totalDuration = lastQ ? lastQ.transitionEnd : 10.6;

  return {
    questions: scheduled,
    countdownDuration,
    optionStagger,
    suspenseDuration,
    revealHold,
    questionTransition,
    exitDuration: questionTransition,
    exitStart: Number(exitStart.toFixed(2)),
    totalDuration: Number(totalDuration.toFixed(2)),
    questionTimes,
    optionTimes: optionTimes2D,
    tickTimes: tickTimes2D,
    countdownFinal3Flags: countdownFinal3Flags2D,
    suspenseTimes,
    revealTimes,
  };
}

/**
 * Returns a Green-Mode-safe correct highlight color:
 * if `correctHex` is green-hued in Chroma Green mode, automatically substitutes royal blue `#2F6BFF`.
 */
export function resolveQuizGreenSafeCorrectColor(
  correctHex: string = DEFAULT_QUIZ_CORRECT_COLOR,
  bgMode: BackgroundMode = 'green'
): string {
  const candidate = (correctHex || '').trim() || DEFAULT_QUIZ_CORRECT_COLOR;
  if (bgMode === 'green' && isGreenishColor(candidate)) {
    return QUIZ_GREEN_SAFE_BLUE;
  }
  return candidate;
}

/**
 * Checks Quiz colors against Chroma Green (#00FF00) safety rules.
 */
export function hasQuizGreenColorClash(params: {
  correctColor?: string;
  wrongColor?: string;
  accentColor: string;
  keywordColor?: string;
}): {
  correctSwappedToBlue: boolean;
  hasOtherGreenClash: boolean;
  clashingLabelsAr: string[];
} {
  const correctSwappedToBlue = isGreenishColor(
    params.correctColor || DEFAULT_QUIZ_CORRECT_COLOR
  );
  const clashingLabelsAr: string[] = [];
  if (isGreenishColor(params.accentColor)) {
    clashingLabelsAr.push('لون التمييز');
  }
  if (params.wrongColor && isGreenishColor(params.wrongColor)) {
    clashingLabelsAr.push('لون الإجابة الخاطئة');
  }
  if (params.keywordColor && isGreenishColor(params.keywordColor)) {
    clashingLabelsAr.push('لون الكلمة المفتاحية');
  }
  return {
    correctSwappedToBlue,
    hasOtherGreenClash: clashingLabelsAr.length > 0,
    clashingLabelsAr,
  };
}

// ============================================================
// Historical Timeline ("خط زمني تاريخي") Helpers
// ============================================================

export const MIN_HISTORY_EVENTS = 3;
export const MAX_HISTORY_EVENTS = 12;
export const MAX_HISTORY_ERAS = 4;

export const HISTORY_INTRO_SEC = 0.8;
export const HISTORY_EXIT_SEC = 0.6;
export const HISTORY_CAMERA_GLIDE_SEC = 0.9;
export const HISTORY_CAMERA_HOLD_BEFORE_PULLBACK_SEC = 0.6;
export const HISTORY_CAMERA_PULLBACK_SEC = 1.0;
export const HISTORY_CAMERA_MIN_END_HOLD = 1.5;

export const DEFAULT_HISTORY_TIMING: HistoryTimingConfig = {
  eventInterval: 2.6,
  endHold: 2.5,
  introDuration: HISTORY_INTRO_SEC,
  exitDuration: HISTORY_EXIT_SEC,
};

export const DEFAULT_HISTORY_TITLE = '*معالم* الحضارة والعلم';

export const DEFAULT_HISTORY_EVENTS: HistoryEventItem[] = [
  {
    id: 'hist_ev_1',
    dateText: '٦١٠ م',
    sortKey: 610,
    title: 'بداية *الرسالة* ونزول الوحي',
    description: 'انطلاقة التحول الحضاري والتاريخي الكبير في مكة المكرمة.',
    importance: 'major',
    imageShape: 'circle',
  },
  {
    id: 'hist_ev_2',
    dateText: '٦٢٢ م',
    sortKey: 622,
    title: 'الهجرة وبناء *الدولة*',
    description: 'بداية التقويم الهجري وتأسيس مجتمع المدينة المنورة.',
    importance: 'major',
    imageShape: 'circle',
  },
  {
    id: 'hist_ev_3',
    dateText: '٧٦٢ م',
    sortKey: 762,
    title: 'تأسيس *بغداد* عاصمة العلم',
    description: 'انطلاق حركة الترجمة الكبرى وبناء المدن المدورة.',
    importance: 'normal',
    imageShape: 'rounded',
  },
  {
    id: 'hist_ev_4',
    dateText: '٨٣٠ م',
    sortKey: 830,
    title: '*بيت الحكمة* وميلاد الجبر',
    description: 'وضع الخوارزمي أسس الجبر ورسمت خرائط العالم الدقيقة.',
    importance: 'major',
    imageShape: 'circle',
  },
  {
    id: 'hist_ev_5',
    dateText: '١٠٢١ م',
    sortKey: 1021,
    title: '*كتاب المناظر* لابن الهيثم',
    description: 'تأسيس المنهج التجريبي الحديث في علم البصريات.',
    importance: 'normal',
    imageShape: 'circle',
  },
];

export const DEFAULT_HISTORY_ERAS: HistoryEraItem[] = [
  {
    id: 'hist_era_1',
    name: 'التأسيس والانطلاقة',
    start: 600,
    end: 720,
    color: '#D97706',
  },
  {
    id: 'hist_era_2',
    name: 'العصر العباسي الذهبي',
    start: 750,
    end: 1060,
    color: '#2563EB',
  },
];

/**
 * Converts Arabic-Indic & Eastern Arabic digits inside a string to ASCII Latin digits.
 */
export function normalizeToWesternDigits(input: string): string {
  return (input || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Formats only numeric characters inside a string to Arabic-Indic or Western digits
 * while keeping Hijri/AD/BC suffixes and text intact.
 */
export function formatHistoryDigits(
  input: string,
  digits: StatsDigitMode = 'arabic-indic'
): string {
  const western = normalizeToWesternDigits(input);
  if (digits === 'western') return western;
  const arabicIndic = '٠١٢٣٤٥٦٧٨٩';
  return western.replace(/[0-9]/g, (d) => arabicIndic[Number(d)] ?? d);
}

/**
 * Auto-parses a numeric sortKey from any free-text historical date.
 * - Supports Arabic-Indic and Latin digits.
 * - Recognizes "ق.م" / "ق م" / "BC" / leading "-" as negative years.
 * - Keeps Hijri ("هـ") years as typed without converting to Gregorian.
 */
export function parseHistoryDateSortKey(dateText: string): number | null {
  const raw = (dateText || '').trim();
  if (!raw) return null;
  const normalized = normalizeToWesternDigits(raw)
    .replace(/[\u200E\u200F\u202A-\u202E]/g, '')
    .replace(/[,٬]/g, '');

  const isBC =
    /ق\s*\.?\s*م/.test(normalized) ||
    /\bb\.?\s*c\.?\b/i.test(normalized) ||
    /^\s*-\s*\d/.test(normalized);

  const match = normalized.match(/-?\d+(?:\.\d+)?/);
  if (!match) return null;
  const num = Number(match[0]);
  if (!Number.isFinite(num)) return null;
  return isBC ? -Math.abs(num) : num;
}

export function sanitizeHistoryEvents(raw?: HistoryEventItem[]): HistoryEventItem[] {
  const src = Array.isArray(raw) && raw.length > 0 ? raw : DEFAULT_HISTORY_EVENTS;
  const out: HistoryEventItem[] = [];
  for (let i = 0; i < Math.min(MAX_HISTORY_EVENTS, src.length); i++) {
    const item = src[i];
    if (!item) continue;
    const dateText = (item.dateText || '').trim() || `حدث ${i + 1}`;
    const title = (item.title || '').trim() || `معلم تاريخي ${i + 1}`;
    const description = item.description ? item.description.trim() : undefined;
    const sortKey =
      item.sortKey === null
        ? null
        : typeof item.sortKey === 'number' && Number.isFinite(item.sortKey)
        ? item.sortKey
        : parseHistoryDateSortKey(dateText);

    out.push({
      id: item.id || `hist_ev_${i + 1}`,
      dateText,
      sortKey,
      title,
      description,
      importance: item.importance === 'major' ? 'major' : 'normal',
      imageShape: item.imageShape === 'rounded' ? 'rounded' : 'circle',
      imageCrop: item.imageCrop ? { ...item.imageCrop } : undefined,
    });
  }
  while (out.length < MIN_HISTORY_EVENTS) {
    const def = DEFAULT_HISTORY_EVENTS[out.length % DEFAULT_HISTORY_EVENTS.length];
    out.push({
      ...def,
      id: `hist_ev_pad_${out.length + 1}`,
    });
  }
  return out;
}

export function allHistoryEventsHaveSortKeys(events: HistoryEventItem[]): boolean {
  if (!Array.isArray(events) || events.length < 2) return false;
  return events.every(
    (ev) => typeof ev.sortKey === 'number' && Number.isFinite(ev.sortKey)
  );
}

export function sanitizeHistoryEras(raw?: HistoryEraItem[]): HistoryEraItem[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const out: HistoryEraItem[] = [];
  for (let i = 0; i < Math.min(MAX_HISTORY_ERAS, raw.length); i++) {
    const era = raw[i];
    if (!era) continue;
    const start = Number.isFinite(era.start) ? era.start : 0;
    const end = Number.isFinite(era.end) ? era.end : start + 100;
    out.push({
      id: era.id || `hist_era_${i + 1}`,
      name: (era.name || '').trim() || `حقبة ${i + 1}`,
      start: Math.min(start, end),
      end: Math.max(start, end),
      color: (era.color || '').trim() || '#2563EB',
    });
  }
  return out;
}

/**
 * Parses lines of "التاريخ | العنوان | الوصف" into HistoryEventItem[].
 */
export function parseQuickPasteHistoryEvents(
  rawText: string,
  existing?: HistoryEventItem[]
): HistoryEventItem[] {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return sanitizeHistoryEvents(existing);

  const parsed: HistoryEventItem[] = [];
  for (let i = 0; i < Math.min(MAX_HISTORY_EVENTS, lines.length); i++) {
    const line = lines[i];
    const parts = line.includes('|')
      ? line.split('|').map((p) => p.trim())
      : line.includes('\t')
      ? line.split('\t').map((p) => p.trim())
      : [line];
    let dateText = '';
    let title = '';
    let description: string | undefined = undefined;
    if (parts.length >= 2) {
      dateText = parts[0] || `حدث ${i + 1}`;
      title = parts[1] || dateText;
      description = parts[2] ? parts.slice(2).join(' — ').trim() : undefined;
    } else {
      dateText = `حدث ${i + 1}`;
      title = parts[0];
    }
    const prev = existing && existing[i];
    parsed.push({
      id: prev?.id || `hist_ev_${Date.now()}_${i + 1}`,
      dateText,
      sortKey: parseHistoryDateSortKey(dateText),
      title,
      description,
      importance: prev?.importance ?? 'normal',
      imageShape: prev?.imageShape ?? 'circle',
      imageCrop: prev?.imageCrop,
    });
  }
  return sanitizeHistoryEvents(parsed);
}

/**
 * Returns the target region inside the canvas for Historical Timeline positions.
 * Supports fullscreen, center, top/bottom band, and left/right column in 16:9 only.
 */
export function getHistoryPositionBox(
  position: PhrasePosition = 'fullscreen',
  format: AspectRatioFormat = '16:9',
  W: number,
  H: number
): {
  x: number;
  y: number;
  w: number;
  h: number;
  effectivePosition: PhrasePosition;
  isCompact: boolean;
} {
  let effectivePosition: PhrasePosition = position || 'fullscreen';
  if (format === '9:16' && (effectivePosition === 'left' || effectivePosition === 'right')) {
    effectivePosition = 'center';
  }
  if (
    effectivePosition !== 'fullscreen' &&
    effectivePosition !== 'center' &&
    effectivePosition !== 'top' &&
    effectivePosition !== 'bottom' &&
    effectivePosition !== 'left' &&
    effectivePosition !== 'right'
  ) {
    effectivePosition = 'fullscreen';
  }

  if (format === '16:9') {
    if (effectivePosition === 'top') {
      return {
        x: Math.round(W * 0.055),
        y: Math.round(H * 0.05),
        w: Math.round(W * 0.89),
        h: Math.round(H * 0.37),
        effectivePosition,
        isCompact: true,
      };
    }
    if (effectivePosition === 'bottom') {
      return {
        x: Math.round(W * 0.055),
        y: Math.round(H * 0.58),
        w: Math.round(W * 0.89),
        h: Math.round(H * 0.37),
        effectivePosition,
        isCompact: true,
      };
    }
    if (effectivePosition === 'right') {
      return {
        x: Math.round(W * 0.54),
        y: Math.round(H * 0.065),
        w: Math.round(W * 0.41),
        h: Math.round(H * 0.87),
        effectivePosition,
        isCompact: true,
      };
    }
    if (effectivePosition === 'left') {
      return {
        x: Math.round(W * 0.05),
        y: Math.round(H * 0.065),
        w: Math.round(W * 0.41),
        h: Math.round(H * 0.87),
        effectivePosition,
        isCompact: true,
      };
    }
    if (effectivePosition === 'center') {
      return {
        x: Math.round(W * 0.095),
        y: Math.round(H * 0.13),
        w: Math.round(W * 0.81),
        h: Math.round(H * 0.74),
        effectivePosition,
        isCompact: true,
      };
    }
    return {
      x: Math.round(W * 0.05),
      y: Math.round(H * 0.06),
      w: Math.round(W * 0.9),
      h: Math.round(H * 0.88),
      effectivePosition: 'fullscreen',
      isCompact: false,
    };
  }

  // 9:16 portrait
  if (effectivePosition === 'top') {
    return {
      x: Math.round(W * 0.06),
      y: Math.round(H * 0.05),
      w: Math.round(W * 0.88),
      h: Math.round(H * 0.39),
      effectivePosition,
      isCompact: true,
    };
  }
  if (effectivePosition === 'bottom') {
    return {
      x: Math.round(W * 0.06),
      y: Math.round(H * 0.56),
      w: Math.round(W * 0.88),
      h: Math.round(H * 0.39),
      effectivePosition,
      isCompact: true,
    };
  }
  if (effectivePosition === 'center') {
    return {
      x: Math.round(W * 0.075),
      y: Math.round(H * 0.135),
      w: Math.round(W * 0.85),
      h: Math.round(H * 0.73),
      effectivePosition,
      isCompact: true,
    };
  }
  return {
    x: Math.round(W * 0.055),
    y: Math.round(H * 0.055),
    w: Math.round(W * 0.89),
    h: Math.round(H * 0.89),
    effectivePosition: 'fullscreen',
    isCompact: false,
  };
}

export interface ScheduledHistoryEvent {
  index: number;
  event: HistoryEventItem;
  startTime: number;
  cameraGlideStart: number;
  cameraArrival: number;
  popTime: number;
  dateTime: number;
  titleTime: number;
  descTime: number;
  settledTime: number;
}

export interface HistorySceneSchedule {
  introDuration: number;
  enterStart: number;
  exitDuration: number;
  eventInterval: number;
  endHold: number;
  events: ScheduledHistoryEvent[];
  eventTimes: number[];
  cameraMoveTimes: number[];
  holdBeforePullbackStart: number;
  pullbackStart: number;
  pullbackEnd: number;
  exitStart: number;
  totalDuration: number;
  holdExtended: boolean;
  extendedReasonAr?: string;
}

/**
 * Computes the deterministic timeline schedule for Historical Timeline ("خط زمني تاريخي").
 * - Intro 0.8s, per-event reveal (date -> title -> description/image),
 *   no camera pullback until after the last event settles (~0.6s hold -> ~1.0s ease out),
 *   end hold >= 1.5s (auto-extended with Arabic note when requested hold is shorter),
 *   and exit 0.6s.
 */
export function computeHistorySchedule(
  rawEvents?: HistoryEventItem[],
  rawTiming?: HistoryTimingConfig,
  options?: { cameraActive?: boolean }
): HistorySceneSchedule {
  const events = sanitizeHistoryEvents(rawEvents);
  const introDuration = HISTORY_INTRO_SEC; // 0.8s
  const exitDuration = HISTORY_EXIT_SEC; // 0.6s
  const eventInterval = clamp(
    rawTiming?.eventInterval ?? DEFAULT_HISTORY_TIMING.eventInterval,
    1.5,
    5.0
  );
  const requestedEndHold = clamp(
    rawTiming?.endHold ?? DEFAULT_HISTORY_TIMING.endHold,
    1.0,
    6.0
  );
  const cameraActive = options?.cameraActive ?? true;

  const enterStart = introDuration;
  const scheduled: ScheduledHistoryEvent[] = [];
  const eventTimes: number[] = [];
  const cameraMoveTimes: number[] = [];

  for (let i = 0; i < events.length; i++) {
    const startTime = Number((enterStart + i * eventInterval).toFixed(3));
    const glideDur = Math.min(HISTORY_CAMERA_GLIDE_SEC, eventInterval * 0.45);
    const cameraGlideStart = startTime;
    const cameraArrival = Number((startTime + glideDur).toFixed(3));
    const popTime = Number((startTime + Math.min(0.32, glideDur * 0.42)).toFixed(3));
    const dateTime = Number((popTime + 0.14).toFixed(3));
    const titleTime = Number((dateTime + 0.18).toFixed(3));
    const descTime = Number((titleTime + 0.22).toFixed(3));
    const settledTime = Number(
      Math.min(startTime + eventInterval * 0.9, descTime + 0.34).toFixed(3)
    );

    scheduled.push({
      index: i,
      event: events[i],
      startTime,
      cameraGlideStart,
      cameraArrival,
      popTime,
      dateTime,
      titleTime,
      descTime,
      settledTime,
    });
    eventTimes.push(popTime);
    if (cameraActive) {
      cameraMoveTimes.push(cameraGlideStart);
    }
  }

  const lastSettled =
    scheduled.length > 0 ? scheduled[scheduled.length - 1].settledTime : enterStart + 1.0;

  const holdBeforePullbackStart = lastSettled;
  const pullbackStart = Number(
    (holdBeforePullbackStart + (cameraActive ? HISTORY_CAMERA_HOLD_BEFORE_PULLBACK_SEC : 0.2)).toFixed(3)
  );
  const pullbackEnd = Number(
    (pullbackStart + (cameraActive ? HISTORY_CAMERA_PULLBACK_SEC : 0)).toFixed(3)
  );

  if (cameraActive) {
    cameraMoveTimes.push(pullbackStart);
  }

  let effectiveEndHold = requestedEndHold;
  let holdExtended = false;
  let extendedReasonAr: string | undefined;

  if (requestedEndHold < HISTORY_CAMERA_MIN_END_HOLD) {
    effectiveEndHold = HISTORY_CAMERA_MIN_END_HOLD;
    holdExtended = true;
    extendedReasonAr =
      'تم تمديد التثبيت بعد الكشف ليصبح ١.٥ ثانية على الأقل لعرض الخط الزمني كاملاً.';
  }

  const exitStart = Number((pullbackEnd + effectiveEndHold).toFixed(3));
  const totalDuration = Number((exitStart + exitDuration).toFixed(2));

  return {
    introDuration,
    enterStart,
    exitDuration,
    eventInterval,
    endHold: effectiveEndHold,
    events: scheduled,
    eventTimes,
    cameraMoveTimes,
    holdBeforePullbackStart,
    pullbackStart,
    pullbackEnd,
    exitStart,
    totalDuration,
    holdExtended,
    extendedReasonAr,
  };
}

/**
 * Replaces green-hued era band colors automatically in Chroma Green mode.
 */
export function resolveHistoryEraSafeColor(
  colorHex: string,
  bgMode: BackgroundMode = 'style',
  fallbackIndex: number = 0
): string {
  const c = (colorHex || '').trim() || '#2563EB';
  if (bgMode === 'green' && isGreenishColor(c)) {
    const safeFallbacks = ['#2F6BFF', '#D97706', '#7C3AED', '#DC2626'];
    return safeFallbacks[fallbackIndex % safeFallbacks.length];
  }
  return c;
}

/**
 * Checks Historical Timeline colors against Chroma Green (#00FF00) safety rules.
 */
export function hasHistoryGreenColorClash(params: {
  accentColor: string;
  keywordColor?: string;
  eras?: HistoryEraItem[];
}): {
  hasClash: boolean;
  eraSwappedToSafe: boolean;
  clashingLabelsAr: string[];
} {
  const clashingLabelsAr: string[] = [];
  if (isGreenishColor(params.accentColor)) {
    clashingLabelsAr.push('لون التمييز');
  }
  if (params.keywordColor && isGreenishColor(params.keywordColor)) {
    clashingLabelsAr.push('لون الكلمة المفتاحية');
  }
  const eras = sanitizeHistoryEras(params.eras);
  const eraSwappedToSafe = eras.some((era) => isGreenishColor(era.color));
  if (eraSwappedToSafe) {
    clashingLabelsAr.push('لون الحقبة');
  }
  return {
    hasClash: clashingLabelsAr.length > 0,
    eraSwappedToSafe,
    clashingLabelsAr,
  };
}




