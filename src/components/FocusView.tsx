import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Pause, Play, ReceiptText, RotateCcw, Save } from 'lucide-react';
import { formatDateKey, SCENE_MAP } from '../constants/scenes';
import type {
  AssistantTone,
  FocusReview,
  FocusSession,
  ReviewPeriod,
  SparkCategory,
  SparkItem,
} from '../types';

interface FocusViewProps {
  items: SparkItem[];
  sessions: FocusSession[];
  reviews: FocusReview[];
  defaultFocusMin: number;
  dailyGoalMin: number;
  assistantTone: AssistantTone;
  linkedSpark: SparkItem | null;
  onClearLinkedSpark: () => void;
  onSaveSession: (session: {
    sparkId: string;
    taskTitle: string;
    category: string;
    durationMinutes: number;
    mode: 'countdown' | 'stopwatch';
    dateKey: string;
    note: string;
  }) => Promise<void>;
  onSaveReview: (review: {
    period: ReviewPeriod;
    periodKey: string;
    totalMinutes: number;
    sessionCount: number;
    reflection: string;
  }) => Promise<void>;
}

const PRESETS = [15, 25, 45, 60];

export function FocusView({
  items,
  sessions,
  reviews,
  defaultFocusMin,
  dailyGoalMin,
  assistantTone,
  linkedSpark,
  onClearLinkedSpark,
  onSaveSession,
  onSaveReview,
}: FocusViewProps) {
  const [mode, setMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [durationMin, setDurationMin] = useState(defaultFocusMin || 25);
  const [secondsLeft, setSecondsLeft] = useState((defaultFocusMin || 25) * 60);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [taskTitle, setTaskTitle] = useState(linkedSpark?.title || '深度专注任务');
  const [selectedSparkId, setSelectedSparkId] = useState(linkedSpark?.id || '');
  const [note, setNote] = useState('');
  const [savingSession, setSavingSession] = useState(false);
  const [period, setPeriod] = useState<ReviewPeriod>('day');
  const [generatingReflection, setGeneratingReflection] = useState(false);
  const [reflectionError, setReflectionError] = useState('');
  const [latestReflection, setLatestReflection] = useState('');

  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (linkedSpark) {
      setTaskTitle(linkedSpark.title);
      setSelectedSparkId(linkedSpark.id);
    }
  }, [linkedSpark]);

  useEffect(() => {
    if (!isRunning) {
      if (timerRef.current) window.clearInterval(timerRef.current);
      timerRef.current = null;
      return;
    }

    timerRef.current = window.setInterval(() => {
      if (mode === 'countdown') {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            setIsRunning(false);
            return 0;
          }
          return prev - 1;
        });
        setElapsedSec((e) => e + 1);
      } else {
        setElapsedSec((e) => e + 1);
      }
    }, 1000);

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [isRunning, mode]);

  const activeTodos = useMemo(
    () =>
      items.filter(
        (i) => i.status === 'active' && (i.category === 'todo' || i.category === 'schedule')
      ),
    [items]
  );

  const displaySeconds = mode === 'countdown' ? secondsLeft : elapsedSec;
  const mm = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const ss = String(displaySeconds % 60).padStart(2, '0');

  const progress =
    mode === 'countdown'
      ? Math.min(1, Math.max(0, 1 - secondsLeft / Math.max(60, durationMin * 60)))
      : Math.min(1, (elapsedSec % 3600) / 3600);

  const radius = 104;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const handleSelectPreset = (min: number) => {
    setIsRunning(false);
    setDurationMin(min);
    setSecondsLeft(min * 60);
    setElapsedSec(0);
  };

  const handleReset = () => {
    setIsRunning(false);
    setSecondsLeft(durationMin * 60);
    setElapsedSec(0);
  };

  const handleCommitSession = async () => {
    const minutes = Math.max(1, Math.round((elapsedSec > 0 ? elapsedSec : durationMin * 60) / 60));
    setSavingSession(true);
    try {
      const targetSpark = items.find((i) => i.id === selectedSparkId);
      await onSaveSession({
        sparkId: selectedSparkId,
        taskTitle: taskTitle.trim() || '自由专注',
        category: targetSpark?.category || 'todo',
        durationMinutes: minutes,
        mode,
        dateKey: formatDateKey(new Date()),
        note: note.trim(),
      });
      setNote('');
      setElapsedSec(0);
      setSecondsLeft(durationMin * 60);
      setIsRunning(false);
    } finally {
      setSavingSession(false);
    }
  };

  // Period stats for thermal receipt
  const todayKey = formatDateKey(new Date());
  const now = new Date();
  const periodInfo = useMemo(() => {
    const filtered = sessions.filter((s) => {
      if (period === 'day') return s.dateKey === todayKey;
      const d = new Date(`${s.dateKey}T12:00:00`);
      const diffDays = (now.getTime() - d.getTime()) / 86_400_000;
      if (period === 'week') return diffDays >= 0 && diffDays < 7;
      return s.dateKey.slice(0, 7) === todayKey.slice(0, 7);
    });

    const totalMinutes = filtered.reduce((acc, s) => acc + s.durationMinutes, 0);
    const byCategory = new Map<string, number>();
    filtered.forEach((s) => {
      byCategory.set(s.category, (byCategory.get(s.category) || 0) + s.durationMinutes);
    });

    const topCategories = Array.from(byCategory.entries())
      .map(([cat, minutes]) => ({
        category: cat,
        label: SCENE_MAP[cat as SparkCategory]?.label || '其他',
        minutes,
      }))
      .sort((a, b) => b.minutes - a.minutes);

    const periodKey =
      period === 'day' ? todayKey : period === 'week' ? `W-${todayKey}` : todayKey.slice(0, 7);
    const periodLabel =
      period === 'day'
        ? todayKey
        : period === 'week'
          ? '近 7 日'
          : `${now.getFullYear()} 年 ${now.getMonth() + 1} 月`;

    return { filtered, totalMinutes, topCategories, periodKey, periodLabel };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, period, todayKey]);

  const completedTasksCount = useMemo(
    () => items.filter((i) => i.status === 'completed').length,
    [items]
  );

  // Today progress toward goal
  const todayMinutes = useMemo(
    () =>
      sessions
        .filter((s) => s.dateKey === todayKey)
        .reduce((acc, s) => acc + s.durationMinutes, 0),
    [sessions, todayKey]
  );

  // 84-day (12-week) heatmap grid
  const heatmapDays = useMemo(() => {
    const map = new Map<string, number>();
    sessions.forEach((s) => {
      map.set(s.dateKey, (map.get(s.dateKey) || 0) + s.durationMinutes);
    });
    const list: Array<{ dateKey: string; minutes: number }> = [];
    for (let i = 83; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = formatDateKey(d);
      list.push({ dateKey: key, minutes: map.get(key) || 0 });
    }
    return list;
  }, [sessions]);

  const savedPeriodReview = useMemo(
    () => reviews.find((r) => r.period === period && r.periodKey === periodInfo.periodKey),
    [reviews, period, periodInfo.periodKey]
  );

  const displayedReflection = latestReflection || savedPeriodReview?.reflection || '';

  const handleGenerateReflection = async () => {
    setReflectionError('');
    setGeneratingReflection(true);
    try {
      const resp = await fetch('/api/review-summary', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period,
          periodLabel: periodInfo.periodLabel,
          totalMinutes: periodInfo.totalMinutes,
          sessionCount: periodInfo.filtered.length,
          completedTasks: completedTasksCount,
          topCategories: periodInfo.topCategories,
          tone: assistantTone,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setReflectionError(
          '当前为纯静态部署环境（如 GitHub Pages），AI 结语接口需要连接服务端部署后使用。'
        );
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        setReflectionError(data?.error || '生成失败，请稍后重试。');
        return;
      }
      const reflection = String(data.reflection || '').trim();
      setLatestReflection(reflection);
      if (reflection) {
        await onSaveReview({
          period,
          periodKey: periodInfo.periodKey,
          totalMinutes: periodInfo.totalMinutes,
          sessionCount: periodInfo.filtered.length,
          reflection,
        });
      }
    } catch {
      setReflectionError('网络错误，请检查连接后重试。');
    } finally {
      setGeneratingReflection(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">专注计时与复盘</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          关联待办开始沉浸计时，自动生成小票式时间复盘与热力回顾
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_0.92fr] gap-6 items-start">
        {/* Left: Timer Panel */}
        <section className="rounded-3xl bg-surface border border-line p-6 sm:p-8 flex flex-col items-center">
          {/* Mode Switch */}
          <div className="flex items-center gap-1 rounded-xl bg-surface-subtle p-1">
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setMode('countdown');
              }}
              className={`h-9 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'countdown'
                  ? 'bg-accent text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              倒计时
            </button>
            <button
              type="button"
              onClick={() => {
                setIsRunning(false);
                setMode('stopwatch');
              }}
              className={`h-9 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'stopwatch'
                  ? 'bg-accent text-white'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              正计时
            </button>
          </div>

          {/* Ambient Ring */}
          <div className="relative mt-8 flex h-60 w-60 items-center justify-center">
            <svg className="h-60 w-60 -rotate-90" viewBox="0 0 240 240">
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                className="stroke-line-strong"
                strokeWidth="10"
              />
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="none"
                className="stroke-accent transition-all duration-300"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-5xl font-semibold tracking-tight text-ink tabular-nums">
                {mm}:{ss}
              </span>
              <span className="mt-2 max-w-[150px] truncate text-xs text-ink-secondary">
                {isRunning ? '正在专注' : mode === 'countdown' ? `${durationMin} 分钟番茄` : '自由计时'}
              </span>
            </div>
          </div>

          {mode === 'countdown' && (
            <div className="mt-6 flex items-center gap-2">
              {PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => handleSelectPreset(min)}
                  className={`h-9 rounded-xl px-3.5 font-mono text-xs font-medium tabular-nums transition-colors ${
                    durationMin === min
                      ? 'bg-accent/15 text-accent border border-accent/45'
                      : 'bg-surface-elevated text-ink-secondary hover:text-ink border border-transparent'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          )}

          {/* Task Linkage */}
          <div className="mt-6 w-full max-w-md space-y-3">
            {activeTodos.length > 0 && (
              <select
                value={selectedSparkId}
                onChange={(e) => {
                  const id = e.target.value;
                  setSelectedSparkId(id);
                  const found = activeTodos.find((t) => t.id === id);
                  if (found) setTaskTitle(found.title);
                  else onClearLinkedSpark();
                }}
                className="h-10 w-full rounded-xl bg-surface-subtle border border-line px-3 text-xs text-ink focus:border-accent focus:outline-none"
              >
                <option value="">不关联待办（自由专注）</option>
                {activeTodos.map((t) => (
                  <option key={t.id} value={t.id}>
                    {SCENE_MAP[t.category].label} · {t.title}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="专注主题，例如：整理项目方案"
              className="h-10 w-full rounded-xl bg-surface-subtle border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="可选：一句话记录本次收获"
              className="h-10 w-full rounded-xl bg-surface-subtle border border-line px-3.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />
          </div>

          {/* Primary Controls */}
          <div className="mt-6 flex w-full max-w-md items-center gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface-elevated text-ink-secondary hover:text-ink transition-colors"
              aria-label="重置计时"
            >
              <RotateCcw size={18} />
            </button>
            <button
              type="button"
              onClick={() => setIsRunning((r) => !r)}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-hover transition-colors"
            >
              {isRunning ? <Pause size={18} /> : <Play size={18} />}
              {isRunning ? '暂停专注' : '开始专注'}
            </button>
            <button
              type="button"
              disabled={savingSession}
              onClick={handleCommitSession}
              className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl bg-surface-elevated border border-line px-4 text-xs font-medium text-ink hover:opacity-85 disabled:opacity-60 transition-opacity whitespace-nowrap"
              title="保存本次专注记录"
            >
              {savingSession ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              记入小票
            </button>
          </div>

          <div className="mt-5 w-full max-w-md">
            <div className="flex items-center justify-between text-xs text-ink-secondary">
              <span>今日目标进度</span>
              <span className="font-mono tabular-nums">
                {todayMinutes} / {dailyGoalMin} min
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{
                  width: `${Math.min(100, Math.round((todayMinutes / Math.max(10, dailyGoalMin)) * 100))}%`,
                }}
              />
            </div>
          </div>
        </section>

        {/* Right: Thermal Receipt Review + Heatmap */}
        <section className="space-y-5">
          {/* Period Switch */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-1 rounded-xl bg-surface border border-line p-1">
              {(['day', 'week', 'month'] as ReviewPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setPeriod(p);
                    setLatestReflection('');
                    setReflectionError('');
                  }}
                  className={`h-8 rounded-lg px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    period === p
                      ? 'bg-accent text-white'
                      : 'text-ink-secondary hover:text-ink'
                  }`}
                >
                  {p === 'day' ? '日复盘' : p === 'week' ? '周复盘' : '月复盘'}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={generatingReflection}
              onClick={handleGenerateReflection}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface border border-line px-3.5 text-xs font-medium text-ink hover:border-accent/60 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {generatingReflection ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ReceiptText size={14} />
              )}
              生成 AI 结语
            </button>
          </div>

          {reflectionError && (
            <div className="rounded-xl bg-[#FF7575]/12 border border-[#FF7575]/30 px-4 py-2.5 text-xs text-rose-600 dark:text-[#FFA3A3]">
              {reflectionError}
            </div>
          )}

          {/* Thermal Receipt Card */}
          <div className="mx-auto max-w-md drop-shadow-xl">
            <div className="receipt-perforation" />
            <div className="receipt-paper px-6 py-5 font-mono">
              <div className="text-center">
                <p className="text-sm font-bold tracking-widest text-[#14121B]">CUEBOX · 拾匣小票</p>
                <p className="mt-1 text-[11px] text-[#615C70]">
                  时间复盘单 · {periodInfo.periodLabel}
                </p>
              </div>

              <div className="my-4 border-t border-dashed border-[#C7C2B8]" />

              <div className="space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#595466]">专注总时长</span>
                  <span className="font-bold tabular-nums">{periodInfo.totalMinutes} MIN</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#595466]">专注次数</span>
                  <span className="font-bold tabular-nums">{periodInfo.filtered.length} 次</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#595466]">已完成待办</span>
                  <span className="font-bold tabular-nums">{completedTasksCount} 项</span>
                </div>
              </div>

              <div className="my-4 border-t border-dashed border-[#C7C2B8]" />

              <div className="space-y-2 text-xs">
                <p className="text-[11px] font-semibold text-[#595466]">投入分布</p>
                {periodInfo.topCategories.length === 0 ? (
                  <p className="text-[11px] text-[#7A7487]">本期暂无专注记录，点击左侧开始计入</p>
                ) : (
                  periodInfo.topCategories.map((cat) => (
                    <div key={cat.category} className="flex items-center justify-between">
                      <span className="text-[#23202E]">{cat.label}</span>
                      <span className="tabular-nums text-[#23202E]">{cat.minutes} MIN</span>
                    </div>
                  ))
                )}
              </div>

              {displayedReflection && (
                <>
                  <div className="my-4 border-t border-dashed border-[#C7C2B8]" />
                  <p className="font-sans text-xs leading-relaxed text-[#2F2B3D]">
                    {displayedReflection}
                  </p>
                </>
              )}

              <div className="my-4 border-t border-dashed border-[#C7C2B8]" />

              {/* Decorative minimalist receipt barcode lines */}
              <div className="flex h-8 items-stretch justify-center gap-[2px] opacity-80">
                {[3, 1, 2, 1, 4, 1, 2, 2, 1, 3, 1, 1, 2, 4, 1, 2, 1, 3, 1, 2, 1, 1, 3, 2].map(
                  (w, idx) => (
                    <span
                      key={idx}
                      className="bg-[#1C1926]"
                      style={{ width: `${w}px` }}
                      aria-hidden="true"
                    />
                  )
                )}
              </div>
              <p className="mt-2 text-center text-[10px] tracking-widest text-[#767084]">
                {periodInfo.periodKey}
              </p>
            </div>
            <div className="receipt-perforation-bottom" />
          </div>

          {/* 12-Week Focus Heatmap */}
          <div className="rounded-3xl bg-surface border border-line p-5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-ink">近 12 周专注热力回顾</h3>
              <span className="font-mono text-xs text-ink-secondary tabular-nums">
                累计 {sessions.reduce((acc, s) => acc + s.durationMinutes, 0)} min
              </span>
            </div>
            <div className="mt-4 grid grid-cols-12 gap-1.5">
              {heatmapDays.map((day) => {
                const intensity =
                  day.minutes === 0
                    ? 'bg-surface-elevated'
                    : day.minutes < 25
                      ? 'bg-accent/30'
                      : day.minutes < 60
                        ? 'bg-accent/60'
                        : 'bg-accent';
                return (
                  <div
                    key={day.dateKey}
                    title={`${day.dateKey} · ${day.minutes} 分钟`}
                    className={`aspect-square rounded-[5px] ${intensity}`}
                  />
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-ink-muted">
              <span>少</span>
              <span className="h-2.5 w-2.5 rounded-[3px] bg-surface-elevated" />
              <span className="h-2.5 w-2.5 rounded-[3px] bg-accent/30" />
              <span className="h-2.5 w-2.5 rounded-[3px] bg-accent/60" />
              <span className="h-2.5 w-2.5 rounded-[3px] bg-accent" />
              <span>多</span>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
