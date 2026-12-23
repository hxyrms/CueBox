import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { formatDateKey, SCENE_MAP } from '../constants/scenes';
import type { FocusSession, SparkItem } from '../types';
import { SceneIcon } from './SceneIcon';

interface CalendarViewProps {
  items: SparkItem[];
  sessions: FocusSession[];
  onOpenDetail: (item: SparkItem) => void;
  onOpenCaptureForDate: (dateLabel: string) => void;
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function inferDateKey(item: SparkItem, today: Date): string {
  const text = `${item.timeText || ''} ${item.expiresText || ''}`;
  const fullMatch = text.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (fullMatch) {
    return `${fullMatch[1]}-${fullMatch[2].padStart(2, '0')}-${fullMatch[3].padStart(2, '0')}`;
  }
  const mdMatch = text.match(/(\d{1,2})月(\d{1,2})日?/);
  if (mdMatch) {
    return `${today.getFullYear()}-${mdMatch[1].padStart(2, '0')}-${mdMatch[2].padStart(2, '0')}`;
  }
  if (/(今天|今日|今晚|现已|进行中)/.test(text)) {
    return formatDateKey(today);
  }
  if (/(明天|明日)/.test(text)) {
    return formatDateKey(new Date(today.getTime() + 86_400_000));
  }
  if (/(后天)/.test(text)) {
    return formatDateKey(new Date(today.getTime() + 86_400_000 * 2));
  }
  const weekMatch = text.match(/周([一二三四五六日天])/);
  if (weekMatch) {
    const map: Record<string, number> = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
    const targetDay = map[weekMatch[1]];
    let diff = targetDay - today.getDay();
    if (diff < 0) diff += 7;
    return formatDateKey(new Date(today.getTime() + diff * 86_400_000));
  }
  return formatDateKey(new Date(item.createdAtMs));
}

export function CalendarView({
  items,
  sessions,
  onOpenDetail,
  onOpenCaptureForDate,
}: CalendarViewProps) {
  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => formatDateKey(today), [today]);

