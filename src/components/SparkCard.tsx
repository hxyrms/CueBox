import { useState } from 'react';
import { Check, Copy, Pin, Timer } from 'lucide-react';
import { SCENE_MAP } from '../constants/scenes';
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
        className="flex flex-col justify-between rounded-2xl bg-[#15131F] border border-white/8 p-4 hover:bg-[#1B1828] hover:border-white/14 active:scale-[0.985] transition-all cursor-pointer min-w-[210px] sm:min-w-0 focus-visible:outline-2 focus-visible:outline-[#6F68F5]"
      >
        <div className="flex items-start justify-between gap-2">
          <SceneIcon category={item.category} size="sm" />
          {item.primaryCode && (
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white/7 px-2.5 text-[11px] font-medium text-[#D6D2E6] hover:bg-white/12 transition-colors whitespace-nowrap shrink-0"
              title="复制关键码"
            >
              {copied ? <Check size={12} className="text-[#4AD09B]" /> : <Copy size={12} />}
              {copied ? '已复制' : '复制'}
            </button>
          )}
        </div>

        <div className="mt-3">
          {item.primaryCode ? (
            <p className="font-mono text-xl font-semibold tracking-tight text-[#F4F3F8] tabular-nums truncate">
              {item.primaryCode}
            </p>
          ) : (
            <p className="text-sm font-semibold text-[#F4F3F8] truncate">{item.title}</p>
          )}
          <p className="mt-1 text-xs text-[#A29DB6] truncate">
            {item.primaryCode ? item.title : item.summary || scene.label}
          </p>
        </div>

        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#78738B] truncate">
          <span>{scene.label}</span>
          {(item.location || item.timeText) && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{item.timeText || item.location}</span>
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
      className={`group rounded-2xl bg-[#15131F] border border-white/8 p-4 sm:p-5 hover:bg-[#1A1726] hover:border-white/14 transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6F68F5] ${
        isCompleted || isArchived ? 'opacity-65' : ''
      }`}
    >
      <div className="flex items-start gap-3.5">
        {item.category === 'todo' && !isArchived ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleComplete(item);
            }}
            className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
              isCompleted
                ? 'bg-[#4AD09B]/20 border-[#4AD09B]/50 text-[#4AD09B]'
                : 'bg-white/4 border-white/15 text-transparent hover:border-[#4AD09B]/60'
            }`}
            aria-label={isCompleted ? '标记未完成' : '标记完成'}
          >
            <Check size={16} strokeWidth={2.5} />
          </button>
        ) : (
          <SceneIcon category={item.category} size="md" />
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h3
                className={`text-[15px] font-semibold leading-snug text-[#F4F3F8] ${
                  isCompleted ? 'line-through text-[#9B97AE]' : ''
                }`}
              >
                {item.title}
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#9B97AE]">
                <span>{scene.label}</span>
                {item.priority === 'high' && !isCompleted && !isArchived && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#FF8A8A]">优先</span>
                  </>
                )}
                {isCompleted && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#4AD09B]">已完成</span>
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
                    <span className="tabular-nums">{item.timeText}</span>
                  </>
                )}
              </div>
            </div>

            {item.primaryCode && (
              <button
                type="button"
                onClick={handleCopy}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0E0D16] border border-white/8 px-3 py-1.5 font-mono text-sm font-semibold text-[#F4F3F8] tabular-nums hover:border-[#6F68F5]/50 transition-colors"
                title="点击复制"
              >
                <span>{item.primaryCode}</span>
                {copied ? (
                  <Check size={13} className="text-[#4AD09B]" />
                ) : (
                  <Copy size={13} className="text-[#9B97AE]" />
                )}
              </button>
            )}
          </div>

          {item.summary && (
            <p className="mt-2 text-xs leading-relaxed text-[#A29DB6] line-clamp-2">
              {item.summary}
            </p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#78738B] min-w-0">
              {item.location && <span className="truncate max-w-[200px]">{item.location}</span>}
              {item.location && item.seatOrSlot && <span aria-hidden="true">·</span>}
              {item.seatOrSlot && <span>{item.seatOrSlot}</span>}
              {item.focusMinutes > 0 && (
                <>
                  {(item.location || item.seatOrSlot) && <span aria-hidden="true">·</span>}
                  <span className="tabular-nums text-[#8C86FF]">
                    已专注 {item.focusMinutes} 分钟
                  </span>
                </>
              )}
            </div>

            {!isArchived && (
              <div className="flex items-center gap-1 shrink-0">
                {onStartFocus && !isCompleted && (item.category === 'todo' || item.category === 'schedule') && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onStartFocus(item);
                    }}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#6F68F5]/14 px-2.5 text-xs font-medium text-[#9B95FF] hover:bg-[#6F68F5]/24 transition-colors whitespace-nowrap"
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
                      ? 'bg-[#6F68F5]/16 text-[#9B95FF]'
                      : 'text-[#78738B] hover:bg-white/8 hover:text-[#F4F3F8]'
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
