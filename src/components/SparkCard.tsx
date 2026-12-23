import { useState } from 'react';
import { Check, Copy, Pin, Timer } from 'lucide-react';
import { SCENE_MAP } from '../constants/scenes';
import { formatFriendlyTime } from '../lib/dateUtils';
import type { SparkItem } from '../types';
import { SceneIcon } from './SceneIcon';

interface SparkCardProps {
  item: SparkItem;
  onOpen: (item: SparkItem) => void;
  onToggleComplete: (item: SparkItem) => void;
  onTogglePin: (item: SparkItem) => void;
  onStartFocus?: (item: SparkItem) => void;
  compact?: boolean;
}

export function SparkCard({
  item,
  onOpen,
  onToggleComplete,
  onTogglePin,
  onStartFocus,
  compact = false,
}: SparkCardProps) {
  const [copied, setCopied] = useState(false);
  const scene = SCENE_MAP[item.category];
  const isCompleted = item.status === 'completed';
  const isArchived = item.status === 'archived';

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const val = item.primaryCode || item.title;
    try {
      await navigator.clipboard.writeText(val);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard denial
    }
  };

  if (compact) {
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => onOpen(item)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen(item);
          }
        }}
        className="flex flex-col justify-between rounded-2xl bg-surface border border-line p-4 hover:bg-surface-elevated hover:border-line-strong active:scale-[0.985] transition-all cursor-pointer min-w-[210px] sm:min-w-0 focus-visible:outline-2 focus-visible:outline-accent"
      >
        <div className="flex items-start justify-between gap-2">
          <SceneIcon category={item.category} size="sm" />
          {item.primaryCode && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-surface-elevated border border-line px-2.5 text-[11px] font-medium text-ink hover:border-line-strong transition-colors whitespace-nowrap shrink-0"
              title="复制关键码"
            >
              {copied ? <Check size={12} className="text-emerald-600 dark:text-[#4AD09B]" /> : <Copy size={12} />}
              {copied ? '已复制' : '复制'}
            </button>
          )}
        </div>

        <div className="mt-3">
          {item.primaryCode ? (
            <p className="font-mono text-xl font-semibold tracking-tight text-ink tabular-nums truncate">
              {item.primaryCode}
            </p>
          ) : (
            <p className="text-sm font-semibold text-ink truncate">{item.title}</p>
          )}
          <p className="mt-1 text-xs text-ink-secondary truncate">
            {item.primaryCode ? item.title : item.summary || scene.label}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-muted truncate">
          <span>{scene.label}</span>
          {(item.location || item.timeText) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{item.timeText ? formatFriendlyTime(item.timeText) : item.location}</span>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(item);
        }
      }}
      className={`group flex h-full flex-col rounded-2xl bg-surface border border-line p-4 sm:p-5 hover:border-line-strong transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-accent ${
        isCompleted || isArchived ? 'opacity-65' : ''
      }`}
    >
      <div className="flex flex-1 items-start gap-3.5">
        {item.category === 'todo' && !isArchived ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleComplete(item);
            }}
            className="shrink-0 rounded-xl transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-accent"
            aria-label={isCompleted ? '标记未完成' : '标记完成'}
            title={isCompleted ? '点击恢复未完成' : '点击标记完成'}
          >
            {isCompleted ? (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-600 dark:text-[#4AD09B]">
                <Check size={20} strokeWidth={2.5} />
              </div>
            ) : (
              <SceneIcon category="todo" size="md" className="hover:brightness-110 transition-all" />
            )}
          </button>
        ) : (
          <SceneIcon category={item.category} size="md" />
        )}

        <div className="flex min-w-0 flex-1 flex-col self-stretch">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3
                className={`text-[15px] font-semibold leading-snug text-ink ${
                  isCompleted ? 'line-through text-ink-muted' : ''
                }`}
              >
                {item.title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-secondary">
                <span>{scene.label}</span>
                {item.priority === 'high' && !isCompleted && !isArchived && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-600 dark:text-[#FF8A8A]">优先</span>
                  </>
                )}
                {isCompleted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-600 dark:text-[#4AD09B]">已完成</span>
                  </>
                )}
                {isArchived && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>已归档</span>
                  </>
                )}
                {item.provider && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.provider}</span>
                  </>
                )}
                {item.timeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatFriendlyTime(item.timeText)}</span>
                  </>
                )}
              </div>
            </div>

            {item.primaryCode && (
              <button
                type="button"
                onClick={handleCopy}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-surface-subtle border border-line px-3 py-1.5 font-mono text-sm font-semibold text-ink tabular-nums hover:border-accent/50 transition-colors"
                title="点击复制"
              >
                <span>{item.primaryCode}</span>
                {copied ? (
                  <Check size={13} className="text-emerald-600 dark:text-[#4AD09B]" />
                ) : (
                  <Copy size={13} className="text-ink-secondary" />
                )}
              </button>
            )}
          </div>

          {item.summary && (
            <p className="mt-2 text-xs leading-relaxed text-ink-secondary line-clamp-2">
              {item.summary}
            </p>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-muted min-w-0">
              {item.location && <span className="truncate max-w-[200px]">{item.location}</span>}
              {item.location && item.seatOrSlot && <span aria-hidden="true">·</span>}
              {item.seatOrSlot && <span>{item.seatOrSlot}</span>}
              {item.focusMinutes > 0 && (
                <>
                  {(item.location || item.seatOrSlot) && <span aria-hidden="true">·</span>}
                  <span className="tabular-nums text-accent">
                    已专注 {item.focusMinutes} 分钟
                  </span>
                </>
              )}
            </div>

            {!isArchived && (
              <div className="flex items-center gap-1.5 shrink-0">
                {item.category === 'todo' && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleComplete(item);
                    }}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      isCompleted
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-[#4AD09B] hover:bg-emerald-500/22'
                        : 'bg-surface-elevated border border-line text-ink-secondary hover:text-ink hover:border-line-strong'
                    }`}
                  >
                    <Check size={13} />
                    {isCompleted ? '已完成' : '完成'}
                  </button>
                )}
                {onStartFocus && !isCompleted && (item.category === 'todo' || item.category === 'schedule') && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartFocus(item);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-accent/12 px-2.5 text-xs font-medium text-accent hover:bg-accent/20 transition-colors whitespace-nowrap"
                  >
                    <Timer size={13} />
                    专注
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(item);
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                    item.pinned
                      ? 'bg-accent/15 text-accent'
                      : 'text-ink-muted hover:bg-surface-elevated hover:text-ink'
                  }`}
                  aria-label={item.pinned ? '取消置顶' : '置顶到速览'}
                  title={item.pinned ? '取消置顶' : '置顶到速览'}
                >
                  <Pin size={14} />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
