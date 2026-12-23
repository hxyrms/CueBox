import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  ImagePlus,
  Loader2,
  Mic,
  PenLine,
  Square,
  Trash2,
  X,
  Check,
  Wand2,
} from 'lucide-react';
import { LIVE_CATEGORIES, SCENES, SCENE_MAP } from '../constants/scenes';
import {
  composeTimeText,
  extractDateKeyFromText,
  extractTimePart,
  formatFriendlyDateLabel,
} from '../lib/dateUtils';
import { parseQuickInput } from '../lib/localParser';
import type { SparkCategory, SparkDraft, SparkPriority } from '../types';
import { DateTimeField } from './DateTimeField';
import { SceneIcon } from './SceneIcon';

interface CaptureModalProps {
  open: boolean;
  initialText?: string;
  initialDateKey?: string;
  onClose: () => void;
  onSaveDrafts: (drafts: SparkDraft[]) => Promise<void>;
}

interface CandidateDraft extends SparkDraft {
  selected: boolean;
  tempId: string;
}

type CaptureMode = 'ai' | 'manual';
type FieldKey = 'title' | 'primaryCode' | 'timeText' | 'location' | 'seatOrSlot' | 'expiresText' | 'summary';

interface CategoryFieldSpec {
  key: FieldKey;
  label: string;
  placeholder: string;
  mono?: boolean;
  multiline?: boolean;
  half?: boolean;
  picker?: 'datetime' | 'date';
}

const CATEGORY_FIELDS: Record<SparkCategory, CategoryFieldSpec[]> = {
  todo: [
    { key: 'title', label: '待办内容', placeholder: '例如：发 Q4 预算稿给财务' },
    { key: 'timeText', label: '截止时间（可选，自动同步日历）', placeholder: '', picker: 'datetime' },
  ],
  schedule: [
    { key: 'title', label: '日程名称', placeholder: '例如：产品设计评审会' },
    { key: 'location', label: '地点（可选）', placeholder: '会议室 / 地址' },
    { key: 'timeText', label: '日期与时间（自动同步日历）', placeholder: '', picker: 'datetime' },
  ],
  note: [
    { key: 'title', label: '标题（可选）', placeholder: '例如：设计随想' },
    { key: 'summary', label: '内容', placeholder: '写下想法、摘抄或备忘…', multiline: true },
  ],
  pickup_parcel: [
    { key: 'primaryCode', label: '取件码', placeholder: '例如：4-2-3081', mono: true, half: true },
    { key: 'location', label: '驿站 / 货架', placeholder: '例如：南门菜鸟驿站', half: true },
  ],
  pickup_food: [
    { key: 'primaryCode', label: '取餐码', placeholder: '例如：B024', mono: true, half: true },
    { key: 'title', label: '门店 / 餐品', placeholder: '例如：瑞幸 生椰拿铁', half: true },
  ],
  parking: [
    { key: 'primaryCode', label: '楼层 / 车位号', placeholder: '例如：B2 · D048', mono: true, half: true },
    { key: 'location', label: '停车场 / 参考物', placeholder: '例如：合生汇 近3号梯', half: true },
  ],
  ride: [
    { key: 'primaryCode', label: '车牌号', placeholder: '例如：京A·8F291', mono: true, half: true },
    { key: 'location', label: '上车点', placeholder: '例如：国贸商城西门', half: true },
    { key: 'timeText', label: '预计到达 / 日期', placeholder: '', picker: 'datetime' },
  ],
  train: [
    { key: 'primaryCode', label: '车次', placeholder: '例如：G1234', mono: true, half: true },
    { key: 'seatOrSlot', label: '座位 / 检票口', placeholder: '例如：04车06F · 检票口12A', half: true },
    { key: 'timeText', label: '发车日期与时间', placeholder: '', picker: 'datetime' },
  ],
  flight: [
    { key: 'primaryCode', label: '航班号', placeholder: '例如：MU5102', mono: true, half: true },
    { key: 'seatOrSlot', label: '航站楼 / 登机口', placeholder: '例如：首都T2 · 登机口32', half: true },
    { key: 'timeText', label: '起飞日期与时间', placeholder: '', picker: 'datetime' },
  ],
  movie: [
    { key: 'title', label: '片名', placeholder: '例如：《星际穿越》IMAX' },
    { key: 'primaryCode', label: '取票码', placeholder: '6824 9103', mono: true },
    { key: 'timeText', label: '场次日期与时间', placeholder: '', picker: 'datetime' },
  ],
  concert: [
    { key: 'title', label: '演出名称', placeholder: '例如：冬日室内乐音乐会' },
    { key: 'seatOrSlot', label: '场馆 / 座位', placeholder: '一层5排12座' },
    { key: 'timeText', label: '演出日期与时间', placeholder: '', picker: 'datetime' },
  ],
  coupon: [
    { key: 'title', label: '券名 / 优惠', placeholder: '例如：喜茶 满50减15' },
    { key: 'primaryCode', label: '兑换码', placeholder: 'HEYTEA-88K2', mono: true },
    { key: 'expiresText', label: '有效期（自动提醒到日历）', placeholder: '', picker: 'date' },
  ],
  queue: [
    { key: 'primaryCode', label: '号牌', placeholder: '例如：A036', mono: true, half: true },
    { key: 'title', label: '门店 / 桌型', placeholder: '例如：海底捞 小桌', half: true },
  ],
  urgent: [
    { key: 'title', label: '通知内容', placeholder: '例如：3/4号楼明日停水检修' },
    { key: 'timeText', label: '生效日期与时间', placeholder: '', picker: 'datetime' },
  ],
};

