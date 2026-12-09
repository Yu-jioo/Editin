import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardPaste,
  Image as ImageIcon,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  QuizMarkerType,
  QuizQuestionItem,
  QuizStyleId,
  QuizTimingConfig,
  StyleCustomization,
} from '../types';
import {
  clamp,
  computeQuizSchedule,
  DEFAULT_QUIZ_QUESTIONS,
  DEFAULT_QUIZ_TIMING,
  formatQuizMarker,
  MAX_QUIZ_QUESTIONS,
  parseQuickPasteQuizText,
  QUIZ_QUESTION_TRANSITION_SEC,
  sanitizeQuizQuestions,
} from '../utils/math';
import { PhotoCropControl } from './PhotoCropControl';

interface QuizInputSectionProps {
  customization: StyleCustomization;
  quizMedia: Record<string, { source: HTMLImageElement | HTMLCanvasElement; id: string }>;
  onChange: (patch: Partial<StyleCustomization>) => void;
  onQuizMediaChange: (qId: string, img: HTMLImageElement | null, newId: string) => void;
}

function wrapQuizSelectionOrLastWord(
  elementId: string,
  currentValue: string,
  onUpdate: (next: string) => void
) {
  const el = document.getElementById(elementId) as HTMLInputElement | HTMLTextAreaElement | null;
  if (
    el &&
    el.selectionStart !== null &&
    el.selectionEnd !== null &&
    el.selectionStart !== el.selectionEnd
  ) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = currentValue.slice(start, end).trim();
    if (selected) {
      onUpdate(`${currentValue.slice(0, start)}*${selected}*${currentValue.slice(end)}`);
      return;
    }
  }
  const trimmed = currentValue.trimEnd();
  const lastSpace = trimmed.lastIndexOf(' ');
  if (lastSpace === -1 && trimmed.length > 0 && !trimmed.startsWith('*')) {
    onUpdate(`*${trimmed}*`);
  } else if (lastSpace !== -1) {
    const lastWord = trimmed.slice(lastSpace + 1);
    if (lastWord && !lastWord.includes('*')) {
      onUpdate(`${trimmed.slice(0, lastSpace + 1)}*${lastWord}*`);
    }
  }
}

