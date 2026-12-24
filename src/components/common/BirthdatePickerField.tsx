import React, { useMemo } from 'react';
import { Eye, EyeOff, Lock, Users, Star } from 'lucide-react';
import {
  BIRTHDAY_MONTH_NAMES,
  BIRTHDAY_VISIBILITY_OPTIONS,
  buildIsoBirthDate,
  getBirthdayStatus,
  getDaysInMonth,
  parseBirthDateParts,
  validateBirthDate,
} from '../../lib/birthdays';
import { BirthdayVisibility } from '../../types';

interface BirthdatePickerFieldProps {
  value: string; // YYYY-MM-DD or ''
  onChange: (nextDate: string) => void;
  visibility?: BirthdayVisibility;
  onVisibilityChange?: (next: BirthdayVisibility) => void;
  showYear?: boolean;
  onShowYearChange?: (next: boolean) => void;
  showPrivacyControls?: boolean;
  compact?: boolean;
}

export function BirthdatePickerField({
  value,
  onChange,
  visibility = 'friends',
  onVisibilityChange,
  showYear = false,
  onShowYearChange,
  showPrivacyControls = true,
  compact = false,
}: BirthdatePickerFieldProps) {
  const currentYear = new Date().getFullYear();
  const minYear = currentYear - 105;
  const maxYear = currentYear - 13;

  const years = useMemo(() => {
    const arr: number[] = [];
    for (let y = maxYear; y >= minYear; y--) arr.push(y);
    return arr;
  }, [maxYear, minYear]);

  const parsed = useMemo(() => parseBirthDateParts(value), [value]);
  const selectedMonth = parsed?.month ?? 0;
  const selectedDay = parsed?.day ?? 0;
  const selectedYear = parsed?.year ?? 0;

  const maxDayInMonth = getDaysInMonth(
    selectedYear || 2000,
    selectedMonth || 1
  );

  const days = useMemo(() => {
    const arr: number[] = [];
    for (let d = 1; d <= maxDayInMonth; d++) arr.push(d);
    return arr;
  }, [maxDayInMonth]);

  const handlePartChange = (part: 'month' | 'day' | 'year', rawNum: number) => {
    if (!rawNum) {
      onChange('');
      return;
    }
    const nextMonth = part === 'month' ? rawNum : selectedMonth || 1;
    const nextYear = part === 'year' ? rawNum : selectedYear || 2000;
    const maxD = getDaysInMonth(nextYear, nextMonth);
    const nextDay = Math.min(part === 'day' ? rawNum : selectedDay || 1, maxD);
    onChange(buildIsoBirthDate(nextYear, nextMonth, nextDay));
  };

  const validation = value ? validateBirthDate(value) : null;
  const status = value && validation?.ok ? getBirthdayStatus(value) : null;

  return (
    <div className={compact ? 'space-y-3' : 'space-y-4'}>
      {/* 3-Column Month / Day / Year Selectors */}
      <div className="grid grid-cols-12 gap-2">
        <div className="col-span-5">
          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
            Month
          </label>
          <select
            aria-label="Birth month"
            value={selectedMonth || ''}
            onChange={(e) => handlePartChange('month', Number(e.target.value))}
            className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-sm sm:text-xs font-medium text-white focus:outline-none focus:border-fuchsia-500 transition-colors"
          >
            <option value="" className="bg-[#0c0e14] text-zinc-400">
              Month
            </option>
            {BIRTHDAY_MONTH_NAMES.map((name, idx) => (
              <option key={name} value={idx + 1} className="bg-[#0c0e14] text-white">
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-3">
          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
            Day
          </label>
          <select
            aria-label="Birth day"
            value={selectedDay || ''}
            onChange={(e) => handlePartChange('day', Number(e.target.value))}
            className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-sm sm:text-xs font-medium text-white font-mono-num focus:outline-none focus:border-fuchsia-500 transition-colors"
          >
            <option value="" className="bg-[#0c0e14] text-zinc-400">
              Day
            </option>
            {days.map((d) => (
              <option key={d} value={d} className="bg-[#0c0e14] text-white">
                {d}
              </option>
            ))}
          </select>
        </div>

        <div className="col-span-4">
          <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
            Year
          </label>
          <select
            aria-label="Birth year"
            value={selectedYear || ''}
            onChange={(e) => handlePartChange('year', Number(e.target.value))}
            className="w-full min-h-[44px] px-2.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-sm sm:text-xs font-medium text-white font-mono-num focus:outline-none focus:border-fuchsia-500 transition-colors"
          >
            <option value="" className="bg-[#0c0e14] text-zinc-400">
              Year
            </option>
            {years.map((y) => (
              <option key={y} value={y} className="bg-[#0c0e14] text-white">
                {y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Validation or Live Zodiac + Countdown Preview */}
      {validation && !validation.ok ? (
        <p className="text-xs text-rose-400 font-medium">{validation.error}</p>
      ) : status ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-300 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10">
          <span className="font-semibold text-white">
            {status.zodiac.emoji} {status.zodiac.name}
          </span>
          <span aria-hidden="true" className="text-zinc-500">·</span>
          <span className="text-zinc-400">{status.zodiac.element} sign</span>
          <span aria-hidden="true" className="text-zinc-500">·</span>
          <span className="text-fuchsia-300 font-medium font-mono-num">
            {status.isToday
              ? 'Birthday is today!'
              : status.isTomorrow
              ? 'Birthday is tomorrow!'
              : `${status.daysUntil}d until next birthday`}
          </span>
        </div>
      ) : null}

      {/* Privacy & Birth Year Controls */}
      {showPrivacyControls && onVisibilityChange && (
        <div className="space-y-2.5">
          <div>
            <div className="text-[11px] font-semibold text-zinc-400 mb-1.5">
              Who can see your birthday
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {BIRTHDAY_VISIBILITY_OPTIONS.map((opt) => {
                const active = visibility === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onVisibilityChange(opt.value)}
                    title={opt.description}
                    className={`min-h-[42px] px-2 py-2 rounded-xl border text-[11px] font-semibold flex flex-col items-center justify-center gap-1 transition-all ${
                      active
                        ? 'bg-gradient-to-r from-violet-600/30 to-fuchsia-600/30 border-fuchsia-400 text-white'
                        : 'bg-[#0c0e14] border-white/10 text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                    }`}
                  >
                    {opt.value === 'friends' ? (
                      <Users className="w-3.5 h-3.5 shrink-0" />
                    ) : opt.value === 'close_friends' ? (
                      <Star className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate max-w-full">
                      {opt.value === 'friends'
                        ? 'Friends'
                        : opt.value === 'close_friends'
                        ? 'Close Friends'
                        : 'Only Me'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {onShowYearChange && visibility !== 'private' && (
            <label className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 cursor-pointer">
              <div className="flex items-center gap-2 min-w-0">
                {showYear ? (
                  <Eye className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">Show birth year</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {showYear
                      ? 'Month, day & age are visible'
                      : 'Only month & day are shown (like Snap & Insta)'}
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={showYear}
                onChange={(e) => onShowYearChange(e.target.checked)}
                className="accent-fuchsia-500 w-4 h-4 shrink-0"
              />
            </label>
          )}
        </div>
      )}
    </div>
  );
}
