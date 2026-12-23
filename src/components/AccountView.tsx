import { useState } from 'react';
import {
  Bell,
  BellOff,
  Cloud,
  Download,
  LogIn,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  getNotificationPermission,
  loadReminderEnabled,
  requestBrowserNotificationPermission,
  saveReminderEnabled,
} from '../lib/reminders';
import type {
  AssistantTone,
  FocusSession,
  SparkItem,
  ThemePreference,
  UserProfile,
} from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountViewProps {
  user: User | null;
  profile: UserProfile;
  sparks: SparkItem[];
  sessions: FocusSession[];
  localDraftCount: number;
  theme: ThemePreference;
  onChangeTheme: (theme: ThemePreference) => void;
  assistantTone: AssistantTone;
  onChangeAssistantTone: (tone: AssistantTone) => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onUpdateProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'dailyFocusGoalMin' | 'defaultFocusMin'>>
  ) => Promise<void>;
  onClearLocalDemo: () => void;
  onReopenOnboarding: () => void;
}

const THEME_OPTIONS: Array<{ id: ThemePreference; label: string; icon: typeof Monitor }> = [
  { id: 'system', label: '跟随系统', icon: Monitor },
  { id: 'light', label: '浅色', icon: Sun },
  { id: 'dark', label: '深色', icon: Moon },
];

const TONE_OPTIONS: Array<{ id: AssistantTone; label: string; desc: string }> = [
  { id: 'concise', label: '简洁干练', desc: '结论先行，短句直达重点' },
  { id: 'warm', label: '温和陪伴', desc: '轻松自然，带有一点鼓励' },
  { id: 'structured', label: '结构严谨', desc: '分点梳理，偏重行动建议' },
];

