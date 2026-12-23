import { useState } from 'react';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { SCENE_MAP } from '../constants/scenes';
import type { ManageAction, SparkItem } from '../types';
import { SceneIcon } from './SceneIcon';

interface ManageModalProps {
  open: boolean;
  items: SparkItem[];
  onClose: () => void;
  onApplyActions: (actions: ManageAction[]) => Promise<void>;
}

const EXAMPLE_COMMANDS = [
  '把未完成的待办统一改到明天',
  '置顶所有取件码和取餐码',
  '把已完成的卡片全部归档',
  '把高优先级事项标为优先并置顶',
];

interface PlannedAction extends ManageAction {
  selected: boolean;
}

export function ManageModal({
  open,
  items,
  onClose,
  onApplyActions,
}: ManageModalProps) {
  const [command, setCommand] = useState('');
  const [summary, setSummary] = useState('');
  const [planned, setPlanned] = useState<PlannedAction[]>([]);
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const itemMap = new Map(items.map((i) => [i.id, i]));

  const handlePlan = async () => {
    if (!command.trim()) {
      setError('请输入一条管理指令，或点击下方示例。');
      return;
    }
    setError('');
    setLoading(true);
    setPlanned([]);
    setSummary('');

    try {
      const resp = await fetch('/api/manage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          command: command.trim(),
          items: items.slice(0, 80).map((i) => ({
            id: i.id,
            title: i.title,
            category: i.category,
            status: i.status,
            pinned: i.pinned,
            priority: i.priority,
            timeText: i.timeText,
          })),
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setError('当前为纯静态部署环境（如 GitHub Pages），AI 批量管理需要配合服务端部署使用。');
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || '指令解析失败，请重试。');
        return;
      }
      const actions = Array.isArray(data.actions) ? data.actions : [];
      setSummary(String(data.summary || ''));
      if (actions.length === 0) {
        setError('没有找到需要调整的卡片，请换一种更具体的描述。');
        return;
      }
      setPlanned(actions.map((a: ManageAction) => ({ ...a, selected: true })));
    } catch {
      setError('网络请求失败，请检查连接后重试。');
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    const selected = planned.filter((a) => a.selected);
    if (selected.length === 0) {
      setError('请至少勾选一项要执行的变更。');
      return;
    }
    setApplying(true);
    setError('');
    try {
      await onApplyActions(selected.map(({ selected: _s, ...a }) => a));
      setCommand('');
      setSummary('');
      setPlanned([]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '执行失败，请重试。');
    } finally {
      setApplying(false);
    }
  };

  const actionLabel = (action: ManageAction['action']) => {
    if (action === 'complete') return '标记完成';
    if (action === 'archive') return '归档';
    if (action === 'delete') return '删除';
    return '更新属性';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-3xl sm:rounded-3xl bg-surface border border-line overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-ink">AI 批量管理</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              说一句批量改期、置顶或归档，执行前先预览确认
            </p>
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
          <div className="space-y-3">
            <textarea
              rows={3}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="例如：把逾期未完成的待办改到明天，或把所有取件码置顶…"
              className="w-full resize-none rounded-2xl bg-surface-subtle border border-line p-4 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
            />

            <div className="space-y-2">
              <p className="text-xs text-ink-muted">点击填入常用指令</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {EXAMPLE_COMMANDS.map((cmd) => (
                  <button
                    key={cmd}
                    type="button"
                    onClick={() => setCommand(cmd)}
                    className="rounded-xl bg-surface-elevated px-3.5 py-2.5 text-left text-xs text-ink hover:opacity-85 transition-opacity"
                  >
                    {cmd}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {summary && planned.length > 0 && (
            <div className="space-y-3 border-t border-line pt-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink">{summary}</p>
                <span className="text-xs text-ink-muted tabular-nums">
                  {planned.filter((p) => p.selected).length}/{planned.length}
                </span>
              </div>

              {planned.map((act) => {
                const target = itemMap.get(act.id);
                if (!target) return null;
                return (
                  <button
                    key={`${act.id}-${act.action}`}
                    type="button"
                    onClick={() =>
                      setPlanned((prev) =>
                        prev.map((p) =>
                          p.id === act.id ? { ...p, selected: !p.selected } : p
                        )
                      )
                    }
                    className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                      act.selected
                        ? 'bg-surface-elevated border-accent/45'
                        : 'bg-surface-subtle border-line opacity-55'
                    }`}
                  >
                    <span
                      className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        act.selected
                          ? 'bg-accent border-accent text-white'
                          : 'border-line-strong text-transparent'
                      }`}
                    >
                      <Check size={12} />
                    </span>
                    <SceneIcon category={target.category} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-ink truncate">{target.title}</p>
                      <p className="mt-0.5 text-xs text-ink-secondary">
                        {SCENE_MAP[target.category].label} · {actionLabel(act.action)} · {act.reason}
                      </p>
                      {act.patch.timeText && (
                        <p className="mt-1 text-xs text-accent">
                          新时间：{act.patch.timeText}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-[#FF7575]/12 border border-[#FF7575]/30 px-4 py-3 text-xs text-[#D94A4A] dark:text-[#FFA3A3]">
              {error}
            </div>
          )}
        </div>

        <div className="border-t border-line px-6 py-4 pb-safe bg-surface">
          {planned.length === 0 ? (
            <button
              type="button"
              disabled={loading}
              onClick={() => void handlePlan()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  正在生成变更预览…
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  预览变更计划
                </>
              )}
            </button>
          ) : (
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setPlanned([]);
                  setSummary('');
                }}
                className="h-11 rounded-xl bg-surface-elevated px-4 text-sm font-medium text-ink hover:opacity-85 transition-opacity"
              >
                重新输入
              </button>
              <button
                type="button"
                disabled={applying}
                onClick={() => void handleConfirm()}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors"
              >
                {applying ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    正在执行…
                  </>
                ) : (
                  `确认执行 ${planned.filter((p) => p.selected).length} 项变更`
                )}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
