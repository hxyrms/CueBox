import { useEffect, useState } from 'react';
import {
  Archive,
  Calendar,
  CalendarPlus,
  Check,
  Copy,
  Pin,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { SCENE_MAP } from '../constants/scenes';
import { formatFriendlyTime } from '../lib/dateUtils';
import { downloadIcsFile, itemHasCalendarDate } from '../lib/reminders';
import type { SparkItem } from '../types';
import { DateTimeField } from './DateTimeField';
import { SceneIcon } from './SceneIcon';

interface SparkDetailModalProps {
  item: SparkItem | null;
  onClose: () => void;
  onToggleComplete: (item: SparkItem) => void;
  onTogglePin: (item: SparkItem) => void;
  onArchive: (item: SparkItem) => void;
  onDelete: (item: SparkItem) => void;
  onStartFocus: (item: SparkItem) => void;
  onUpdateTime?: (item: SparkItem, nextTimeText: string) => Promise<void> | void;
}

export function SparkDetailModal({
  item,
  onClose,
  onToggleComplete,
  onTogglePin,
  onArchive,
  onDelete,
  onStartFocus,
  onUpdateTime,
}: SparkDetailModalProps) {
  const [copiedKey, setCopiedKey] = useState<'code' | 'raw' | null>(null);
  const [editingTime, setEditingTime] = useState(false);
  const [draftTime, setDraftTime] = useState('');
  const [icsExported, setIcsExported] = useState(false);

  useEffect(() => {
    setCopiedKey(null);
    setEditingTime(false);
    setDraftTime(item?.timeText || '');
    setIcsExported(false);
  }, [item?.id, item?.timeText]);

  if (!item) return null;
  const scene = SCENE_MAP[item.category];
  const isArchived = item.status === 'archived';
  const isCompleted = item.status === 'completed';

  const copyText = async (value: string, key: 'code' | 'raw') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/72 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-surface border border-line overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <SceneIcon category={item.category} size="md" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-ink leading-snug">
                {item.title}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-secondary">
                <span>{scene.label}</span>
                {item.provider && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{item.provider}</span>
                  </>
                )}
                {isArchived && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>已归档</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-elevated hover:text-ink transition-colors"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {item.primaryCode && (
            <div className="flex flex-col items-center rounded-2xl bg-surface-subtle border border-line p-5">
              <div className="rounded-2xl bg-white border border-line p-3">
                <QRCodeSVG
                  value={item.primaryCode}
                  size={132}
                  bgColor="#FFFFFF"
                  fgColor="#111018"
                  level="M"
                />
              </div>
              <p className="mt-4 font-mono text-2xl font-bold tracking-wider text-ink tabular-nums">
                {item.primaryCode}
              </p>
              {item.secondaryInfo && (
                <p className="mt-1 text-xs text-ink-secondary">{item.secondaryInfo}</p>
              )}
              <button
                type="button"
                onClick={() => copyText(item.primaryCode, 'code')}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-surface border border-line px-4 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors"
              >
                {copiedKey === 'code' ? (
                  <>
                    <Check size={14} className="text-emerald-600 dark:text-[#4AD09B]" />
                    已复制关键码
                  </>
                ) : (
                  <>
                    <Copy size={14} />
                    复制关键码
                  </>
                )}
              </button>
            </div>
          )}

          {item.summary && (
            <div>
              <p className="text-xs text-ink-muted">关键摘要</p>
              <p className="mt-1.5 text-sm leading-relaxed text-ink">{item.summary}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className={`rounded-xl bg-surface-subtle border border-line p-3.5 ${editingTime ? 'sm:col-span-2' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-ink-muted inline-flex items-center gap-1">
                  <Calendar size={11} />
                  时间 / 日历日期
                </p>
                {onUpdateTime && !isArchived && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTime(item.timeText || '');
                      setEditingTime((v) => !v);
                    }}
                    className="text-[11px] font-medium text-accent hover:opacity-80 transition-opacity"
                  >
                    {editingTime ? '取消' : item.timeText ? '修改' : '设置日期'}
                  </button>
                )}
              </div>
              {editingTime ? (
                <div className="mt-2.5 space-y-2.5">
                  <DateTimeField value={draftTime} onChange={setDraftTime} />
                  <button
                    type="button"
                    onClick={async () => {
                      await onUpdateTime?.(item, draftTime);
                      setEditingTime(false);
                    }}
                    className="h-9 rounded-lg bg-accent px-4 text-xs font-medium text-white hover:bg-accent-hover transition-colors"
                  >
                    保存时间
                  </button>
                </div>
              ) : (
                <div className="mt-1 space-y-2">
                  <p className="font-medium text-ink tabular-nums">
                    {item.timeText ? formatFriendlyTime(item.timeText) : '未设置（默认按创建日归档）'}
                  </p>
                  {itemHasCalendarDate(item) && !isArchived && (
                    <button
                      type="button"
                      onClick={() => {
                        const ok = downloadIcsFile(item, 15);
                        if (ok) {
                          setIcsExported(true);
                          window.setTimeout(() => setIcsExported(false), 2400);
                        }
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-surface border border-line px-2.5 text-[11px] font-medium text-ink hover:border-accent/50 hover:text-accent transition-colors whitespace-nowrap"
                    >
                      {icsExported ? (
                        <>
                          <Check size={12} className="text-emerald-600 dark:text-[#4AD09B]" />
                          已生成 .ics（提前15分钟提醒）
                        </>
                      ) : (
                        <>
                          <CalendarPlus size={12} />
                          加入系统日历（提醒）
                        </>
                      )}
                    </button>
                  )}
                </div>
              )}
            </div>
            {item.location && (
              <div className="rounded-xl bg-surface-subtle border border-line p-3.5">
                <p className="text-[11px] text-ink-muted">地点</p>
                <p className="mt-1 font-medium text-ink">{item.location}</p>
              </div>
            )}
            {item.seatOrSlot && (
              <div className="rounded-xl bg-surface-subtle border border-line p-3.5">
                <p className="text-[11px] text-ink-muted">座位 / 区域</p>
                <p className="mt-1 font-medium text-ink">{item.seatOrSlot}</p>
              </div>
            )}
            {item.expiresText && (
              <div className="rounded-xl bg-surface-subtle border border-line p-3.5">
                <p className="text-[11px] text-ink-muted">有效期提示</p>
                <p className="mt-1 font-medium text-amber-600 dark:text-[#F5C45E]">{formatFriendlyTime(item.expiresText)}</p>
              </div>
            )}
          </div>

          {item.rawText && (
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-ink-muted">原始内容</p>
                <button
                  type="button"
                  onClick={() => copyText(item.rawText, 'raw')}
                  className="text-xs text-ink-secondary hover:text-ink transition-colors"
                >
                  {copiedKey === 'raw' ? '已复制' : '复制原文'}
                </button>
              </div>
              <p className="mt-1.5 rounded-xl bg-surface-subtle border border-line p-3.5 text-xs leading-relaxed text-ink-secondary whitespace-pre-wrap break-words">
                {item.rawText}
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-line bg-surface px-5 py-4 pb-safe sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {!isArchived && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onToggleComplete(item);
                    onClose();
                  }}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-semibold text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  <Check size={14} />
                  {isCompleted ? '恢复待办' : '标记完成'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onStartFocus(item);
                    onClose();
                  }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-surface-elevated border border-line px-3.5 text-xs font-medium text-ink hover:opacity-85 transition-opacity whitespace-nowrap"
                >
                  <Timer size={14} />
                  专注
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePin(item)}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    item.pinned
                      ? 'bg-accent/15 text-accent'
                      : 'bg-surface-elevated text-ink-secondary hover:text-ink'
                  }`}
                  aria-label="置顶"
                >
                  <Pin size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onArchive(item);
                    onClose();
                  }}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-surface-elevated text-ink-secondary hover:text-ink transition-colors"
                  aria-label="归档"
                  title="归档"
                >
                  <Archive size={15} />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                onDelete(item);
                onClose();
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/12 text-rose-600 dark:text-[#FF8A8A] hover:bg-rose-500/20 transition-colors"
              aria-label="删除"
              title="删除"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