export const QuizInputSection: React.FC<QuizInputSectionProps> = ({
  customization,
  quizMedia,
  onChange,
  onQuizMediaChange,
}) => {
  const questions = sanitizeQuizQuestions(customization.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [pasteInput, setPasteInput] = useState<string>('');
  const [showImageCropper, setShowImageCropper] = useState<boolean>(false);

  const safeIdx = clamp(activeIdx, 0, Math.max(0, questions.length - 1));
  const activeQ = questions[safeIdx] || questions[0];
  const markerType: QuizMarkerType = customization.quizMarkerType || 'arabic-letters';
  const activeMedia = quizMedia[activeQ.id];

  const commitQuestions = (nextList: QuizQuestionItem[], nextFocusIdx?: number) => {
    onChange({ quizQuestions: nextList });
    if (typeof nextFocusIdx === 'number') {
      setActiveIdx(clamp(nextFocusIdx, 0, Math.max(0, nextList.length - 1)));
    }
  };

  const updateActiveQuestion = (patch: Partial<QuizQuestionItem>) => {
    const nextList = questions.map((q, idx) => (idx === safeIdx ? { ...q, ...patch } : q));
    commitQuestions(nextList);
  };

  const handleAddQuestion = () => {
    if (questions.length >= MAX_QUIZ_QUESTIONS) return;
    const n = questions.length + 1;
    const newQ: QuizQuestionItem = {
      id: `quiz-q-${Date.now()}-${n}`,
      questionText: `سؤال ${n}: اكتب نص *السؤال* هنا؟`,
      options: ['الخيار الأول', 'الخيار الثاني', 'الخيار الثالث'],
      correctIndex: 0,
      explanation: '',
      category: '',
      imageCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
    };
    const nextList = [...questions, newQ];
    commitQuestions(nextList, nextList.length - 1);
  };

  const handleDeleteQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    const nextList = questions.filter((_, i) => i !== idx);
    commitQuestions(nextList, Math.min(safeIdx, nextList.length - 1));
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    const copy = [...questions];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    commitQuestions(copy, target);
  };

  const handleUpdateOption = (optIdx: number, val: string) => {
    const nextOpts = activeQ.options.map((o, i) => (i === optIdx ? val : o));
    updateActiveQuestion({ options: nextOpts });
  };

  const handleAddOption = () => {
    if (activeQ.options.length >= 4) return;
    const nextOpts = [...activeQ.options, `خيار ${activeQ.options.length + 1}`];
    updateActiveQuestion({ options: nextOpts });
  };

  const handleRemoveOption = (optIdx: number) => {
    if (activeQ.options.length <= 2) return;
    const nextOpts = activeQ.options.filter((_, i) => i !== optIdx);
    let nextCorrect = activeQ.correctIndex;
    if (optIdx === nextCorrect) {
      nextCorrect = 0;
    } else if (optIdx < nextCorrect) {
      nextCorrect = nextCorrect - 1;
    }
    updateActiveQuestion({
      options: nextOpts,
      correctIndex: clamp(nextCorrect, 0, nextOpts.length - 1),
    });
  };

  const handleApplyQuickPaste = () => {
    const parsed = parseQuickPasteQuizText(pasteInput);
    if (parsed.length === 0) return;
    commitQuestions(parsed, 0);
    setShowPasteBox(false);
    setPasteInput('');
  };

  return (
    <div className="space-y-4" data-testid="quiz-input-section">
      {/* Header: Question Series Tabs + Quick Paste */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-300">
            سلسلة أسئلة ({questions.length} / {MAX_QUIZ_QUESTIONS})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="quiz-quick-paste-toggle"
              onClick={() => setShowPasteBox((v) => !v)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 transition-colors whitespace-nowrap"
            >
              <ClipboardPaste className="w-3 h-3 text-sky-400" />
              <span>لصق سريع</span>
            </button>
            <button
              type="button"
              data-testid="quiz-add-question-btn"
              disabled={questions.length >= MAX_QUIZ_QUESTIONS}
              onClick={handleAddQuestion}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 disabled:opacity-40 disabled:cursor-not-allowed text-[11px] font-bold text-sky-300 border border-sky-500/35 transition-colors whitespace-nowrap"
            >
              <Plus className="w-3 h-3" />
              <span>سؤال جديد</span>
            </button>
          </div>
        </div>

        {/* Question selector strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {questions.map((q, idx) => {
            const isActive = idx === safeIdx;
            return (
              <div
                key={q.id}
                className={`flex items-center rounded-lg border transition-colors shrink-0 ${
                  isActive
                    ? 'bg-sky-500/20 border-sky-400 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-700'
                }`}
              >
                <button
                  type="button"
                  data-testid={`quiz-q-tab-${idx}`}
                  onClick={() => setActiveIdx(idx)}
                  className="px-2.5 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  سؤال {idx + 1}
                </button>
                {questions.length > 1 && isActive && (
                  <div className="flex items-center pl-1 gap-0.5 border-r border-sky-500/30 pr-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveQuestion(idx, -1)}
                      title="نقل للأعلى/البداية"
                      className="p-0.5 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === questions.length - 1}
                      onClick={() => handleMoveQuestion(idx, 1)}
                      title="نقل للأسفل/النهاية"
                      className="p-0.5 text-slate-300 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      data-testid={`quiz-delete-q-${idx}`}
                      onClick={() => handleDeleteQuestion(idx)}
                      title="حذف السؤال"
                      className="p-0.5 text-rose-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick-Paste Box */}
      {showPasteBox && (
        <div
          data-testid="quiz-quick-paste-panel"
          className="rounded-xl border border-sky-500/35 bg-slate-950/90 p-3 space-y-2"
        >
          <p className="text-[11px] text-slate-300 leading-relaxed">
            الصق السؤال في السطر الأول (يدعم <code className="text-sky-300">*كلمة*</code>)، ثم الخيارات في السطور التالية (2–4)، مع وضع <code className="text-emerald-300">*</code> في بداية الخيار الصحيح أو <code className="text-emerald-300">✓</code> في نهايته. افصل بين الأسئلة بسطر فارغ:
          </p>
          <textarea
            data-testid="quiz-quick-paste-textarea"
            dir="rtl"
            rows={5}
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder={
              'ما هي عاصمة *اليابان*؟\nأوساكا\n*طوكيو\nكيوتو\nسول ✓'
            }
            className="w-full bg-slate-900 border border-slate-700 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-sky-400"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox(false)}
              className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white"
            >
              إلغاء
            </button>
            <button
              type="button"
              data-testid="quiz-quick-paste-apply"
              onClick={handleApplyQuickPaste}
              className="px-3 py-1.5 rounded-lg bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-bold"
            >
              استيراد إلى السلسلة
            </button>
          </div>
        </div>
      )}

      {/* Active Question Editor Card */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-3">
        {/* Category Chip */}
        <div className="space-y-1">
          <label
            htmlFor="quiz-category-input"
            className="block text-[11px] font-semibold text-slate-300"
          >
            التصنيف (شارة اختيارية، مثال: تاريخ / علوم الفضاء)
          </label>
          <input
            id="quiz-category-input"
            data-testid="quiz-category-input"
            type="text"
            dir="auto"
            value={activeQ.category || ''}
            onChange={(e) => updateActiveQuestion({ category: e.target.value })}
            placeholder="مثال: ثقافة عامة"
            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        {/* Question Text (*word* keyword marker) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="quiz-question-textarea"
              className="text-xs font-semibold text-slate-200"
            >
              نص السؤال {safeIdx + 1} (*كلمة* للتمييز)
            </label>
            <button
              type="button"
              onClick={() =>
                wrapQuizSelectionOrLastWord(
                  'quiz-question-textarea',
                  activeQ.questionText,
                  (next) => updateActiveQuestion({ questionText: next })
                )
              }
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-semibold text-amber-300 transition-colors"
            >
              <Sparkles className="w-3 h-3" />
              <span>★ تمييز كلمة</span>
            </button>
          </div>
          <textarea
            id="quiz-question-textarea"
            data-testid="quiz-question-textarea"
            dir="auto"
            rows={2}
            value={activeQ.questionText}
            onChange={(e) => updateActiveQuestion({ questionText: e.target.value })}
            className="w-full bg-slate-900 border border-slate-800 rounded-lg p-2.5 text-xs text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        {/* Options 2..4 + Correct Selection */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">
              الاختيارات ({activeQ.options.length} / 4) — اختر الإجابة الصحيحة
            </span>
            {activeQ.options.length < 4 && (
              <button
                type="button"
                data-testid="quiz-add-option-btn"
                onClick={handleAddOption}
                className="flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:text-sky-300"
              >
                <Plus className="w-3 h-3" />
                <span>خيار إضافي</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {activeQ.options.map((optText, oi) => {
              const isCorrect = activeQ.correctIndex === oi;
              const markerLabel = formatQuizMarker(oi, markerType);
              return (
                <div
                  key={oi}
                  className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors ${
                    isCorrect
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-900/80'
                  }`}
                >
                  <button
                    type="button"
                    data-testid={`quiz-correct-radio-${oi}`}
                    onClick={() => updateActiveQuestion({ correctIndex: oi })}
                    title="تعيين كإجابة صحيحة"
                    className={`flex items-center justify-center w-7 h-7 rounded-md text-xs font-bold shrink-0 transition-colors ${
                      isCorrect
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {isCorrect ? <CheckCircle2 className="w-4 h-4" /> : markerLabel}
                  </button>
                  <input
                    type="text"
                    dir="auto"
                    data-testid={`quiz-option-input-${oi}`}
                    value={optText}
                    onChange={(e) => handleUpdateOption(oi, e.target.value)}
                    placeholder={`نص الخيار ${markerLabel}`}
                    className="flex-1 min-w-0 bg-transparent text-xs text-white focus:outline-none"
                  />
                  {activeQ.options.length > 2 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveOption(oi)}
                      title="حذف الخيار"
                      className="p-1 text-slate-500 hover:text-rose-400 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Optional Explanation Line */}
        <div className="space-y-1">
          <label
            htmlFor="quiz-explanation-input"
            className="block text-[11px] font-semibold text-slate-300"
          >
            شرح الإجابة (اختياري — يظهر بعد كشف الإجابة الصحيحة)
          </label>
          <input
            id="quiz-explanation-input"
            data-testid="quiz-explanation-input"
            type="text"
            dir="auto"
            value={activeQ.explanation || ''}
            onChange={(e) => updateActiveQuestion({ explanation: e.target.value })}
            placeholder="معلومة مختصرة تفسّر الإجابة..."
            className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        {/* Optional Question Image with Cropper */}
        <div className="pt-1 border-t border-slate-800/80 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              data-testid="quiz-toggle-image-btn"
              onClick={() => setShowImageCropper((v) => !v)}
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-sky-300 transition-colors"
            >
              <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {activeMedia?.source
                  ? 'صورة السؤال مرفقة (تعديل / قص)'
                  : showImageCropper
                    ? 'إخفاء محرر صورة السؤال'
                    : 'إضافة صورة اختيارية للسؤال'}
              </span>
            </button>
            {activeMedia?.source && (
              <button
                type="button"
                data-testid="quiz-clear-image-btn"
                onClick={() => {
                  onQuizMediaChange(activeQ.id, null, '');
                  setShowImageCropper(false);
                }}
                className="text-[11px] text-rose-400 hover:text-rose-300"
              >
                حذف الصورة
              </button>
            )}
          </div>

          {(showImageCropper || Boolean(activeMedia?.source)) && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-2.5">
              <PhotoCropControl
                photoSource={activeMedia?.source || null}
                photoId={activeMedia?.id || `quiz-empty-${activeQ.id}`}
                crop={activeQ.imageCrop || { zoom: 1, offsetX: 0, offsetY: 0 }}
                label="صورة توضيحية للسؤال (رفع أو سحب أو إفلات)"
                resetLabel="إزالة الصورة"
                isImageMode
                onPhotoChange={(img, newId) => onQuizMediaChange(activeQ.id, img, newId)}
                onCropChange={(nextCrop) => updateActiveQuestion({ imageCrop: nextCrop })}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface QuizTimingControlsProps {
  customization: StyleCustomization;
  activeStyleId: QuizStyleId;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

const MARKER_OPTIONS: { id: QuizMarkerType; labelAr: string }[] = [
  { id: 'arabic-letters', labelAr: 'أ ب ج د' },
  { id: 'latin-letters', labelAr: 'A B C D' },
  { id: 'numbers', labelAr: '1 2 3 4' },
];

export const QuizTimingControls: React.FC<QuizTimingControlsProps> = ({
  customization,
  onChange,
}) => {
  const timing: QuizTimingConfig = customization.quizTiming || DEFAULT_QUIZ_TIMING;
  const markerType: QuizMarkerType = customization.quizMarkerType || 'arabic-letters';
  const showProgress = customization.quizShowProgress !== false;
  const questions = sanitizeQuizQuestions(customization.quizQuestions ?? DEFAULT_QUIZ_QUESTIONS);
  const schedule = computeQuizSchedule(questions, timing);

  const updateTiming = (patch: Partial<QuizTimingConfig>) => {
    onChange({
      quizTiming: {
        ...timing,
        ...patch,
        questionTransition: QUIZ_QUESTION_TRANSITION_SEC,
      },
    });
  };

  return (
    <div className="space-y-4" data-testid="quiz-timing-controls">
      {/* Option Marker Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-slate-300">
          ترقيم الخيارات (Option Markers)
        </span>
        <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
          {MARKER_OPTIONS.map((opt) => {
            const active = markerType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`quiz-marker-${opt.id}`}
                onClick={() => onChange({ quizMarkerType: opt.id })}
                className={`py-1.5 px-2 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.labelAr}
              </button>
            );
          })}
        </div>
      </div>

      {/* Progress Label Toggle */}
      <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 cursor-pointer">
        <div>
          <span className="block text-xs font-semibold text-slate-200">
            عرض مؤشر التقدم (سؤال ١ من {questions.length})
          </span>
          <span className="block text-[10px] text-slate-400">
            يظهر تلقائياً عند وجود أكثر من سؤال أو عند تفعيله
          </span>
        </div>
        <input
          type="checkbox"
          data-testid="quiz-show-progress-checkbox"
          checked={showProgress}
          onChange={(e) => onChange({ quizShowProgress: e.target.checked })}
          className="rounded accent-sky-400 w-4 h-4 shrink-0"
        />
      </label>

      {/* Countdown Duration Slider (3 - 20s, default 8s) */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="quiz-countdown-slider" className="text-slate-300 font-medium">
            العد التنازلي لكل سؤال (3 – 20 ث)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.countdownDuration} ثانية
          </span>
        </div>
        <input
          id="quiz-countdown-slider"
          data-testid="quiz-countdown-slider"
          type="range"
          min={3}
          max={20}
          step={1}
          value={timing.countdownDuration}
          onChange={(e) =>
            updateTiming({ countdownDuration: parseInt(e.target.value, 10) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Option Appearance Interval Slider (0.3 - 0.8s, default 0.5s) */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="quiz-stagger-slider" className="text-slate-300 font-medium">
            فاصل ظهور الخيارات (0.3 – 0.8 ث)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.optionStagger.toFixed(1)} ث
          </span>
        </div>
        <input
          id="quiz-stagger-slider"
          data-testid="quiz-stagger-slider"
          type="range"
          min={0.3}
          max={0.8}
          step={0.1}
          value={timing.optionStagger}
          onChange={(e) =>
            updateTiming({ optionStagger: parseFloat(e.target.value) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Suspense Beat Slider (0.6 - 1.5s, default 0.9s) */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="quiz-suspense-slider" className="text-slate-300 font-medium">
            وقفة التشويق قبل الكشف (0.6 – 1.5 ث)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.suspenseDuration.toFixed(1)} ث
          </span>
        </div>
        <input
          id="quiz-suspense-slider"
          data-testid="quiz-suspense-slider"
          type="range"
          min={0.6}
          max={1.5}
          step={0.1}
          value={timing.suspenseDuration}
          onChange={(e) =>
            updateTiming({ suspenseDuration: parseFloat(e.target.value) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Reveal Hold Slider (2 - 6s, default 3s) */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="quiz-hold-slider" className="text-slate-300 font-medium">
            ثبات عرض الإجابة والشرح (2 – 6 ث)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.revealHold.toFixed(1)} ث
          </span>
        </div>
        <input
          id="quiz-hold-slider"
          data-testid="quiz-hold-slider"
          type="range"
          min={2.0}
          max={6.0}
          step={0.2}
          value={timing.revealHold}
          onChange={(e) => updateTiming({ revealHold: parseFloat(e.target.value) })}
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Summary & Total Duration */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1.5 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-300 font-semibold">المدة الإجمالية للسلسلة</span>
          <span className="font-mono-tabular text-sky-400 font-bold" data-testid="quiz-total-duration">
            {schedule.totalDuration.toFixed(1)} ثانية
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-slate-400 tabular-nums">
          <span>عدد الأسئلة: {schedule.questions.length}</span>
          <span>الانتقال بين الأسئلة: {QUIZ_QUESTION_TRANSITION_SEC} ث (ثابت)</span>
          <span>بداية العد التنازلي (س١): {schedule.questions[0]?.countdownStart.toFixed(1)} ث</span>
          <span>كشف الإجابة (س١): {schedule.questions[0]?.revealTime.toFixed(1)} ث</span>
        </div>
      </div>
    </div>
  );
};