export function AccountView({
  user,
  profile,
  sparks,
  sessions,
  localDraftCount,
  theme,
  onChangeTheme,
  assistantTone,
  onChangeAssistantTone,
  onSignIn,
  onSignOut,
  onSyncLocalToCloud,
  onUpdateProfile,
  onClearLocalDemo,
  onReopenOnboarding,
}: AccountViewProps) {
  const [goalInput, setGoalInput] = useState(String(profile.dailyFocusGoalMin));
  const [defaultMinInput, setDefaultMinInput] = useState(String(profile.defaultFocusMin));
  const [statusMsg, setStatusMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [reminderEnabled, setReminderEnabled] = useState(() => loadReminderEnabled());
  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermission());

  const handleToggleReminder = async () => {
    if (reminderEnabled) {
      setReminderEnabled(false);
      saveReminderEnabled(false);
      return;
    }
    const perm = getNotificationPermission();
    if (perm === 'unsupported') {
      setReminderEnabled(true);
      saveReminderEnabled(true);
      setNotifPermission('unsupported');
      return;
    }
    if (perm === 'granted') {
      setReminderEnabled(true);
      saveReminderEnabled(true);
      setNotifPermission('granted');
      return;
    }
    const result = await requestBrowserNotificationPermission();
    setNotifPermission(result);
    if (result === 'granted') {
      setReminderEnabled(true);
      saveReminderEnabled(true);
    }
  };

  const handleSavePrefs = async () => {
    setBusy(true);
    setStatusMsg('');
    try {
      await onUpdateProfile({
        dailyFocusGoalMin: Math.min(720, Math.max(10, Number(goalInput) || 120)),
        defaultFocusMin: Math.min(120, Math.max(5, Number(defaultMinInput) || 25)),
      });
      setStatusMsg('偏好设置已保存');
      window.setTimeout(() => setStatusMsg(''), 2000);
    } finally {
      setBusy(false);
    }
  };

  const handleExportBackup = () => {
    const data = {
      exportedAt: new Date().toISOString(),
      sparks,
      sessions,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cuebox-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">设置</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          管理云端账号、外观主题、AI 助手风格与专注偏好
        </p>
      </div>

      {/* Auth & Cloud Sync Card */}
      <section className="rounded-3xl bg-surface border border-line p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || '用户头像'}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-2xl object-cover shrink-0"
              />
            ) : (
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-accent/14 text-accent">
                <Cloud size={24} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-base font-semibold text-ink truncate">
                {user ? user.displayName || '已登录用户' : '当前处于本地体验模式'}
              </p>
              <p className="mt-0.5 text-xs text-ink-secondary truncate">
                {user
                  ? `${user.email || ''} · 云端实时同步已开启`
                  : '登录 Google 账号后，卡片与专注小票自动跨设备云端同步'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-surface-elevated border border-line px-4 text-xs font-medium text-ink hover:opacity-85 transition-opacity whitespace-nowrap"
            >
              <LogOut size={14} />
              退出登录
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <LogIn size={16} />
              Google 登录同步
            </button>
          )}
        </div>

        {user && localDraftCount > 0 && (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-accent/10 border border-accent/25 p-4">
            <p className="text-xs leading-relaxed text-ink">
              检测到 {localDraftCount} 条此前在本地保存的卡片，是否导入当前云端账号？
            </p>
            <button
              type="button"
              onClick={() => void onSyncLocalToCloud()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-accent px-4 text-xs font-medium text-white hover:bg-accent-hover transition-colors whitespace-nowrap"
            >
              <Upload size={13} />
              一键导入云端
            </button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-line pt-5">
          <div>
            <p className="text-xs text-ink-muted">已存卡片</p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
              {sparks.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">专注记录</p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
              {sessions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-ink-muted">累计专注</p>
            <p className="mt-1 font-mono text-xl font-semibold text-ink tabular-nums">
              {sessions.reduce((acc, s) => acc + s.durationMinutes, 0)}m
            </p>
          </div>
        </div>
      </section>

      {/* Theme & AI Assistant Style */}
      <section className="rounded-3xl bg-surface border border-line p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-ink">外观主题</h2>
          <p className="mt-0.5 text-xs text-ink-secondary">支持跟随系统自动切换浅色与深色模式</p>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-2xl bg-surface-subtle p-1.5">
            {THEME_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeTheme(opt.id)}
                  className={`flex h-10 items-center justify-center gap-1.5 rounded-xl text-xs font-medium transition-all whitespace-nowrap ${
                    active
                      ? 'bg-surface text-ink shadow-sm border border-line'
                      : 'text-ink-secondary hover:text-ink border border-transparent'
                  }`}
                >
                  <Icon size={14} />
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-line pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">到点提醒通知</h2>
            <p className="mt-0.5 text-xs text-ink-secondary">
              {notifPermission === 'denied'
                ? '浏览器已拦截通知权限，请在站点设置中允许；仍可使用卡片内「加入系统日历」'
                : notifPermission === 'unsupported'
                  ? '当前浏览器不支持系统通知，开着页面仍会弹窗提示，也可导入系统日历提醒'
                  : '页面打开时到点发送浏览器通知；如需锁屏准时响铃，请在卡片详情点击「加入系统日历」'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleToggleReminder()}
            className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-medium transition-colors whitespace-nowrap ${
              reminderEnabled && notifPermission !== 'denied'
                ? 'bg-accent text-white hover:bg-accent-hover'
                : 'bg-surface-elevated border border-line text-ink hover:border-line-strong'
            }`}
          >
            {reminderEnabled && notifPermission !== 'denied' ? (
              <>
                <Bell size={14} />
                已开启提醒
              </>
            ) : (
              <>
                <BellOff size={14} />
                开启通知
              </>
            )}
          </button>
        </div>

        <div className="border-t border-line pt-5">
          <h2 className="text-base font-semibold text-ink">AI 助手风格</h2>
          <p className="mt-0.5 text-xs text-ink-secondary">
            影响专注小票的 AI 复盘结语语气与表达方式
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {TONE_OPTIONS.map((opt) => {
              const active = assistantTone === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeAssistantTone(opt.id)}
                  className={`rounded-2xl border p-3.5 text-left transition-all ${
                    active
                      ? 'bg-accent/10 border-accent/50'
                      : 'bg-surface-subtle border-line hover:border-line-strong'
                  }`}
                >
                  <p className={`text-sm font-medium ${active ? 'text-accent' : 'text-ink'}`}>
                    {opt.label}
                  </p>
                  <p className="mt-1 text-xs text-ink-secondary leading-relaxed">{opt.desc}</p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* PWA Install Card */}
      <PWAInstallButton variant="card" />

      {/* Focus Preferences */}
      <section className="rounded-3xl bg-surface border border-line p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink">专注偏好</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs text-ink-secondary">每日专注目标（分钟）</span>
            <input
              type="number"
              min={10}
              max={720}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl bg-surface-subtle border border-line px-3.5 font-mono text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-ink-secondary">默认单次番茄时长（分钟）</span>
            <input
              type="number"
              min={5}
              max={120}
              value={defaultMinInput}
              onChange={(e) => setDefaultMinInput(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl bg-surface-subtle border border-line px-3.5 font-mono text-sm text-ink tabular-nums focus:border-accent focus:outline-none"
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSavePrefs()}
            className="h-10 rounded-xl bg-accent px-5 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-60 transition-colors"
          >
            保存设置
          </button>
          {statusMsg && <span className="text-xs text-emerald-600 dark:text-[#4AD09B]">{statusMsg}</span>}
        </div>
      </section>

      {/* Utilities */}
      <section className="rounded-3xl bg-surface border border-line divide-y divide-line">
        <button
          type="button"
          onClick={handleExportBackup}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-surface-elevated transition-colors first:rounded-t-3xl"
        >
          <div>
            <p className="text-sm font-medium text-ink">导出 JSON 备份</p>
            <p className="text-xs text-ink-secondary">将全部卡片与专注记录下载到本地文件</p>
          </div>
          <Download size={18} className="text-ink-secondary" />
        </button>

        <button
          type="button"
          onClick={onReopenOnboarding}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-surface-elevated transition-colors"
        >
          <div>
            <p className="text-sm font-medium text-ink">查看 14 类识别场景示例</p>
            <p className="text-xs text-ink-secondary">重新打开初始引导画廊体验本地示例</p>
          </div>
          <RotateCcw size={18} className="text-ink-secondary" />
        </button>

        {!user && (
          <button
            type="button"
            onClick={onClearLocalDemo}
            className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-surface-elevated transition-colors last:rounded-b-3xl"
          >
            <div>
              <p className="text-sm font-medium text-rose-600 dark:text-[#FF8A8A]">清空本地示例数据</p>
              <p className="text-xs text-ink-secondary">重置浏览器本地保存的体验卡片</p>
            </div>
            <Trash2 size={18} className="text-rose-600 dark:text-[#FF8A8A]" />
          </button>
        )}
      </section>
    </div>
  );
}
