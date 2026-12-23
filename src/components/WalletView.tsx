import { useMemo, useState } from 'react';
import { Check, Copy, Plus, Ticket } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { SCENE_MAP, WALLET_CATEGORIES } from '../constants/scenes';
import type { SparkCategory, SparkItem } from '../types';
import { SceneIcon } from './SceneIcon';

interface WalletViewProps {
  items: SparkItem[];
  onOpenDetail: (item: SparkItem) => void;
  onToggleComplete: (item: SparkItem) => void;
  onOpenCapture: () => void;
}

export function WalletView({
  items,
  onOpenDetail,
  onToggleComplete,
  onOpenCapture,
}: WalletViewProps) {
  const [filterCat, setFilterCat] = useState<'all' | SparkCategory>('all');
  const [showUsed, setShowUsed] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const walletItems = useMemo(() => {
    return items.filter((item) => {
      if (!WALLET_CATEGORIES.includes(item.category) && !item.primaryCode) return false;
      if (!showUsed && item.status !== 'active') return false;
      if (filterCat !== 'all' && item.category !== filterCat) return false;
      return true;
    });
  }, [items, filterCat, showUsed]);

  const handleCopy = async (e: React.MouseEvent, item: SparkItem) => {
    e.stopPropagation();
    const val = item.primaryCode || item.title;
    try {
      await navigator.clipboard.writeText(val);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink">票夹与取件码</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            出示二维码或一键复制取件码、取餐号、车次与演出票据
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUsed((prev) => !prev)}
          className={`inline-flex h-9 items-center self-start rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
            showUsed
              ? 'bg-accent/15 text-accent'
              : 'bg-surface border border-line text-ink-secondary hover:text-ink'
          }`}
        >
          {showUsed ? '正在显示已核销' : '显示已核销 / 归档'}
        </button>
      </div>

      {/* Category Filter Bar */}
      <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
        <button
          type="button"
          onClick={() => setFilterCat('all')}
          className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
            filterCat === 'all'
              ? 'bg-accent text-white'
              : 'bg-surface text-ink-secondary hover:text-ink border border-line'
          }`}
        >
          全部票码
        </button>
        {WALLET_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setFilterCat(cat)}
            className={`h-9 shrink-0 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
              filterCat === cat
                ? 'bg-accent text-white'
                : 'bg-surface text-ink-secondary hover:text-ink border border-line'
            }`}
          >
            {SCENE_MAP[cat].label}
          </button>
        ))}
      </div>

      {walletItems.length === 0 ? (
        <div className="rounded-3xl bg-surface border border-line px-6 py-16 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-elevated text-ink-secondary">
            <Ticket size={22} />
          </div>
          <h3 className="mt-4 text-base font-semibold text-ink">暂无可展示的票券或取码</h3>
          <p className="mt-1.5 text-sm text-ink-secondary">
            粘贴快递短信、咖啡取餐截图或 12306 行程通知，AI 会自动收纳到这里
          </p>
          <button
            type="button"
            onClick={onOpenCapture}
            className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors"
          >
            <Plus size={16} />
            识别一条票码
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {walletItems.map((item) => {
            const scene = SCENE_MAP[item.category];
            const isUsed = item.status !== 'active';
            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenDetail(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpenDetail(item);
                  }
                }}
                className={`flex flex-col rounded-3xl bg-surface border border-line overflow-hidden hover:border-line-strong transition-all cursor-pointer ${
                  isUsed ? 'opacity-55' : ''
                }`}
              >
                {/* Pass Header */}
                <div className="flex items-start justify-between gap-3 p-5 pb-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <SceneIcon category={item.category} size="md" />
                    <div className="min-w-0">
                      <p className="text-xs text-ink-secondary">
                        {scene.label}
                        {item.provider ? ` · ${item.provider}` : ''}
                      </p>
                      <h3 className="mt-0.5 text-[15px] font-semibold text-ink truncate">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                </div>

                {/* Perforated Divider */}
                <div className="relative flex items-center px-5">
                  <div className="absolute -left-2.5 h-5 w-5 rounded-full bg-canvas border-r border-line" />
                  <div className="w-full border-t border-dashed border-line-strong" />
                  <div className="absolute -right-2.5 h-5 w-5 rounded-full bg-canvas border-l border-line" />
                </div>

                {/* Pass Body with Scannable QR & Big Code */}
                <div className="flex flex-1 items-center justify-between gap-4 p-5 pt-4">
                  <div className="min-w-0 flex-1 space-y-2">
                    <div>
                      <p className="text-[11px] text-ink-muted">核销码 / 编号</p>
                      <p className="mt-0.5 font-mono text-2xl font-bold tracking-tight text-ink tabular-nums break-all">
                        {item.primaryCode || '—'}
                      </p>
                    </div>
                    <div className="space-y-0.5 text-xs text-ink-secondary">
                      {item.seatOrSlot && <p>{item.seatOrSlot}</p>}
                      {item.timeText && <p className="tabular-nums">{item.timeText}</p>}
                      {item.location && <p className="truncate text-ink-muted">{item.location}</p>}
                    </div>
                  </div>

                  {item.primaryCode && (
                    <div className="shrink-0 rounded-2xl bg-white border border-line p-2">
                      <QRCodeSVG
                        value={item.primaryCode}
                        size={72}
                        bgColor="#FFFFFF"
                        fgColor="#121118"
                        level="L"
                      />
                    </div>
                  )}
                </div>

                {/* Pass Footer Actions */}
                <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-subtle px-4 py-3">
                  <button
                    type="button"
                    onClick={(e) => handleCopy(e, item)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-surface border border-line px-3.5 text-xs font-medium text-ink hover:bg-surface-elevated transition-colors whitespace-nowrap"
                  >
                    {copiedId === item.id ? (
                      <>
                        <Check size={13} className="text-emerald-600 dark:text-[#4AD09B]" />
                        已复制
                      </>
                    ) : (
                      <>
                        <Copy size={13} />
                        复制编号
                      </>
                    )}
                  </button>

                  {item.status !== 'archived' && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleComplete(item);
                      }}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium text-ink-secondary hover:bg-surface-elevated hover:text-ink transition-colors whitespace-nowrap"
                    >
                      <Check size={13} />
                      {item.status === 'completed' ? '恢复有效' : '标记已用'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
