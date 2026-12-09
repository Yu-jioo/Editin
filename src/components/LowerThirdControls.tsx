import React from 'react';
import {
  ArrowLeftRight,
  Monitor,
  RotateCcw,
  Sparkles,
  Tag,
} from 'lucide-react';
import {
  CropState,
  LowerThirdAnchor,
  LowerThirdAvatarShape,
  LowerThirdStyleId,
  LowerThirdTimingConfig,
  LowerThirdType,
  StyleCustomization,
  VideoLayoutBox,
} from '../types';
import {
  clampLowerThirdBox,
  computeLowerThirdSchedule,
  DEFAULT_LT_BOX_16_9,
  DEFAULT_LT_BOX_9_16,
  DEFAULT_LT_CHAPTER,
  DEFAULT_LT_MAIN_TEXT,
  DEFAULT_LT_SECONDARY_TEXT,
  DEFAULT_LT_TAG_TEXT,
  DEFAULT_LT_TIMING,
  getLowerThirdBoxForAnchor,
} from '../utils/math';
import { PhotoCropControl } from './PhotoCropControl';

interface LowerThirdInputSectionProps {
  customization: StyleCustomization;
  activeStyleId: LowerThirdStyleId;
  avatarSource: HTMLImageElement | HTMLCanvasElement | null;
  avatarId: string;
  avatarCrop: CropState;
  onChange: (patch: Partial<StyleCustomization>) => void;
  onAvatarChange: (img: HTMLImageElement | null, newId: string) => void;
  onAvatarCropChange: (crop: CropState) => void;
}

const LT_TYPES: { id: LowerThirdType; labelAr: string; descAr: string }[] = [
  { id: 'name_role', labelAr: 'اسم وصفة', descAr: 'تعريف ضيف أو متحدث' },
  { id: 'chapter', labelAr: 'عنوان فصل', descAr: 'رقم فصل بارز + عنوان' },
  { id: 'opening', labelAr: 'عنوان افتتاحي', descAr: 'عنوان رئيسي وعنوان فرعي' },
  { id: 'info', labelAr: 'شريط معلومة', descAr: 'شارة + سطر معلومة/شريط' },
];