const DEFAULT_ACTION_LABELS: Record<SparkCategory, string> = {
  todo: '开始专注',
  schedule: '查看日程',
  note: '复制内容',
  pickup_parcel: '复制取件码',
  pickup_food: '复制取餐码',
  parking: '复制车位号',
  ride: '复制车牌号',
  train: '复制车次',
  flight: '复制航班号',
  movie: '复制取票码',
  concert: '查看票券',
  coupon: '复制券码',
  queue: '复制号牌',
  urgent: '置顶提醒',
};

function isStaticHost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname.endsWith('.github.io');
}

const EMPTY_FIELDS: Record<FieldKey, string> = {
  title: '',
  primaryCode: '',
  timeText: '',
  location: '',
  seatOrSlot: '',
  expiresText: '',
  summary: '',
};

function buildFallbackTitle(cat: SparkCategory, fields: Record<FieldKey, string>): string {
  if (fields.title.trim()) return fields.title.trim();
  const code = fields.primaryCode.trim();
  const loc = fields.location.trim();
  const summary = fields.summary.trim();
  switch (cat) {
    case 'pickup_parcel':
      return loc || (code ? `快递取件 ${code}` : '快递包裹');
    case 'pickup_food':
      return code ? `取餐 ${code}` : '取餐自提';
    case 'parking':
      return loc ? `${loc}停车` : code ? `车位 ${code}` : '停车位置';
    case 'ride':
      return loc ? `打车 · ${loc}` : code ? `网约车 ${code}` : '打车行程';
    case 'train':
      return code ? `${code} 列车` : '火车票';
    case 'flight':
      return code ? `${code} 航班` : '机票';
    case 'queue':
      return code ? `排队 ${code}` : '排队叫号';
    case 'note':
      return summary.slice(0, 28) || '随手记';
    default:
      return code ? `${SCENE_MAP[cat].label} ${code}` : SCENE_MAP[cat].label;
  }
}

