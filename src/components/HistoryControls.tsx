import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Camera,
  ClipboardPaste,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  HistoryCameraMode,
  HistoryDirectionMode,
  HistoryEraItem,
  HistoryEventImportance,
  HistoryEventItem,
  HistoryImageShape,
  HistorySpacingMode,
  HistoryStyleId,
  HistoryTimingConfig,
  StatsDigitMode,
  StyleCustomization,
} from '../types';
import {
  allHistoryEventsHaveSortKeys,
  clamp,
  computeHistorySchedule,
  DEFAULT_HISTORY_TIMING,
  MAX_HISTORY_ERAS,
  MAX_HISTORY_EVENTS,
  MIN_HISTORY_EVENTS,
  parseHistoryDateSortKey,
  parseQuickPasteHistoryEvents,
  sanitizeHistoryEras,
  sanitizeHistoryEvents,
} from '../utils/math';
import { PhotoCropControl } from './PhotoCropControl';

interface HistoryInputSectionProps {
  customization: StyleCustomization;
  historyMedia: Record<string, { source: HTMLImageElement | HTMLCanvasElement; id: string }>;
  onChange: (patch: Partial<StyleCustomization>) => void;
  onHistoryMediaChange: (eventId: string, img: HTMLImageElement | null, newId: string) => void;
}

