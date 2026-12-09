import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import { STATS_PALETTES, resolveStatsFormat, resolveStatsPaletteId } from '../styles';
import {
  StatsCounterLayoutMode,
  StatsNumberFormatConfig,
  StatsPaletteId,
  StatsRowItem,
  StatsStyleId,
  StatsTimingConfig,
  StyleCustomization,
} from '../types';
import {
  computeStatsSchedule,
  DEFAULT_STATS_FORMAT,
  DEFAULT_STATS_ROWS,
  DEFAULT_STATS_SOURCE,
  DEFAULT_STATS_TIMING,
  DEFAULT_STATS_TITLE,
  parseQuickPasteStatsRows,
  parseStatsNumberValue,
} from '../utils/math';

interface StatsInputSectionProps {
  customization: StyleCustomization;
  activeStyleId: StatsStyleId;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

const QUICK_UNIT_OPTIONS = [
  { id: '', label: 'بدون' },
  { id: '%', label: '%' },
  { id: '$', label: '$' },
  { id: 'ريال', label: 'ريال' },
];

export const StatsInputSection: React.FC<StatsInputSectionProps> = ({
  customization,
  activeStyleId,
  onChange,
}) => {
  const rows = customization.statsRows || DEFAULT_STATS_ROWS;
  const format = resolveStatsFormat(customization.statsFormat);
  const title = customization.statsTitle ?? DEFAULT_STATS_TITLE;
  const source = customization.statsSource ?? DEFAULT_STATS_SOURCE;
  const maxRows = activeStyleId === 'num_line' ? 12 : 8;

  const [pasteInput, setPasteInput] = useState('');
  const [draftNums, setDraftNums] = useState<Record<string, string>>({});

  useEffect(() => {
    setDraftNums((prev) => {
      const next: Record<string, string> = {};
      for (const r of rows) {
        next[r.id] = prev[r.id] !== undefined ? prev[r.id] : String(r.value);
      }
      return next;
    });
  }, [rows]);

  const updateRows = (nextRows: StatsRowItem[]) => {
    onChange({ statsRows: nextRows });
  };

  const updateFormat = (patch: Partial<StatsNumberFormatConfig>) => {
    onChange({
      statsFormat: {
        ...format,
        ...patch,
      },
    });
  };

  const handleAddRow = () => {
    if (rows.length >= maxRows) return;
    const newId = `stat-${Date.now()}-${rows.length + 1}`;
    const newRow: StatsRowItem = {
      id: newId,
      label: `بند ${rows.length + 1}`,
      value: 50,
    };
    setDraftNums((prev) => ({ ...prev, [newId]: '50' }));
    updateRows([...rows, newRow]);
  };

  const handleDeleteRow = (idx: number) => {
    if (rows.length <= 1) return;
    const next = rows.filter((_, i) => i !== idx);
    updateRows(next);
  };

  const handleMoveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= rows.length) return;
    const next = [...rows];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updateRows(next);
  };

  const handleApplyQuickPaste = () => {
    if (!pasteInput.trim()) return;
    const parsed = parseQuickPasteStatsRows(pasteInput, maxRows);
    const freshDrafts: Record<string, string> = {};
    for (const r of parsed) freshDrafts[r.id] = String(r.value);
    setDraftNums(freshDrafts);
    updateRows(parsed);
    setPasteInput('');
  };

  return (
    <div className="space-y-4" data-testid="stats-input-section">
      {/* Title & Source */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="stats-title-input" className="text-xs font-semibold text-slate-300">
              العنوان الرئيسي (اختياري — استخدم *كلمة* للتمييز)
            </label>
          </div>
          <input
            id="stats-title-input"
            data-testid="stats-title-input"
            type="text"
            dir="rtl"
            value={title}
            onChange={(e) => onChange({ statsTitle: e.target.value })}
            placeholder="مثال: نمو *المبيعات* السنوي"
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="stats-source-input" className="block text-xs font-semibold text-slate-300">
            سطر المصدر (اختياري)
          </label>
          <input
            id="stats-source-input"
            data-testid="stats-source-input"
            type="text"
            dir="rtl"
            value={source}
            onChange={(e) => onChange({ statsSource: e.target.value })}
            placeholder="المصدر: التقرير السنوي ٢٠٢٥"
            className="w-full rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>

      {/* Data Table */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-200">
            جدول البيانات ({rows.length} / {maxRows})
          </span>
          <button
            type="button"
            data-testid="stats-add-row-btn"
            disabled={rows.length >= maxRows}
            onClick={handleAddRow}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>إضافة صف</span>
          </button>
        </div>

        <div className="space-y-2 max-h-[310px] overflow-y-auto pr-0.5">
          {rows.map((row, idx) => (
            <div
              key={row.id}
              data-testid={`stats-row-${idx}`}
              className="rounded-xl bg-slate-950/90 border border-slate-800 p-2 space-y-2"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  dir="rtl"
                  aria-label={`عنوان الصف ${idx + 1}`}
                  value={row.label}
                  onChange={(e) => {
                    const next = rows.map((r, i) =>
                      i === idx ? { ...r, label: e.target.value } : r
                    );
                    updateRows(next);
                  }}
                  placeholder="العنوان"
                  className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                />

                <input
                  type="text"
                  dir="ltr"
                  aria-label={`قيمة الصف ${idx + 1}`}
                  value={draftNums[row.id] ?? String(row.value)}
                  onChange={(e) => {
                    const raw = e.target.value;
                    setDraftNums((prev) => ({ ...prev, [row.id]: raw }));
                    const parsed = parseStatsNumberValue(raw);
                    const next = rows.map((r, i) =>
                      i === idx ? { ...r, value: parsed } : r
                    );
                    updateRows(next);
                  }}
                  onBlur={() => {
                    setDraftNums((prev) => ({ ...prev, [row.id]: String(row.value) }));
                  }}
                  placeholder="القيمة"
                  className="w-20 rounded-lg bg-slate-900 border border-slate-800 px-2 py-1.5 text-xs text-sky-300 font-mono-tabular text-center focus:outline-none focus:border-sky-500"
                />

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMoveRow(idx, -1)}
                    title="تحريك لأعلى"
                    className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === rows.length - 1}
                    onClick={() => handleMoveRow(idx, 1)}
                    title="تحريك لأسفل"
                    className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={rows.length <= 1}
                    onClick={() => handleDeleteRow(idx)}
                    title="حذف الصف"
                    className="p-1 rounded-md text-rose-400/80 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-[11px]">
                <div className="flex items-center gap-1.5 flex-1">
                  <span className="text-slate-500 shrink-0">التغيّر:</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={row.delta || ''}
                    onChange={(e) => {
                      const next = rows.map((r, i) =>
                        i === idx ? { ...r, delta: e.target.value || undefined } : r
                      );
                      updateRows(next);
                    }}
                    placeholder="+12% أو -4%"
                    className="w-24 rounded-md bg-slate-900 border border-slate-800 px-2 py-1 text-[11px] text-slate-200 font-mono-tabular placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                  />
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-slate-500">لون مخصص:</span>
                  <input
                    type="color"
                    aria-label={`لون الصف ${idx + 1}`}
                    value={row.color || '#38BDF8'}
                    onChange={(e) => {
                      const next = rows.map((r, i) =>
                        i === idx ? { ...r, color: e.target.value } : r
                      );
                      updateRows(next);
                    }}
                    className="w-6 h-5 rounded cursor-pointer bg-transparent border-0"
                  />
                  {row.color && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = rows.map((r, i) =>
                          i === idx ? { ...r, color: undefined } : r
                        );
                        updateRows(next);
                      }}
                      title="الرجوع للون اللوحة"
                      className="text-slate-400 hover:text-white"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        {activeStyleId === 'num_line' && rows.length < 3 && (
          <p className="text-[11px] text-amber-300/90">
            يُفضّل إضافة 3 إلى 12 نقطة لظهور المنحنى الخطي بأفضل صورة.
          </p>
        )}
      </div>

      {/* Quick Paste Box (Excel / CSV) */}
      <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="stats-paste-box" className="text-[11px] font-bold text-slate-300">
            لصق سريع (سطر لكل بيان: العنوان, القيمة أو من Excel)
          </label>
          <button
            type="button"
            data-testid="stats-apply-paste-btn"
            disabled={!pasteInput.trim()}
            onClick={handleApplyQuickPaste}
            className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-sky-500/20 text-sky-300 border border-sky-500/40 hover:bg-sky-500/30 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            استيراد
          </button>
        </div>
        <textarea
          id="stats-paste-box"
          data-testid="stats-paste-box"
          rows={2}
          dir="auto"
          value={pasteInput}
          onChange={(e) => setPasteInput(e.target.value)}
          placeholder={'المبيعات, 1250\nالزوار, ٣٤٠٠\nالتحويل\t4.8\t+12%'}
          className="w-full rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1.5 text-[11px] text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
        />
      </div>

      {/* Number Format Options */}
      <div className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 space-y-3" data-testid="stats-format-controls">
        <span className="block text-xs font-bold text-white">تنسيق الأرقام</span>

        {/* Unit presets + custom unit */}
        <div className="space-y-1.5">
          <span className="block text-[11px] text-slate-400">الوحدة / الرمز</span>
          <div className="flex items-center gap-1.5">
            {QUICK_UNIT_OPTIONS.map((u) => {
              const selected = format.unit === u.id;
              return (
                <button
                  key={u.id || 'none'}
                  type="button"
                  onClick={() => updateFormat({ unit: u.id })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {u.label}
                </button>
              );
            })}
            <input
              type="text"
              dir="auto"
              value={format.unit}
              onChange={(e) => updateFormat({ unit: e.target.value })}
              placeholder="مخصص..."
              className="flex-1 min-w-0 rounded-lg bg-slate-900 border border-slate-800 px-2 py-1 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
            />
          </div>
        </div>

        {/* Decimals & Digits */}
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <span className="block text-[11px] text-slate-400">الخانات العشرية</span>
            <div className="grid grid-cols-3 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              {([0, 1, 2] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  onClick={() => updateFormat({ decimals: dec })}
                  className={`py-1 rounded text-xs font-mono-tabular font-bold transition-colors ${
                    format.decimals === dec
                      ? 'bg-sky-500/20 text-sky-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {dec}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span className="block text-[11px] text-slate-400">شكل الأرقام</span>
            <div className="grid grid-cols-2 gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800">
              <button
                type="button"
                data-testid="stats-digits-western"
                onClick={() => updateFormat({ digits: 'western' })}
                className={`py-1 rounded text-xs font-mono-tabular font-bold transition-colors ${
                  format.digits === 'western'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                0123
              </button>
              <button
                type="button"
                data-testid="stats-digits-arabic"
                onClick={() => updateFormat({ digits: 'arabic-indic' })}
                className={`py-1 rounded text-xs font-bold transition-colors ${
                  format.digits === 'arabic-indic'
                    ? 'bg-sky-500/20 text-sky-300'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                ٠١٢٣
              </button>
            </div>
          </div>
        </div>

        {/* Toggles: Thousands separator + Compact mode + Max Value */}
        <div className="grid grid-cols-2 gap-2">
          <label className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 cursor-pointer">
            <span className="text-[11px] text-slate-200">فاصلة الآلاف</span>
            <input
              type="checkbox"
              checked={format.thousandsSeparator}
              onChange={(e) => updateFormat({ thousandsSeparator: e.target.checked })}
              className="rounded accent-sky-400 w-3.5 h-3.5"
            />
          </label>
          <label className="flex items-center justify-between gap-2 bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-1.5 cursor-pointer">
            <span className="text-[11px] text-slate-200">اختصار (ألف/مليون)</span>
            <input
              type="checkbox"
              data-testid="stats-compact-checkbox"
              checked={format.compact}
              onChange={(e) => updateFormat({ compact: e.target.checked })}
              className="rounded accent-sky-400 w-3.5 h-3.5"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-2">
          <label htmlFor="stats-max-value" className="text-[11px] text-slate-400 shrink-0">
            الحد الأقصى للقياس (اختياري)
          </label>
          <input
            id="stats-max-value"
            type="text"
            dir="ltr"
            value={format.maxValue ?? ''}
            onChange={(e) => {
              const raw = e.target.value.trim();
              if (!raw) {
                updateFormat({ maxValue: null });
              } else {
                const parsed = parseStatsNumberValue(raw);
                updateFormat({ maxValue: parsed > 0 ? parsed : null });
              }
            }}
            placeholder="تلقائي"
            className="w-28 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-1 text-xs text-white font-mono-tabular text-center placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
          />
        </div>
      </div>
    </div>
  );
};

interface StatsStyleControlsProps {
  activeStyleId: StatsStyleId;
  customization: StyleCustomization;
  onChange: (patch: Partial<StyleCustomization>) => void;
}

export const StatsStyleControls: React.FC<StatsStyleControlsProps> = ({
  activeStyleId,
  customization,
  onChange,
}) => {
  const paletteId = resolveStatsPaletteId(customization.statsPalette);
  const counterLayout: StatsCounterLayoutMode = customization.statsCounterLayout || 'sequence';

  return (
    <div className="space-y-3 pt-2 border-t border-slate-800/80" data-testid="stats-style-controls">
      {/* 4 Curated Palettes + Accent */}
      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-slate-300">لوحة الألوان</span>
        <div className="grid grid-cols-2 gap-1.5">
          {STATS_PALETTES.map((pal) => {
            const selected = paletteId === pal.id;
            return (
              <button
                key={pal.id}
                type="button"
                data-testid={`stats-palette-${pal.id}`}
                onClick={() => onChange({ statsPalette: pal.id as StatsPaletteId })}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                    : 'bg-slate-950 text-slate-300 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span className="truncate">{pal.labelAr}</span>
                <span className="flex items-center gap-0.5 shrink-0">
                  {(pal.id === 'accent'
                    ? [customization.accentColor, '#818CF8', '#FBBF24']
                    : pal.colors.slice(0, 3)
                  ).map((c, i) => (
                    <span
                      key={i}
                      className="w-2.5 h-2.5 rounded-full border border-white/25"
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Style-Specific Controls */}
      {activeStyleId === 'num_counter' && (
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-slate-300">تخطيط العدّاد عند تعدد الصفوف</span>
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => onChange({ statsCounterLayout: 'sequence' })}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                counterLayout === 'sequence'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              تتابع (واحد تلو الآخر)
            </button>
            <button
              type="button"
              onClick={() => onChange({ statsCounterLayout: 'grid' })}
              className={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                counterLayout === 'grid'
                  ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              شبكة (حتى 4 أرقام)
            </button>
          </div>
        </div>
      )}

      {activeStyleId === 'num_rings' && (
        <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 cursor-pointer">
          <div>
            <span className="block text-xs font-semibold text-slate-200">حلقات متحدة المركز</span>
            <span className="block text-[10px] text-slate-400">
              دمج الحلقات متداخلة حول مركز واحد مع قائمة توضيحية
            </span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(customization.statsRingsConcentric)}
            onChange={(e) => onChange({ statsRingsConcentric: e.target.checked })}
            className="rounded accent-sky-400 w-4 h-4 shrink-0"
          />
        </label>
      )}

      {activeStyleId === 'num_bars' && (
        <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 cursor-pointer">
          <div>
            <span className="block text-xs font-semibold text-slate-200">ترتيب تنازلي حسب القيمة</span>
            <span className="block text-[10px] text-slate-400">
              عرض الأعلى قيمة في الصدارة تلقائياً
            </span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(customization.statsBarsSortDesc)}
            onChange={(e) => onChange({ statsBarsSortDesc: e.target.checked })}
            className="rounded accent-sky-400 w-4 h-4 shrink-0"
          />
        </label>
      )}

      {activeStyleId === 'num_line' && (
        <label className="flex items-center justify-between bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 cursor-pointer">
          <div>
            <span className="block text-xs font-semibold text-slate-200">عكس المحور الزمني (يسار ← يمين)</span>
            <span className="block text-[10px] text-slate-400">
              الافتراضي يبدأ من اليمين إلى اليسار للعرض العربي
            </span>
          </div>
          <input
            type="checkbox"
            checked={Boolean(customization.statsLineFlipAxis)}
            onChange={(e) => onChange({ statsLineFlipAxis: e.target.checked })}
            className="rounded accent-sky-400 w-4 h-4 shrink-0"
          />
        </label>
      )}
    </div>
  );
};

interface StatsTimingControlsProps {
  customization: StyleCustomization;
  activeStyleId: StatsStyleId;
  onChangeTiming: (nextTiming: StatsTimingConfig) => void;
}

export const StatsTimingControls: React.FC<StatsTimingControlsProps> = ({
  customization,
  activeStyleId,
  onChangeTiming,
}) => {
  const rows = customization.statsRows || DEFAULT_STATS_ROWS;
  const timing = customization.statsTiming || DEFAULT_STATS_TIMING;
  const schedule = useMemo(
    () =>
      computeStatsSchedule(
        rows,
        timing,
        activeStyleId,
        customization.statsCounterLayout || 'sequence'
      ),
    [rows, timing, activeStyleId, customization.statsCounterLayout]
  );

  return (
    <div className="space-y-3.5" data-testid="stats-timing-controls">
      {/* Count Duration 0.8 - 3.0s */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="stats-count-duration" className="text-slate-300 font-medium">
            مدة عدّ كل رقم (Count Duration)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.countDuration.toFixed(1)} ثانية
          </span>
        </div>
        <input
          id="stats-count-duration"
          type="range"
          min={0.8}
          max={3.0}
          step={0.1}
          value={timing.countDuration}
          onChange={(e) =>
            onChangeTiming({ ...timing, countDuration: parseFloat(e.target.value) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* Row Stagger 0 - 0.6s */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="stats-row-stagger" className="text-slate-300 font-medium">
            تتابع الصفوف (Row Stagger)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.rowStagger.toFixed(2)} ثانية
          </span>
        </div>
        <input
          id="stats-row-stagger"
          type="range"
          min={0}
          max={0.6}
          step={0.05}
          value={timing.rowStagger}
          onChange={(e) =>
            onChangeTiming({ ...timing, rowStagger: parseFloat(e.target.value) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      {/* End Hold 1.0 - 6.0s */}
      <div className="space-y-1">
        <div className="flex justify-between text-xs">
          <label htmlFor="stats-end-hold" className="text-slate-300 font-medium">
            ثبات النهاية بعد اكتمال العدّ (End Hold)
          </label>
          <span className="font-mono-tabular text-sky-400 font-semibold">
            {timing.endHold.toFixed(1)} ثانية
          </span>
        </div>
        <input
          id="stats-end-hold"
          type="range"
          min={1.0}
          max={6.0}
          step={0.1}
          value={timing.endHold}
          onChange={(e) =>
            onChangeTiming({ ...timing, endHold: parseFloat(e.target.value) })
          }
          className="w-full accent-sky-500 h-1.5 bg-slate-800 rounded-lg cursor-pointer"
        />
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-2.5 text-[11px] text-slate-400 space-y-1 tabular-nums">
        <div className="flex items-center justify-between text-slate-200 font-semibold">
          <span>إجمالي مدة المشهد</span>
          <span className="font-mono-tabular text-sky-400">{schedule.totalDuration.toFixed(1)} ثانية</span>
        </div>
        <div className="flex items-center justify-between">
          <span>الدخول: 0.6ث • الخروج: 0.6ث</span>
          <span>اكتمال آخر رقم: {schedule.lastCountEnd.toFixed(1)}ث</span>
        </div>
        {schedule.holdExtended && schedule.extendedReasonAr && (
          <p className="text-amber-300 pt-1">{schedule.extendedReasonAr}</p>
        )}
      </div>
    </div>
  );
};