function wrapInputSelectionOrLastWord(
  elementId: string,
  currentValue: string,
  onUpdate: (next: string) => void
) {
  const el = document.getElementById(elementId) as HTMLInputElement | HTMLTextAreaElement | null;
  if (el && el.selectionStart !== null && el.selectionEnd !== null && el.selectionStart !== el.selectionEnd) {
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

export const LowerThirdInputSection: React.FC<LowerThirdInputSectionProps> = ({
  customization,
  activeStyleId,
  avatarSource,
  avatarId,
  avatarCrop,
  onChange,
  onAvatarChange,
  onAvatarCropChange,
}) => {
  const ltType: LowerThirdType = customization.ltType || 'name_role';
  const mainText = customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT;
  const secondaryText = customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT;
  const tagText = customization.ltTagText ?? DEFAULT_LT_TAG_TEXT;
  const chapterNumber = customization.ltChapterNumber ?? DEFAULT_LT_CHAPTER;
  const avatarEnabled = customization.ltAvatarEnabled !== false;
  const avatarShape: LowerThirdAvatarShape = customization.ltAvatarShape || 'circle';

  const handleSelectType = (nextType: LowerThirdType) => {
    const nextAnchor: LowerThirdAnchor =
      nextType === 'opening' ? 'middle-center' : customization.ltAnchor === 'custom' ? 'bottom-right' : (customization.ltAnchor || 'bottom-right');
    const nextBox = getLowerThirdBoxForAnchor(nextAnchor, customization.format, nextType);
    const patch: Partial<StyleCustomization> = {
      ltType: nextType,
      ltAnchor: nextAnchor,
      ltBox: nextBox,
    };

    // Provide helpful contextual defaults when text hasn't been customized yet or tag matches previous mode default
    if (nextType === 'chapter' && (!customization.ltTagText || customization.ltTagText === 'ضيف' || customization.ltTagText === 'معلومة')) {
      patch.ltTagText = 'الفصل';
    } else if (nextType === 'info' && (!customization.ltTagText || customization.ltTagText === 'ضيف' || customization.ltTagText === 'الفصل')) {
      patch.ltTagText = activeStyleId === 'lt_news' ? 'عاجل' : 'معلومة';
    } else if (nextType === 'name_role' && (!customization.ltTagText || customization.ltTagText === 'الفصل' || customization.ltTagText === 'معلومة' || customization.ltTagText === 'عاجل')) {
      patch.ltTagText = 'ضيف';
    }
    onChange(patch);
  };

  const mainLabel =
    ltType === 'chapter'
      ? 'عنوان الفصل (*كلمة* للتمييز)'
      : ltType === 'opening'
        ? 'العنوان الافتتاحي الكبير (*كلمة* للتمييز)'
        : ltType === 'info'
          ? 'عنوان المعلومة الرئيسي (*كلمة* للتمييز)'
          : 'الاسم أو العنوان الرئيسي (*كلمة* للتمييز)';

  const secLabel =
    ltType === 'chapter'
      ? 'وصف قصير للفصل (اختياري — يدعم *كلمة*)'
      : ltType === 'opening'
        ? 'العنوان الفرعي (اختياري — يدعم *كلمة*)'
        : ltType === 'info'
          ? activeStyleId === 'lt_news'
            ? 'نص الشريط المتحرك (يتحرك بسلاسة من اليمين لليسار)'
            : 'نص المعلومة التفصيلي (يدعم *كلمة*)'
          : 'الصفة أو المسمى الوظيفي (يدعم *كلمة*)';

  return (
    <div className="space-y-4" data-testid="lowerthird-input-section">
      {/* Type Selector */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-slate-300">نوع الشريط (Type)</span>
        <div className="grid grid-cols-2 gap-1.5">
          {LT_TYPES.map((t) => {
            const active = ltType === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`lt-type-btn-${t.id}`}
                onClick={() => handleSelectType(t.id)}
                className={`px-2.5 py-2 rounded-xl border text-right transition-colors ${
                  active
                    ? 'bg-sky-500/20 border-sky-400/70 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <span className={`block text-xs font-bold ${active ? 'text-sky-300' : ''}`}>
                  {t.labelAr}
                </span>
                <span className="block text-[10px] text-slate-400 mt-0.5">{t.descAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Text */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="lt-main-text-input" className="text-xs font-semibold text-slate-300">
            {mainLabel}
          </label>
          <button
            type="button"
            onClick={() =>
              wrapInputSelectionOrLastWord('lt-main-text-input', mainText, (next) =>
                onChange({ ltMainText: next })
              )
            }
            className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            <span>تمييز المحدد</span>
          </button>
        </div>
        <input
          id="lt-main-text-input"
          data-testid="lt-main-text-input"
          type="text"
          dir="auto"
          value={mainText}
          onChange={(e) => onChange({ ltMainText: e.target.value })}
          placeholder="مثال: طارق *المنصور*"
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
        />
      </div>

      {/* Secondary Text */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="lt-sec-text-input" className="text-xs font-semibold text-slate-300">
            {secLabel}
          </label>
          <button
            type="button"
            onClick={() =>
              wrapInputSelectionOrLastWord('lt-sec-text-input', secondaryText, (next) =>
                onChange({ ltSecondaryText: next })
              )
            }
            className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            <span>تمييز المحدد</span>
          </button>
        </div>
        <textarea
          id="lt-sec-text-input"
          data-testid="lt-sec-text-input"
          rows={ltType === 'info' ? 2 : 2}
          dir="auto"
          value={secondaryText}
          onChange={(e) => onChange({ ltSecondaryText: e.target.value })}
          placeholder="أدخل النص الثانوي أو اتركه فارغاً..."
          className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white resize-y focus:outline-none focus:border-sky-400"
        />
      </div>

      {/* Tag Chip & Chapter Number */}
      <div className={`grid ${ltType === 'chapter' ? 'grid-cols-2' : 'grid-cols-1'} gap-2.5`}>
        <div className="space-y-1">
          <label htmlFor="lt-tag-input" className="flex items-center gap-1 text-xs font-semibold text-slate-300">
            <Tag className="w-3 h-3 text-sky-400" />
            <span>نص الشارة (اختياري)</span>
          </label>
          <input
            id="lt-tag-input"
            data-testid="lt-tag-input"
            type="text"
            dir="auto"
            value={tagText}
            onChange={(e) => onChange({ ltTagText: e.target.value })}
            placeholder="مثال: ضيف، الفصل، معلومة"
            className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-sky-400"
          />
        </div>

        {ltType === 'chapter' && (
          <div className="space-y-1">
            <label htmlFor="lt-chapter-num-input" className="block text-xs font-semibold text-slate-300">
              رقم الفصل (Chapter)
            </label>
            <input
              id="lt-chapter-num-input"
              data-testid="lt-chapter-num-input"
              type="text"
              dir="auto"
              value={chapterNumber}
              onChange={(e) => onChange({ ltChapterNumber: e.target.value })}
              placeholder="٠١"
              className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white font-bold text-center focus:outline-none focus:border-sky-400"
            />
          </div>
        )}
      </div>

      {/* Optional Avatar / Logo with PhotoCropControl */}
      {ltType !== 'opening' && ltType !== 'chapter' && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                data-testid="lt-avatar-enabled-checkbox"
                checked={avatarEnabled}
                onChange={(e) => onChange({ ltAvatarEnabled: e.target.checked })}
                className="rounded accent-sky-400"
              />
              <span>صورة شخصية / شعار داخل الشريط</span>
            </label>

            {avatarEnabled && (
              <div className="flex items-center gap-1 p-0.5 bg-slate-900 border border-slate-800 rounded-lg">
                {(
                  [
                    { id: 'circle', label: 'دائري' },
                    { id: 'rounded', label: 'مربع مستدير' },
                  ] as { id: LowerThirdAvatarShape; label: string }[]
                ).map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    data-testid={`lt-avatar-shape-${sh.id}`}
                    onClick={() => onChange({ ltAvatarShape: sh.id })}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold transition-colors ${
                      avatarShape === sh.id
                        ? 'bg-sky-500/20 text-sky-300 font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sh.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {avatarEnabled && (
            <PhotoCropControl
              photoSource={avatarSource}
              photoId={avatarId}
              crop={avatarCrop}
              onPhotoChange={onAvatarChange}
              onCropChange={onAvatarCropChange}
            />
          )}
        </div>
      )}
    </div>
  );
};

interface LowerThirdLayoutControlsProps {
  customization: StyleCustomization;
  showYoutubeSafeZones: boolean;
  onToggleYoutubeSafeZones: (show: boolean) => void;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

const ANCHOR_GRID: { id: LowerThirdAnchor; label: string }[] = [
  { id: 'top-right', label: 'أعلى يمين' },
  { id: 'top-center', label: 'أعلى وسط' },
  { id: 'top-left', label: 'أعلى يسار' },
  { id: 'middle-right', label: 'منتصف يمين' },
  { id: 'middle-center', label: 'وسط الشاشة' },
  { id: 'middle-left', label: 'منتصف يسار' },
  { id: 'bottom-right', label: 'أسفل يمين' },
  { id: 'bottom-center', label: 'أسفل وسط' },
  { id: 'bottom-left', label: 'أسفل يسار' },
];

export const LowerThirdLayoutControls: React.FC<LowerThirdLayoutControlsProps> = ({
  customization,
  showYoutubeSafeZones,
  onToggleYoutubeSafeZones,
  onChange,
}) => {
  const ltAnchor: LowerThirdAnchor = customization.ltAnchor || 'bottom-right';
  const ltType: LowerThirdType = customization.ltType || 'name_role';
  const allowOut = Boolean(customization.ltAllowOutOfMargin);
  const aspectLock = Boolean(customization.ltAspectLock);
  const mirror = Boolean(customization.ltMirror);
  const defaultBox = customization.format === '9:16' ? DEFAULT_LT_BOX_9_16 : DEFAULT_LT_BOX_16_9;
  const activeBox: VideoLayoutBox = clampLowerThirdBox(customization.ltBox || defaultBox, allowOut);

  const handleSelectAnchor = (anchor: LowerThirdAnchor) => {
    const nextBox = getLowerThirdBoxForAnchor(anchor, customization.format, ltType);
    onChange({
      ltAnchor: anchor,
      ltBox: nextBox,
    });
  };

  const handleResetBox = () => {
    const resetAnchor: LowerThirdAnchor = ltType === 'opening' ? 'middle-center' : 'bottom-right';
    onChange({
      ltAnchor: resetAnchor,
      ltBox: getLowerThirdBoxForAnchor(resetAnchor, customization.format, ltType),
      ltAllowOutOfMargin: false,
    });
  };

  const updateBoxField = (field: keyof VideoLayoutBox, val: number) => {
    if (!Number.isFinite(val)) return;
    const next = clampLowerThirdBox(
      {
        ...activeBox,
        [field]: val,
      },
      allowOut
    );
    onChange({
      ltAnchor: 'custom',
      ltBox: next,
    });
  };

  return (
    <div className="space-y-4" data-testid="lowerthird-layout-controls">
      {/* 9-Point Anchor Grid */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-300">
            شبكة التموضع السريعة (9 نقاط)
          </span>
          {ltAnchor === 'custom' && (
            <span className="text-[10px] text-sky-400 font-semibold">تموضع حر</span>
          )}
        </div>
        <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-950 border border-slate-800 rounded-xl">
          {ANCHOR_GRID.map((pt) => {
            const selected = ltAnchor === pt.id;
            return (
              <button
                key={pt.id}
                type="button"
                data-testid={`lt-anchor-${pt.id}`}
                onClick={() => handleSelectAnchor(pt.id)}
                className={`py-2 px-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  selected
                    ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40 font-bold'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                {pt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Direction Mirror Toggle & YouTube/Shorts Safe Zone Preview Overlay Toggle */}
      <div className="grid grid-cols-1 gap-2">
        <button
          type="button"
          data-testid="lt-mirror-toggle"
          onClick={() => onChange({ ltMirror: !mirror })}
          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors ${
            mirror
              ? 'bg-sky-500/15 border-sky-500/45 text-sky-300 font-bold'
              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          <span className="flex items-center gap-2">
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-400" />
            <span>اتجاه الشريط (عكس التموضع)</span>
          </span>
          <span className="text-[11px]">{mirror ? 'من اليسار (معكوس)' : 'من اليمين (RTL افتراضي)'}</span>
        </button>

        <label
          className={`flex items-center justify-between px-3 py-2 rounded-xl border cursor-pointer transition-colors ${
            showYoutubeSafeZones
              ? 'bg-amber-500/10 border-amber-500/40 text-amber-200'
              : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center gap-2">
            <Monitor className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <div>
              <span className="block text-xs font-bold">حدود آمنة ليوتيوب / شورتس</span>
              <span className="block text-[10px] text-slate-400">
                دليل للمعاينة فقط — لا يظهر إطلاقاً في الفيديو أو الصورة المصدّرة
              </span>
            </div>
          </div>
          <input
            type="checkbox"
            data-testid="lt-youtube-safezones-checkbox"
            checked={showYoutubeSafeZones}
            onChange={(e) => onToggleYoutubeSafeZones(e.target.checked)}
            className="rounded accent-amber-400 w-4 h-4 shrink-0"
          />
        </label>
      </div>

      {/* Free Layout Box Numeric Coordinates (X / Y / W / H %) */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200">إحداثيات الصندوق الحر (%)</span>
          <button
            type="button"
            data-testid="lt-reset-box-btn"
            onClick={handleResetBox}
            className="flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
          >
            <RotateCcw className="w-3 h-3" />
            <span>إعادة ضبط</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {(
            [
              { key: 'x', label: 'X %' },
              { key: 'y', label: 'Y %' },
              { key: 'w', label: 'العرض %' },
              { key: 'h', label: 'الارتفاع %' },
            ] as { key: keyof VideoLayoutBox; label: string }[]
          ).map((f) => (
            <div key={f.key} className="space-y-1">
              <label htmlFor={`lt-box-${f.key}`} className="block text-[10px] text-slate-400">
                {f.label}
              </label>
              <input
                id={`lt-box-${f.key}`}
                data-testid={`lt-box-${f.key}-input`}
                type="number"
                step={0.5}
                value={activeBox[f.key]}
                onChange={(e) => updateBoxField(f.key, parseFloat(e.target.value))}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs text-white font-mono-tabular focus:outline-none focus:border-sky-400"
              />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowOut}
              onChange={(e) =>
                onChange({
                  ltAllowOutOfMargin: e.target.checked,
                  ltBox: clampLowerThirdBox(activeBox, e.target.checked),
                })
              }
              className="rounded accent-sky-400"
            />
            <span>تجاوز هامش 6%</span>
          </label>
          <label className="flex items-center gap-1.5 text-[11px] text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={aspectLock}
              onChange={(e) => onChange({ ltAspectLock: e.target.checked })}
              className="rounded accent-sky-400"
            />
            <span>قفل نسبة الزوايا</span>
          </label>
        </div>
      </div>
    </div>
  );
};

interface LowerThirdTimingControlsProps {
  customization: StyleCustomization;
  activeStyleId: LowerThirdStyleId;
  onChangeTiming: (next: LowerThirdTimingConfig) => void;
}

export const LowerThirdTimingControls: React.FC<LowerThirdTimingControlsProps> = ({
  customization,
  activeStyleId,
  onChangeTiming,
}) => {
  const timing = customization.ltTiming || DEFAULT_LT_TIMING;
  const mainText = customization.ltMainText ?? DEFAULT_LT_MAIN_TEXT;
  const secondaryText = customization.ltSecondaryText ?? DEFAULT_LT_SECONDARY_TEXT;
  const tagText = customization.ltTagText ?? DEFAULT_LT_TAG_TEXT;

  const sched = computeLowerThirdSchedule(mainText, secondaryText, tagText, timing, activeStyleId);

  const patch = (p: Partial<LowerThirdTimingConfig>) => {
    onChangeTiming({
      ...timing,
      ...p,
    });
  };

  return (
    <div className="space-y-3.5" data-testid="lowerthird-timing-controls">
      {/* Enter Duration */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="lt-enter-slider" className="text-slate-300 font-medium">
            مدة الدخول (Enter)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {sched.enterDuration.toFixed(1)} ثانية
          </span>
        </div>
        <input
          id="lt-enter-slider"
          type="range"
          min={0.4}
          max={1.5}
          step={0.1}
          value={timing.enterDuration}
          onChange={(e) => patch({ enterDuration: parseFloat(e.target.value) })}
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Hold Duration + Auto Hold */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs">
          <label htmlFor="lt-hold-slider" className="text-slate-300 font-medium">
            مدة الثبات (Hold)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {sched.holdDuration.toFixed(1)} ثانية
          </span>
        </div>
        <input
          id="lt-hold-slider"
          type="range"
          min={1.0}
          max={12.0}
          step={0.5}
          disabled={Boolean(timing.autoHold) || Boolean(timing.customDurationEnabled)}
          value={sched.holdDuration}
          onChange={(e) => patch({ holdDuration: parseFloat(e.target.value) })}
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
        />
        <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-0.5">
          <input
            type="checkbox"
            data-testid="lt-auto-hold-checkbox"
            checked={Boolean(timing.autoHold)}
            disabled={Boolean(timing.customDurationEnabled)}
            onChange={(e) => patch({ autoHold: e.target.checked })}
            className="rounded accent-sky-500"
          />
          <span>ثبات تلقائي حسب طول النص (~0.3ث/كلمة، حد أدنى 2.5ث)</span>
        </label>
      </div>

      {/* Exit Duration */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="lt-exit-slider" className="text-slate-300 font-medium">
            مدة الخروج (Exit)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {sched.exitDuration.toFixed(1)} ثانية
          </span>
        </div>
        <input
          id="lt-exit-slider"
          type="range"
          min={0.3}
          max={1.5}
          step={0.1}
          value={timing.exitDuration}
          onChange={(e) => patch({ exitDuration: parseFloat(e.target.value) })}
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Custom Total Duration Override */}
      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 space-y-2">
        <label className="flex items-center justify-between gap-2 text-xs text-slate-200 cursor-pointer">
          <span className="font-semibold">مدة مخصصة للمشهد بالكامل</span>
          <input
            type="checkbox"
            data-testid="lt-custom-duration-checkbox"
            checked={Boolean(timing.customDurationEnabled)}
            onChange={(e) =>
              patch({
                customDurationEnabled: e.target.checked,
                customDuration: timing.customDuration ?? sched.totalDuration,
              })
            }
            className="rounded accent-sky-400"
          />
        </label>

        {timing.customDurationEnabled && (
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={2.5}
              max={20.0}
              step={0.5}
              value={timing.customDuration ?? sched.totalDuration}
              onChange={(e) => patch({ customDuration: parseFloat(e.target.value) })}
              className="flex-1 accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
            />
            <span className="font-mono-tabular text-xs font-bold text-sky-300 w-16 text-left">
              {(timing.customDuration ?? sched.totalDuration).toFixed(1)}ث
            </span>
          </div>
        )}
      </div>

      {/* Total Duration Readout */}
      <div
        data-testid="lt-computed-duration"
        className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/90 flex items-center justify-between text-xs"
      >
        <span className="text-slate-400">
          دخول {sched.enterDuration.toFixed(1)}ث · ثبات {sched.holdDuration.toFixed(1)}ث · خروج {sched.exitDuration.toFixed(1)}ث:
        </span>
        <span className="font-mono-tabular font-bold text-sky-400">
          {sched.totalDuration.toFixed(2)} ثانية
        </span>
      </div>
    </div>
  );
};