export function CaptureModal({
  open,
  initialText = '',
  initialDateKey = '',
  onClose,
  onSaveDrafts,
}: CaptureModalProps) {
  const [mode, setMode] = useState<CaptureMode>(() => (isStaticHost() ? 'manual' : 'ai'));
  const [staticApiError, setStaticApiError] = useState(false);

  // AI mode state
  const [text, setText] = useState(initialText);
  const [hintCategory, setHintCategory] = useState<SparkCategory | ''>('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageMimeType, setImageMimeType] = useState('');
  const [imageName, setImageName] = useState('');
  const [audioBase64, setAudioBase64] = useState('');
  const [audioMimeType, setAudioMimeType] = useState('');
  const [audioSeconds, setAudioSeconds] = useState(0);
  const [isRecording, setIsRecording] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const [transcript, setTranscript] = useState('');
  const [candidates, setCandidates] = useState<CandidateDraft[]>([]);
  const [clipboardMessage, setClipboardMessage] = useState('');

  // Quick / manual mode state
  const [quickLine, setQuickLine] = useState('');
  const [autoDetectedCat, setAutoDetectedCat] = useState<SparkCategory | null>(null);
  const [manualCategory, setManualCategory] = useState<SparkCategory>('todo');
  const [manualFields, setManualFields] = useState<Record<FieldKey, string>>(EMPTY_FIELDS);
  const [manualPriority, setManualPriority] = useState<SparkPriority>('normal');
  const [manualPinned, setManualPinned] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);

  const stopRecording = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  }, []);

  useEffect(() => {
    if (open) {
      setText(initialText);
      if (initialDateKey) {
        setMode('manual');
        setManualCategory((prev) =>
          prev === 'todo' || prev === 'schedule' ? prev : 'schedule'
        );
        setManualFields((prev) => ({
          ...prev,
          timeText: initialDateKey,
          expiresText: prev.expiresText || initialDateKey,
        }));
      } else if (isStaticHost()) {
        setMode('manual');
      }
      setError('');
      setStaticApiError(false);
      setClipboardMessage('');
    } else {
      stopRecording();
    }
  }, [open, initialText, initialDateKey, stopRecording]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!open) return null;

  const applyParsedLine = (raw: string) => {
    setQuickLine(raw);
    setError('');
    const parsed = parseQuickInput(raw);
    if (!parsed) {
      setAutoDetectedCat(null);
      return;
    }
    const now = new Date();
    const rawTimeStr = parsed.timeText || raw;
    const detectedDate = extractDateKeyFromText(rawTimeStr, now) || initialDateKey || '';
    const detectedHour = parsed.timeText ? extractTimePart(parsed.timeText) : '';
    const normalizedTime = detectedDate
      ? composeTimeText(detectedDate, detectedHour)
      : parsed.timeText || '';
    const rawExpDate = parsed.expiresText ? extractDateKeyFromText(parsed.expiresText, now) : null;
    const normalizedExp = rawExpDate ? `${rawExpDate} 到期` : parsed.expiresText || '';

    setAutoDetectedCat(parsed.category);
    setManualCategory(parsed.category);
    setManualPinned(LIVE_CATEGORIES.includes(parsed.category));
    setManualFields({
      title: parsed.title || '',
      primaryCode: parsed.primaryCode || '',
      timeText: normalizedTime,
      location: parsed.location || '',
      seatOrSlot: parsed.seatOrSlot || '',
      expiresText: normalizedExp,
      summary: parsed.summary || '',
    });
  };

  const handleSwitchMode = (nextMode: CaptureMode) => {
    setMode(nextMode);
    setError('');
    setStaticApiError(false);
    if (nextMode === 'manual') {
      stopRecording();
      if (text.trim() && !quickLine.trim()) {
        applyParsedLine(text.trim());
      } else if (hintCategory) {
        setManualCategory(hintCategory);
        setManualPinned(LIVE_CATEGORIES.includes(hintCategory));
      }
    }
  };

  const handlePickManualCategory = (cat: SparkCategory) => {
    setManualCategory(cat);
    setAutoDetectedCat(null);
    setManualPinned(LIVE_CATEGORIES.includes(cat));
  };

  const updateManualField = (key: FieldKey, value: string) => {
    setManualFields((prev) => ({ ...prev, [key]: value }));
  };

  const resetManualForm = () => {
    setQuickLine('');
    setAutoDetectedCat(null);
    setManualFields(EMPTY_FIELDS);
    setManualPriority('normal');
    setManualPinned(LIVE_CATEGORIES.includes(manualCategory));
    setShowMoreOptions(false);
    setError('');
  };

  const handlePasteQuick = async () => {
    setError('');
    try {
      const content = await navigator.clipboard.readText();
      if (content.trim()) {
        applyParsedLine(content.trim());
      } else {
        setError('剪贴板为空，请直接输入或粘贴。');
      }
    } catch {
      setError('浏览器不允许自动读取剪贴板，请直接粘贴到输入框。');
    }
  };

  const handleSaveManual = async () => {
    const hasContent =
      quickLine.trim() ||
      Object.values(manualFields).some((v) => v.trim().length > 0);

    if (!hasContent) {
      setError('输入一句话，或填写当前分类的任意一项即可保存。');
      return;
    }

    const title = buildFallbackTitle(manualCategory, manualFields);
    const rawText = quickLine.trim() || Object.values(manualFields).filter(Boolean).join(' · ');
    const summaryText =
      manualFields.summary.trim() ||
      (quickLine.trim() && quickLine.trim() !== title ? quickLine.trim() : '');

    const draft: SparkDraft = {
      category: manualCategory,
      title,
      summary: summaryText,
      primaryCode: manualFields.primaryCode.trim(),
      secondaryInfo: '',
      location: manualFields.location.trim(),
      provider: '',
      seatOrSlot: manualFields.seatOrSlot.trim(),
      timeText: manualFields.timeText.trim(),
      expiresText: manualFields.expiresText.trim(),
      priority: manualPriority,
      tags: [],
      actionLabel: DEFAULT_ACTION_LABELS[manualCategory] || '查看详情',
      rawText,
      sourceType: 'manual',
      pinned: manualPinned,
    };

    setIsSaving(true);
    setError('');
    try {
      await onSaveDrafts([draft]);
      resetManualForm();
      setText('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试。');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStartRecording = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || '';
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      chunksRef.current = [];
      setAudioSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = typeof reader.result === 'string' ? reader.result : '';
          setAudioBase64(result);
          setAudioMimeType((recorder.mimeType || 'audio/webm').split(';')[0]);
        };
        reader.readAsDataURL(blob);
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        setAudioSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError('无法开启麦克风，请允许浏览器麦克风权限或直接输入文字。');
    }
  };

  const handlePasteClipboard = async () => {
    setError('');
    setClipboardMessage('');
    try {
      const content = await navigator.clipboard.readText();
      if (content.trim()) {
        setText((prev) => (prev ? `${prev}\n${content.trim()}` : content.trim()));
        setClipboardMessage('已从剪贴板读取');
      } else {
        setClipboardMessage('剪贴板为空');
      }
    } catch {
      setError('当前浏览器不允许自动读取剪贴板，请长按或 Ctrl+V 粘贴到输入框。');
    }
  };

  const handlePickImage = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('请选择图片文件（PNG / JPG / WEBP）。');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('图片大小请控制在 10MB 以内。');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageMimeType(file.type || 'image/jpeg');
        setImageName(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!text.trim() && !imageDataUrl && !audioBase64) {
      setError('请输入文字、上传截图，或先录制一段语音。');
      return;
    }
    setError('');
    setStaticApiError(false);
    setIsAnalyzing(true);
    setCandidates([]);
    setTranscript('');

    try {
      const sourceType = imageDataUrl ? 'image' : audioBase64 ? 'voice' : 'text';
      const resp = await fetch('/api/recognize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: text.trim(),
          imageBase64: imageDataUrl,
          imageMimeType,
          audioBase64,
          audioMimeType,
          hintCategory,
        }),
      });
      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setStaticApiError(true);
        setError('当前为纯静态页面，AI 接口未启用，请点右侧改用快速录入。');
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        setError(data?.error || '识别失败，请稍后重试。');
        return;
      }
      if (data.transcript) {
        setTranscript(String(data.transcript));
      }
      const items = Array.isArray(data.items) ? data.items : [];
      if (items.length === 0) {
        setError('未识别到明确事项，请补充一些文字描述后再试。');
        return;
      }
      setCandidates(
        items.map((item: SparkDraft, idx: number) => ({
          ...item,
          sourceType,
          pinned: LIVE_CATEGORIES.includes(item.category),
          selected: true,
          tempId: `cand_${Date.now()}_${idx}`,
        }))
      );
    } catch {
      setStaticApiError(true);
      setError('当前无后端服务，请点右侧改用快速录入（自动识别分类与码号）。');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSaveSelected = async () => {
    const selected = candidates.filter((c) => c.selected);
    if (selected.length === 0) {
      setError('请至少保留一项需要保存的卡片。');
      return;
    }
    setIsSaving(true);
    setError('');
    try {
      await onSaveDrafts(
        selected.map(({ selected: _s, tempId: _t, ...draft }) => draft)
      );
      setText('');
      setImageDataUrl('');
      setImageName('');
      setAudioBase64('');
      setAudioSeconds(0);
      setCandidates([]);
      setTranscript('');
      setHintCategory('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试。');
    } finally {
      setIsSaving(false);
    }
  };

  const updateCandidate = (tempId: string, patch: Partial<CandidateDraft>) => {
    setCandidates((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, ...patch } : item))
    );
  };

  const clearAllInputs = () => {
    setText('');
    setImageDataUrl('');
    setImageName('');
    setAudioBase64('');
    setAudioSeconds(0);
    setCandidates([]);
    setTranscript('');
    setError('');
    setStaticApiError(false);
  };

  const activeFields = CATEGORY_FIELDS[manualCategory];
  const hasSummaryField = activeFields.some((f) => f.key === 'summary');
  const hasManualInput =
    quickLine.trim().length > 0 || Object.values(manualFields).some((v) => v.trim().length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/72 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col rounded-t-3xl sm:rounded-3xl bg-surface border border-line overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-line px-5 pt-4 pb-3.5 sm:px-6 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-base font-semibold text-ink">
              {mode === 'manual' ? '记一条' : 'AI 识别'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-elevated hover:text-ink transition-colors"
              aria-label="关闭"
            >
              <X size={18} />
            </button>
          </div>

          <div className="inline-flex w-full sm:w-auto items-center rounded-xl bg-surface-subtle border border-line p-1">
            <button
              type="button"
              onClick={() => handleSwitchMode('manual')}
              className={`flex-1 sm:flex-initial inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'manual'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <PenLine size={13} />
              快速录入
            </button>
            <button
              type="button"
              onClick={() => handleSwitchMode('ai')}
              className={`flex-1 sm:flex-initial inline-flex h-8 items-center justify-center gap-1.5 rounded-lg px-4 text-xs font-medium transition-colors whitespace-nowrap ${
                mode === 'ai'
                  ? 'bg-accent text-white shadow-sm'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              <Wand2 size={13} />
              AI 识别
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6 space-y-4">
          {mode === 'manual' ? (
            <>
              {/* One-line Smart Capture */}
              <div className="space-y-2">
                <div className="relative">
                  <textarea
                    value={quickLine}
                    onChange={(e) => applyParsedLine(e.target.value)}
                    placeholder="随手写一句，或直接粘贴短信（如：菜鸟驿站 4-2-3081、京A·8F291、明天15:00开会）…"
                    rows={2}
                    className="w-full resize-none rounded-2xl bg-surface-subtle border border-line px-3.5 py-3 pr-20 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={handlePasteQuick}
                    className="absolute right-2.5 top-2.5 inline-flex h-8 items-center gap-1 rounded-lg bg-surface-elevated border border-line px-2.5 text-[11px] font-medium text-ink-secondary hover:text-ink hover:border-line-strong transition-colors"
                  >
                    <ClipboardPaste size={12} />
                    粘贴
                  </button>
                </div>

                {autoDetectedCat && quickLine.trim() && (
                  <p className="text-xs text-accent">
                    已自动归类为「{SCENE_MAP[autoDetectedCat].label}」，如有需要可点下方切换或微调
                  </p>
                )}
              </div>

              {/* Category Chips */}
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {SCENES.map((s) => (
                  <button
                    key={s.category}
                    type="button"
                    onClick={() => handlePickManualCategory(s.category)}
                    className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-xl border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                      manualCategory === s.category
                        ? 'bg-accent/14 border-accent text-accent'
                        : 'bg-surface-subtle border-line text-ink-secondary hover:text-ink hover:border-line-strong'
                    }`}
                  >
                    <SceneIcon category={s.category} size="sm" />
                    {s.label}
                  </button>
                ))}
              </div>

              {initialDateKey && (
                <div className="rounded-xl bg-accent/10 border border-accent/25 px-3.5 py-2 text-xs text-accent">
                  正在添加到日历：{formatFriendlyDateLabel(initialDateKey)}
                </div>
              )}

              {/* Strictly Category-Matched Minimal Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-0.5">
                {activeFields.map((field) => (
                  <div
                    key={`${manualCategory}-${field.key}`}
                    className={field.half ? 'sm:col-span-1' : 'sm:col-span-2'}
                  >
                    <label className="mb-1.5 block text-xs font-medium text-ink-secondary">
                      {field.label}
                    </label>
                    {field.picker ? (
                      <DateTimeField
                        value={manualFields[field.key]}
                        onChange={(val) => updateManualField(field.key, val)}
                        showTime={field.picker === 'datetime'}
                        suffix={field.picker === 'date' ? ' 到期' : ''}
                      />
                    ) : field.multiline ? (
                      <textarea
                        value={manualFields[field.key]}
                        onChange={(e) => updateManualField(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        rows={3}
                        maxLength={500}
                        className="w-full resize-none rounded-xl bg-surface-subtle border border-line px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors"
                      />
                    ) : (
                      <input
                        type="text"
                        value={manualFields[field.key]}
                        onChange={(e) => updateManualField(field.key, e.target.value)}
                        placeholder={field.placeholder}
                        maxLength={field.key === 'title' ? 120 : 80}
                        className={`h-10 w-full rounded-xl bg-surface-subtle border border-line px-3.5 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors ${
                          field.mono ? 'font-mono placeholder:font-sans' : ''
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>

              {/* Optional minimal drawer */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowMoreOptions((v) => !v)}
                  className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink transition-colors"
                >
                  {showMoreOptions ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  {hasSummaryField ? '更多（优先级 / 置顶）' : '更多（备注 / 优先级 / 置顶）'}
                </button>

                {showMoreOptions && (
                  <div className="mt-3 space-y-3 rounded-2xl bg-surface-subtle border border-line p-3.5">
                    {!hasSummaryField && (
                      <input
                        type="text"
                        value={manualFields.summary}
                        onChange={(e) => updateManualField('summary', e.target.value)}
                        placeholder="补充备注（如手机尾号、注意事项）"
                        maxLength={500}
                        className="h-9 w-full rounded-lg bg-surface border border-line px-3 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                      />
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'normal', label: '普通' },
                            { id: 'high', label: '优先' },
                            { id: 'low', label: '低' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setManualPriority(opt.id)}
                            className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                              manualPriority === opt.id
                                ? opt.id === 'high'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-[#FF8A8A]'
                                  : 'bg-accent/15 text-accent'
                                : 'bg-surface border border-line text-ink-secondary hover:text-ink'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() => setManualPinned((v) => !v)}
                        className={`h-7 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                          manualPinned
                            ? 'bg-accent/15 text-accent'
                            : 'bg-surface border border-line text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {manualPinned ? '已置顶速览' : '置顶到速览'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : candidates.length === 0 ? (
            <>
              {/* Quick Input Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-surface-elevated border border-line px-3.5 text-xs font-medium text-ink hover:border-line-strong transition-colors whitespace-nowrap"
                >
                  <ClipboardPaste size={14} />
                  粘贴剪贴板
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-surface-elevated border border-line px-3.5 text-xs font-medium text-ink hover:border-line-strong transition-colors whitespace-nowrap"
                >
                  <ImagePlus size={14} />
                  上传截图/照片
                </button>
                <button
                  type="button"
                  onClick={isRecording ? stopRecording : handleStartRecording}
                  className={`inline-flex h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    isRecording
                      ? 'bg-rose-500/15 text-rose-600 dark:text-[#FF8A8A] border border-rose-500/40'
                      : 'bg-surface-elevated border border-line text-ink hover:border-line-strong'
                  }`}
                >
                  {isRecording ? <Square size={13} fill="currentColor" /> : <Mic size={14} />}
                  {isRecording ? `停止录音 ${audioSeconds}s` : '语音输入'}
                </button>
                {clipboardMessage && (
                  <span className="text-xs text-emerald-600 dark:text-[#4AD09B]">{clipboardMessage}</span>
                )}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  handlePickImage(e.target.files?.[0] || null);
                  e.target.value = '';
                }}
              />

              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                onPaste={(e) => {
                  const items = Array.from(e.clipboardData?.items || []);
                  const imgItem = items.find((i) => i.type.startsWith('image/'));
                  if (imgItem) {
                    const file = imgItem.getAsFile();
                    if (file) {
                      e.preventDefault();
                      handlePickImage(file);
                    }
                  }
                }}
                placeholder="粘贴短信、微信消息、截图或录制语音，交给 AI 拆解成多条卡片…"
                rows={4}
                className="w-full resize-none rounded-2xl bg-surface-subtle border border-line p-4 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors"
              />

              {imageDataUrl && (
                <div className="flex items-center gap-3 rounded-2xl bg-surface-subtle border border-line p-3">
                  <img
                    src={imageDataUrl}
                    alt="待识别截图"
                    referrerPolicy="no-referrer"
                    className="h-16 w-16 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-ink">
                      {imageName || '已附加截图'}
                    </p>
                    <p className="text-xs text-ink-secondary">AI 将直接识别图中文字与关键编号</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setImageDataUrl('');
                      setImageName('');
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-elevated hover:text-rose-600 dark:hover:text-[#FF8A8A]"
                    aria-label="移除图片"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              {audioBase64 && (
                <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-subtle border border-line p-3.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/14 text-accent">
                      <Mic size={16} />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-ink">
                        已录制语音（{audioSeconds || 1} 秒）
                      </p>
                      <p className="text-xs text-ink-secondary">将自动转写语音并提取关键信息</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioBase64('');
                      setAudioSeconds(0);
                    }}
                    className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-elevated hover:text-rose-600 dark:hover:text-[#FF8A8A]"
                    aria-label="移除语音"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              )}

              <div>
                <p className="mb-2 text-xs text-ink-muted">可选：指定场景偏向（默认自动识别）</p>
                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
                  <button
                    type="button"
                    onClick={() => setHintCategory('')}
                    className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                      hintCategory === ''
                        ? 'bg-accent text-white'
                        : 'bg-surface-elevated text-ink-secondary hover:text-ink'
                    }`}
                  >
                    自动判断
                  </button>
                  {SCENES.map((s) => (
                    <button
                      key={s.category}
                      type="button"
                      onClick={() => setHintCategory(s.category)}
                      className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap ${
                        hintCategory === s.category
                          ? 'bg-accent text-white'
                          : 'bg-surface-elevated text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border-t border-line pt-4">
                <p className="mb-2 text-xs text-ink-muted">快捷试试典型消息</p>
                <div className="flex flex-wrap gap-2">
                  {(['pickup_parcel', 'train', 'ride', 'queue', 'urgent'] as SparkCategory[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setText(SCENE_MAP[cat].sampleInput)}
                        className="h-8 rounded-lg bg-surface-elevated border border-line px-3 text-xs text-ink-secondary hover:border-accent/50 hover:text-ink transition-colors whitespace-nowrap"
                      >
                        {SCENE_MAP[cat].label}示例
                      </button>
                    )
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              {transcript && (
                <div className="rounded-2xl bg-surface-subtle border border-line p-3.5">
                  <p className="text-xs text-ink-muted">语音转写结果</p>
                  <p className="mt-1 text-sm text-ink">{transcript}</p>
                </div>
              )}

              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink">
                  共识别出 {candidates.length} 条卡片，确认后保存
                </p>
                <button
                  type="button"
                  onClick={() => setCandidates([])}
                  className="text-xs font-medium text-ink-secondary hover:text-ink"
                >
                  返回修改输入
                </button>
              </div>

              {candidates.map((cand) => (
                <div
                  key={cand.tempId}
                  className={`rounded-2xl border p-4 transition-colors ${
                    cand.selected
                      ? 'bg-surface-elevated border-accent/45'
                      : 'bg-surface-subtle border-line opacity-60'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        updateCandidate(cand.tempId, { selected: !cand.selected })
                      }
                      className={`mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                        cand.selected
                          ? 'bg-accent border-accent text-white'
                          : 'border-line-strong text-transparent'
                      }`}
                      aria-label={cand.selected ? '取消选中' : '选中'}
                    >
                      <Check size={14} />
                    </button>
                    <SceneIcon category={cand.category} size="sm" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          value={cand.category}
                          onChange={(e) =>
                            updateCandidate(cand.tempId, {
                              category: e.target.value as SparkCategory,
                            })
                          }
                          className="h-8 rounded-lg bg-surface border border-line px-2 text-xs text-ink focus:border-accent focus:outline-none"
                        >
                          {SCENES.map((s) => (
                            <option key={s.category} value={s.category}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            updateCandidate(cand.tempId, { pinned: !cand.pinned })
                          }
                          className={`h-8 rounded-lg px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            cand.pinned
                              ? 'bg-accent/15 text-accent'
                              : 'bg-surface border border-line text-ink-secondary hover:text-ink'
                          }`}
                        >
                          {cand.pinned ? '已置顶速览' : '置顶到速览'}
                        </button>
                      </div>

                      <input
                        type="text"
                        value={cand.title}
                        onChange={(e) =>
                          updateCandidate(cand.tempId, { title: e.target.value })
                        }
                        className="w-full rounded-lg bg-surface border border-line px-3 py-1.5 text-sm font-medium text-ink focus:border-accent focus:outline-none"
                      />

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={cand.primaryCode}
                          placeholder="码号 / 车牌 / 车次"
                          onChange={(e) =>
                            updateCandidate(cand.tempId, { primaryCode: e.target.value })
                          }
                          className="w-full rounded-lg bg-surface border border-line px-3 py-1.5 font-mono text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                        <input
                          type="text"
                          value={cand.timeText}
                          placeholder="时间 / 日期"
                          onChange={(e) =>
                            updateCandidate(cand.tempId, { timeText: e.target.value })
                          }
                          className="w-full rounded-lg bg-surface border border-line px-3 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-xs leading-relaxed text-rose-600 dark:text-[#FFA3A3]">
              <span>{error}</span>
              {staticApiError && mode === 'ai' && (
                <button
                  type="button"
                  onClick={() => handleSwitchMode('manual')}
                  className="shrink-0 h-8 rounded-lg bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
                >
                  改用快速录入
                </button>
              )}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-line bg-surface px-5 py-3.5 pb-safe sm:px-6">
          {mode === 'manual' ? (
            <div className="flex items-center gap-3">
              {hasManualInput && (
                <button
                  type="button"
                  onClick={resetManualForm}
                  className="h-11 rounded-xl bg-surface-elevated border border-line px-4 text-sm font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                >
                  清空
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveManual}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isSaving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    正在保存…
                  </>
                ) : (
                  `保存${SCENE_MAP[manualCategory].label}`
                )}
              </button>
            </div>
          ) : candidates.length === 0 ? (
            <div className="flex items-center gap-3">
              {(text || imageDataUrl || audioBase64) && (
                <button
                  type="button"
                  onClick={clearAllInputs}
                  className="h-11 rounded-xl bg-surface-elevated border border-line px-4 text-sm font-medium text-ink-secondary hover:text-ink transition-colors whitespace-nowrap"
                >
                  清空
                </button>
              )}
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyze}
                className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    AI 正在识别…
                  </>
                ) : (
                  <>
                    <Wand2 size={16} />
                    开始 AI 识别
                  </>
                )}
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveSelected}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white hover:bg-accent-hover disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {isSaving ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  正在保存…
                </>
              ) : (
                `保存选中的 ${candidates.filter((c) => c.selected).length} 条卡片`
              )}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
