import { Calendar, Clock, X } from 'lucide-react';
import {
  addDays,
  composeTimeText,
  extractDateKeyFromText,
  extractTimePart,
  formatDateKey,
  formatFriendlyDateLabel,
} from '../lib/dateUtils';

interface DateTimeFieldProps {
  value: string;
  onChange: (nextValue: string) => void;
  showTime?: boolean;
  suffix?: string;
}

export function DateTimeField({
  value,
  onChange,
  showTime = true,
  suffix = '',
}: DateTimeFieldProps) {
  const today = new Date();
  const todayKey = formatDateKey(today);
  const tomorrowKey = formatDateKey(addDays(today, 1));
  const afterKey = formatDateKey(addDays(today, 2));

  const dateKey = extractDateKeyFromText(value, today) || '';
  const timePart = showTime ? extractTimePart(value) : '';

  const applyValue = (nextDate: string, nextTime: string) => {
    const core = composeTimeText(nextDate, showTime ? nextTime : '');
    onChange(core ? (suffix ? `${core}${suffix}` : core) : '');
  };

  const quickDates = [
    { key: todayKey, label: '今天' },
    { key: tomorrowKey, label: '明天' },
    { key: afterKey, label: '后天' },
  ];

  const isNonStandardText = value.trim().length > 0 && !dateKey && !timePart;

  return (
    <div className="space-y-2">
      {/* Quick day buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {quickDates.map((item) => {
          const active = dateKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => applyValue(item.key, timePart)}
              className={`h-8 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-accent text-white'
                  : 'bg-surface-subtle border border-line text-ink-secondary hover:text-ink hover:border-line-strong'
              }`}
            >
              {item.label}
            </button>
          );
        })}

        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-subtle border border-line px-2.5 text-xs text-ink-muted hover:text-rose-600 dark:hover:text-[#FF8A8A] transition-colors whitespace-nowrap"
          >
            <X size={12} />
            清除
          </button>
        )}
      </div>

      {/* Native OS/Mobile date + time pickers */}
      <div className={`grid gap-2 ${showTime ? 'grid-cols-1 sm:grid-cols-[1.3fr_1fr]' : 'grid-cols-1'}`}>
        <label className="relative flex h-10 items-center rounded-xl bg-surface-subtle border border-line px-3 focus-within:border-accent transition-colors">
          <Calendar size={14} className="mr-2 shrink-0 text-ink-muted pointer-events-none" />
          <input
            type="date"
            value={dateKey}
            onChange={(e) => applyValue(e.target.value, timePart)}
            className="h-full w-full min-w-0 bg-transparent text-sm text-ink focus:outline-none tabular-nums dark:[color-scheme:dark]"
            aria-label="选择日期"
          />
        </label>

        {showTime && (
          <label className="relative flex h-10 items-center rounded-xl bg-surface-subtle border border-line px-3 focus-within:border-accent transition-colors">
            <Clock size={14} className="mr-2 shrink-0 text-ink-muted pointer-events-none" />
            <input
              type="time"
              value={timePart}
              onChange={(e) => applyValue(dateKey || todayKey, e.target.value)}
              className="h-full w-full min-w-0 bg-transparent text-sm text-ink focus:outline-none tabular-nums dark:[color-scheme:dark]"
              aria-label="选择时间"
            />
          </label>
        )}
      </div>

      {/* Linked calendar confirmation / non-standard text preservation */}
      {dateKey ? (
        <p className="text-[11px] text-accent">
          已关联日历：{formatFriendlyDateLabel(dateKey, today)}
          {timePart ? ` ${timePart}` : ''}
        </p>
      ) : isNonStandardText ? (
        <p className="text-[11px] text-ink-muted">
          当前文本：「{value}」（点上方按钮或日历可绑定具体日期）
        </p>
      ) : null}
    </div>
  );
}
