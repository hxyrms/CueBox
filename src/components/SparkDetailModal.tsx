import { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  Copy,
  Pin,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { SCENE_MAP } from '../constants/scenes';
import type { SparkItem } from '../types';
import { SceneIcon } from './SceneIcon';

interface SparkDetailModalProps {
  item: SparkItem | null;
  onClose: () => void;
  onToggleComplete: (item: SparkItem) => void;
  onTogglePin: (item: SparkItem) => void;
  onArchive: (item: SparkItem) => void;
  onDelete: (item: SparkItem) => void;
  onStartFocus: (item: SparkItem) => void;
}

export function SparkDetailModal({
  item,
  onClose,
  onToggleComplete,
  onTogglePin,
  onArchive,
  onDelete,
  onStartFocus,
}: SparkDetailModalProps) {
  const [copiedKey, setCopiedKey] = useState<'code' | 'raw' | null>(null);

  useEffect(() => {
    setCopiedKey(null);
  }, [item?.id]);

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl sm:rounded-3xl bg-[#15131F] border border-white/10 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/8 px-6 py-5">
          <div className="flex items-center gap-3 min-w-0">
            <SceneIcon category={item.category} size="md" />
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-[#F4F3F8] leading-snug">
                {item.title}
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[#9B97AE]">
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
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#A29DB6] hover:bg-white/8 hover:text-white transition-colors"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {item.primaryCode && (
            <div className="flex flex-col items-center rounded-2xl bg-[#0D0C14] border border-white/8 p-5">
              <div className="rounded-2xl bg-white p-3">
                <QRCodeSVG
                  value={item.primaryCode}
                  size={132}
                  bgColor="#FFFFFF"
                  fgColor="#111018"
                  level="M"
                />
              </div>
              <p className="mt-4 font-mono text-2xl font-bold tracking-wider text-[#F4F3F8] tabular-nums">
                {item.primaryCode}
              </p>
              {item.secondaryInfo && (
                <p className="mt-1 text-xs text-[#A29DB6]">{item.secondaryInfo}</p>
              )}
              <button
                type="button"
                onClick={() => copyText(item.primaryCode, 'code')}
                className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-white/8 px-4 text-xs font-medium text-[#F4F3F8] hover:bg-white/14 transition-colors"
              >
                {copiedKey === 'code' ? (
                  <>
                    <Check size={14} className="text-[#4AD09B]" />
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
              <p className="text-xs text-[#78738B]">关键摘要</p>
              <p className="mt-1.5 text-sm leading-relaxed text-[#D6D2E6]">{item.summary}</p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            {item.timeText && (
              <div className="rounded-xl bg-[#0E0D16] p-3.5">
                <p className="text-[11px] text-[#78738B]">时间</p>
                <p className="mt-1 font-medium text-[#F4F3F8] tabular-nums">{item.timeText}</p>
              </div>
            )}
            {item.location && (
              <div className="rounded-xl bg-[#0E0D16] p-3.5">
                <p className="text-[11px] text-[#78738B]">地点</p>
                <p className="mt-1 font-medium text-[#F4F3F8]">{item.location}</p>
              </div>
            )}
            {item.seatOrSlot && (
              <div className="rounded-xl bg-[#0E0D16] p-3.5">
                <p className="text-[11px] text-[#78738B]">座位 / 区域</p>
                <p className="mt-1 font-medium text-[#F4F3F8]">{item.seatOrSlot}</p>
              </div>
            )}
            {item.expiresText && (
              <div className="rounded-xl bg-[#0E0D16] p-3.5">
                <p className="text-[11px] text-[#78738B]">有效期提示</p>
                <p className="mt-1 font-medium text-[#F5C45E]">{item.expiresText}</p>
              </div>
            )}
          </div>

          {item.rawText && (
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#78738B]">原始内容</p>
                <button
                  type="button"
                  onClick={() => copyText(item.rawText, 'raw')}
                  className="text-xs text-[#9B97AE] hover:text-white transition-colors"
                >
                  {copiedKey === 'raw' ? '已复制' : '复制原文'}
                </button>
              </div>
              <p className="mt-1.5 rounded-xl bg-[#0E0D16] p-3.5 text-xs leading-relaxed text-[#A29DB6] whitespace-pre-wrap break-words">
                {item.rawText}
              </p>
            </div>
          )}
        </div>

        <div className="border-t border-white/8 bg-[#12101B] px-5 py-4 pb-safe sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            {!isArchived && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onToggleComplete(item);
                    onClose();
                  }}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#6F68F5] px-4 text-xs font-semibold text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap"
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
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white/8 px-3.5 text-xs font-medium text-[#F4F3F8] hover:bg-white/14 transition-colors whitespace-nowrap"
                >
                  <Timer size={14} />
                  专注
                </button>
                <button
                  type="button"
                  onClick={() => onTogglePin(item)}
                  className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                    item.pinned
                      ? 'bg-[#6F68F5]/20 text-[#9B95FF]'
                      : 'bg-white/8 text-[#A29DB6] hover:text-white'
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
                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white/8 text-[#A29DB6] hover:text-white transition-colors"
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FF7575]/12 text-[#FF8A8A] hover:bg-[#FF7575]/20 transition-colors"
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
