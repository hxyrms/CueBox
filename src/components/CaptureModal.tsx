import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardPaste,
  ImagePlus,
  Loader2,
  Mic,
  Square,
  Trash2,
  X,
  Check,
  Wand2,
} from 'lucide-react';
import { SCENES, SCENE_MAP } from '../constants/scenes';
import type { SparkCategory, SparkDraft } from '../types';
import { SceneIcon } from './SceneIcon';

interface CaptureModalProps {
  open: boolean;
  initialText?: string;
  onClose: () => void;
  onSaveDrafts: (drafts: SparkDraft[]) => Promise<void>;
}

interface CandidateDraft extends SparkDraft {
  selected: boolean;
  tempId: string;
}

export function CaptureModal({
  open,
  initialText = '',
  onClose,
  onSaveDrafts,
}: CaptureModalProps) {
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
      setError('');
      setClipboardMessage('');
    } else {
      stopRecording();
    }
  }, [open, initialText, stopRecording]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  if (!open) return null;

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
        setError(
          '当前为纯静态部署环境（如 GitHub Pages），AI 识别接口需要配合服务端部署运行。你仍可先体验「示例场景」、票夹、专注计时与云端卡片管理。'
        );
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
          pinned: ['pickup_parcel', 'pickup_food', 'parking', 'ride', 'queue', 'urgent'].includes(
            item.category
          ),
          selected: true,
          tempId: `cand_${Date.now()}_${idx}`,
        }))
      );
    } catch {
      setError('网络请求失败，请检查网络连接后重试。');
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
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 dark:bg-black/72 backdrop-blur-sm p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-3xl sm:rounded-3xl bg-surface border border-line overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-base font-semibold text-ink">AI 智能识别</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              粘贴文字、上传截图或录制语音，自动归入 14 类卡片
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

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {candidates.length === 0 ? (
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

              {/* Text Input */}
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
                placeholder="粘贴短信、微信消息、取件通知、机票/火车票信息或待办事项，也可以直接 Ctrl+V 粘贴截图…"
                rows={4}
                className="w-full resize-none rounded-2xl bg-surface-subtle border border-line p-4 text-sm leading-relaxed text-ink placeholder:text-ink-muted focus:border-accent focus:outline-none transition-colors"
              />

              {/* Attached Image Preview */}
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

              {/* Attached Audio Preview */}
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

              {/* Optional category hint */}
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

              {/* Quick sample buttons */}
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
                          placeholder="关键码 / 车牌 / 车次"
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

                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-secondary">
                        {cand.provider && <span>{cand.provider}</span>}
                        {cand.location && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{cand.location}</span>
                          </>
                        )}
                        {cand.seatOrSlot && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>{cand.seatOrSlot}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 px-4 py-3 text-xs leading-relaxed text-rose-600 dark:text-[#FFA3A3]">
              {error}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="border-t border-line bg-surface px-5 py-4 pb-safe sm:px-6">
          {candidates.length === 0 ? (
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