function wrapHistorySelectionOrLastWord(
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

const ERA_PRESET_COLORS = ['#D97706', '#2563EB', '#7C3AED', '#DC2626'];

export const HistoryInputSection: React.FC<HistoryInputSectionProps> = ({
  customization,
  historyMedia,
  onChange,
  onHistoryMediaChange,
}) => {
  const events = sanitizeHistoryEvents(customization.historyEvents);
  const eras = sanitizeHistoryEras(customization.historyEras);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [showPasteBox, setShowPasteBox] = useState<boolean>(false);
  const [pasteInput, setPasteInput] = useState<string>('');
  const [showImageCropper, setShowImageCropper] = useState<boolean>(false);
  const [showErasSection, setShowErasSection] = useState<boolean>(eras.length > 0);

  const safeIdx = clamp(activeIdx, 0, Math.max(0, events.length - 1));
  const activeEv = events[safeIdx] || events[0];
  const activeMedia = historyMedia[activeEv.id];

  const commitEvents = (nextList: HistoryEventItem[], nextFocusIdx?: number) => {
    onChange({ historyEvents: nextList });
    if (typeof nextFocusIdx === 'number') {
      setActiveIdx(clamp(nextFocusIdx, 0, Math.max(0, nextList.length - 1)));
    }
  };

  const updateActiveEvent = (patch: Partial<HistoryEventItem>) => {
    const nextList = events.map((ev, idx) => (idx === safeIdx ? { ...ev, ...patch } : ev));
    commitEvents(nextList);
  };

  const handleAddEvent = () => {
    if (events.length >= MAX_HISTORY_EVENTS) return;
    const prevKey = activeEv.sortKey;
    const nextYear = typeof prevKey === 'number' ? prevKey + 25 : 1900 + events.length * 10;
    const newEv: HistoryEventItem = {
      id: `hist_ev_${Date.now()}_${events.length + 1}`,
      dateText: `${nextYear} م`,
      sortKey: nextYear,
      title: `حدث *تاريخي* ${events.length + 1}`,
      description: '',
      importance: 'normal',
      imageShape: 'circle',
      imageCrop: { zoom: 1, offsetX: 0, offsetY: 0 },
    };
    const nextList = [...events, newEv];
    commitEvents(nextList, nextList.length - 1);
  };

  const handleDeleteEvent = (idx: number) => {
    if (events.length <= MIN_HISTORY_EVENTS) return;
    const nextList = events.filter((_, i) => i !== idx);
    commitEvents(nextList, Math.min(safeIdx, nextList.length - 1));
  };

  const handleMoveEvent = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= events.length) return;
    const copy = [...events];
    const tmp = copy[idx];
    copy[idx] = copy[target];
    copy[target] = tmp;
    commitEvents(copy, target);
  };

  const handleApplyPaste = () => {
    const parsed = parseQuickPasteHistoryEvents(pasteInput, events);
    if (parsed.length === 0) return;
    commitEvents(parsed, 0);
    setShowPasteBox(false);
    setPasteInput('');
  };

  const handleAddEra = () => {
    if (eras.length >= MAX_HISTORY_ERAS) return;
    const keys = events
      .map((e) => e.sortKey)
      .filter((k): k is number => typeof k === 'number' && Number.isFinite(k));
    const minK = keys.length ? Math.min(...keys) : 600;
    const maxK = keys.length ? Math.max(...keys) : 1000;
    const span = Math.max(50, Math.round((maxK - minK) / Math.max(1, MAX_HISTORY_ERAS)));
    const start = eras.length === 0 ? minK : eras[eras.length - 1].end + 10;
    const end = start + span;
    const nextEras: HistoryEraItem[] = [
      ...eras,
      {
        id: `hist_era_${Date.now()}_${eras.length + 1}`,
        name: `حقبة ${eras.length + 1}`,
        start,
        end,
        color: ERA_PRESET_COLORS[eras.length % ERA_PRESET_COLORS.length],
      },
    ];
    onChange({ historyEras: nextEras });
    setShowErasSection(true);
  };

  const handleUpdateEra = (eraIdx: number, patch: Partial<HistoryEraItem>) => {
    const nextEras = eras.map((er, i) => (i === eraIdx ? { ...er, ...patch } : er));
    onChange({ historyEras: nextEras });
  };

  const handleDeleteEra = (eraIdx: number) => {
    const nextEras = eras.filter((_, i) => i !== eraIdx);
    onChange({ historyEras: nextEras });
  };

  return (
    <div className="space-y-4">
      {/* Optional Timeline Title */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-semibold text-slate-300">
            عنوان الخط الزمني (اختياري)
          </label>
          <button
            type="button"
            onClick={() =>
              wrapHistorySelectionOrLastWord(
                'history-title-input',
                customization.historyTitle ?? '',
                (next) => onChange({ historyTitle: next })
              )
            }
            className="text-[11px] text-amber-300 hover:text-amber-200 flex items-center gap-1"
            title="تمييز كلمة بوضع *حولها*"
          >
            <Sparkles className="w-3 h-3" /> تمييز كلمة *...*
          </button>
        </div>
        <input
          id="history-title-input"
          type="text"
          dir="rtl"
          value={customization.historyTitle ?? ''}
          onChange={(e) => onChange({ historyTitle: e.target.value })}
          placeholder="مثال: *معالم* الحضارة والعلم (اتركه فارغاً للإخفاء)"
          className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Section Header: Events + Quick Paste */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/70">
        <span className="text-xs font-bold text-slate-200">
          الأحداث ({events.length} / {MAX_HISTORY_EVENTS})
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className={`px-2 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 border transition-colors ${
              showPasteBox
                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <ClipboardPaste className="w-3 h-3" /> لصق سريع
          </button>
          <button
            type="button"
            disabled={events.length >= MAX_HISTORY_EVENTS}
            onClick={handleAddEvent}
            className="px-2 py-1 rounded-md text-[11px] font-semibold bg-sky-500/20 border border-sky-500/40 text-sky-300 hover:bg-sky-500/30 disabled:opacity-40 flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> إضافة حدث
          </button>
        </div>
      </div>

      {/* Quick Paste Box */}
      {showPasteBox && (
        <div className="p-2.5 rounded-xl bg-slate-950/90 border border-sky-500/30 space-y-2">
          <p className="text-[11px] text-slate-400 leading-relaxed">
            اكتب كل حدث في سطر بصيغة:{' '}
            <code className="text-sky-300">التاريخ | العنوان | الوصف (اختياري)</code>
          </p>
          <textarea
            rows={4}
            dir="rtl"
            value={pasteInput}
            onChange={(e) => setPasteInput(e.target.value)}
            placeholder={'٥٧٠ ق.م | حدث قديم | وصف موجز\n٦٢٢ م | الهجرة النبوية | بداية التأريخ الهجري\n١٤٤٥ هـ | معلم معاصر'}
            className="w-full p-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPasteBox(false)}
              className="px-2.5 py-1 rounded-md text-[11px] text-slate-400 hover:text-slate-200"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleApplyPaste}
              className="px-3 py-1 rounded-md text-[11px] font-semibold bg-sky-500 text-white hover:bg-sky-400"
            >
              تطبيق القائمة
            </button>
          </div>
        </div>
      )}

      {/* Event Selector Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {events.map((ev, idx) => {
          const isActive = idx === safeIdx;
          return (
            <button
              key={ev.id}
              type="button"
              onClick={() => setActiveIdx(idx)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  ev.importance === 'major' ? 'bg-amber-400' : 'bg-slate-500'
                }`}
              />
              <span className="max-w-[85px] truncate">{ev.dateText}</span>
            </button>
          );
        })}
      </div>

      {/* Active Event Editor Card */}
      <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/80">
          <span className="text-[11px] font-bold text-sky-300">
            الحدث {safeIdx + 1} من {events.length}
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safeIdx === 0}
              onClick={() => handleMoveEvent(safeIdx, -1)}
              className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35"
              title="تحريك للأعلى / اليمين"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={safeIdx >= events.length - 1}
              onClick={() => handleMoveEvent(safeIdx, 1)}
              className="p-1 rounded bg-slate-900 border border-slate-800 text-slate-300 hover:text-white disabled:opacity-35"
              title="تحريك للأسفل / اليسار"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={events.length <= MIN_HISTORY_EVENTS}
              onClick={() => handleDeleteEvent(safeIdx)}
              className="p-1 rounded bg-slate-900 border border-slate-800 text-rose-400 hover:bg-rose-500/20 disabled:opacity-35"
              title="حذف الحدث (الحد الأدنى ٣)"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Date Text + Optional Numeric Sort Key */}
        <div className="grid grid-cols-12 gap-2">
          <div className="col-span-7">
            <label className="block text-[11px] text-slate-400 mb-1">
              التاريخ (نص حر)
            </label>
            <input
              type="text"
              dir="rtl"
              value={activeEv.dateText}
              onChange={(e) => {
                const nextDate = e.target.value;
                updateActiveEvent({
                  dateText: nextDate,
                  sortKey: parseHistoryDateSortKey(nextDate),
                });
              }}
              placeholder="مثال: ٦٣٢ م أو ٥٧٠ ق.م أو ١٤٤٥ هـ"
              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>
          <div className="col-span-5">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-slate-400">الترتيب الرقمي</label>
              <button
                type="button"
                onClick={() =>
                  updateActiveEvent({
                    sortKey: parseHistoryDateSortKey(activeEv.dateText),
                  })
                }
                className="text-[10px] text-sky-400 hover:text-sky-300 flex items-center gap-0.5"
                title="استخراج تلقائي من التاريخ"
              >
                <RefreshCw className="w-2.5 h-2.5" /> تلقائي
              </button>
            </div>
            <input
              type="number"
              dir="ltr"
              value={
                typeof activeEv.sortKey === 'number' && Number.isFinite(activeEv.sortKey)
                  ? activeEv.sortKey
                  : ''
              }
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (!raw) {
                  updateActiveEvent({ sortKey: null });
                } else {
                  const num = Number(raw);
                  updateActiveEvent({
                    sortKey: Number.isFinite(num) ? num : null,
                  });
                }
              }}
              placeholder="تلقائي"
              className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Title */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] text-slate-400">عنوان الحدث</label>
            <button
              type="button"
              onClick={() =>
                wrapHistorySelectionOrLastWord(
                  `hist-ev-title-${activeEv.id}`,
                  activeEv.title,
                  (next) => updateActiveEvent({ title: next })
                )
              }
              className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1"
            >
              <Sparkles className="w-2.5 h-2.5" /> تمييز كلمة
            </button>
          </div>
          <input
            id={`hist-ev-title-${activeEv.id}`}
            type="text"
            dir="rtl"
            value={activeEv.title}
            onChange={(e) => updateActiveEvent({ title: e.target.value })}
            placeholder="عنوان الحدث التاريخي (حتى ~٨ كلمات)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
          />
        </div>

        {/* Description (Optional) */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] text-slate-400">وصف مختصر (اختياري)</label>
            <button
              type="button"
              onClick={() =>
                wrapHistorySelectionOrLastWord(
                  `hist-ev-desc-${activeEv.id}`,
                  activeEv.description ?? '',
                  (next) => updateActiveEvent({ description: next })
                )
              }
              className="text-[10px] text-amber-300 hover:text-amber-200 flex items-center gap-1"
            >
              <Sparkles className="w-2.5 h-2.5" /> تمييز كلمة
            </button>
          </div>
          <textarea
            id={`hist-ev-desc-${activeEv.id}`}
            rows={2}
            dir="rtl"
            value={activeEv.description ?? ''}
            onChange={(e) => updateActiveEvent({ description: e.target.value })}
            placeholder="تفاصيل إضافية موجزة (حتى ~٢٠ كلمة)"
            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:border-sky-500"
          />
        </div>

        {/* Importance + Image Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] text-slate-400">الأهمية:</span>
            {(['normal', 'major'] as HistoryEventImportance[]).map((imp) => {
              const active = activeEv.importance === imp;
              return (
                <button
                  key={imp}
                  type="button"
                  onClick={() => updateActiveEvent({ importance: imp })}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                    active
                      ? imp === 'major'
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {imp === 'major' ? 'رئيسي (أكبر)' : 'عادي'}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setShowImageCropper((v) => !v)}
            className={`px-2.5 py-1 rounded-md text-[11px] font-medium border flex items-center gap-1 ${
              activeMedia
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
            }`}
          >
            <ImageIcon className="w-3 h-3" />
            {activeMedia ? 'صورة مرفقة' : 'إرفاق صورة'}
          </button>
        </div>

        {/* Optional Image + Cropper */}
        {(showImageCropper || activeMedia) && (
          <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-300">شكل إطار الصورة:</span>
              <div className="flex items-center gap-1">
                {(['circle', 'rounded'] as HistoryImageShape[]).map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => updateActiveEvent({ imageShape: sh })}
                    className={`px-2 py-0.5 rounded text-[11px] border ${
                      (activeEv.imageShape || 'circle') === sh
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-slate-950 border-slate-800 text-slate-400'
                    }`}
                  >
                    {sh === 'circle' ? 'دائري' : 'مربع مدور'}
                  </button>
                ))}
              </div>
            </div>
            <PhotoCropControl
              photoSource={activeMedia?.source || null}
              photoId={activeMedia?.id || `hist-empty-${activeEv.id}`}
              crop={activeEv.imageCrop || { zoom: 1, offsetX: 0, offsetY: 0 }}
              label="صورة توضيحية للحدث (رفع أو سحب أو لصق)"
              resetLabel="إزالة الصورة"
              isImageMode
              onPhotoChange={(img, newId) => onHistoryMediaChange(activeEv.id, img, newId)}
              onCropChange={(crop) => updateActiveEvent({ imageCrop: crop })}
            />
          </div>
        )}
      </div>

      {/* Optional Eras ("العصور") up to 4 */}
      <div className="pt-2 border-t border-slate-800/70 space-y-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowErasSection((v) => !v)}
            className="text-xs font-bold text-slate-200 flex items-center gap-1.5"
          >
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            العصور والحقب ({eras.length} / {MAX_HISTORY_ERAS})
          </button>
          <button
            type="button"
            disabled={eras.length >= MAX_HISTORY_ERAS}
            onClick={handleAddEra}
            className="px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 disabled:opacity-40 flex items-center gap-1"
          >
            <Plus className="w-3 h-3" /> إضافة حقبة
          </button>
        </div>

        {showErasSection && eras.length > 0 && (
          <div className="space-y-2">
            {eras.map((era, idx) => (
              <div
                key={era.id}
                className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={era.color}
                    onChange={(e) => handleUpdateEra(idx, { color: e.target.value })}
                    className="w-7 h-7 rounded cursor-pointer bg-transparent border-0"
                    title="لون نطاق الحقبة"
                  />
                  <input
                    type="text"
                    dir="rtl"
                    value={era.name}
                    onChange={(e) => handleUpdateEra(idx, { name: e.target.value })}
                    placeholder="اسم الحقبة"
                    className="flex-1 px-2 py-1 rounded bg-slate-900 border border-slate-800 text-xs text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={() => handleDeleteEra(idx)}
                    className="p-1 rounded text-rose-400 hover:bg-rose-500/20"
                    title="حذف الحقبة"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">من سنة</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={era.start}
                      onChange={(e) =>
                        handleUpdateEra(idx, { start: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-xs text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-0.5">إلى سنة</label>
                    <input
                      type="number"
                      dir="ltr"
                      value={era.end}
                      onChange={(e) =>
                        handleUpdateEra(idx, { end: Number(e.target.value) || 0 })
                      }
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-xs text-slate-100"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

interface HistoryStyleControlsProps {
  customization: StyleCustomization;
  styleId: HistoryStyleId;
  hideDirectionSelector?: boolean;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

export const HistoryStyleControls: React.FC<HistoryStyleControlsProps> = ({
  customization,
  hideDirectionSelector,
  onChange,
}) => {
  const events = sanitizeHistoryEvents(customization.historyEvents);
  const canProportional = allHistoryEventsHaveSortKeys(events);
  const spacing: HistorySpacingMode =
    customization.historySpacing === 'proportional' && canProportional
      ? 'proportional'
      : 'equal';
  const isPortrait = customization.format === '9:16';
  const direction: HistoryDirectionMode = isPortrait
    ? 'vertical'
    : customization.historyDirection || 'horizontal-rtl';
  const digits: StatsDigitMode = customization.historyDigits || 'arabic-indic';

  return (
    <div className="space-y-3 pt-2 border-t border-slate-800/80">
      {/* Spacing Mode */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          تباعد الأحداث
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ historySpacing: 'equal' })}
            className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
              spacing === 'equal'
                ? 'bg-sky-500/20 border-sky-400 text-white'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            متساوي (افتراضي)
          </button>
          <button
            type="button"
            disabled={!canProportional}
            onClick={() => onChange({ historySpacing: 'proportional' })}
            className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors disabled:opacity-40 ${
              spacing === 'proportional'
                ? 'bg-sky-500/20 border-sky-400 text-white'
                : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            نسبي حسب السنوات
          </button>
        </div>
        {!canProportional && (
          <p className="text-[11px] text-amber-400/90 mt-1">
            التباعد النسبي يتطلب وجود ترتيب رقمي لكل الأحداث.
          </p>
        )}
      </div>

      {/* Direction Selector (hidden for hist_path, locked vertical in 9:16) */}
      {!hideDirectionSelector && (
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1.5">
            اتجاه الخط الزمني
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={isPortrait}
              onClick={() => onChange({ historyDirection: 'horizontal-rtl' })}
              className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors disabled:opacity-40 ${
                direction === 'horizontal-rtl'
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              أفقي من اليمين
            </button>
            <button
              type="button"
              onClick={() => onChange({ historyDirection: 'vertical' })}
              className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors ${
                direction === 'vertical'
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              رأسي
            </button>
          </div>
          {isPortrait && (
            <p className="text-[11px] text-slate-400 mt-1">
              يُفرض الاتجاه الرأسي تلقائياً في مقاس 9:16 لوضوح القراءة.
            </p>
          )}
        </div>
      )}

      {/* Digits Selector */}
      <div>
        <label className="block text-xs font-semibold text-slate-300 mb-1.5">
          أرقام التواريخ والعدّاد
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'arabic-indic', label: '٠١٢٣ (عربية)' },
              { id: 'western', label: '0123 (لاتينية)' },
            ] as { id: StatsDigitMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ historyDigits: opt.id })}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                digits === opt.id
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

interface HistoryTimingControlsProps {
  customization: StyleCustomization;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

export const HistoryTimingControls: React.FC<HistoryTimingControlsProps> = ({
  customization,
  onChange,
}) => {
  const events = sanitizeHistoryEvents(customization.historyEvents);
  const timing: HistoryTimingConfig = customization.historyTiming ?? DEFAULT_HISTORY_TIMING;
  const camera: HistoryCameraMode = customization.historyCamera ?? 'follow';
  const zoom = clamp(customization.historyCameraZoom ?? 1.4, 1.1, 2.2);

  const schedule = computeHistorySchedule(events, timing, {
    cameraActive: camera === 'follow' || (camera === 'auto' && events.length >= 5),
  });

  const updateTiming = (patch: Partial<HistoryTimingConfig>) => {
    onChange({ historyTiming: { ...timing, ...patch } });
  };

  return (
    <div className="space-y-3.5">
      {/* Camera Mode */}
      <div className="space-y-2">
        <label className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
          <Camera className="w-3.5 h-3.5 text-sky-400" /> حركة الكاميرا
        </label>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: 'follow', label: 'تتبع (افتراضي)' },
              { id: 'auto', label: 'تلقائي' },
              { id: 'off', label: 'إيقاف' },
            ] as { id: HistoryCameraMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange({ historyCamera: opt.id })}
              className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                camera === opt.id
                  ? 'bg-sky-500/20 border-sky-400 text-white'
                  : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {camera !== 'off' && (
          <div>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
              <span>تقريب الكاميرا (Zoom)</span>
              <span dir="ltr" className="font-mono tabular-nums text-sky-300">
                {zoom.toFixed(2)}x
              </span>
            </div>
            <input
              type="range"
              min={1.1}
              max={2.2}
              step={0.05}
              value={zoom}
              onChange={(e) =>
                onChange({ historyCameraZoom: Number(e.target.value) })
              }
              className="w-full accent-sky-400"
            />
          </div>
        )}
      </div>

      {/* Event Interval */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
          <span>الفاصل بين الأحداث</span>
          <span className="font-mono text-sky-300">
            {timing.eventInterval.toFixed(1)} ث
          </span>
        </div>
        <input
          type="range"
          min={1.5}
          max={5.0}
          step={0.1}
          value={timing.eventInterval}
          onChange={(e) =>
            updateTiming({ eventInterval: Number(e.target.value) })
          }
          className="w-full accent-sky-400"
        />
      </div>

      {/* End Hold */}
      <div>
        <div className="flex items-center justify-between text-xs text-slate-300 mb-1">
          <span>التثبيت النهائي للخط كاملاً</span>
          <span className="font-mono text-sky-300">{timing.endHold.toFixed(1)} ث</span>
        </div>
        <input
          type="range"
          min={1.0}
          max={6.0}
          step={0.1}
          value={timing.endHold}
          onChange={(e) => updateTiming({ endHold: Number(e.target.value) })}
          className="w-full accent-sky-400"
        />
      </div>

      {schedule.holdExtended && schedule.extendedReasonAr && (
        <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-2.5 py-1.5">
          {schedule.extendedReasonAr}
        </p>
      )}

      {/* Summary Bar */}
      <div className="flex items-center justify-between text-[11px] text-slate-400 px-2.5 py-2 rounded-lg bg-slate-950 border border-slate-800/80">
        <span>مقدمة {schedule.introDuration}ث • خروج {schedule.exitDuration}ث</span>
        <span className="font-bold text-slate-200">
          الإجمالي: {schedule.totalDuration.toFixed(1)} ث
        </span>
      </div>
    </div>
  );
};