  const [cursorYear, setCursorYear] = useState(today.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(today.getMonth());
  const [selectedKey, setSelectedKey] = useState(todayKey);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, SparkItem[]>();
    items.forEach((item) => {
      if (item.status === 'archived') return;
      const key = inferDateKey(item, today);
      const list = map.get(key) || [];
      list.push(item);
      map.set(key, list);
    });
    return map;
  }, [items, today]);

  const focusMinutesByDate = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((s) => {
      map.set(s.dateKey, (map.get(s.dateKey) || 0) + s.durationMinutes);
    });
    return map;
  }, [sessions]);

  const cells = useMemo(() => {
    const firstDay = new Date(cursorYear, cursorMonth, 1).getDay();
    const totalDays = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const list: Array<{ day: number | null; key: string }> = [];
    for (let i = 0; i < firstDay; i++) {
      list.push({ day: null, key: `empty-${i}` });
    }
    for (let d = 1; d <= totalDays; d++) {
      const m = String(cursorMonth + 1).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      list.push({ day: d, key: `${cursorYear}-${m}-${dayStr}` });
    }
    return list;
  }, [cursorYear, cursorMonth]);

  const goPrevMonth = () => {
    if (cursorMonth === 0) {
      setCursorYear((y) => y - 1);
      setCursorMonth(11);
    } else {
      setCursorMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (cursorMonth === 11) {
      setCursorYear((y) => y + 1);
      setCursorMonth(0);
    } else {
      setCursorMonth((m) => m + 1);
    }
  };

  const goToday = () => {
    setCursorYear(today.getFullYear());
    setCursorMonth(today.getMonth());
    setSelectedKey(todayKey);
  };

  const selectedDateObj = new Date(`${selectedKey}T12:00:00`);
  const selectedLabel = `${selectedDateObj.getMonth() + 1}月${selectedDateObj.getDate()}日 ${WEEKDAYS[selectedDateObj.getDay()]}${selectedKey === todayKey ? ' · 今天' : ''}`;
  const selectedItems = itemsByDate.get(selectedKey) || [];
  const selectedFocusMin = focusMinutesByDate.get(selectedKey) || 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">日程与日历</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            按日期回看日程、待办、带时间的票据与当日专注时长
          </p>
        </div>

        <button
          type="button"
          onClick={goToday}
          className="h-9 rounded-xl bg-surface border border-line px-4 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors whitespace-nowrap"
        >
          回到今天
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 items-start">
        {/* Monthly Calendar Grid */}
        <section className="rounded-3xl bg-surface border border-line p-5 sm:p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-base font-semibold text-ink tabular-nums">
              {cursorYear}年{cursorMonth + 1}月
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={goPrevMonth}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-elevated text-ink-secondary hover:text-ink transition-colors"
                aria-label="上个月"
              >
                <ChevronLeft size={16} />
              </button>
              <button
                type="button"
                onClick={goNextMonth}
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-surface-elevated text-ink-secondary hover:text-ink transition-colors"
                aria-label="下个月"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {WEEKDAYS.map((w) => (
              <span key={w} className="text-[11px] font-medium text-ink-muted py-1">
                {w}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell) => {
              if (!cell.day) return <div key={cell.key} className="h-12" />;
              const count = (itemsByDate.get(cell.key) || []).length;
              const focusMin = focusMinutesByDate.get(cell.key) || 0;
              const isSelected = cell.key === selectedKey;
              const isToday = cell.key === todayKey;

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => setSelectedKey(cell.key)}
                  className={`flex h-12 flex-col items-center justify-center rounded-2xl transition-all tabular-nums ${
                    isSelected
                      ? 'bg-accent text-white font-semibold'
                      : isToday
                        ? 'bg-surface-elevated text-accent font-semibold'
                        : 'text-ink hover:bg-surface-elevated'
                  }`}
                >
                  <span className="text-sm leading-none">{cell.day}</span>
                  {(count > 0 || focusMin > 0) && (
                    <span
                      className={`mt-1 text-[10px] leading-none ${
                        isSelected ? 'text-white/85' : 'text-accent'
                      }`}
                    >
                      {count > 0 ? `${count}项` : `${focusMin}m`}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda */}
        <section className="rounded-3xl bg-surface border border-line p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink">{selectedLabel}</h2>
              <p className="mt-0.5 text-xs text-ink-secondary tabular-nums">
                {selectedItems.length} 条记录
                {selectedFocusMin > 0 ? ` · 专注 ${selectedFocusMin} 分钟` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenCaptureForDate(`${selectedDateObj.getMonth() + 1}月${selectedDateObj.getDate()}日 `)}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl bg-accent px-3.5 text-xs font-medium text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <Plus size={14} />
              添加
            </button>
          </div>

          {selectedItems.length === 0 ? (
            <div className="rounded-2xl bg-surface-subtle px-5 py-12 text-center">
              <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-surface border border-line text-ink-muted">
                <CalendarIcon size={20} />
              </div>
              <p className="mt-3 text-sm font-medium text-ink">这一天没有内容</p>
              <p className="mt-1 text-xs text-ink-secondary">
                当天的日程、待办和带日期的票据会自动汇总到这里
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetail(item)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-surface-elevated p-3.5 text-left hover:opacity-92 transition-opacity"
                >
                  <SceneIcon category={item.category} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        item.status === 'completed'
                          ? 'line-through text-ink-muted'
                          : 'text-ink'
                      }`}
                    >
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-secondary truncate">
                      {SCENE_MAP[item.category].label}
                      {item.timeText ? ` · ${item.timeText}` : ''}
                      {item.location ? ` · ${item.location}` : ''}
                    </p>
                  </div>
                  {item.primaryCode && (
                    <span className="font-mono text-xs font-semibold text-ink tabular-nums shrink-0">
                      {item.primaryCode}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
