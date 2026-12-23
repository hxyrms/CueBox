import { useState } from 'react';
import {
  Cloud,
  Download,
  LogIn,
  LogOut,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { FocusSession, SparkItem, UserProfile } from '../types';
import { PWAInstallButton } from './PWAInstallButton';

interface AccountViewProps {
  user: User | null;
  profile: UserProfile;
  sparks: SparkItem[];
  sessions: FocusSession[];
  localDraftCount: number;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSyncLocalToCloud: () => Promise<void>;
  onUpdateProfile: (
    patch: Partial<Pick<UserProfile, 'displayName' | 'dailyFocusGoalMin' | 'defaultFocusMin'>>
  ) => Promise<void>;
  onClearLocalDemo: () => void;
  onReopenOnboarding: () => void;
}

export function AccountView({
  user,
  profile,
  sparks,
  sessions,
  localDraftCount,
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
    a.download = `remspark-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#F4F3F8]">我的与同步</h1>
        <p className="mt-1 text-sm text-[#9B97AE]">
          管理云端账号、手机桌面安装与专注偏好设置
        </p>
      </div>

      {/* Auth & Cloud Sync Card */}
      <section className="rounded-3xl bg-[#15131F] border border-white/8 p-6">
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
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#6F68F5]/16 text-[#9B95FF]">
                <Cloud size={24} />
              </div>
            )}
            <div className="min-w-0">
              <p className="text-base font-semibold text-[#F4F3F8] truncate">
                {user ? user.displayName || '已登录用户' : '当前处于本地体验模式'}
              </p>
              <p className="mt-0.5 text-xs text-[#9B97AE] truncate">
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
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-white/8 px-4 text-xs font-medium text-[#F4F3F8] hover:bg-white/14 transition-colors whitespace-nowrap"
            >
              <LogOut size={14} />
              退出登录
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#6F68F5] px-5 text-sm font-medium text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap"
            >
              <LogIn size={16} />
              Google 登录同步
            </button>
          )}
        </div>

        {user && localDraftCount > 0 && (
          <div className="mt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#6F68F5]/12 border border-[#6F68F5]/30 p-4">
            <p className="text-xs leading-relaxed text-[#D6D2E6]">
              检测到 {localDraftCount} 条此前在本地保存的卡片，是否导入当前云端账号？
            </p>
            <button
              type="button"
              onClick={() => void onSyncLocalToCloud()}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-[#6F68F5] px-4 text-xs font-medium text-white hover:bg-[#7E77FA] transition-colors whitespace-nowrap"
            >
              <Upload size={13} />
              一键导入云端
            </button>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-white/8 pt-5">
          <div>
            <p className="text-xs text-[#78738B]">已存卡片</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#F4F3F8] tabular-nums">
              {sparks.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#78738B]">专注记录</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#F4F3F8] tabular-nums">
              {sessions.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#78738B]">累计专注</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#F4F3F8] tabular-nums">
              {sessions.reduce((acc, s) => acc + s.durationMinutes, 0)}m
            </p>
          </div>
        </div>
      </section>

      {/* PWA Install Card */}
      <PWAInstallButton variant="card" />

      {/* Focus Preferences */}
      <section className="rounded-3xl bg-[#15131F] border border-white/8 p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#F4F3F8]">专注偏好</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block">
            <span className="text-xs text-[#9B97AE]">每日专注目标（分钟）</span>
            <input
              type="number"
              min={10}
              max={720}
              value={goalInput}
              onChange={(e) => setGoalInput(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl bg-[#0D0C14] border border-white/10 px-3.5 font-mono text-sm text-[#F4F3F8] tabular-nums focus:border-[#6F68F5] focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-xs text-[#9B97AE]">默认单次番茄时长（分钟）</span>
            <input
              type="number"
              min={5}
              max={120}
              value={defaultMinInput}
              onChange={(e) => setDefaultMinInput(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-xl bg-[#0D0C14] border border-white/10 px-3.5 font-mono text-sm text-[#F4F3F8] tabular-nums focus:border-[#6F68F5] focus:outline-none"
            />
          </label>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleSavePrefs()}
            className="h-10 rounded-xl bg-[#6F68F5] px-5 text-sm font-medium text-white hover:bg-[#7E77FA] disabled:opacity-60 transition-colors"
          >
            保存设置
          </button>
          {statusMsg && <span className="text-xs text-[#4AD09B]">{statusMsg}</span>}
        </div>
      </section>

      {/* Utilities */}
      <section className="rounded-3xl bg-[#15131F] border border-white/8 divide-y divide-white/8">
        <button
          type="button"
          onClick={handleExportBackup}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-white/4 transition-colors first:rounded-t-3xl"
        >
          <div>
            <p className="text-sm font-medium text-[#F4F3F8]">导出 JSON 备份</p>
            <p className="text-xs text-[#9B97AE]">将全部卡片与专注记录下载到本地文件</p>
          </div>
          <Download size={18} className="text-[#9B97AE]" />
        </button>

        <button
          type="button"
          onClick={onReopenOnboarding}
          className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-white/4 transition-colors"
        >
          <div>
            <p className="text-sm font-medium text-[#F4F3F8]">查看 14 类识别场景示例</p>
            <p className="text-xs text-[#9B97AE]">重新打开初始引导画廊体验本地示例</p>
          </div>
          <RotateCcw size={18} className="text-[#9B97AE]" />
        </button>

        {!user && (
          <button
            type="button"
            onClick={onClearLocalDemo}
            className="flex w-full items-center justify-between px-6 py-4 text-left hover:bg-white/4 transition-colors last:rounded-b-3xl"
          >
            <div>
              <p className="text-sm font-medium text-[#FF8A8A]">清空本地示例数据</p>
              <p className="text-xs text-[#9B97AE]">重置浏览器本地保存的体验卡片</p>
            </div>
            <Trash2 size={18} className="text-[#FF8A8A]" />
          </button>
        )}
      </section>
    </div>
  );
}
